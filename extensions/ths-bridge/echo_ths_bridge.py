"""Echo <-> 同花顺委托 实盘桥。

运行位置：同花顺委托终端内嵌的 CPython 3.5 宿主（transaction/RES/python/python35.dll），
作为「我的策略」里的一个常驻脚本被加载。脚本内可以直接调用 ``xd.cmd()`` 发委托。

职责只有一个：把 Echo 后端发来的**结构化**指令，在风控校验之后翻译成 ``xd.cmd()``。
本文件刻意保持 CPython 3.5 兼容：不用 f-string、不用变量标注、不用 dataclass。

安全设计（全部写死在桥里，Echo 侧无法绕过）：
  - 只监听 127.0.0.1，每个请求都带 token（hmac.compare_digest 比对）
  - 只接受 5 个操作：ping / account / orders / place / cancel
  - place 只会生成 ``<side> <code> <price> <qty>``，cancel 只会生成 ``cancel -h <htbh>``
    永远不会生成 ``cancel all``、``-account all``
  - 默认 ``live=false``：指令被完整校验并返回将要执行的命令，但**不会**调用 xd.cmd()
  - 默认 ``auto_confirm=false``：不带 ``-notip``，终端会对每笔委托弹确认框
  - 风控：单笔股数/金额上限、日内笔数上限、日内亏损熔断、下单冷却、
    涨停不买 / 跌停不卖、卖出不超过可用持仓、request_id 幂等

配置文件：~/.echo-ths-bridge/config.json（首次运行自动生成，token 随机）
日志文件：  ~/.echo-ths-bridge/bridge.log（不记录 token）
"""
# ruff: noqa: UP032
# UP032 (f-string) is deliberately suppressed: this file runs inside the
# Tonghuashun trading terminal's embedded CPython 3.5, which predates f-strings.

import contextlib
import datetime
import hashlib
import hmac
import json
import os
import re
import socket
import sys
import threading
import time
import traceback

try:
    from ths_api import *  # noqa: F401,F403  终端宿主注入 xd / hq / context
    _HAS_THS_API = True
except ImportError:  # 脱离终端单独运行（自测 / 桩测试）
    xd = None
    _HAS_THS_API = False

CONFIG_DIR = os.path.join(os.path.expanduser("~"), ".echo-ths-bridge")
CONFIG_PATH = os.path.join(CONFIG_DIR, "config.json")
LOG_PATH = os.path.join(CONFIG_DIR, "bridge.log")

PROTOCOL_VERSION = 1

DEFAULTS = {
    "port": 48621,
    "token": "",
    "live": False,            # false = 干跑（只校验不下单）；改 true 才真正调用 xd.cmd()
    "auto_confirm": False,    # false = 不加 -notip，终端每笔弹确认框
    "max_qty_per_order": 1000,
    "max_amount_per_order": 20000,
    "max_orders_per_day": 20,
    "max_daily_loss": 5000,
    "cooldown_seconds": 5,
    "market_hours_only": True,
    "allow_limit_price": False,   # false = 涨停价不买、跌停价不卖
    "exec_timeout_seconds": 15,
}

PRICE_ALIASES = ["zxjg", "ztjg", "dtjg"]
for _i in range(1, 6):
    PRICE_ALIASES.extend(["mrj{}".format(_i), "mcj{}".format(_i), "dsj{}".format(_i)])
PRICE_ALIASES = tuple(PRICE_ALIASES)

OPS = ("ping", "account", "orders", "place", "cancel")

_CODE_RE = re.compile(r"^[0-9]{6}$")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._:\-]{1,128}$")
_HTBH_RE = re.compile(r"^[0-9A-Za-z]{1,24}$")
_PRICE_RE = re.compile(r"^[0-9]{1,5}(\.[0-9]{1,3})?$")

# 策略界面可能会读取这两个字典来渲染参数，给空值即可。
dict_params = {}
dict_descs = {}


def _now():
    return datetime.datetime.now()


def _fmt_price(price):
    text = "{:.3f}".format(float(price))
    text = text.rstrip("0")
    if text.endswith("."):
        text += "00"
    parts = text.split(".")
    if len(parts) == 1:
        text += ".00"
    elif len(parts[1]) == 1:
        text += "0"
    return text


def _to_number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def in_market_hours(now=None):
    now = now or _now()
    if now.weekday() >= 5:
        return False
    hm = now.hour * 100 + now.minute
    return 930 <= hm <= 1130 or 1300 <= hm <= 1500


def load_config(path=None):
    path = path or CONFIG_PATH
    config = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8") as handle:
            stored = json.load(handle)
        if isinstance(stored, dict):
            config.update(stored)
    except (OSError, ValueError):
        pass
    if not isinstance(config.get("token"), str) or len(config["token"]) < 32:
        config["token"] = hashlib.sha256(os.urandom(32)).hexdigest()[:48]
        save_config(config, path)
    return config


def save_config(config, path=None):
    path = path or CONFIG_PATH
    directory = os.path.dirname(path)
    if directory and not os.path.isdir(directory):
        os.makedirs(directory)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(config, handle, ensure_ascii=False, indent=2, sort_keys=True)
    if os.path.exists(path):
        os.remove(path)
    os.rename(tmp, path)


def _log(message):
    try:
        if not os.path.isdir(CONFIG_DIR):
            os.makedirs(CONFIG_DIR)
        with open(LOG_PATH, "a", encoding="utf-8") as handle:
            handle.write("{} {}\n".format(_now().isoformat(), message))
    except OSError:
        pass


def _jsonable(value):
    """终端里的持仓/资金表可能带 numpy / Decimal，统一转成可 JSON 的值。"""
    return json.loads(json.dumps(value, default=str))


class Guard:
    """纯逻辑风控，不依赖终端，可以在任何 Python 版本下单测。"""

    def __init__(self, config, clock=None):
        self.config = config
        self.clock = clock or _now
        self.day = None
        self.orders_today = 0
        self.last_order_at = None
        self.seen = {}            # request_id -> response
        self.day_start_zzc = None

    def rollover(self):
        today = self.clock().strftime("%Y-%m-%d")
        if today != self.day:
            self.day = today
            self.orders_today = 0
            self.seen = {}
            self.day_start_zzc = None

    def observe_account(self, money):
        self.rollover()
        if self.day_start_zzc is None and isinstance(money, dict):
            zzc = _to_number(money.get("zzc"))
            if zzc is not None:
                self.day_start_zzc = zzc

    def validate_place(self, req, positions=None, money=None):
        """返回 (error, command)。error 为 None 表示通过。"""
        self.rollover()
        cfg = self.config
        request_id = req.get("request_id")
        if not isinstance(request_id, str) or not _REQUEST_ID_RE.match(request_id):
            return "request_id 必须是 1-128 位的英文、数字、._:- 组合", None
        if request_id in self.seen:
            return None, None   # 幂等：由调用方回放缓存结果
        if cfg.get("market_hours_only", True) and not in_market_hours(self.clock()):
            return "当前不在A股交易时段（周一至周五 9:30-11:30、13:00-15:00）", None
        side = req.get("side")
        if side not in ("buy", "sell"):
            return "side 只能是 buy 或 sell", None
        code = req.get("code")
        if not isinstance(code, str) or not _CODE_RE.match(code):
            return "code 必须是六位证券代码", None
        qty = req.get("qty")
        if isinstance(qty, bool) or not isinstance(qty, int):
            return "qty 必须是整数股数", None
        if qty <= 0 or qty % 100 != 0:
            return "qty 必须是 100 股的正整数倍", None
        if qty > int(cfg["max_qty_per_order"]):
            return "单笔 {:d} 股超过上限 {:d} 股".format(qty, int(cfg["max_qty_per_order"])), None
        price = req.get("price")
        numeric = None
        if isinstance(price, str) and price in PRICE_ALIASES:
            if price == "ztjg" and side == "buy" and not cfg.get("allow_limit_price"):
                return "不允许用涨停价买入（追涨停已被风控拦截）", None
            if price == "dtjg" and side == "sell" and not cfg.get("allow_limit_price"):
                return "不允许用跌停价卖出（杀跌停已被风控拦截）", None
            price_text = price
        elif isinstance(price, str) and _PRICE_RE.match(price):
            numeric = float(price)
            if numeric <= 0:
                return "price 必须大于 0", None
            price_text = _fmt_price(numeric)
        else:
            return "price 必须是数字价格，或 zxjg/dsj1~5/mrj1~5/mcj1~5/ztjg/dtjg 之一", None
        if numeric is not None and numeric * qty > float(cfg["max_amount_per_order"]):
            return "单笔金额 {:.2f} 超过上限 {:.2f}".format(numeric * qty, float(cfg["max_amount_per_order"])), None
        if self.orders_today >= int(cfg["max_orders_per_day"]):
            return "今日委托已达 {:d} 笔上限".format(int(cfg["max_orders_per_day"])), None
        if self.last_order_at is not None:
            gap = (self.clock() - self.last_order_at).total_seconds()
            if gap < float(cfg["cooldown_seconds"]):
                return "下单冷却中，还需等待 {:.1f} 秒".format(float(cfg["cooldown_seconds"]) - gap), None
        if side == "sell":
            available = None
            if isinstance(positions, dict) and isinstance(positions.get(code), dict):
                available = _to_number(positions[code].get("gpye"))
            if available is None or available < qty:
                return "卖出数量超过可用持仓（可用 {}）".format("未知" if available is None else "{:.0f}".format(available)), None
        if isinstance(money, dict):
            self.observe_account(money)
            zzc = _to_number(money.get("zzc"))
            if (
                self.day_start_zzc is not None
                and zzc is not None
                and zzc < self.day_start_zzc - float(cfg["max_daily_loss"])
            ):
                return "当日总资产回撤已达 {:.2f} 元熔断线，今日停止下单".format(float(cfg["max_daily_loss"])), None
        command = "{} {} {} {:d}".format(side, code, price_text, qty)
        if cfg.get("auto_confirm"):
            command += " -notip"
        return None, command

    def record(self, request_id, response):
        self.orders_today += 1
        self.last_order_at = self.clock()
        self.seen[request_id] = response

    @staticmethod
    def validate_cancel(req):
        htbh = req.get("htbh")
        if not isinstance(htbh, str) or not _HTBH_RE.match(htbh):
            return "htbh 必须是委托合同编号", None
        if req.get("all") or req.get("side") or req.get("code"):
            return "只支持按合同编号撤单，不支持批量撤单", None
        return None, "cancel -h {}".format(htbh)


class Bridge:
    """TCP 服务：每个请求一行 JSON，带 token；主循环负责真正调用 xd.cmd()。"""

    def __init__(self, config, xd_module=None, clock=None):
        self.config = config
        self.xd = xd_module if xd_module is not None else xd
        self.guard = Guard(config, clock=clock)
        self.clock = clock or _now
        self._server = None
        self._thread = None
        self._queue = []
        self._lock = threading.Lock()
        self._pending = {}      # request_id -> response（等待主循环结果）
        self._events = {}
        self._counter = [0]
        self.started_at = None

    # ---- 生命周期 ----
    def start(self):
        self._server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self._server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self._server.bind(("127.0.0.1", int(self.config["port"])))
        self._server.listen(8)
        self._thread = threading.Thread(target=self._accept_loop)
        self._thread.daemon = True
        self._thread.start()
        self.started_at = self.clock()
        _log("bridge started port={:d} live={} auto_confirm={}".format(
            int(self.config["port"]), bool(self.config.get("live")), bool(self.config.get("auto_confirm"))))

    def stop(self):
        if self._server is not None:
            with contextlib.suppress(OSError):
                self._server.close()
        self._server = None

    def _accept_loop(self):
        while self._server is not None:
            try:
                conn, _addr = self._server.accept()
            except OSError:
                return
            worker = threading.Thread(target=self._serve, args=(conn,))
            worker.daemon = True
            worker.start()

    def _serve(self, conn):
        conn.settimeout(30)
        try:
            stream = conn.makefile("r", encoding="utf-8")
            for line in stream:
                line = line.strip()
                if not line:
                    continue
                response = self.handle_raw(line)
                conn.sendall((json.dumps(response, ensure_ascii=False) + "\n").encode("utf-8"))
        except Exception:  # 单个连接出错不影响服务
            _log("connection error: {}".format(traceback.format_exc().replace("\n", " | ")))
        finally:
            with contextlib.suppress(OSError):
                conn.close()

    def handle_raw(self, line):
        try:
            req = json.loads(line)
        except ValueError:
            return {"ok": False, "error": "请求不是合法 JSON"}
        if not isinstance(req, dict):
            return {"ok": False, "error": "请求必须是 JSON 对象"}
        token = req.get("token")
        expected = self.config.get("token")
        if not isinstance(token, str) or not isinstance(expected, str) or not hmac.compare_digest(token, expected):
            return {"ok": False, "error": "unauthorized"}
        op = req.get("op")
        if op not in OPS:
            return {"ok": False, "error": "不支持的指令：{}".format(str(op)[:40])}
        try:
            return self.handle(op, req)
        except Exception as exc:
            _log("op {} failed: {}".format(op, traceback.format_exc().replace("\n", " | ")))
            return {"ok": False, "error": "终端内执行出错：{}".format(exc)}

    # ---- 指令 ----
    def handle(self, op, req):
        if op == "ping":
            return {
                "ok": True,
                "protocol": PROTOCOL_VERSION,
                "bridge": "echo-ths-bridge",
                "python": sys.version.split()[0],
                "mode": "live" if self.config.get("live") else "dry_run",
                "auto_confirm": bool(self.config.get("auto_confirm")),
                "terminal_api": self.xd is not None,
                "orders_today": self.guard.orders_today,
                "started_at": self.started_at.isoformat() if self.started_at else None,
                "pid": os.getpid(),
            }
        if self.xd is None:
            return {"ok": False, "error": "终端交易接口未加载（xd 不可用），请在同花顺委托的策略界面运行本脚本"}
        if op == "account":
            money = _jsonable(getattr(self.xd, "g_money", {}) or {})
            positions = _jsonable(getattr(self.xd, "g_position", {}) or {})
            self.guard.observe_account(money)
            return {"ok": True, "mode": "live" if self.config.get("live") else "dry_run",
                    "money": money, "positions": positions}
        if op == "orders":
            return {"ok": True,
                    "orders": _jsonable(getattr(self.xd, "g_order", {}) or {}),
                    "ordersum": _jsonable(getattr(self.xd, "g_ordersum", {}) or {})}
        if op == "place":
            return self._place(req)
        if op == "cancel":
            return self._cancel(req)
        return {"ok": False, "error": "unreachable"}

    def _positions(self):
        positions = getattr(self.xd, "g_position", None)
        return positions if isinstance(positions, dict) else {}

    def _money(self):
        money = getattr(self.xd, "g_money", None)
        return money if isinstance(money, dict) else {}

    def _place(self, req):
        request_id = req.get("request_id")
        self.guard.rollover()
        if isinstance(request_id, str) and request_id in self.guard.seen:
            cached = dict(self.guard.seen[request_id])
            cached["duplicate"] = True
            return cached
        error, command = self.guard.validate_place(req, self._positions(), self._money())
        if error:
            return {"ok": False, "error": error, "mode": "live" if self.config.get("live") else "dry_run"}
        result = {
            "ok": True,
            "mode": "live" if self.config.get("live") else "dry_run",
            "executed": False,
            "command": command,
            "request_id": request_id,
        }
        if self.config.get("live"):
            terminal = self._execute(op="xd.cmd", args=(command,))
            result["executed"] = True
            result["terminal"] = terminal
        self.guard.record(request_id, result)
        _log("place executed={} command={}".format(result["executed"], command))
        return result

    def _cancel(self, req):
        error, command = self.guard.validate_cancel(req)
        if error:
            return {"ok": False, "error": error}
        if not self.config.get("live"):
            return {"ok": True, "mode": "dry_run", "executed": False, "command": command}
        terminal = self._execute("xd.cmd", (command,))
        _log("cancel executed=True command={}".format(command))
        return {"ok": True, "mode": "live", "executed": True, "command": command, "terminal": terminal}

    def _execute(self, op, args):
        """把调用交给主循环执行（终端宿主可能要求 xd.cmd 在主线程调用）。"""
        with self._lock:
            self._counter[0] += 1
            ticket = self._counter[0]
            event = threading.Event()
            self._events[ticket] = event
            self._pending[ticket] = None
            self._queue.append((ticket, op, args))
        if not event.wait(float(self.config.get("exec_timeout_seconds", 15))):
            with self._lock:
                self._queue = [item for item in self._queue if item[0] != ticket]
                self._events.pop(ticket, None)
                self._pending.pop(ticket, None)
            return {"ok": False, "error": "终端主循环未在限时内执行指令"}
        with self._lock:
            outcome = self._pending.pop(ticket)
            self._events.pop(ticket, None)
        return outcome

    def drain(self):
        """由 main() 反复调用：在主线程里按顺序执行排队中的 xd.cmd()。"""
        while True:
            with self._lock:
                if not self._queue:
                    return
                ticket, op, args = self._queue.pop(0)
            try:
                outcome = {"ok": True, "ret": _jsonable(self.xd.cmd(*args))}
            except Exception as exc:
                outcome = {"ok": False, "error": str(exc)}
            with self._lock:
                self._pending[ticket] = outcome
                event = self._events.get(ticket)
            if event is not None:
                event.set()


# ----------------------------------------------------------------------------
# 同花顺策略入口
# ----------------------------------------------------------------------------
_bridge = None


def init():
    global _bridge
    config = load_config()
    _bridge = Bridge(config)
    _bridge.start()


def main():
    if _bridge is None:
        init()
    while True:
        _bridge.drain()
        time.sleep(0.2)


if __name__ == "__main__":
    init()
    print("echo-ths-bridge listening on 127.0.0.1:{:d} mode={}".format(
        int(_bridge.config["port"]), "live" if _bridge.config.get("live") else "dry_run"))
    main()
