"use strict";

const { execFile, spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createInterface } = require("node:readline");
const { promisify } = require("node:util");
const { resolveLaunchFamily } = require("./voyager-launch-family.cjs");

const exec = promisify(execFile);
const powershell = path.join(
  process.env.SystemRoot || "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);
const hidden = { x: 0, y: 0, width: 0, height: 0 };
const inactive = "请在 Echo 工作台中打开同花顺远航版。";
const windowMessages = {
  close_pending: "请在远航版中完成退出确认。",
  login_required: "请先在远航版内登录，再操作行情页面。",
  market_window_inactive: "请将 Echo 证券工作台置于前台，并关闭遮住行情区域的弹窗。",
  market_tab_unavailable: "当前原版窗口未提供可识别的分时和 K 线页签。",
  market_tab_ambiguous: "当前原版窗口有多个图表页签，无法确定要操作的图表。",
  market_tab_busy: "上一项原版图表操作仍在进行。",
  market_tab_timeout: "原版图表页签响应超时，暂时无法验证当前视图。",
  market_tab_unconfirmed: "远航版尚未确认选中的图表页签。",
  market_page_unavailable: "当前原版行情导航栏未显示可识别的自选、个股和港股入口。",
  market_page_unconfirmed: "原版行情导航栏尚未显示目标页的选中标记。",
  ocr_language_unavailable: "Windows 的简体中文文字识别组件不可用，暂时无法识别远航版行情导航栏。",
  ocr_timeout: "Windows 识别行情标题超时，请稍后重试。",
};

function isWorkbenchURL(raw) {
  try {
    const url = new URL(raw);
    const [route, query] = url.hash.slice(1).split("#", 1)[0].split("?", 2);
    return (
      ["/", "/index.html"].includes(url.pathname) &&
      route === "/workspace/securities" &&
      new URLSearchParams(query).get("view") !== "analysis"
    );
  } catch {
    return false;
  }
}

function sameWorkspaceDocument(source, destination) {
  if (!isWorkbenchURL(source) || !isWorkbenchURL(destination)) return false;
  const from = new URL(source);
  const to = new URL(destination);
  // Node reports an opaque origin for the packaged echo-app: scheme.
  return (
    from.protocol === to.protocol &&
    from.host === to.host &&
    !to.username &&
    !to.password
  );
}

function nativeRect(rect, win, screen) {
  if (
    !rect ||
    !["x", "y", "width", "height"].every((key) => Number.isFinite(rect[key])) ||
    rect.width < 0 ||
    rect.height < 0
  )
    throw new Error("无效的应用显示区域。");
  const zoom = win.webContents.getZoomFactor();
  const client = win.getContentBounds();
  const scale = screen.getDisplayMatching(win.getBounds()).scaleFactor;
  const x = Math.min(client.width, Math.max(0, rect.x * zoom));
  const y = Math.min(client.height, Math.max(0, rect.y * zoom));
  const right = Math.min(client.width, (rect.x + rect.width) * zoom);
  const bottom = Math.min(client.height, (rect.y + rect.height) * zoom);
  if (right <= x || bottom <= y) return hidden;
  return {
    x: Math.round(x * scale),
    y: Math.round(y * scale),
    width: Math.round(right * scale) - Math.round(x * scale),
    height: Math.round(bottom * scale) - Math.round(y * scale),
  };
}

async function requirePrivateEntry(root, executable, expectedName = "happ.exe") {
  const base = await fs.realpath(root);
  const file = await fs.realpath(executable);
  const rel = path.relative(base, file);
  if (
    path.relative(path.resolve(root), base) ||
    !rel ||
    path.isAbsolute(rel) ||
    rel.startsWith(".." + path.sep) ||
    rel === ".." ||
    path.basename(file).toLowerCase() !== expectedName.toLowerCase()
  ) {
    throw new Error("远航版的启动文件不在 Echo 的安装目录。");
  }
  return file;
}

async function checkSingleInstance() {
  // The vendor can hand a second launch to its existing primary instance.
  // Do not launch if that might activate a copy outside this session.
  const { stdout } = await exec(
    powershell,
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; $s=[Diagnostics.Process]::GetCurrentProcess().SessionId; " +
        "if (@(Get-Process -Name happ,happExe -ErrorAction SilentlyContinue | Where-Object SessionId -eq $s).Count) { 'busy' } else { 'free' }",
    ],
    { windowsHide: true, timeout: 8000 },
  );
  if (stdout.trim() !== "free")
    throw new Error(
      "Windows 当前会话已有远航版在运行。请先正常退出该实例，再打开 Echo 安装的远航版。",
    );
}

function guestEnvironment() {
  // Do not pass Echo's API keys, agent environment or development overrides to the guest.
  const env = {};
  for (const key of [
    "SystemRoot",
    "WINDIR",
    "SystemDrive",
    "ProgramFiles",
    "ProgramFiles(x86)",
    "ProgramW6432",
    "CommonProgramFiles",
    "CommonProgramFiles(x86)",
    "ProgramData",
    "COMSPEC",
    "PATHEXT",
    "PROCESSOR_ARCHITECTURE",
    "NUMBER_OF_PROCESSORS",
    "COMPUTERNAME",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "USERNAME",
    "USERDOMAIN",
    "LOCALAPPDATA",
    "APPDATA",
    "TEMP",
    "TMP",
    "PUBLIC",
    "SESSIONNAME",
  ]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const osDir = env.SystemRoot || "C:\\Windows";
  env.PATH = [
    path.join(osDir, "System32"),
    osDir,
    path.join(env.ProgramFiles || "C:\\Program Files", "dotnet"),
  ].join(path.delimiter);
  return env;
}

function windowHelper(script, executable, child, win) {
  const handle = win.getNativeWindowHandle();
  const hwnd =
    handle.length === 8
      ? handle.readBigUInt64LE()
      : BigInt(handle.readUInt32LE());
  const helper = spawn(
    powershell,
    [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      script,
      "-PrivateExe",
      executable,
      "-TargetPid",
      String(child.pid),
      "-HostHwnd",
      String(hwnd),
      "-HostPid",
      String(process.pid),
      ...(child.created ? [
        "-TargetCreatedFileTime", child.created, "-LauncherPid", String(child.launcherPid),
        ...(child.lumiPid ? ["-PrivateLumiPid", String(child.lumiPid), "-LumiCreatedFileTime", child.lumiCreated] : []),
      ] : []),
    ],
    {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
      env: guestEnvironment(),
    },
  );
  let pending = null;
  let ended = false;
  const input = createInterface({ input: helper.stdout });
  function end() {
    if (ended) return;
    ended = true;
    if (pending) pending.reject(new Error("原版窗口服务已退出。"));
    pending = null;
    helper.stdin.end();
    input.close();
  }
  helper.once("error", end);
  helper.once("exit", end);
  helper.stdin.on("error", end);
  input.on("line", (line) => {
    if (!pending) return;
    try {
      const reply = JSON.parse(line);
      if (!reply.ok) {
        const message =
          windowMessages[reply.code] ||
          "远航版窗口操作未完成（" +
            String(reply.code || "window").slice(0, 60) +
            "）。";
        const error = new Error(message);
        error.code = reply.code;
        pending.reject(error);
      } else pending.resolve(reply);
    } catch {
      pending.reject(new Error("未收到有效的窗口状态。"));
    }
    pending = null;
  });
  return {
    end,
    request(op, rect = hidden) {
      if (ended || pending)
        return Promise.reject(new Error("窗口服务未就绪。"));
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => {
            end();
          },
          op === "mount" ? 45000 : op === "navigateMarketPage" ? 30000 : 10000,
        );
        pending = {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        };
        helper.stdin.write(JSON.stringify({ op, ...rect }) + "\n");
      });
    },
  };
}

function createVoyagerApp({
  ipcMain,
  getWindow,
  isTrusted,
  screen,
  rootDir,
  store,
  helperScript,
  platform = process.platform,
  checkInstance = checkSingleInstance,
  verifyEntry = requirePrivateEntry,
  startApp = (file) =>
    spawn(file, [], {
      cwd: path.dirname(file),
      windowsHide: false,
      stdio: "ignore",
      env: guestEnvironment(),
    }),
  connectWindow = windowHelper,
  findLaunchFamily = resolveLaunchFamily,
}) {
  let session = null;
  let queued = Promise.resolve();
  let navigation = 0;
  function serial(work) {
    const result = queued.then(work);
    queued = result.catch(() => {});
    return result;
  }
  function trusted(event) {
    return (
      platform === "win32" &&
      event.sender === getWindow()?.webContents &&
      event.senderFrame === event.sender.mainFrame &&
      isTrusted(event) &&
      isWorkbenchURL(event.senderFrame?.url)
    );
  }
  function report(info, reply) {
    return {
      state: session?.mounted
        ? "running"
        : info.installed
          ? "installed"
          : "absent",
      version: info.version || undefined,
      ...(session?.mounted && {
        view: ["login", "main"].includes(reply?.view) ? reply.view : "unknown",
      }),
    };
  }
  function releaseSession(current) {
    if (session !== current) return;
    session = null;
    current.helper.end();
    current.child.release?.();
  }
  async function stop() {
    const current = session;
    if (!current) return;
    try {
      await current.helper.request("close");
    } catch (error) {
      if (session === current && current.child.exitCode === null) throw error;
    }
    releaseSession(current);
  }
  async function open(event, rect, expectedNavigation) {
    const win = getWindow();
    const bounds = nativeRect(rect, win, screen);
    if (!bounds.width || !bounds.height)
      throw new Error("请先展开远航版应用视图。");
    const info = await store.status();
    if (!info.installed) throw new Error("请先在 Echo 中安装远航版。");
    const launching = !session;
    if (launching) {
      const exe = await verifyEntry(rootDir, info.executablePath);
      const market = info.marketExecutablePath
        ? await verifyEntry(rootDir, info.marketExecutablePath, "happExe.exe")
        : null;
      const lumi = market && info.lumiExecutablePath
        ? await verifyEntry(rootDir, info.lumiExecutablePath, "Lumi.exe")
        : null;
      if ((market && !/^[a-f0-9]{64}$/i.test(info.marketExecutableSha256)) ||
          (lumi && !/^[a-f0-9]{64}$/i.test(info.lumiExecutableSha256))) {
        throw new Error("远航版安装信息缺少原版进程校验值。");
      }
      await checkInstance();
      if (!trusted(event) || navigation !== expectedNavigation)
        throw new Error(inactive);
      const started = Date.now();
      const launcher = startApp(exe);
      await once(launcher, "spawn");
      const child = market ? await findLaunchFamily({
        powershell, script: path.join(path.dirname(helperScript), "voyager-launch-family.ps1"),
        launcher, started, market, marketSha: info.marketExecutableSha256,
        lumi, lumiSha: info.lumiExecutableSha256, env: guestEnvironment(),
      }) : launcher;
      if (child.exitCode !== null) {
        child.release?.();
        throw new Error("远航版行情进程已退出。");
      }
      const current = {
        child,
        helper: connectWindow(helperScript, market || exe, child, win),
        version: info.version,
        mounted: false,
      };
      session = current;
      child.once("exit", () => releaseSession(current));
    }
    const current = session;
    if (!trusted(event) || navigation !== expectedNavigation) {
      if (launching && session === current) await stop();
      throw new Error(inactive);
    }
    let reply;
    try {
      reply = await current.helper.request("mount", bounds);
      current.mounted = true;
    } catch (error) {
      if (
        launching &&
        session === current &&
        navigation === expectedNavigation
      ) {
        try {
          await stop();
        } catch {
          /* The guest may still be displaying a startup or exit prompt. */
        }
      }
      throw error;
    }
    if (!trusted(event) || navigation !== expectedNavigation) {
      await current.helper.request("resize", hidden);
      throw new Error(inactive);
    }
    return report(info, reply);
  }
  async function dispatch(op, event, rect) {
    if (!trusted(event)) throw new Error(inactive);
    const expectedNavigation = navigation;
    return serial(async () => {
      if (!trusted(event) || navigation !== expectedNavigation)
        throw new Error(inactive);
      if (op === "install") return report(await store.install());
      if (op === "open") return open(event, rect, expectedNavigation);
      if (op === "status" && session?.mounted) {
        const current = session;
        let reply;
        try {
          reply = await current.helper.request("status");
        } catch (error) {
          if (error.code !== "private_process_exited") throw error;
          releaseSession(current);
          return report(await store.status());
        }
        return report({ installed: true, version: current.version }, reply);
      }
      if (op === "navigateMarketTab") {
        const tab = rect;
        if (tab !== "intraday" && tab !== "candles")
          throw new Error("仅支持原版分时和 K 线页签。");
        const current = session;
        if (!current?.mounted) throw new Error("请先打开 Echo 内的远航版。");
        const reply = await current.helper.request(op, { tab });
        if (session !== current || reply?.view !== "main" || reply.tab !== tab)
          throw new Error(windowMessages.market_tab_unconfirmed);
        return {
          ...report({ installed: true, version: current.version }, reply),
          tab,
        };
      }
      if (op === "navigateMarketPage") {
        const page = rect;
        if (!["watchlist", "stock", "hkEquities"].includes(page))
          throw new Error("仅支持原版自选、个股和港股行情页。");
        const current = session;
        if (!current?.mounted) throw new Error("请先打开 Echo 内的远航版。");
        const reply = await current.helper.request(op, { page });
        if (!trusted(event) || navigation !== expectedNavigation || session !== current)
          throw new Error(inactive);
        if (reply?.view !== "main" || reply.page !== page || typeof reply.changed !== "boolean")
          throw new Error(windowMessages.market_page_unconfirmed);
        return { ...report({ installed: true, version: current.version }, reply), page, changed: reply.changed };
      }
      if (op === "resize" && session?.mounted) {
        const current = session;
        const bounds = nativeRect(rect, getWindow(), screen);
        let reply;
        try {
          reply = await current.helper.request("resize", bounds);
        } catch (error) {
          if (
            error.code !== "window_changed" ||
            !bounds.width ||
            !trusted(event)
          )
            throw error;
          reply = await current.helper.request("mount", bounds);
        }
        return report({ installed: true, version: current.version }, reply);
      }
      if (op === "stop") await stop();
      return report(await store.status());
    });
  }
  for (const op of [
    "status",
    "install",
    "open",
    "resize",
    "stop",
    "navigateMarketTab",
    "navigateMarketPage",
  ]) {
    ipcMain.handle("voyager-app:" + op, (event, rect) =>
      dispatch(op, event, rect),
    );
  }
  let closing = false;
  function guardClose(event, proceed, onError) {
    if (!session) return false;
    event.preventDefault();
    if (!closing) {
      closing = true;
      void serial(stop)
        .then(proceed, onError)
        .finally(() => {
          closing = false;
        });
    }
    return true;
  }
  function bindWindow(win) {
    win.on("close", (event) =>
      guardClose(
        event,
        () => {
          if (!win.isDestroyed()) win.close();
        },
        () => {
          if (!win.isDestroyed()) {
            win.show();
            win.focus();
          }
        },
      ),
    );
    const wc = win.webContents;
    let reloadFrom = null;
    const close = () => {
      reloadFrom = null;
      navigation++;
      void serial(stop).catch(() => {});
    };
    const hide = () => {
      navigation++;
      void serial(
        () => session?.mounted && session.helper.request("resize", hidden),
      ).catch(() => {});
    };
    wc.on("did-start-navigation", (details, url, sameDocument, mainFrame) => {
      if (!(details.isMainFrame ?? mainFrame)) return;
      const target = details.url ?? url;
      if (!(details.isSameDocument ?? sameDocument)) {
        const source = wc.mainFrame;
        if (
          trusted({ sender: wc, senderFrame: source }) &&
          sameWorkspaceDocument(source.url, target)
        ) {
          // The new renderer will report its own bounds once its viewport is ready.
          reloadFrom = source.url;
          hide();
        } else close();
      } else if (!isWorkbenchURL(target)) {
        hide();
      }
    });
    wc.on("did-redirect-navigation", (details, url, _same, mainFrame) => {
      if (
        (details.isMainFrame ?? mainFrame) &&
        reloadFrom &&
        !sameWorkspaceDocument(reloadFrom, details.url ?? url)
      )
        close();
    });
    wc.on("did-navigate", (_event, url) => {
      if (reloadFrom && !sameWorkspaceDocument(reloadFrom, url)) close();
      reloadFrom = null;
    });
    wc.on("render-process-gone", close);
    win.once("closed", close);
  }
  return { bindWindow, guardClose };
}

module.exports = {
  createVoyagerApp,
  nativeRect,
  requirePrivateEntry,
  isWorkbenchURL,
};
