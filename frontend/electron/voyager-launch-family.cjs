"use strict";

const { spawn } = require("node:child_process");
const { EventEmitter } = require("node:events");
const { createInterface } = require("node:readline");

// The official launcher exits after handing the market and AI windows to two children.
// The monitor retains the market process handle until exit, so PID recycling cannot end a later session.
function resolveLaunchFamily({ powershell, script, launcher, started, market, marketSha, lumi, lumiSha, env }) {
  return new Promise((resolve, reject) => {
    const args = [
      "-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-File", script, "-LauncherPid", String(launcher.pid), "-StartedMs", String(started),
      "-Market", market, "-MarketSha", marketSha,
    ];
    if (lumi) args.push("-Lumi", lumi, "-LumiSha", lumiSha);
    const monitor = spawn(powershell, args, { windowsHide: true, stdio: ["pipe", "pipe", "ignore"], env });
    const lines = createInterface({ input: monitor.stdout });
    let child;
    let settled = false;
    const close = () => {
      if (!monitor.stdin.destroyed && !monitor.stdin.writableEnded) monitor.stdin.end();
    };
    const fail = () => {
      clearTimeout(timeout);
      if (!settled) {
        settled = true;
        reject(new Error("无法确认本次启动的私有远航版行情进程，请检查原版启动状态。"));
      }
      close();
    };
    const timeout = setTimeout(fail, 25000);
    monitor.once("error", fail);
    monitor.once("exit", fail);
    monitor.stdin.on("error", fail);
    lines.on("line", (line) => {
      let msg;
      try { msg = JSON.parse(line); } catch { return fail(); }
      if (msg.event === "ready" && !settled) {
        if (!Number.isSafeInteger(msg.pid) || msg.pid <= 0 || msg.pid === launcher.pid ||
            !/^\d{17,19}$/.test(msg.created) ||
            (msg.lumiPid && (!Number.isSafeInteger(msg.lumiPid) || msg.lumiPid <= 0 ||
              !/^\d{17,19}$/.test(msg.lumiCreated)))) return fail();
        clearTimeout(timeout);
        settled = true;
        child = Object.assign(new EventEmitter(), {
          pid: msg.pid, exitCode: null, created: msg.created, launcherPid: launcher.pid,
          lumiPid: msg.lumiPid || undefined, lumiCreated: msg.lumiCreated || undefined,
          release: close,
        });
        resolve(child);
      } else if (msg.event === "exit" && child) {
        child.exitCode = msg.code;
        child.emit("exit", child.exitCode);
      } else fail();
    });
  });
}

module.exports = { resolveLaunchFamily };
