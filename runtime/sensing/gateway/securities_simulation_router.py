"""Echo securities workbench local simulation API and its background quote clock."""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from runtime.platform.process.paths import app_paths
from runtime.platform.securities import market
from runtime.platform.securities.conditions import (
    TICK_SECONDS,
    ConditionConflict,
    SimulationConditions,
)
from runtime.safety.auth.principal import resolve_principal


class ConditionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    request_id: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:\-]+$")
    code: str = Field(pattern=r"^[0-9]{6}$")
    side: Literal["buy", "sell"]
    qty: int = Field(gt=0, le=2_147_483_647, multiple_of=market.LOT)
    comparison: Literal["gte", "lte"]
    trigger_price: float = Field(gt=0, allow_inf_nan=False)


def create_securities_simulation_router(
    database: Path | None = None,
    *,
    identity_store: Any = None,
    require_auth: bool = False,
    jwt_secret: str | None = None,
    jwt_issuer: str | None = None,
    jwt_audience: str | None = None,
) -> APIRouter:
    store = SimulationConditions(database or app_paths().data_dir / "securities" / "simulation.db")
    worker: asyncio.Task[None] | None = None

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        nonlocal worker
        stop = asyncio.Event()

        async def run() -> None:
            while not stop.is_set():
                try:
                    await asyncio.to_thread(store.tick)
                except Exception:
                    logging.getLogger(__name__).exception("Could not evaluate simulated conditions")
                with suppress(TimeoutError):
                    await asyncio.wait_for(stop.wait(), timeout=TICK_SECONDS)

        worker = asyncio.create_task(run())
        try:
            yield
        finally:
            stop.set()
            await worker
            worker = None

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

    router = APIRouter(prefix="/api/securities/simulation", tags=["securities"], lifespan=lifespan)

    @router.get("/status")
    def status(_owner: str = Depends(owner)) -> dict[str, Any]:
        return {
            "mode": "local_simulation",
            "quote_source": "synthetic",
            "live_trading": False,
            "market_open": market.is_trading_time(),
            "running": worker is not None and not worker.done(),
        }

    @router.get("/conditions")
    def list_conditions(
        account: str = Depends(owner), limit: int = Query(200, ge=1, le=500)
    ) -> dict[str, Any]:
        return {"conditions": store.list(account, limit)}

    @router.post("/conditions")
    def create_condition(
        payload: ConditionRequest, account: str = Depends(owner)
    ) -> dict[str, Any]:
        try:
            condition = store.create(account, payload.model_dump())
        except ConditionConflict as exc:
            raise HTTPException(409, str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        return {"ok": True, "condition": condition}

    @router.get("/conditions/{condition_id}")
    def get_condition(condition_id: str, account: str = Depends(owner)) -> dict[str, Any]:
        try:
            return {"condition": store.get(account, condition_id)}
        except KeyError as exc:
            raise HTTPException(404, exc.args[0]) from exc

    @router.post("/conditions/{condition_id}/cancel")
    def cancel_condition(condition_id: str, account: str = Depends(owner)) -> dict[str, Any]:
        try:
            return {"ok": True, "condition": store.cancel(account, condition_id)}
        except KeyError as exc:
            raise HTTPException(404, exc.args[0]) from exc
        except ConditionConflict as exc:
            raise HTTPException(409, str(exc)) from exc

    return router
