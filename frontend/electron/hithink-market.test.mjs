import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import bridge from "./hithink-market.cjs";

const { createHithinkMarket, executeCli, historyRequest, dailyBars } = bridge;
const now = Date.parse("2026-11-27T14:00:00+08:00");
const url = "echo-app://app/index.html#/workspace/securities";
const loginURL = "https://upass.10jqka.com.cn/oidc/authorize?state=example";
const login = { ok: true, command: "auth.login", data: { connected: true, active_method: "oauth" } };
function bar(date, volume) {
  return { date_ms: Date.parse(date + "T00:00:00+08:00"), open_price: 10, high_price: 12,
    low_price: 9, close_price: 11, volume, turnover: null };
}
function envelope(rows = [bar("2026-11-26", 400)]) {
  return { ok: true, command: "market.history", data: { item: rows },
    meta: { source: "remote", adjust: "none" } };
}
function fixture() {
  const win = new EventEmitter();
  win.webContents = Object.assign(new EventEmitter(), { mainFrame: { url } });
  const event = { sender: win.webContents, senderFrame: win.webContents.mainFrame };
  const methods = {};
  const run = vi.fn(async (_entry, args, _signal, open) => {
    if (args[0] !== "auth") return envelope();
    await open(loginURL);
    return login;
  });
  const state = { owner: "local:alice", stamp: "v1", installed: true, run, open: vi.fn(), event, win };
  const broker = createHithinkMarket({ ipcMain: { handle: (id, cb) => { methods[id] = cb; } },
    getMainWindow: () => win, platform: "win32", isTrustedSender: () => true, entry: "fixed/cli.js",
    openExternal: state.open, readActor: async () => state.owner, now: () => now,
    stamp: async () => state.stamp, installed: () => state.installed, run });
  broker.bindWindow(win);
  state.call = (op, symbol, e = event) => methods["hithink-market:" + op](e, symbol);
  return state;
}

describe("Windows-only official market bridge", () => {
  it("requires fresh interactive OAuth, ignoring any usable system credentials", async () => {
    const h = fixture();
    expect(await h.call("status")).toEqual({ available: true, authorized: false });
    await expect(h.call("daily", "sh600519")).rejects.toThrow("HT_AUTH_REQUIRED");
    expect(h.run).not.toHaveBeenCalled();
    await h.call("authorize");
    expect(h.run.mock.calls[0][1]).toEqual(["auth", "login", "--method", "oauth", "--no-browser", "--format", "json"]);
    expect(h.open).toHaveBeenCalledWith(loginURL);
    expect((await h.call("status")).authorized).toBe(true);
    expect((await h.call("daily", "sz000001")).daily[0]).toMatchObject({ volume: 400, amount: null });
    expect(h.run.mock.calls[1][1]).toEqual(historyRequest("sz000001", now).args);
    h.stamp = "external-account-switch";
    await expect(h.call("daily", "sz000001")).rejects.toThrow("HT_AUTH_REQUIRED");
    expect(h.run).toHaveBeenCalledTimes(2);
  });
  it("does not rebind a grant to a different actor or grant an anonymous session", async () => {
    const h = fixture();
    await h.call("authorize");
    h.owner = "local:bob";
    await expect(h.call("daily", "bj920001")).rejects.toThrow("HT_AUTH_REQUIRED");
    h.owner = "local:alice";
    expect((await h.call("status")).authorized).toBe(false);
    h.owner = null;
    await expect(h.call("authorize")).rejects.toThrow("HT_ACTOR");
    expect(h.run).toHaveBeenCalledTimes(1);
  });
  it("rejects subframes, auxiliary windows, remote origins and non-workbench pages", async () => {
    const h = fixture();
    await expect(h.call("authorize", null, { ...h.event, senderFrame: { url } })).rejects.toThrow("HT_CANCELLED");
    await expect(h.call("authorize", null, { ...h.event, sender: {} })).rejects.toThrow("HT_CANCELLED");
    for (const raw of ["https://example.org/#/workspace/securities", "echo-app://app/index.html#/chat"]) {
      h.event.senderFrame.url = raw;
      await expect(h.call("authorize")).rejects.toThrow("HT_CANCELLED");
    }
    expect(h.run).not.toHaveBeenCalled();
  });
  it("clears pending grants on navigation and blocks a second OAuth until the first CLI exits", async () => {
    const h = fixture();
    let finish;
    const started = new Promise(resolve => h.run.mockImplementationOnce((_entry, _args, signal) => {
      resolve(signal);
      return new Promise(done => { finish = done; });
    }));
    const task = h.call("authorize");
    const signal = await started;
    await expect(h.call("authorize")).rejects.toThrow("HT_BUSY");
    h.win.webContents.emit("did-start-navigation", { isMainFrame: true, isSameDocument: true, url: "echo-app://app/#/chat" });
    expect(signal.aborted).toBe(true);
    finish(login);
    await expect(task).rejects.toThrow("HT_CANCELLED");
    expect((await h.call("status")).authorized).toBe(false);
  });
  it("withholds pending query results after actor change or disconnect", async () => {
    for (const reason of ["actor", "disconnect"]) {
      const h = fixture();
      await h.call("authorize");
      let finish;
      const started = new Promise(resolve => h.run.mockImplementationOnce(() => {
        resolve();
        return new Promise(done => { finish = done; });
      }));
      const query = h.call("daily", "sh600519");
      await started;
      if (reason === "actor") h.owner = "local:bob";
      else await h.call("disconnect");
      finish(envelope());
      await expect(query).rejects.toThrow(/HT_AUTH_REQUIRED|HT_CANCELLED/);
      expect((await h.call("status")).authorized).toBe(false);
    }
  });
  it("normalizes real Shanghai dates, sorts and deduplicates, preserving volume in shares and zero", () => {
    const rows = [bar("2026-11-26", null), bar("2026-11-25", 0), bar("2026-11-26", 100)];
    const output = dailyBars(envelope(rows), "sh600519", historyRequest("sh600519", now));
    expect(output).toMatchObject({ symbol: "sh600519", name: "", intraday: [], asOf: "2026-11-26",
      daily: [{ time: "2026-11-25", volume: 0 }, { time: "2026-11-26", volume: 100, average: null }] });
    expect(() => dailyBars(envelope([]), "sh600519", historyRequest("sh600519", now))).toThrow("HT_NO_DATA");
    rows[0].close_price = null;
    expect(() => dailyBars(envelope(rows), "sh600519", historyRequest("sh600519", now))).toThrow("HT_SERVICE");
    expect(() => historyRequest("sh600519 --output C:/file", now)).toThrow("HT_SYMBOL");
  });
  it("opens only the official HTTPS origin and requires both browser initiation and CLI success", async () => {
    async function simulate(lines, exit = 0) {
      const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), kill: vi.fn() });
      const open = vi.fn();
      const result = executeCli("fixed/entry.js", [], new AbortController().signal, open, () => child);
      for (const line of lines) (exit && !line.startsWith("https://") ? child.stderr : child.stdout).write(line + "\n");
      child.emit("close", exit);
      return { result, open };
    }
    const good = await simulate([loginURL, JSON.stringify(login)]);
    await expect(good.result).resolves.toEqual(login);
    expect(good.open).toHaveBeenCalledWith(loginURL);
    const silent = await simulate([JSON.stringify(login)]);
    await expect(silent.result).rejects.toThrow("HT_AUTH_REQUIRED");
    const invalid = await simulate(["https://example.org/authorize", JSON.stringify(login)]);
    await expect(invalid.result).rejects.toThrow("HT_SERVICE");
    expect(invalid.open).not.toHaveBeenCalled();
    const denied = await simulate([loginURL, JSON.stringify({ ok: false, error: { category: "authentication" } })], 3);
    await expect(denied.result).rejects.toThrow("HT_AUTH_REQUIRED");
    const busyPort = await simulate([JSON.stringify({ ok: false, error: { code: "AUTH_CALLBACK_PORT_IN_USE" } })], 3);
    await expect(busyPort.result).rejects.toThrow(/HT_CALLBACK_PORT.*18765/);
  });
});
