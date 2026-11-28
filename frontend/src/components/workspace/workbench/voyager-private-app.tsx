import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { securitiesCopyFromFlag } from "@/core/i18n/locales/securities";
import { registerPageAgentCapability } from "@/core/page-agent-bridge";
import { registerVoyagerTrading } from "./voyager-trading";
import { registerVoyagerLiveTrading } from "./voyager-live-trading";
import { VoyagerTradingStatus } from "./voyager-trading-status";
import type { EchoElectronAPI } from "@/types/electron";

type Host = NonNullable<EchoElectronAPI["voyagerApp"]>;
type Status = Awaited<ReturnType<Host["status"]>>;
type Bounds = Parameters<Host["open"]>[0];
const hidden: Bounds = { x: 0, y: 0, width: 0, height: 0 };
const overlay = [
  '[role="dialog"]:not([data-state="closed"]):not([aria-hidden="true"])',
  '[role="alertdialog"]:not([data-state="closed"])',
  '[role="menu"]:not([data-state="closed"])',
  '[role="listbox"]:not([data-state="closed"])',
  '[data-slot="popover-content"][data-state="open"]',
].join(",");

function nativeRect(node: HTMLElement | null, active: boolean): Bounds {
  if (!node || !active || document.hidden) return hidden;
  const rect = node.getBoundingClientRect();
  let left = Math.max(0, rect.left);
  let top = Math.max(0, rect.top);
  let right = Math.min(window.innerWidth, rect.right);
  let bottom = Math.min(window.innerHeight, rect.bottom);
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const css = getComputedStyle(parent);
    const clipX = /^(auto|hidden|scroll|clip)$/.test(css.overflowX);
    const clipY = /^(auto|hidden|scroll|clip)$/.test(css.overflowY);
    if (!clipX && !clipY) continue;
    const box = parent.getBoundingClientRect();
    if (clipX) {
      left = Math.max(left, box.left);
      right = Math.min(right, box.right);
    }
    if (clipY) {
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
  }
  if (right <= left || bottom <= top) return hidden;
  for (const el of document.querySelectorAll<HTMLElement>(overlay)) {
    if (
      el.closest("[hidden], [aria-hidden=true]") ||
      !(el.checkVisibility
        ? el.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          })
        : getComputedStyle(el).visibility !== "hidden" &&
          getComputedStyle(el).opacity !== "0")
    )
      continue;
    const bounds = el.getBoundingClientRect();
    if (
      bounds.width &&
      bounds.height &&
      bounds.left < right &&
      bounds.right > left &&
      bounds.top < bottom &&
      bounds.bottom > top
    )
      return hidden;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

const owners = new WeakMap<Host, object>();
const opening = new WeakMap<Host, Promise<Status>>();
function mountWorkspace(host: Host, rect: Bounds) {
  const current = opening.get(host);
  if (current) return current;
  const request = host.open(rect).finally(() => opening.delete(host));
  opening.set(host, request);
  return request;
}

export function VoyagerPrivateApp({
  zh,
  active = true,
}: {
  zh: boolean;
  active?: boolean;
}) {
  const copy = securitiesCopyFromFlag(zh).voyagerPrivateApp;
  const host =
    window.echo?.isElectron && window.echo.platform === "win32"
      ? window.echo.voyagerApp
      : undefined;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"install" | "open" | null>(null);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const owner = useRef({});
  const pending = useRef(false);
  const generation = useRef(0);
  const activeNow = useRef(active);
  const syncBounds = useRef<(() => void) | null>(null);
  const running = useRef(false);
  const attempted = useRef(false);
  const [retry, setRetry] = useState(0);
  useLayoutEffect(() => {
    activeNow.current = active;
    syncBounds.current?.();
  }, [active]);
  const apply = useCallback((next: Status) => {
    running.current = next.state === "running";
    if (running.current) attempted.current = true;
    setStatus((last) =>
      last?.state === next.state &&
      last.version === next.version &&
      last.view === next.view
        ? last
        : next,
    );
  }, []);
  useLayoutEffect(() => {
    if (!host) return;
    const currentOwner = owner.current;
    const generationRef = generation;
    const runningRef = running;
    const pendingRef = pending;
    owners.set(host, currentOwner);
    return () => {
      generationRef.current++;
      if (owners.get(host) === currentOwner) {
        owners.delete(host);
        if (runningRef.current || pendingRef.current)
          void host.resize(hidden).catch(() => {});
      }
    };
  }, [host]);
  useEffect(() => {
    if (!host || !active) return;
    let live = true;
    let checking = false;
    async function refresh() {
      if (!host || !live || checking || pending.current) return;
      const checked = generation.current;
      checking = true;
      try {
        const next = await host.status();
        if (live && generation.current === checked) apply(next);
      } catch (cause) {
        if (live && generation.current === checked)
          setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        checking = false;
      }
    }
    const onFocus = () => {
      void refresh();
    };
    void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      live = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [host, active, retry, apply]);
  const act = useCallback(
    async (action: "install" | "open") => {
      if (!host || !activeNow.current || owners.get(host) !== owner.current)
        throw new Error("远航版工作区已切换。");
      if (pending.current) {
        const request = action === "open" && opening.get(host);
        if (request) return request;
        throw new Error("上一项远航版操作仍在进行。");
      }
      const rect = nativeRect(box.current, activeNow.current);
      if (action === "open" && !rect.width)
        throw new Error("当前工作区不可见。");
      if (action === "open") attempted.current = true;
      pending.current = true;
      const current = ++generation.current;
      setBusy(action);
      setError("");
      try {
        const next =
          action === "open"
            ? await mountWorkspace(host, rect)
            : await host.install();
        if (
          current !== generation.current ||
          owners.get(host) !== owner.current
        ) {
          if (!owners.has(host) && next.state === "running")
            await host.resize(hidden);
          throw new Error("远航版工作区已切换。");
        }
        apply(next);
        if (next.state === "running" && !activeNow.current)
          await host.resize(hidden);
        return next;
      } catch (cause) {
        if (
          current === generation.current &&
          owners.get(host) === owner.current
        )
          setError(cause instanceof Error ? cause.message : String(cause));
        throw cause;
      } finally {
        pending.current = false;
        if (owners.get(host) === owner.current) setBusy(null);
      }
    },
    [host, apply],
  );
  useLayoutEffect(() => {
    const state = status?.state;
    if (!host || (state !== "running" && state !== "installed")) return;
    let live = true;
    let frame = 0;
    let last = "";
    let sending = false;
    let again = false;
    async function update(probe = false) {
      if (!host || !live) return;
      if (sending) {
        again = true;
        return;
      }
      const rect = nativeRect(box.current, activeNow.current);
      if (state === "installed") {
        if (!attempted.current && !pending.current && rect.width)
          await act("open").catch(() => {});
        return;
      }
      const key = [rect.x, rect.y, rect.width, rect.height].join(",");
      if (key === last && (!probe || !rect.width)) return;
      last = key;
      sending = true;
      try {
        const next = await host.resize(rect);
        if (live) {
          apply(next);
          if (next.state === "installed") setError(copy.exited);
          else if (next.state === "running" && rect.width > 0)
            setError("");
        }
      } catch (cause) {
        if (live) {
          last = "";
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      } finally {
        sending = false;
        if (again && live) {
          again = false;
          schedule();
        }
      }
    }
    function schedule() {
      if (live && !frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          void update();
        });
      }
    }
    const visibilityChanged = () => {
      void update();
    };
    syncBounds.current = visibilityChanged;
    void update();
    // Voyager can replace its onboarding HWND without moving the DOM. A
    // visible resize lets the native host validate and remount its current HWND.
    const timer = window.setInterval(() => {
      if (activeNow.current && !document.hidden && !sending && !pending.current)
        void update(true);
    }, 5000);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedule)
        : null;
    if (box.current) observer?.observe(box.current);
    const overlays = new MutationObserver(schedule);
    overlays.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "aria-hidden",
        "class",
        "data-state",
        "hidden",
        "open",
        "style",
      ],
    });
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", visibilityChanged);
    document.addEventListener("transitionend", schedule);
    document.addEventListener("animationend", schedule);
    return () => {
      live = false;
      syncBounds.current = null;
      window.clearInterval(timer);
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      overlays.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", visibilityChanged);
      document.removeEventListener("transitionend", schedule);
      document.removeEventListener("animationend", schedule);
    };
  }, [host, status?.state, apply, act, copy.exited, retry]);
  useEffect(() => {
    if (!host || !active) return;
    const options = {
      risk: "low" as const,
      riskReasons: [],
      requiresConfirmation: false,
    };
    const offTrading = registerVoyagerTrading();
    const offLive = registerVoyagerLiveTrading();
    const offStatus = registerPageAgentCapability({
      ...options,
      id: "voyager.status",
      label: "查看远航版当前状态",
      description:
        "查询 Echo 安装的同花顺远航版版本和原版窗口。view=login 表示需要用户登录，main 表示已识别行情页面，unknown 表示尚未识别。",
      run: () => host.status(),
    });
    const offOpen = registerPageAgentCapability({
      ...options,
      id: "voyager.open",
      label: "打开同花顺远航版原版",
      description:
        "在当前工作区打开已经安装的同花顺远航版，返回实际窗口状态。遇到登录页请让用户在原版内自行登录。",
      run: async () => {
        const current = await host.status();
        return current.state === "running" ? current : act("open");
      },
    });
    const offChart = registerPageAgentCapability({
      ...options,
      id: "voyager.selectChart",
      label: "切换原版的分时或 K 线图",
      description:
        "在远航版当前证券的原版行情页面切换图表。成功时返回已选中的页签；原版未显示图表控件时会返回原因。",
      inputSchema: { tab: ["intraday", "candles"] },
      run: (input) => {
        const tab = input?.tab;
        if (tab !== "intraday" && tab !== "candles")
          throw new Error("请选择 intraday（分时）或 candles（K 线）。");
        if (
          pending.current ||
          !nativeRect(box.current, activeNow.current).width
        )
          throw new Error("请等远航版操作完成，并确保原版工作区可见。");
        return host.navigateMarketTab(tab);
      },
    });
    const offMarketPage = registerPageAgentCapability({
      ...options,
      id: "voyager.openMarketPage",
      label: "切换原版行情页面",
      description: "在当前远航版窗口切换上方的自选、个股或港股行情页，检查实际选中标记后返回页面；如果已选中则保持当前页。",
      inputSchema: { page: ["watchlist", "stock", "hkEquities"] },
      run: (input) => {
        const page = input?.page;
        if (page !== "watchlist" && page !== "stock" && page !== "hkEquities")
          throw new Error("请选择 watchlist（自选）、stock（个股）或 hkEquities（港股）。");
        if (pending.current || !nativeRect(box.current, activeNow.current).width)
          throw new Error("请等待当前操作完成，并确保远航版工作区可见。");
        return host.navigateMarketPage(page);
      },
    });
    return () => {
      offMarketPage();
      offLive();
      offTrading();
      offStatus();
      offOpen();
      offChart();
    };
  }, [host, active, act]);
  const check = () => {
    attempted.current = false;
    setError("");
    setStatus(null);
    setRetry((value) => value + 1);
  };
  let message: string | undefined;
  if (!host) {
    message = copy.hostUnavailable;
  } else if (busy === "install") {
    message = copy.installing;
  } else if (!error && !status) {
    message = copy.checking;
  } else if (!error && status?.state === "installed") {
    message = copy.loading;
  }
  return (
    <section
      hidden={!active}
      aria-label={copy.sectionAria}
      className={active ? "flex min-h-0 min-w-0 flex-1 flex-col" : "hidden"}
    >
      {error && (
        <div role="alert" className="flex items-center gap-2 px-4 py-2 text-sm">
          {error}
          <Button
            size="sm"
            variant="ghost"
            disabled={busy !== null}
            onClick={check}
          >
            {copy.retry}
          </Button>
        </div>
      )}
      <div ref={box} data-voyager-viewport className="relative min-h-0 flex-1">
        {message && (
          <p role="status" className="m-4 text-sm text-muted-foreground">
            {message}
          </p>
        )}
        {host && status?.state === "absent" && !busy && !error && (
          <Button
            className="m-4"
            size="sm"
            onClick={() => void act("install").catch(() => {})}
          >
            {copy.installButton}
          </Button>
        )}
      </div>
      {active && host && <VoyagerTradingStatus zh={zh} version={status?.version} />}
    </section>
  );
}
