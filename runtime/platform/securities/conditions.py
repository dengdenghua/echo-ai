"""Persistent, principal-scoped conditional orders for the local securities simulator."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

from runtime.platform.io import sqlite_schema

from . import market

_MIGRATIONS = (
    sqlite_schema.Migration(
        1,
        """
        CREATE TABLE IF NOT EXISTS conditions (
            owner TEXT NOT NULL, id TEXT PRIMARY KEY, request_id TEXT NOT NULL,
            code TEXT NOT NULL, side TEXT NOT NULL, qty INTEGER NOT NULL,
            comparison TEXT NOT NULL, trigger_price REAL NOT NULL, status TEXT NOT NULL,
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL, observed_price REAL,
            order_id TEXT, fill_price REAL, message TEXT NOT NULL DEFAULT '',
            UNIQUE(owner, request_id)
        );
        CREATE INDEX IF NOT EXISTS pending_conditions ON conditions(owner)
            WHERE status='pending';
        CREATE TABLE IF NOT EXISTS accounts (
            owner TEXT PRIMARY KEY, last_tick INTEGER NOT NULL, state TEXT NOT NULL
        );
        """,
    ),
)

TICK_SECONDS = 3
SYMBOLS = frozenset(row[0] for row in market.DEFAULT_UNIVERSE)
_PUBLIC_FIELDS = (
    "id",
    "request_id",
    "code",
    "side",
    "qty",
    "comparison",
    "trigger_price",
    "status",
    "created_at",
    "updated_at",
    "observed_price",
    "order_id",
    "fill_price",
    "message",
)


class ConditionConflict(ValueError):
    """An existing conditional order conflicts with this transition or request."""


class SimulationConditions:
    def __init__(self, database: Path) -> None:
        self.database = database

    @contextmanager
    def _connection(self, *, write: bool = False) -> Iterator[sqlite3.Connection]:
        self.database.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.database, timeout=10)) as db, db:
            db.row_factory = sqlite3.Row
            sqlite_schema.migrate(db, _MIGRATIONS, name="securities_conditions")
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db

    @staticmethod
    def _result(row: sqlite3.Row | None) -> dict[str, Any]:
        if row is None:
            raise KeyError("找不到此模拟条件委托")
        return {key: row[key] for key in _PUBLIC_FIELDS}

    def create(self, owner: str, fields: dict[str, Any]) -> dict[str, Any]:
        if fields["code"] not in SYMBOLS:
            raise ValueError("该股票不在本地模拟股票池")
        with self._connection(write=True) as db:
            prior = db.execute(
                "SELECT * FROM conditions WHERE owner=? AND request_id=?",
                (owner, fields["request_id"]),
            ).fetchone()
            if prior is not None:
                if any(prior[key] != value for key, value in fields.items()):
                    raise ConditionConflict("相同请求编号已用于其他模拟条件委托")
                return self._result(prior)
            condition_id = uuid4().hex
            now = market._now().isoformat()
            row = db.execute(
                """INSERT INTO conditions (owner,id,request_id,code,side,qty,comparison,
                       trigger_price,status,created_at,updated_at)
                   VALUES (:owner,:id,:request_id,:code,:side,:qty,:comparison,
                       :trigger_price,'pending',:now,:now) RETURNING *""",
                dict(fields, owner=owner, id=condition_id, now=now),
            ).fetchone()
            return self._result(row)

    def list(self, owner: str, limit: int = 200) -> list[dict[str, Any]]:
        with self._connection() as db:
            return [
                self._result(row)
                for row in db.execute(
                    "SELECT * FROM conditions WHERE owner=? ORDER BY rowid DESC LIMIT ?",
                    (owner, limit),
                )
            ]

    def get(self, owner: str, condition_id: str) -> dict[str, Any]:
        with self._connection() as db:
            return self._result(
                db.execute(
                    "SELECT * FROM conditions WHERE owner=? AND id=?", (owner, condition_id)
                ).fetchone()
            )

    def cancel(self, owner: str, condition_id: str) -> dict[str, Any]:
        with self._connection(write=True) as db:
            row = self._result(
                db.execute(
                    "SELECT * FROM conditions WHERE owner=? AND id=?", (owner, condition_id)
                ).fetchone()
            )
            if row["status"] == "cancelled":
                return row
            if row["status"] != "pending":
                raise ConditionConflict("此模拟条件委托已经触发")
            return self._result(
                db.execute(
                    """UPDATE conditions SET status='cancelled',updated_at=?
                   WHERE owner=? AND id=? RETURNING *""",
                    (market._now().isoformat(), owner, condition_id),
                ).fetchone()
            )

    def tick(self, now: datetime | None = None) -> None:
        """Settle each due account in its own transaction, even with overlapping workers."""
        now = now or market._now()
        if not market.is_trading_time(now) or not self.database.is_file():
            return
        with self._connection() as db:
            owners = [
                row[0]
                for row in db.execute(
                    "SELECT DISTINCT owner FROM conditions WHERE status='pending'"
                )
            ]
        for owner in owners:
            self._tick_account(owner, now)

    def _tick_account(self, owner: str, now: datetime) -> None:
        slot = int(now.timestamp()) // TICK_SECONDS
        with self._connection(write=True) as db:
            account = db.execute("SELECT * FROM accounts WHERE owner=?", (owner,)).fetchone()
            if account and account["last_tick"] >= slot:
                return
            pending = db.execute(
                "SELECT * FROM conditions WHERE owner=? AND status='pending' ORDER BY rowid",
                (owner,),
            ).fetchall()
            if not pending:
                return
            engine = market.PaperTradingEngine()
            if account:
                saved = json.loads(account["state"])
                saved["positions"] = {
                    k: market.Position(**p) for k, p in saved["positions"].items()
                }
                saved["orders"] = [market.Order(**order) for order in saved["orders"]]
                engine.state = market.PaperTradingState(**saved)
            engine.advance_quotes(now)
            for row in pending:
                quote = engine.quote(row["code"])
                if quote is None:
                    continue
                observed = quote["price"]
                if row["comparison"] == "gte" and observed < row["trigger_price"]:
                    continue
                if row["comparison"] == "lte" and observed > row["trigger_price"]:
                    continue
                result = engine.match_order(
                    row["code"], row["side"], "market", None, row["qty"], quote, now
                )
                order = result.get("order", {})
                db.execute(
                    """UPDATE conditions SET status=?,updated_at=?,observed_price=?,
                       order_id=?,fill_price=?,message=? WHERE id=? AND owner=?""",
                    (
                        "filled" if result["ok"] else "rejected",
                        now.isoformat(),
                        observed,
                        order.get("id"),
                        order.get("price"),
                        result.get("message", ""),
                        row["id"],
                        owner,
                    ),
                )
            db.execute(
                """INSERT INTO accounts(owner,last_tick,state) VALUES (?,?,?)
                   ON CONFLICT(owner) DO UPDATE SET last_tick=excluded.last_tick,state=excluded.state""",
                (owner, slot, json.dumps(asdict(engine.state), ensure_ascii=False)),
            )
