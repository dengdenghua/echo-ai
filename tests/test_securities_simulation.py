from __future__ import annotations

import json
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from runtime.platform.securities import market
from runtime.platform.securities.conditions import (
    ConditionConflict,
    SimulationConditions,
)
from runtime.safety.auth import Identity, IdentityStore
from runtime.sensing.gateway import securities_simulation_router
from runtime.sensing.gateway.securities_simulation_router import create_securities_simulation_router

BASE = "/api/securities/simulation"
MONDAY = datetime(2026, 11, 30, 10)
REQUEST = dict(
    request_id="test-1", code="000001", side="buy", qty=100, comparison="lte", trigger_price=20
)


def test_background_clock_resumes_pending_conditions_without_a_workbench(
    tmp_path: Path, monkeypatch
) -> None:
    db = tmp_path / "simulation.db"
    store = SimulationConditions(db)
    condition = store.create("local", REQUEST)
    processed = threading.Event()
    original = SimulationConditions.tick

    def watch(store_instance):
        original(store_instance, MONDAY)
        if store_instance.get("local", condition["id"])["status"] == "filled":
            processed.set()

    monkeypatch.setattr(SimulationConditions, "tick", watch)
    monkeypatch.setattr(securities_simulation_router, "TICK_SECONDS", 0.05)
    app = FastAPI()
    app.include_router(create_securities_simulation_router(db))
    with TestClient(app):
        # No open UI and no requests to advance time. Startup resumes the saved condition.
        assert processed.wait(2)
    receipt = SimulationConditions(db).get("local", condition["id"])
    assert receipt["status"] == "filled" and receipt["order_id"]


def test_conditions_api_replay_cancel_and_account_isolation(tmp_path: Path, monkeypatch) -> None:
    identities = IdentityStore()
    for name in ("alice", "bob"):
        identities.add(Identity(actor_id=name), api_key_plaintext=f"test-{name}")
    monkeypatch.setattr(market, "_now", lambda: MONDAY.replace(hour=20))
    app = FastAPI()
    app.include_router(
        create_securities_simulation_router(
            tmp_path / "db.sqlite",
            identity_store=identities,
            require_auth=True,
        )
    )
    with TestClient(app) as client:
        assert client.get(f"{BASE}/status").status_code == 401
        client.headers["Authorization"] = "Bearer test-alice"
        assert client.get(f"{BASE}/status").json() == {
            "mode": "local_simulation",
            "quote_source": "synthetic",
            "live_trading": False,
            "market_open": False,
            "running": True,
        }
        new = client.post(f"{BASE}/conditions", json=REQUEST).json()["condition"]
        assert new["status"] == "pending"
        path = f"{BASE}/conditions/{new['id']}"
        assert client.get(path).json()["condition"] == new
        assert client.post(f"{BASE}/conditions", json=REQUEST).json()["condition"] == new
        assert client.post(f"{BASE}/conditions", json=REQUEST | {"qty": 200}).status_code == 409
        for invalid in (
            {"code": "999999"},
            {"side": "discard"},
            {"qty": 5},
            {"request_id": "X Y"},
            {"live": True},
        ):
            assert client.post(f"{BASE}/conditions", json=REQUEST | invalid).status_code == 422
        client.headers["Authorization"] = "Bearer test-bob"
        assert client.get(f"{BASE}/conditions").json() == {"conditions": []}
        assert client.get(path).status_code == client.post(f"{path}/cancel").status_code == 404
        assert client.post(f"{BASE}/conditions", json=REQUEST).status_code == 200
        client.headers["Authorization"] = "Bearer test-alice"
        cancelled = client.post(f"{path}/cancel").json()["condition"]
        assert cancelled["status"] == "cancelled"
        assert client.post(f"{path}/cancel").json()["condition"] == cancelled
        assert client.post(f"{BASE}/conditions", json=REQUEST).json()["condition"] == cancelled
        assert client.get(f"{BASE}/conditions").json() == {"conditions": [cancelled]}


def test_restart_and_atomic_matching(tmp_path: Path, monkeypatch) -> None:
    db = tmp_path / "db.sqlite"
    store = SimulationConditions(db)
    with ThreadPoolExecutor(4) as pool:
        replay = list(pool.map(lambda _: store.create("alice", REQUEST), range(4)))
    assert all(result == replay[0] for result in replay)
    buy = replay[0]["id"]
    sell_fields = REQUEST | {
        "request_id": "sell",
        "side": "sell",
        "comparison": "gte",
        "trigger_price": 1,
    }
    locked_sell = store.create("alice", sell_fields)["id"]
    low = store.create("alice", REQUEST | {"request_id": "low", "trigger_price": 0.01})["id"]
    high = store.create("alice", sell_fields | {"request_id": "high", "trigger_price": 5000})["id"]
    cancelled = store.create("alice", REQUEST | {"request_id": "cancelled"})["id"]
    store.cancel("alice", cancelled)
    store.tick(MONDAY.replace(hour=22))
    assert store.get("alice", buy)["status"] == "pending"
    # A failed second match must roll back the first fill and its cash movement.
    original = market.PaperTradingEngine.match_order

    def fail_sell(engine, code, side, *args):
        if side == "sell":
            raise RuntimeError("simulated interrupted commit")
        return original(engine, code, side, *args)

    with monkeypatch.context() as ctx:
        ctx.setattr(market.PaperTradingEngine, "match_order", fail_sell)
        with pytest.raises(RuntimeError, match="interrupted commit"):
            store.tick(MONDAY)
        assert store.get("alice", buy)["status"] == "pending"
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda _: SimulationConditions(db).tick(MONDAY), range(5)))
    fill = store.get("alice", buy)
    assert fill["status"] == "filled" and fill["order_id"]
    assert fill["fill_price"] == fill["observed_price"] > 0
    assert store.get("alice", locked_sell)["status"] == "rejected"
    assert "T+1" in store.get("alice", locked_sell)["message"]
    assert store.get("alice", cancelled)["status"] == "cancelled"
    assert all(store.get("alice", key)["status"] == "pending" for key in (low, high))
    with pytest.raises(ConditionConflict):
        store.cancel("alice", buy)
    tomorrow = SimulationConditions(db)
    sell = tomorrow.create("alice", sell_fields | {"request_id": "tomorrow"})["id"]
    tomorrow.tick(MONDAY + timedelta(days=1))
    assert tomorrow.get("alice", sell)["status"] == "filled"
    assert tomorrow.create("alice", REQUEST) == fill
    with sqlite3.connect(db) as conn:
        account = json.loads(
            conn.execute("SELECT state FROM accounts WHERE owner='alice'").fetchone()[0]
        )
        assert account["positions"] == {}
        assert len(account["orders"]) == 2
