"use strict";

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SOURCE = "同花顺金融数据 · A股日线（不复权）";
const DAY = 86400000;
const SHANGHAI = 8 * 3600000;
const messages = {
  HT_AUTH_REQUIRED: "请在当前 Echo 账户重新授权同花顺行情。",
  HT_CALLBACK_PORT: "同花顺官方授权需要本机 18765 端口，端口已被占用。",
  HT_ACTOR: "请先登录本机 Echo 账户。",
  HT_UNAVAILABLE: "此桌面未安装可用的同花顺官方行情组件。",
  HT_BUSY: "上一项同花顺行情操作仍在进行。",
  HT_TIMEOUT: "同花顺行情操作超时，请重试。",
  HT_CANCELLED: "已取消本次同花顺操作。",
  HT_SYMBOL: "请输入一只沪、深或北交所 A 股代码。",
  HT_NO_DATA: "同花顺在查询期间未返回该证券的日线。",
  HT_SERVICE: "同花顺行情服务未返回有效结果，请稍后重试。",
};
const failure = code => new Error(code + " " + messages[code]);

function isSecuritiesRoute(raw) {
  try {
    const url = new URL(raw);
    return ["/", "/index.html"].includes(url.pathname) &&
      url.hash.slice(1).split(/[?#]/, 1)[0] === "/workspace/securities";
  } catch { return false; }
}

function cliEntry(packaged, resources) {
  const root = packaged ? path.join(resources, "hithink-finance") :
    path.resolve(__dirname, "../electron-tools/hithink-finance");
  return path.join(root, "node_modules/@hithink-tech/hithink-finance-cli/dist/cli/main.js");
}

function historyRequest(symbol, now) {
  const match = typeof symbol === "string" && /^(sh|sz|bj)(\d{6})$/.exec(symbol);
  if (!match) throw failure("HT_SYMBOL");
  const today = Math.floor((now + SHANGHAI) / DAY) * DAY - SHANGHAI;
  const start = today - 179 * DAY;
  return { start, end: now, args: ["market", "history", "--source", "remote", "--thscode",
    match[2] + "." + match[1].toUpperCase(), "--adjust", "none", "--start-ms", String(start),
    "--end-ms", String(now), "--format", "json"] };
}

function dailyBars(envelope, symbol, range) {
  if (envelope?.ok !== true || envelope.command !== "market.history" ||
      envelope.meta?.source !== "remote" || envelope.meta.adjust !== "none" ||
      !Array.isArray(envelope.data?.item)) throw failure("HT_SERVICE");
  const byDate = new Map();
  const optional = value => Number.isFinite(value) && value >= 0 ? value : null;
  for (const row of envelope.data.item) {
    if (!row || !Number.isSafeInteger(row.date_ms) || row.date_ms < range.start ||
        row.date_ms > range.end) throw failure("HT_SERVICE");
    const { open_price: open, high_price: high, low_price: low, close_price: close } = row;
    if (![open, high, low, close].every(value => Number.isFinite(value) && value > 0) ||
        high < Math.max(open, close, low) || low > Math.min(open, close)) throw failure("HT_SERVICE");
    const time = new Date(row.date_ms + SHANGHAI).toISOString().slice(0, 10);
    byDate.set(time, { time, open, high, low, close, volume: optional(row.volume),
      amount: optional(row.turnover), average: null });
  }
  const daily = [...byDate.values()].sort((a, b) => a.time.localeCompare(b.time));
  if (!daily.length) throw failure("HT_NO_DATA");
  return { symbol, name: "", daily, intraday: [], source: SOURCE, asOf: daily.at(-1).time };
}

// The official CLI owns this file. Only its filesystem identity/timestamps are
// compared, so external login, logout and credential rotation revoke our grant.
async function credentialStamp() {
  try {
    const filename = path.join(os.userInfo().homedir, ".hithink-finance/auth/production/auth.json");
    const stat = await fs.promises.stat(filename, { bigint: true });
    if (stat.isFile()) return [stat.dev, stat.ino, stat.mtimeNs, stat.ctimeNs].join("/");
  } catch { /* A missing or inaccessible store also invalidates the grant. */ }
  return null;
}

function childEnvironment() {
  const env = {};
  for (const key of ["SystemRoot", "WINDIR", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP",
    "HOMEDRIVE", "HOMEPATH", "USERNAME", "USERDOMAIN", "PROGRAMDATA", "LANG"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  env.PATH = path.join(env.SystemRoot || "C:\\Windows", "System32");
  env.ELECTRON_RUN_AS_NODE = "1";
  env.NODE_NO_WARNINGS = "1";
  env.HITHINK_FINANCE_NO_WORKER = "1";
  return env;
}

function commandError(body) {
  const code = body?.error?.code || "";
  if (code === "AUTH_CALLBACK_PORT_IN_USE") return failure("HT_CALLBACK_PORT");
  if (code === "AUTH_LOGIN_CANCELLED") return failure("HT_CANCELLED");
  if (/^AUTH_|^FUYAO_(2001|2002)$/.test(code) || body?.error?.category === "authentication") return failure("HT_AUTH_REQUIRED");
  if (["FUYAO_3001", "FUYAO_3004"].includes(code)) return failure("HT_NO_DATA");
  return failure("HT_SERVICE");
}

// Only the vendor-supplied authorization endpoint may be opened. Browser URLs,
// argv and native diagnostics never cross the IPC boundary.
function executeCli(entry, args, signal, openLogin, spawnCli = spawn) {
  if (signal.aborted) return Promise.reject(failure("HT_CANCELLED"));
  return new Promise((resolve, reject) => {
    const child = spawnCli(process.execPath, [entry, ...args], { cwd: path.dirname(entry),
      shell: false, windowsHide: true, env: childEnvironment(), stdio: ["ignore", "pipe", "pipe"] });
    let buffer = "";
    let diagnostics = "";
    let bytes = 0;
    let opened;
    let problem;
    function stop(error) {
      if (!problem) problem = error;
      child.kill();
    }
    const cancel = () => stop(failure("HT_CANCELLED"));
    const timer = setTimeout(() => stop(failure("HT_TIMEOUT")), openLogin ? 180000 : 25000);
    signal.addEventListener("abort", cancel, { once: true });
    // In JSON mode the official CLI writes its error envelope to stderr.
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", chunk => {
      if (Buffer.byteLength(diagnostics) + Buffer.byteLength(chunk) > 65536) { stop(failure("HT_SERVICE")); return; }
      diagnostics += chunk;
    });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", chunk => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > 1024 * 1024) { stop(failure("HT_SERVICE")); return; }
      if (problem) return;
      buffer += chunk;
      if (!openLogin || opened || !buffer.startsWith("https://") || !buffer.includes("\n")) return;
      const split = buffer.indexOf("\n");
      try {
        const url = new URL(buffer.slice(0, split).trim());
        buffer = buffer.slice(split + 1);
        if (url.origin !== "https://upass.10jqka.com.cn" || url.username || url.password || url.hash)
          throw failure("HT_SERVICE");
        opened = Promise.resolve(openLogin(url.href)).catch(() => stop(failure("HT_CANCELLED")));
      } catch { stop(failure("HT_SERVICE")); }
    });
    child.on("error", () => { problem = failure("HT_UNAVAILABLE"); });
    child.once("close", async code => {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      await opened;
      try {
        if (problem || signal.aborted) throw problem || failure("HT_CANCELLED");
        const envelope = JSON.parse(code === 0 ? buffer : diagnostics);
        if (code !== 0 || envelope?.ok !== true) throw commandError(envelope);
        if (openLogin && !opened) throw failure("HT_AUTH_REQUIRED");
        resolve(envelope);
      } catch (error) { reject(error instanceof SyntaxError ? failure("HT_SERVICE") : error); }
    });
  });
}

// Run the app's ordinary authenticated fetch from its own trusted frame. Only
// the actor identifier returns to the main process. The auth interceptor and
// HttpOnly cookie continue to handle credentials in their original session.
function readEchoActor(frame, backendURL) {
  const api = new URL(frame.url).protocol === "echo-app:" ? "" : backendURL;
  const source = `(async () => {
  const api = ${JSON.stringify(api)};
  const options = { credentials: "include", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) };
  const status = await fetch(api + "/api/auth/status", options);
  if (!status.ok) return null;
  const auth = await status.json();
  if (auth.enabled !== true || auth.credential_present !== true) return null;
  const me = await fetch(api + "/api/auth/me", options);
  if (!me.ok) return null;
  const user = await me.json();
  return user.is_active === true && typeof user.actor_id === "string" ? user.actor_id : null;
})()`;
  return frame.executeJavaScript(source);
}

function createHithinkMarket({ ipcMain, getMainWindow, isTrustedSender, entry, openExternal, backendURL = "",
  platform = process.platform, installed = () => fs.existsSync(entry), stamp = credentialStamp,
  readActor = frame => readEchoActor(frame, backendURL), run = executeCli, now = Date.now }) {
  let generation = 0;
  let grant = null;
  let active = null;
  function disconnect() {
    generation++;
    grant = null;
    active?.controller.abort();
  }
  function trusted(event) {
    if (!event?.senderFrame || event.sender !== getMainWindow()?.webContents ||
        event.senderFrame !== event.sender.mainFrame || !isTrustedSender(event) || !isSecuritiesRoute(event.senderFrame.url)) return false;
    const url = new URL(event.senderFrame.url);
    return url.protocol === "echo-app:" || (["http:", "https:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  }
  async function actor(event) {
    if (!trusted(event)) throw failure("HT_CANCELLED");
    try {
      const value = await readActor(event.senderFrame);
      if (trusted(event) && typeof value === "string" && value.length <= 512 && value.trim()) return value;
    } catch { /* Renderer gone, offline or signed out. */ }
    return null;
  }
  function revokeChangedOwner(owner) {
    if ((grant && grant.owner !== owner) || (active?.owner && active.owner !== owner)) disconnect();
  }
  async function boundStamp(expected) {
    const current = await stamp();
    if (grant !== expected) throw failure("HT_CANCELLED");
    if (!current || current !== expected.stamp) {
      disconnect();
      throw failure("HT_AUTH_REQUIRED");
    }
  }
  async function dispatch(op, event, symbol) {
    if (!trusted(event)) throw failure("HT_CANCELLED");
    if (op === "disconnect") { disconnect(); return; }
    const available = platform === "win32" && installed();
    if (op === "status") {
      if (!available || (!grant && !active)) return { available, authorized: false };
      const before = generation;
      const owner = await actor(event);
      if (before !== generation) return { available, authorized: false };
      revokeChangedOwner(owner);
      if (grant) { try { await boundStamp(grant); } catch { /* Revoked. */ } }
      return { available, authorized: Boolean(grant && grant.owner === owner && generation === before) };
    }
    if (!available) throw failure("HT_UNAVAILABLE");
    if (active) throw failure("HT_BUSY");
    const range = op === "daily" ? historyRequest(symbol, now()) : null;
    const before = generation;
    const task = { controller: new AbortController(), owner: null };
    active = task;
    const ensureCurrent = () => {
      if (before !== generation || !trusted(event)) throw failure("HT_CANCELLED");
    };
    async function confirmOwner() {
      ensureCurrent();
      const owner = await actor(event);
      ensureCurrent();
      if (!owner || owner !== task.owner) {
        disconnect();
        throw failure(owner ? "HT_AUTH_REQUIRED" : "HT_ACTOR");
      }
    }
    try {
      const owner = await actor(event);
      ensureCurrent();
      if (!owner) { disconnect(); throw failure("HT_ACTOR"); }
      if (grant?.owner !== owner) grant = null;
      task.owner = owner;
      if (op === "authorize") {
        grant = null;
        const result = await run(entry, ["auth", "login", "--method", "oauth", "--no-browser", "--format", "json"],
          task.controller.signal, async url => { await confirmOwner(); return openExternal(url); });
        if (result.command !== "auth.login" || result.data?.connected !== true ||
            result.data.active_method !== "oauth") throw failure("HT_AUTH_REQUIRED");
        const mark = await stamp();
        await confirmOwner();
        if (!mark) throw failure("HT_AUTH_REQUIRED");
        grant = { owner, stamp: mark };
        return;
      }
      if (!grant) throw failure("HT_AUTH_REQUIRED");
      await boundStamp(grant);
      ensureCurrent();
      const result = await run(entry, range.args, task.controller.signal);
      await confirmOwner();
      ensureCurrent();
      await boundStamp(grant);
      ensureCurrent();
      return dailyBars(result, symbol, range);
    } catch (error) {
      if (error?.message?.startsWith("HT_AUTH_REQUIRED")) grant = null;
      if (Object.keys(messages).some(code => error?.message?.startsWith(code + " "))) throw error;
      throw failure("HT_SERVICE");
    } finally {
      if (active === task) active = null;
    }
  }
  for (const op of ["status", "authorize", "daily", "disconnect"]) {
    ipcMain.handle("hithink-market:" + op, (event, symbol) => dispatch(op, event, symbol));
  }
  function bindWindow(win) {
    win.webContents.on("did-start-navigation", (details, url, sameDocument, mainFrame) => {
      if ((details.isMainFrame ?? mainFrame) && (!(details.isSameDocument ?? sameDocument) ||
          !isSecuritiesRoute(details.url ?? url))) disconnect();
    });
    win.webContents.on("render-process-gone", disconnect);
    win.once("closed", disconnect);
  }
  return { bindWindow };
}

module.exports = { cliEntry, createHithinkMarket, dailyBars, historyRequest, executeCli };
