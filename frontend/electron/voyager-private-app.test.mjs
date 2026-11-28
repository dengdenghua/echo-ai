import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import host from "./voyager-private-app.cjs";

const url = "echo-app://app/index.html#/workspace/securities";
const rect = { x: 10, y: 20, width: 300, height: 200 };
const exe = "C:\\Echo\\native-apps\\voyager\\application\\bin\\happ.exe";
const empty = { installed: false, version: null, executablePath: null };
const installed = {
  installed: true,
  version: "15.0.1.35",
  executablePath: exe,
};

function setup(installation = installed) {
  let info = empty;
  const handlers = {};
  const wc = Object.assign(new EventEmitter(), {
    mainFrame: { url },
    getZoomFactor: () => 1,
  });
  const win = Object.assign(new EventEmitter(), {
    webContents: wc,
    getBounds: () => ({}),
    getContentBounds: () => ({ width: 800, height: 600 }),
  });
  const event = { sender: wc, senderFrame: wc.mainFrame };
  const child = Object.assign(new EventEmitter(), { exitCode: null, pid: 200 });
  const store = {
    status: vi.fn(async () => info),
    install: vi.fn(async () => {
      info = installation;
      return info;
    }),
  };
  const helper = { request: vi.fn(async () => ({})), end: vi.fn() };
  const startApp = vi.fn(() => {
    queueMicrotask(() => child.emit("spawn"));
    return child;
  });
  const checkInstance = vi.fn(async () => {});
  const connectWindow = vi.fn(() => helper);
  const findLaunchFamily = vi.fn();
  const service = host.createVoyagerApp({
    ipcMain: {
      handle: (name, cb) => {
        handlers[name] = cb;
      },
    },
    getWindow: () => win,
    isTrusted: () => true,
    screen: { getDisplayMatching: () => ({ scaleFactor: 1.5 }) },
    rootDir: "C:\\Echo\\native-apps\\voyager",
    store,
    platform: "win32",
    helperScript: "fixed.ps1",
    checkInstance,
    verifyEntry: vi.fn(async (_root, file) => file),
    startApp,
    connectWindow,
    findLaunchFamily,
  });
  service.bindWindow(win);
  return {
    event,
    child,
    store,
    helper,
    startApp,
    checkInstance,
    connectWindow,
    findLaunchFamily,
    win,
    service,
    call: (op, bounds, source = event) =>
      handlers["voyager-app:" + op](source, bounds),
  };
}

describe("Echo-owned Voyager", () => {
  it("holds the verified market child across launcher exit and reopens after market exit", async () => {
    const release = {
      ...installed, version: "15.2.1.10",
      marketExecutablePath: exe.replace("happ.exe", "happExe.exe"),
      marketExecutableSha256: "a".repeat(64),
      lumiExecutablePath: exe.replace("bin\\happ.exe", "lumi\\Lumi.exe"),
      lumiExecutableSha256: "b".repeat(64),
    };
    const h = setup(release);
    const child = () => Object.assign(new EventEmitter(), { pid: 501, exitCode: null, created: "134087616000000000", release: vi.fn() });
    const first = child();
    const next = child();
    h.findLaunchFamily.mockResolvedValueOnce(first).mockResolvedValueOnce(next);
    await h.call("install");
    await expect(h.call("open", rect)).resolves.toMatchObject({ state: "running" });
    expect(h.findLaunchFamily).toHaveBeenCalledWith(expect.objectContaining({
      launcher: h.child, market: release.marketExecutablePath, marketSha: release.marketExecutableSha256,
      lumi: release.lumiExecutablePath, lumiSha: release.lumiExecutableSha256,
    }));
    expect(h.connectWindow).toHaveBeenCalledWith("fixed.ps1", release.marketExecutablePath, first, h.win);
    h.child.emit("exit", 0);
    await expect(h.call("status")).resolves.toMatchObject({ state: "running" });
    expect(h.helper.end).not.toHaveBeenCalled();
    first.exitCode = 0;
    first.emit("exit", 0);
    await expect(h.call("status")).resolves.toMatchObject({ state: "installed" });
    expect(first.release).toHaveBeenCalledOnce();
    await expect(h.call("open", rect)).resolves.toMatchObject({ state: "running" });
    expect(h.startApp).toHaveBeenCalledTimes(2);
    await h.call("stop");
    expect(next.release).toHaveBeenCalledOnce();
  });

  it("does not mount a fallback process if the launcher descendants cannot be verified", async () => {
    const h = setup({ ...installed, marketExecutablePath: exe.replace("happ.exe", "happExe.exe"), marketExecutableSha256: "f".repeat(64) });
    h.findLaunchFamily.mockRejectedValue(new Error("未确认私有进程"));
    await h.call("install");
    await expect(h.call("open", rect)).rejects.toThrow("未确认私有进程");
    expect(h.connectWindow).not.toHaveBeenCalled();
    expect(await h.call("status")).toMatchObject({ state: "installed" });
  });
  it("installs independently and only launches the private entry on open", async () => {
    const h = setup();
    expect(await h.call("status")).toMatchObject({ state: "absent" });
    await expect(h.call("open", rect)).rejects.toThrow("先在 Echo 中安装");
    expect(await h.call("install")).toMatchObject({ state: "installed" });
    expect(h.startApp).not.toHaveBeenCalled();
    expect(await h.call("open", rect)).toMatchObject({ state: "running" });
    expect(h.startApp).toHaveBeenCalledExactlyOnceWith(exe);
    expect(h.helper.request).toHaveBeenCalledWith("mount", {
      x: 15,
      y: 30,
      width: 450,
      height: 300,
    });
    await h.call("resize", { x: 0, y: 0, width: 0, height: 0 });
    expect(h.helper.request).toHaveBeenCalledWith("resize", {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
    expect(await h.call("stop")).toMatchObject({ state: "installed" });
  });

  it("stops before launch when another instance owns the vendor's single-instance session", async () => {
    const h = setup();
    await h.call("install");
    h.checkInstance.mockRejectedValue(new Error("已有远航版"));
    await expect(h.call("open", rect)).rejects.toThrow("已有远航版");
    expect(h.startApp).not.toHaveBeenCalled();
    expect(h.helper.request).not.toHaveBeenCalled();
  });

  it("returns only the classified private view and verifies a fixed chart tab", async () => {
    const h = setup();
    await expect(h.call("navigateMarketTab", "candles")).rejects.toThrow(
      "先打开",
    );
    await h.call("install");
    await h.call("open", rect);
    h.helper.request.mockResolvedValueOnce({ view: "login", title: "private" });
    expect(await h.call("status")).toEqual({
      state: "running",
      version: installed.version,
      view: "login",
    });
    h.helper.request.mockResolvedValueOnce({ view: "unexpected" });
    expect((await h.call("status")).view).toEqual("unknown");
    await expect(h.call("navigateMarketTab", "anything")).rejects.toThrow(
      "仅支持",
    );
    h.helper.request.mockResolvedValueOnce({ view: "main", tab: "intraday" });
    await expect(h.call("navigateMarketTab", "candles")).rejects.toThrow(
      "尚未确认",
    );
    h.helper.request.mockResolvedValueOnce({ view: "main", tab: "candles" });
    expect(await h.call("navigateMarketTab", "candles")).toEqual({
      state: "running",
      version: installed.version,
      view: "main",
      tab: "candles",
    });
    expect(h.helper.request).toHaveBeenCalledWith("navigateMarketTab", {
      tab: "candles",
    });
  });

  it("only returns a market page confirmed by the current private window", async () => {
    const h = setup();
    await expect(h.call("navigateMarketPage", "stock")).rejects.toThrow("先打开");
    await h.call("install");
    await h.call("open", rect);
    await expect(h.call("navigateMarketPage", "trade")).rejects.toThrow("仅支持");
    h.helper.request.mockResolvedValueOnce({ view: "main", page: "watchlist", changed: true });
    await expect(h.call("navigateMarketPage", "stock")).rejects.toThrow("尚未显示");
    h.helper.request.mockResolvedValueOnce({ view: "login", page: "stock", changed: true });
    await expect(h.call("navigateMarketPage", "stock")).rejects.toThrow("尚未显示");
    h.helper.request.mockResolvedValueOnce({ view: "main", page: "stock", changed: false });
    await expect(h.call("navigateMarketPage", "stock")).resolves.toMatchObject({
      state: "running", view: "main", page: "stock", changed: false,
    });
    expect(h.helper.request).toHaveBeenCalledWith("navigateMarketPage", { page: "stock" });
    h.event.senderFrame.url = url + "?view=analysis";
    await expect(h.call("navigateMarketPage", "stock")).rejects.toThrow("工作台");
  });

  it("rejects subframes, other routes and out-of-view launches", async () => {
    const h = setup();
    await expect(
      h.call("install", null, { ...h.event, senderFrame: { url } }),
    ).rejects.toThrow();
    await expect(h.call("open", { ...rect, x: 1000 })).rejects.toThrow();
    h.event.senderFrame.url = "echo-app://app/index.html#/workspace/mail";
    await expect(h.call("install")).rejects.toThrow();
    expect(h.store.install).not.toHaveBeenCalled();
  });

  it("hides on a trusted reload and restores the same guest to the new renderer", async () => {
    const h = setup();
    await h.call("install");
    await h.call("open", rect);
    h.helper.request.mockClear();
    const wc = h.win.webContents;
    wc.emit("did-start-navigation", {
      url,
      isMainFrame: true,
      isSameDocument: false,
    });
    wc.mainFrame = { url };
    wc.emit("did-navigate", {}, url);
    await expect(h.call("resize", rect)).rejects.toThrow("工作台");
    const next = { sender: wc, senderFrame: wc.mainFrame };
    expect(await h.call("status", undefined, next)).toMatchObject({
      state: "running",
    });
    await h.call("resize", rect, next);
    expect(h.helper.request.mock.calls).toEqual([
      ["resize", { x: 0, y: 0, width: 0, height: 0 }],
      ["status"],
      ["resize", { x: 15, y: 30, width: 450, height: 300 }],
    ]);
    expect(h.startApp).toHaveBeenCalledTimes(1);
  });

  it.each(["start", "redirect", "commit"])(
    "closes the guest on a cross-origin %s even if the route matches",
    async (stage) => {
      const h = setup();
      await h.call("install");
      await h.call("open", rect);
      const wc = h.win.webContents;
      const other = "echo-app://other/index.html#/workspace/securities";
      const start = stage === "start" ? other : url;
      wc.emit("did-start-navigation", {
        url: start,
        isMainFrame: true,
        isSameDocument: false,
      });
      if (stage === "redirect")
        wc.emit("did-redirect-navigation", {
          url: other,
          isMainFrame: true,
          isSameDocument: false,
        });
      wc.emit("did-navigate", {}, other);
      expect(await h.call("status")).toMatchObject({ state: "installed" });
      expect(
        h.helper.request.mock.calls.filter(([op]) => op === "close"),
      ).toHaveLength(1);
    },
  );

  it("keeps a pending launch when its old renderer loses the initial mount during reload", async () => {
    const h = setup();
    await h.call("install");
    let failMount;
    const mounting = new Promise((ready) => {
      h.helper.request.mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            failMount = reject;
            ready();
          }),
      );
    });
    const first = h.call("open", rect);
    await mounting;
    h.win.webContents.emit("did-start-navigation", {
      url,
      isMainFrame: true,
      isSameDocument: false,
    });
    failMount(new Error("window_changed"));
    await expect(first).rejects.toThrow("window_changed");
    expect(await h.call("open", rect)).toMatchObject({ state: "running" });
    expect(h.startApp).toHaveBeenCalledTimes(1);
    expect(h.helper.request).not.toHaveBeenCalledWith("close");
  });

  it("continues to close the native guest when the renderer is lost during reload", async () => {
    const h = setup();
    await h.call("install");
    await h.call("open", rect);
    const wc = h.win.webContents;
    wc.emit("did-start-navigation", {
      url,
      isMainFrame: true,
      isSameDocument: false,
    });
    wc.emit("render-process-gone");
    expect(await h.call("status")).toMatchObject({ state: "installed" });
    expect(h.helper.request).toHaveBeenCalledWith("close");
  });

  it("preserves the session on a native close veto and releases it on process exit", async () => {
    const h = setup();
    await h.call("install");
    await h.call("open", rect);
    h.helper.request.mockRejectedValueOnce(new Error("close_pending"));
    await expect(h.call("stop")).rejects.toThrow("close_pending");
    expect(await h.call("status")).toMatchObject({ state: "running" });
    h.child.exitCode = 0;
    h.child.emit("exit", 0);
    expect(await h.call("status")).toMatchObject({ state: "installed" });
  });
});
