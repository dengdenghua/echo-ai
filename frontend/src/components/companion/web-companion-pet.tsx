/**
 * Floating draggable 回芽 desktop pet synchronized with Echo Assistant's live
 * state, nickname, and conversation route in Web mode.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAssistantDisplayName } from "@/core/agents/assistant-naming";
import { useI18n } from "@/core/i18n/hooks";
import { companionCopy, statusLabelFor } from "@/core/i18n/locales/companion";

import {
  COMPANION_DROPLET_URL,
  moodIndicatorColor,
} from "./companion-clips";
import {
  COMPANION_GREET_EVENT,
  COMPANION_OVERLAY_EVENT,
  COMPANION_PET_WIDTH,
  COMPANION_PREFS_EVENT,
  COMPANION_RIGHT_INSET_EVENT,
  clampCompanionPosition,
  defaultCompanionPosition,
  hasSavedCompanionPosition,
  isNativeDesktopCompanionHost,
  loadSavedCompanionPosition,
  readCompanionOverlayActive,
  readCompanionRightInset,
  resetCompanionPosition,
  saveCompanionPosition,
  useCompanionVisibility,
} from "./companion-preferences";
import { type OneShotClip, useCompanionSpriteCanvas } from "./companion-sprite";
import {
  ECHO_PET_CHAT_ROUTE,
  setCompanionExecutionEngine,
  useCompanionProjection,
} from "./companion-store";
import {
  type CompanionTargetSpec,
  WebCompanionMenu,
} from "./web-companion-menu";

const HIDDEN_PREFIXES = [
  "/login",
  "/register",
  "/about",
  "/terms",
  "/privacy",
  "/share/",
] as const;

export function WebCompanionPet({
  forceVisible = false,
}: {
  forceVisible?: boolean;
}) {
  const { locale } = useI18n();
  const copy = companionCopy(locale);
  const petName = useAssistantDisplayName();
  const location = useLocation();
  const navigate = useNavigate();

  const shouldSuppress =
    isNativeDesktopCompanionHost() ||
    (import.meta.env.MODE === "test" && !forceVisible) ||
    location.pathname === "/" ||
    HIDDEN_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));

  const [visible, setVisible] = useCompanionVisibility();
  const [fullscreenQuiet, setFullscreenQuiet] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [greetNonce, setGreetNonce] = useState(0);
  const [pos, setPos] = useState<{ x: number; y: number }>(() =>
    loadSavedCompanionPosition(location.pathname),
  );
  const [rightInsetPx, setRightInsetPx] = useState<number>(() =>
    readCompanionRightInset(),
  );
  const [overlayActive, setOverlayActive] = useState<boolean>(() =>
    readCompanionOverlayActive(),
  );
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280,
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const oneShotRef = useRef<OneShotClip | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const effectiveActive = !shouldSuppress && visible && !fullscreenQuiet;
  const projection = useCompanionProjection(effectiveActive);
  const canvasReady = useCompanionSpriteCanvas({
    canvasRef,
    active: effectiveActive,
    mood: projection.mood,
    oneShotRef,
    greetNonce,
  });

  useEffect(() => {
    setPos(loadSavedCompanionPosition(location.pathname));
  }, [location.pathname]);

  useEffect(() => {
    if (shouldSuppress) return;
    const onResize = () => {
      setViewportWidth(window.innerWidth);
      setPos((prev) =>
        hasSavedCompanionPosition(location.pathname)
          ? clampCompanionPosition(prev.x, prev.y, location.pathname)
          : defaultCompanionPosition(location.pathname),
      );
    };
    const onRightInset = (event: Event) => {
      if (!(event instanceof CustomEvent)) {
        setRightInsetPx(readCompanionRightInset());
        return;
      }
      const detail: unknown = event.detail;
      const inset =
        typeof detail === "object" && detail !== null
          ? Reflect.get(detail, "insetPx")
          : undefined;
      setRightInsetPx(
        typeof inset === "number" ? inset : readCompanionRightInset(),
      );
    };
    const onPrefs = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const detail: unknown = event.detail;
      if (
        typeof detail === "object" &&
        detail !== null &&
        Reflect.get(detail, "action") === "reset-position"
      ) {
        setPos(defaultCompanionPosition(location.pathname));
      }
    };
    const onOverlay = (event: Event) => {
      if (!(event instanceof CustomEvent)) {
        setOverlayActive(readCompanionOverlayActive());
        return;
      }
      const detail: unknown = event.detail;
      const nextActive =
        typeof detail === "object" && detail !== null
          ? Boolean(Reflect.get(detail, "active"))
          : readCompanionOverlayActive();
      setOverlayActive(nextActive);
      if (nextActive) setMenuOpen(false);
    };
    const onGreet = () => setGreetNonce((n) => n + 1);
    const onFullscreen = () =>
      setFullscreenQuiet(Boolean(document.fullscreenElement));

    onFullscreen();
    setViewportWidth(window.innerWidth);
    setRightInsetPx(readCompanionRightInset());
    setOverlayActive(readCompanionOverlayActive());
    window.addEventListener("resize", onResize);
    window.addEventListener(COMPANION_RIGHT_INSET_EVENT, onRightInset);
    window.addEventListener(COMPANION_OVERLAY_EVENT, onOverlay);
    window.addEventListener(COMPANION_PREFS_EVENT, onPrefs);
    window.addEventListener(COMPANION_GREET_EVENT, onGreet);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener(COMPANION_RIGHT_INSET_EVENT, onRightInset);
      window.removeEventListener(COMPANION_OVERLAY_EVENT, onOverlay);
      window.removeEventListener(COMPANION_PREFS_EVENT, onPrefs);
      window.removeEventListener(COMPANION_GREET_EVENT, onGreet);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [shouldSuppress, location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: PointerEvent) => {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const openTarget = useCallback(
    (target: CompanionTargetSpec) => {
      setMenuOpen(false);
      setGreetNonce((n) => n + 1);
      if (target.engine) {
        setCompanionExecutionEngine(
          target.engine,
          location.pathname,
          target.threadId,
        );
        if (!target.agentId && !target.route && !target.threadId) return;
      }
      if (target.route) {
        void navigate(
          target.route.startsWith("/") ? target.route : "/workspace/devices",
        );
        return;
      }
      if (target.agentId) {
        const base =
          target.agentId === "echo"
            ? "/workspace/realtime/echo-assistant"
            : `/workspace/realtime/${target.threadId || "new"}`;
        void navigate(`${base}?agent=${encodeURIComponent(target.agentId)}`);
        return;
      }
      if (target.threadId) {
        void navigate(`/workspace/realtime/${target.threadId}`);
        return;
      }
      void navigate(ECHO_PET_CHAT_ROUTE);
    },
    [location.pathname, navigate],
  );

  const handlePrimaryClick = useCallback(() => {
    if (projection.continuityApprovalCount > 0 && !projection.threadId) {
      openTarget({ route: projection.continuityRoute || "/workspace/devices" });
      return;
    }
    openTarget({ threadId: projection.threadId });
  }, [
    openTarget,
    projection.continuityApprovalCount,
    projection.continuityRoute,
    projection.threadId,
  ]);

  if (shouldSuppress || fullscreenQuiet) return null;

  if (!visible) {
    return (
      <button
        type="button"
        data-testid="web-companion-wake"
        onClick={() => {
          setVisible(true);
          setGreetNonce((n) => n + 1);
        }}
        title={copy.wakeTitle(petName)}
        style={{ right: `${rightInsetPx > 0 ? rightInsetPx + 16 : 16}px` }}
        className="fixed bottom-4 z-[90] flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md transition-[right,transform] duration-200 hover:scale-105"
      >
        <img
          src={COMPANION_DROPLET_URL}
          alt=""
          className="h-4 w-4 object-contain"
        />
        <span>{copy.wakeLabel(petName)}</span>
      </button>
    );
  }

  const avoidMaxX =
    rightInsetPx > 0
      ? Math.max(12, viewportWidth - rightInsetPx - COMPANION_PET_WIDTH - 16)
      : Number.POSITIVE_INFINITY;
  const avoidingPanel = !dragging && rightInsetPx > 0 && pos.x > avoidMaxX;
  const renderX = avoidingPanel ? avoidMaxX : pos.x;

  const statusText = projection.isContinuityWaiting
    ? copy.statusLabels.continuityApproval
    : statusLabelFor(copy, projection.status, projection.phase);

  return (
    <div
      ref={rootRef}
      data-testid="web-companion-pet"
      data-mood={projection.mood}
      data-attention={String(projection.attention)}
      data-avoiding-panel={String(avoidingPanel)}
      data-overlay-suppressed={String(overlayActive)}
      aria-hidden={overlayActive || undefined}
      style={{ left: `${renderX}px`, top: `${pos.y}px` }}
      className={`group pointer-events-none fixed z-[90] flex w-[128px] select-none flex-col items-center ${
        dragging
          ? ""
          : "transition-[left,top,opacity] duration-200 ease-out"
      } ${overlayActive ? "opacity-0" : "opacity-100"}`}
      onContextMenu={(event) => {
        if (overlayActive) return;
        event.preventDefault();
        setMenuOpen((open) => !open);
      }}
    >
      <div
        role="status"
        aria-live="polite"
        className={`mb-1 flex max-w-[200px] items-center gap-1.5 rounded-full border border-border bg-popover/95 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground shadow-md backdrop-blur-md transition-all duration-150 ${
          overlayActive
            ? "pointer-events-none translate-y-1 opacity-0"
            : projection.attention || menuOpen
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-1 opacity-0 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100"
        }`}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: moodIndicatorColor(projection.mood) }}
        />
        <span data-testid="web-companion-status" className="truncate">
          {statusText}
        </span>
        {projection.activeCount > 1 ? (
          <span className="text-xs text-muted-foreground">
            · {projection.activeCount}
          </span>
        ) : null}
        <button
          type="button"
          tabIndex={overlayActive ? -1 : undefined}
          aria-label={copy.menuAriaLabel}
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          className="ml-0.5 rounded px-1 text-xs text-muted-foreground hover:bg-muted"
        >
          ⋮
        </button>
      </div>

      <button
        type="button"
        data-testid="web-companion-trigger"
        tabIndex={overlayActive ? -1 : undefined}
        aria-label={copy.triggerAriaLabel(petName, statusText, projection.meta)}
        title={copy.triggerTitle(petName, projection.meta)}
        className={`relative h-[104px] w-[104px] appearance-none border-0 bg-transparent p-0 outline-none focus-visible:drop-shadow-[0_0_4px_#448a9f] ${
          overlayActive ? "pointer-events-none" : "pointer-events-auto"
        } ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          dragRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            origX: renderX,
            origY: pos.y,
            moved: false,
          };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag) return;
          const dx = event.clientX - drag.startX;
          const dy = event.clientY - drag.startY;
          if (!drag.moved && Math.hypot(dx, dy) >= 5) {
            drag.moved = true;
            setDragging(true);
          }
          if (drag.moved) {
            setPos(
              clampCompanionPosition(
                drag.origX + dx,
                drag.origY + dy,
                location.pathname,
              ),
            );
          }
        }}
        onPointerUp={(event) => {
          const drag = dragRef.current;
          dragRef.current = null;
          setDragging(false);
          if (!drag) return;
          if (drag.moved) {
            const next = clampCompanionPosition(
              drag.origX + (event.clientX - drag.startX),
              drag.origY + (event.clientY - drag.startY),
              location.pathname,
            );
            setPos(next);
            saveCompanionPosition(location.pathname, next);
            return;
          }
          handlePrimaryClick();
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onClick={(event) => {
          if (event.detail === 0) handlePrimaryClick();
        }}
      >
        <img
          src={COMPANION_DROPLET_URL}
          alt={copy.characterAlt(petName)}
          draggable={false}
          hidden={canvasReady}
          className="h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(24,62,74,0.2)]"
        />
        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          aria-hidden="true"
          hidden={!canvasReady}
          className="h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(24,62,74,0.2)]"
        />
      </button>

      {projection.title ? (
        <div
          data-testid="web-companion-detail"
          className={`max-w-[168px] truncate rounded-md border border-border-subtle bg-popover/90 px-1.5 py-0.5 text-xs text-popover-foreground shadow-sm transition-opacity duration-150 ${
            projection.attention ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {projection.title}
        </div>
      ) : null}

      {projection.meta ? (
        <span
          data-testid="web-companion-meta"
          className={`mt-0.5 max-w-[168px] truncate rounded-md bg-muted/90 px-1.5 py-0.5 text-xs text-muted-foreground shadow-sm transition-opacity duration-150 ${
            projection.attention ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {projection.meta}
        </span>
      ) : null}

      {menuOpen ? (
        <div className="pointer-events-auto">
          <WebCompanionMenu
            petName={petName}
            copy={copy}
            projection={projection}
            onOpenTarget={openTarget}
            onResetPosition={() => {
              setMenuOpen(false);
              resetCompanionPosition();
            }}
            onHide={() => {
              setMenuOpen(false);
              setVisible(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
