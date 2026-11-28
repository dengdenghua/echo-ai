"""Live-order bridge and router.

The bridge is loaded with a fake ``ths_api`` so every path is exercised without
a terminal: token check, dry-run vs live, hard risk limits, main-thread
execution, and the Echo router on top of it.
"""

from __future__ import annotations

import importlib.util
import json
import socket
import sys
import threading
import types
from datetime import datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from runtime.sensing.gateway.securities_live_router import (
    ThsBridgeClient,
    create_securities_live_router,
)

REPO = Path(__file__).resolve().parents[1]
BRIDGE_PATH = REPO / "extensions" / "ths-bridge" / "echo_ths_bridge.py"
TOKEN = "t" * 48
TRADING_TIME = datetime(2026, 11, 25, 10, 0, 0)  # 周三，盘中


class FakeXd:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.g_money = {"zzc": 100000.0, "kyje": 50000.0, "zjye": 50000.0}
        self.g_position = {"600000": {"gpye": 800, "kyye": 800, "cbj": 9.5}}
        self.g_order = {"600000": [{"htbh": "123456", "bz": "未成交"}]}
        self.g_ordersum = {}

    def cmd(self, command: str) -> dict[str, Any]:
        self.calls.append(command)
        return {"retcode": "0", "retmsg": "", "no": "1", "stockcode": command.split()[1]}


class Clock:
    def __init__(self, now: datetime) -> None:
        self.now = now

    def __call__(self) -> datetime:
        return self.now


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


@pytest.fixture
def bridge_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """A running bridge with a fake terminal and a main-loop drain thread."""
    fake = types.ModuleType("ths_api")
    fake.xd = FakeXd()
    monkeypatch.setitem(sys.modules, "ths_api", fake)
    spec = importlib.util.spec_from_file_location("echo_ths_bridge_under_test", BRIDGE_PATH)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    # Never append fake "executed" lines to the user's real bridge log.
    monkeypatch.setattr(module, "LOG_PATH", tmp_path / "bridge.log")

    config = {
        "port": free_port(),
        "token": TOKEN,
        "live": False,
        "auto_confirm": False,
        "max_qty_per_order": 1000,
        "max_amount_per_order": 20000,
        "max_orders_per_day": 3,
        "max_daily_loss": 5000,
        "cooldown_seconds": 0,
        "market_hours_only": True,
        "exec_timeout_seconds": 2,
    }
    config_path = tmp_path / "config.json"
    config_path.write_text(json.dumps(config), "utf-8")
    clock = Clock(TRADING_TIME)
    bridge = module.Bridge(config, xd_module=fake.xd, clock=clock)
    bridge.start()
    stop = threading.Event()

    def loop() -> None:
        while not stop.is_set():
            bridge.drain()
            stop.wait(0.01)

    drain = threading.Thread(target=loop, daemon=True)
    drain.start()
    yield types.SimpleNamespace(
        bridge=bridge,
        xd=fake.xd,
        clock=clock,
        config=config,
        config_path=config_path,
        module=module,
        tmp_path=tmp_path,
    )
    stop.set()
    drain.join(timeout=2)
    bridge.stop()


def raw(port: int, payload: dict[str, Any]) -> dict[str, Any]:
    with socket.create_connection(("127.0.0.1", port), timeout=5) as sock:
        sock.sendall((json.dumps(payload) + "\n").encode("utf-8"))
        data = b""
        while not data.endswith(b"\n"):
            chunk = sock.recv(65536)
            if not chunk:
                break
            data += chunk
    return json.loads(data)


def order(**overrides: Any) -> dict[str, Any]:
    base = {
        "request_id": "req-1",
        "side": "buy",
        "code": "600000",
        "price": "12.34",
        "qty": 100,
    }
    base.update(overrides)
    return base


# ---------------------------------------------------------------- bridge ----
def test_bridge_rejects_bad_token_and_unknown_operations(bridge_env) -> None:
    port = bridge_env.config["port"]
    assert raw(port, {"token": "wrong", "op": "ping"})["error"] == "unauthorized"
    assert raw(port, {"op": "ping"})["error"] == "unauthorized"
    bad = raw(port, {"token": TOKEN, "op": "xd.cmd", "args": ["cancel all"]})
    assert bad["ok"] is False
    pong = raw(port, {"token": TOKEN, "op": "ping"})
    assert pong["ok"] is True and pong["mode"] == "dry_run" and pong["terminal_api"] is True


def test_dry_run_validates_but_never_touches_the_terminal(bridge_env) -> None:
    reply = raw(bridge_env.config["port"], dict(order(), token=TOKEN, op="place"))
    assert reply == {
        "ok": True,
        "mode": "dry_run",
        "executed": False,
        "command": "buy 600000 12.34 100",
        "request_id": "req-1",
    }
    assert bridge_env.xd.calls == []


def test_live_mode_executes_exact_command_on_the_main_loop_without_notip(bridge_env) -> None:
    bridge_env.config["live"] = True
    reply = raw(bridge_env.config["port"], dict(order(), token=TOKEN, op="place"))
    assert reply["executed"] is True
    assert reply["terminal"] == {
        "ok": True,
        "ret": {"retcode": "0", "retmsg": "", "no": "1", "stockcode": "600000"},
    }
    assert bridge_env.xd.calls == ["buy 600000 12.34 100"]
    assert "-notip" not in bridge_env.xd.calls[0]


def test_auto_confirm_is_the_only_way_notip_is_ever_added(bridge_env) -> None:
    bridge_env.config.update(live=True, auto_confirm=True)
    raw(bridge_env.config["port"], dict(order(price="zxjg"), token=TOKEN, op="place"))
    assert bridge_env.xd.calls == ["buy 600000 zxjg 100 -notip"]


@pytest.mark.parametrize(
    ("overrides", "fragment"),
    [
        ({"qty": 150}, "100 股的正整数倍"),
        ({"qty": 2000}, "超过上限"),
        ({"price": "25.5", "qty": 1000}, "单笔金额"),
        ({"price": "ztjg", "side": "buy"}, "涨停价买入"),
        ({"price": "dtjg", "side": "sell"}, "跌停价卖出"),
        ({"side": "sell", "qty": 1000}, "超过可用持仓"),  # 在单笔上限内，但超过 800 股可用
        ({"side": "sell", "code": "000001"}, "超过可用持仓"),
        ({"code": "60000"}, "六位证券代码"),
        ({"price": "12.3.4"}, "price 必须是数字价格"),
        ({"price": "-1"}, "price 必须是数字价格"),
        ({"side": "BUY"}, "side 只能是 buy 或 sell"),
        ({"request_id": "有中文"}, "request_id"),
    ],
)
def test_hard_risk_limits_reject_before_the_terminal(bridge_env, overrides, fragment) -> None:
    bridge_env.config["live"] = True
    reply = raw(bridge_env.config["port"], dict(order(**overrides), token=TOKEN, op="place"))
    assert reply["ok"] is False
    assert fragment in reply["error"]
    assert bridge_env.xd.calls == []


def test_daily_order_cap_cooldown_and_idempotency(bridge_env) -> None:
    bridge_env.config["live"] = True
    port = bridge_env.config["port"]
    token = TOKEN
    assert raw(port, dict(order(request_id="a"), token=token, op="place"))["executed"] is True
    duplicate = raw(port, dict(order(request_id="a"), token=token, op="place"))
    assert duplicate["duplicate"] is True and len(bridge_env.xd.calls) == 1

    bridge_env.config["cooldown_seconds"] = 5
    cooling = raw(port, dict(order(request_id="b"), token=token, op="place"))
    assert "冷却" in cooling["error"] and len(bridge_env.xd.calls) == 1

    bridge_env.clock.now = TRADING_TIME.replace(minute=1)
    assert raw(port, dict(order(request_id="b"), token=token, op="place"))["executed"] is True
    bridge_env.clock.now = TRADING_TIME.replace(minute=2)
    assert raw(port, dict(order(request_id="c"), token=token, op="place"))["executed"] is True
    capped = raw(port, dict(order(request_id="d"), token=token, op="place"))
    assert "笔上限" in capped["error"] and len(bridge_env.xd.calls) == 3


def test_daily_loss_circuit_breaker_trips_on_equity_drawdown(bridge_env) -> None:
    bridge_env.config["live"] = True
    port, token = bridge_env.config["port"], TOKEN
    raw(port, {"token": token, "op": "account"})
    bridge_env.xd.g_money["zzc"] = 94000.0  # 回撤 6000 > 熔断线 5000
    reply = raw(port, dict(order(), token=token, op="place"))
    assert "熔断" in reply["error"] and bridge_env.xd.calls == []


def test_no_orders_outside_market_hours(bridge_env) -> None:
    bridge_env.config["live"] = True
    bridge_env.clock.now = datetime(2026, 11, 28, 10, 0, 0)  # 周六
    reply = raw(bridge_env.config["port"], dict(order(), token=TOKEN, op="place"))
    assert "交易时段" in reply["error"]
    bridge_env.clock.now = datetime(2026, 11, 25, 12, 0, 0)  # 午间休市
    reply = raw(bridge_env.config["port"], dict(order(request_id="x"), token=TOKEN, op="place"))
    assert "交易时段" in reply["error"] and bridge_env.xd.calls == []


def test_cancel_is_by_contract_number_only(bridge_env) -> None:
    bridge_env.config["live"] = True
    port, token = bridge_env.config["port"], TOKEN
    denied = raw(port, {"token": token, "op": "cancel", "htbh": "123456", "all": True})
    assert denied["ok"] is False and "批量撤单" in denied["error"]
    injected = raw(port, {"token": token, "op": "cancel", "htbh": "1; cancel all"})
    assert injected["ok"] is False
    assert bridge_env.xd.calls == []
    done = raw(port, {"token": token, "op": "cancel", "htbh": "123456"})
    assert done["executed"] is True and bridge_env.xd.calls == ["cancel -h 123456"]


def test_account_and_orders_are_read_only_snapshots(bridge_env) -> None:
    port, token = bridge_env.config["port"], TOKEN
    account = raw(port, {"token": token, "op": "account"})
    assert account["money"]["zzc"] == 100000.0 and account["positions"]["600000"]["gpye"] == 800
    assert raw(port, {"token": token, "op": "orders"})["orders"]["600000"][0]["htbh"] == "123456"
    assert bridge_env.xd.calls == []


# ---------------------------------------------------------------- router ----
def make_client(bridge_env, **kwargs) -> TestClient:
    app = FastAPI()
    app.include_router(
        create_securities_live_router(
            ThsBridgeClient(bridge_env.config_path),
            audit_path=bridge_env.tmp_path / "audit.jsonl",
            **kwargs,
        )
    )
    return TestClient(app)


def test_router_status_account_and_orders(bridge_env) -> None:
    client = make_client(bridge_env)
    status = client.get("/api/securities/live/status").json()
    assert status["connected"] is True and status["live_trading"] is False
    assert status["bridge"]["mode"] == "dry_run"
    assert client.get("/api/securities/live/account").json()["positions"]["600000"]["gpye"] == 800
    assert client.get("/api/securities/live/orders").status_code == 200
    assert TOKEN not in json.dumps(status)


def test_router_requires_explicit_confirmation_before_any_order(bridge_env) -> None:
    bridge_env.config["live"] = True
    client = make_client(bridge_env)
    body = order(request_id="r1")
    for missing in ({}, {"confirmed": False}, {"confirmed": "true"}):
        assert (
            client.post("/api/securities/live/orders", json={**body, **missing}).status_code == 422
        )
    assert (
        client.post(
            "/api/securities/live/orders/cancel", json={"request_id": "r2", "htbh": "123456"}
        ).status_code
        == 422
    )
    assert bridge_env.xd.calls == []


def test_router_forwards_confirmed_orders_and_audits_them(bridge_env) -> None:
    bridge_env.config["live"] = True
    client = make_client(bridge_env)
    placed = client.post("/api/securities/live/orders", json=order(confirmed=True)).json()
    assert placed["executed"] is True and bridge_env.xd.calls == ["buy 600000 12.34 100"]
    cancelled = client.post(
        "/api/securities/live/orders/cancel",
        json={"request_id": "c1", "htbh": "123456", "confirmed": True},
    ).json()
    assert cancelled["executed"] is True and bridge_env.xd.calls[-1] == "cancel -h 123456"
    lines = (bridge_env.tmp_path / "audit.jsonl").read_text("utf-8").splitlines()
    assert [json.loads(line)["op"] for line in lines] == ["place", "cancel"]
    assert all(json.loads(line)["owner"] == "local" for line in lines)
    assert TOKEN not in "\n".join(lines)


def test_router_cannot_smuggle_arbitrary_commands(bridge_env) -> None:
    bridge_env.config["live"] = True
    client = make_client(bridge_env)
    smuggled = client.post(
        "/api/securities/live/orders",
        json=order(confirmed=True, command="cancel all"),
    )
    assert smuggled.status_code == 422
    assert (
        client.post(
            "/api/securities/live/orders", json=order(confirmed=True, price="zxjg 100 -notip")
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/securities/live/orders", json=order(confirmed=True, qty=100.0)
        ).status_code
        == 422
    )
    assert bridge_env.xd.calls == []


def test_router_reports_an_absent_bridge_instead_of_failing(tmp_path: Path) -> None:
    client = ThsBridgeClient(tmp_path / "missing.json")
    app = FastAPI()
    app.include_router(create_securities_live_router(client, audit_path=tmp_path / "audit.jsonl"))
    http = TestClient(app)
    status = http.get("/api/securities/live/status").json()
    assert status == {
        "connected": False,
        "live_trading": False,
        "reason": status["reason"],
    }
    assert "echo_ths_bridge" in status["reason"]
    assert http.get("/api/securities/live/account").status_code == 503
    refused = http.post("/api/securities/live/orders", json=order(confirmed=True))
    assert refused.status_code == 503
    lines = (tmp_path / "audit.jsonl").read_text("utf-8").splitlines()
    assert json.loads(lines[0])["response"] == {"ok": False, "unavailable": True}


def test_bridge_client_refuses_operations_outside_the_whitelist(tmp_path: Path) -> None:
    with pytest.raises(ValueError):
        ThsBridgeClient(tmp_path / "x.json").request("xd.cmd")
