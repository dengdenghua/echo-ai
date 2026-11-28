"""Watchlists and the shared Echo paper market for the optional trading plugin."""

from __future__ import annotations

import json
import logging
import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from runtime.platform.securities.market import (
    COMMISSION_MIN as COMMISSION_MIN,
)
from runtime.platform.securities.market import (
    COMMISSION_RATE as COMMISSION_RATE,
)
from runtime.platform.securities.market import (
    DEFAULT_UNIVERSE,
    PaperTradingEngine,
    _session_label,
    is_trading_time,
)
from runtime.platform.securities.market import (
    LOT as LOT,
)
from runtime.platform.securities.market import (
    PRICE_LIMIT as PRICE_LIMIT,
)
from runtime.platform.securities.market import (
    STAMP_TAX as STAMP_TAX,
)
from runtime.platform.securities.market import (
    Order as Order,
)
from runtime.platform.securities.market import (
    PaperTradingState as PaperTradingState,
)
from runtime.platform.securities.market import (
    Position as Position,
)
from runtime.platform.securities.market import (
    _build_engine as _build_engine,
)

_logger = logging.getLogger(__name__)


# ── 自选股分组 ──────────────────────────────────────────


@dataclass
class WatchGroup:
    """一个自选股分组。"""

    id: str
    name: str
    codes: list[str] = field(default_factory=list)


DEFAULT_GROUP_ID = "default"
DEFAULT_GROUP_NAME = "默认自选"
MAX_GROUPS = 20
MAX_CODES_PER_GROUP = 200


def _new_id() -> str:
    import uuid

    return uuid.uuid4().hex[:8]


class WatchlistStore:
    """自选股分组存储,持久化到 ``<data_dir>/watchlists.json``。

    与模拟账户 ``state.json`` 独立:重置账户不清空自选偏好。
    线程安全;任何读文件失败都回退到「默认自选」空组,保证插件可用。
    """

    def __init__(self, data_dir: str = "~/.echo/data/paper_trading") -> None:
        self.data_dir = Path(data_dir).expanduser()
        self._lock = threading.RLock()
        self.groups: list[WatchGroup] = []
        self._load()

    # ── 持久化 ──────────────────────────────────────────

    @property
    def file(self) -> Path:
        return self.data_dir / "watchlists.json"

    def _load(self) -> None:
        try:
            if self.file.exists():
                raw = json.loads(self.file.read_text(encoding="utf-8"))
                groups = raw.get("groups") or []
                self.groups = [
                    WatchGroup(
                        id=str(g.get("id") or _new_id()),
                        name=str(g.get("name") or "分组"),
                        codes=[str(c) for c in (g.get("codes") or [])],
                    )
                    for g in groups
                ]
        except Exception as exc:  # noqa: BLE001 — 文件坏了就重置
            _logger.warning("paper_trading: 自选文件读取失败,重置: %s", exc)
            self.groups = []
        if not self.groups:
            self.groups = [WatchGroup(id=DEFAULT_GROUP_ID, name=DEFAULT_GROUP_NAME)]
            self.save()

    def save(self) -> None:
        try:
            self.data_dir.mkdir(parents=True, exist_ok=True)
            payload = {
                "groups": [
                    {"id": g.id, "name": g.name, "codes": list(g.codes)} for g in self.groups
                ]
            }
            tmp = self.file.with_suffix(".tmp")
            tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(self.file)
        except Exception as exc:  # noqa: BLE001 — 持久化失败不致命
            _logger.warning("paper_trading: 自选保存失败: %s", exc)

    # ── 查询 ────────────────────────────────────────────

    def _find(self, group_id: str) -> WatchGroup | None:
        return next((g for g in self.groups if g.id == group_id), None)

    def list(self) -> list[dict[str, Any]]:
        with self._lock:
            return [{"id": g.id, "name": g.name, "codes": list(g.codes)} for g in self.groups]

    def default_group(self) -> WatchGroup:
        with self._lock:
            return self._find(DEFAULT_GROUP_ID) or self.groups[0]

    def has_code(self, code: str) -> bool:
        with self._lock:
            return any(code in g.codes for g in self.groups)

    # ── 分组增删改 ──────────────────────────────────────

    def create_group(self, name: str) -> dict[str, Any]:
        name = (name or "").strip() or "新分组"
        with self._lock:
            if len(self.groups) >= MAX_GROUPS:
                return {"ok": False, "message": f"最多 {MAX_GROUPS} 个分组"}
            g = WatchGroup(id=_new_id(), name=name[:20])
            self.groups.append(g)
            self.save()
            return {"ok": True, "group": {"id": g.id, "name": g.name, "codes": []}}

    def rename_group(self, group_id: str, name: str) -> dict[str, Any]:
        name = (name or "").strip()
        with self._lock:
            g = self._find(group_id)
            if g is None:
                return {"ok": False, "message": "分组不存在"}
            if not name:
                return {"ok": False, "message": "分组名不能为空"}
            g.name = name[:20]
            self.save()
            return {"ok": True, "group": {"id": g.id, "name": g.name, "codes": list(g.codes)}}

    def delete_group(self, group_id: str) -> dict[str, Any]:
        with self._lock:
            g = self._find(group_id)
            if g is None:
                return {"ok": False, "message": "分组不存在"}
            self.groups.remove(g)
            if not self.groups:
                self.groups.append(WatchGroup(id=DEFAULT_GROUP_ID, name=DEFAULT_GROUP_NAME))
            self.save()
            return {"ok": True, "message": "已删除分组"}

    # ── 股票增删 ────────────────────────────────────────

    def add_stock(self, group_id: str, code: str) -> dict[str, Any]:
        code = (code or "").strip()
        with self._lock:
            g = self._find(group_id)
            if g is None:
                # 目标分组不存在时自动加入默认组
                g = self.default_group()
            if code not in g.codes:
                if len(g.codes) >= MAX_CODES_PER_GROUP:
                    return {"ok": False, "message": f"单组最多 {MAX_CODES_PER_GROUP} 只"}
                g.codes.append(code)
                self.save()
            return {
                "ok": True,
                "group_id": g.id,
                "code": code,
                "in_watchlist": True,
            }

    def remove_stock(self, group_id: str, code: str) -> dict[str, Any]:
        code = (code or "").strip()
        with self._lock:
            g = self._find(group_id)
            if g is None:
                return {"ok": False, "message": "分组不存在"}
            if code in g.codes:
                g.codes.remove(code)
                self.save()
            return {"ok": True, "group_id": g.id, "code": code, "in_watchlist": False}


__all__ = [
    "PaperTradingEngine",
    "DEFAULT_UNIVERSE",
    "is_trading_time",
    "_session_label",
    "WatchlistStore",
    "WatchGroup",
]
