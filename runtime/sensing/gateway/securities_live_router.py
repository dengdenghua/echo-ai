"""Echo securities workbench live-order API.

A deliberately thin, guarded client of the ``echo_ths_bridge`` script that runs
inside the Tonghuashun trading terminal. The bridge is the only component that
talks to ``xd.cmd()``; this router can only send the five whitelisted bridge
operations, never a raw command string. The bridge token stays in this process
and is never returned to a caller.
"""

from __future__ import annotations

import json
import re
import socket
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from runtime.platform.process.paths import app_paths
from runtime.safety.auth.principal import resolve_principal

BRIDGE_HOST = "127.0.0.1"
OPS = ("ping", "account", "orders", "place", "cancel")
PRICE_PATTERN = r"^(?:zxjg|ztjg|dtjg|(?:mrj|mcj|dsj)[1-5]|[0-9]{1,5}(?:\.[0-9]{1,3})?)$"


class BridgeUnavailable(Exception):
    """The terminal bridge is not running or did not answer."""


class ThsBridgeClient:
    """One request per connection: ``{"token", "op", ...}`` in, one JSON line out."""

    def __init__(self, config_path: Path | None = None, *, timeout: float = 20.0) -> None:
        self.config_path = config_path or (Path.home() / ".echo-ths-bridge" / "config.json")
        self.timeout = timeout

    def _endpoint(self) -> tuple[int, str]:
        try:
            config = json.loads(self.config_path.read_text("utf-8"))
        except (OSError, ValueError) as exc:
            raise BridgeUnavailable(
                "未找到终端桥配置（~/.echo-ths-bridge/config.json）。"
                "请先在同花顺委托的策略界面启动 echo_ths_bridge。"
            ) from exc
        port, token = config.get("port"), config.get("token")
        if (
            not isinstance(port, int)
            or not 0 < port < 65536
            or not isinstance(token, str)
            or len(token) < 32
        ):
            raise BridgeUnavailable("终端桥配置不完整。")
        return port, token

    def request(self, op: str, **fields: Any) -> dict[str, Any]:
        if op not in OPS:
            raise ValueError("bridge operation is not whitelisted")
        port, token = self._endpoint()
        payload = json.dumps({"token": token, "op": op, **fields}, ensure_ascii=False)
        try:
            with socket.create_connection((BRIDGE_HOST, port), timeout=self.timeout) as sock:
                sock.settimeout(self.timeout)
                sock.sendall((payload + "\n").encode("utf-8"))
                data = b""
                while not data.endswith(b"\n"):
                    chunk = sock.recv(65536)
                    if not chunk:
                        break
                    data += chunk
        except OSError as exc:
            raise BridgeUnavailable(
                "同花顺委托终端内的桥没有响应。请确认同花顺委托已登录，"
                "并且 echo_ths_bridge 策略正在运行。"
            ) from exc
        try:
            reply = json.loads(data.decode("utf-8"))
        except ValueError as exc:
            raise BridgeUnavailable("终端桥返回了无法解析的内容。") from exc
        if not isinstance(reply, dict):
            raise BridgeUnavailable("终端桥返回了意外的数据结构。")
        return reply


class PlaceOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    request_id: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:\-]+$")
    code: str = Field(pattern=r"^[0-9]{6}$")
    side: Literal["buy", "sell"]
    price: str = Field(pattern=PRICE_PATTERN)
    qty: int = Field(gt=0, le=2_147_483_647, multiple_of=100)
    confirmed: Literal[True]


class CancelOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    request_id: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:\-]+$")
    htbh: str = Field(min_length=1, max_length=24, pattern=r"^[0-9A-Za-z]+$")
    confirmed: Literal[True]


def _safe_text(value: Any, limit: int = 200) -> str:
    text = value if isinstance(value, str) else str(value)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit]


def create_securities_live_router(
    client: ThsBridgeClient | None = None,
    *,
    audit_path: Path | None = None,
    identity_store: Any = None,
    require_auth: bool = False,
    jwt_secret: str | None = None,
    jwt_issuer: str | None = None,
    jwt_audience: str | None = None,
) -> APIRouter:
    bridge = client or ThsBridgeClient()
    audit_file = audit_path or app_paths().data_dir / "securities" / "live_audit.jsonl"

    def owner(request: Request) -> str:
        principal = resolve_principal(
            request,
            identity_store,
            require_auth,
            jwt_secret=jwt_secret,
            jwt_issuer=jwt_issuer,
            jwt_audience=jwt_audience,
        )
        if principal is None:
            return "local"
        return json.dumps([principal.tenant_id, principal.actor_id], ensure_ascii=False)

    def audit(account: str, op: str, request: dict[str, Any], response: dict[str, Any]) -> None:
        record = {
            "ts": datetime.now(UTC).isoformat(),
            "owner": account,
            "op": op,
            "request": request,
            "response": response,
        }
        audit_file.parent.mkdir(parents=True, exist_ok=True)
        with audit_file.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False, default=str) + "\n")

    def call(account: str, op: str, request: dict[str, Any]) -> dict[str, Any]:
        try:
            response = bridge.request(op, **request)
        except BridgeUnavailable as exc:
            if op in ("place", "cancel"):
                audit(account, op, request, {"ok": False, "unavailable": True})
            raise HTTPException(503, _safe_text(exc)) from exc
        if op in ("place", "cancel"):
            audit(account, op, request, response)
        return response

    router = APIRouter(prefix="/api/securities/live", tags=["securities"])

    @router.get("/status")
    def status(_owner: str = Depends(owner)) -> dict[str, Any]:
        try:
            pong = bridge.request("ping")
        except BridgeUnavailable as exc:
            return {"connected": False, "live_trading": False, "reason": _safe_text(exc)}
        return {
            "connected": True,
            "live_trading": pong.get("mode") == "live",
            "auto_confirm": bool(pong.get("auto_confirm")),
            "bridge": pong,
        }

    @router.get("/account")
    def account(account: str = Depends(owner)) -> dict[str, Any]:
        return call(account, "account", {})

    @router.get("/orders")
    def orders(account: str = Depends(owner)) -> dict[str, Any]:
        return call(account, "orders", {})

    @router.post("/orders")
    def place(payload: PlaceOrderRequest, account: str = Depends(owner)) -> dict[str, Any]:
        return call(account, "place", payload.model_dump())

    @router.post("/orders/cancel")
    def cancel(payload: CancelOrderRequest, account: str = Depends(owner)) -> dict[str, Any]:
        return call(account, "cancel", payload.model_dump())

    return router
