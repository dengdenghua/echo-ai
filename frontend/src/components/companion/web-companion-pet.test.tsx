import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiGet, EchoAPIError } from "@/core/api/request";

const { apiGetMock } = vi.hoisted(() => ({
  apiGetMock: vi.fn(),
}));

vi.mock("@/core/api/request", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    apiGet: apiGetMock,
  };
});
import { setAssistantDisplayName } from "@/core/agents/assistant-naming";
import {
  PET_AGENT_MOOD_EVENT,
  type PetAgentInput,
  usePetAgentEvents,
} from "@/core/pet/use-pet-agent-events";
import { createCompanionActivityObserver } from "@/core/realtime/companion-activity";
import { renderWithProviders } from "@/test/harness";

import {
  COMPANION_HIDDEN_KEY,
  defaultCompanionPosition,
  saveCompanionPosition,
  setCompanionOverlayActive,
  setCompanionRightInset,
  setCompanionVisible,
} from "./companion-preferences";
import { resetCompanionStoreForTests } from "./companion-store";
import { WebCompanionPet } from "./web-companion-pet";

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <div data-testid="location-probe">{`${pathname}${search}`}</div>;
}

function PetEventsProbe({ input }: { input: PetAgentInput }) {
  usePetAgentEvents(input);
  return null;
}

describe("WebCompanionPet synchronization", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    resetCompanionStoreForTests();
    vi.mocked(apiGet).mockReset();
    vi.mocked(apiGet).mockResolvedValue({});
  });

  afterEach(() => {
    resetCompanionStoreForTests();
    vi.restoreAllMocks();
  });

  it("suppresses on auth routes and in Electron desktop host", () => {
    const loginView = renderWithProviders(<WebCompanionPet forceVisible />, {
      initialRoute: "/login",
      locale: "zh-CN",
    });
    expect(screen.queryByTestId("web-companion-pet")).not.toBeInTheDocument();
    loginView.unmount();

    window.echo = { isElectron: true };
    renderWithProviders(<WebCompanionPet forceVisible />, {
      initialRoute: "/workspace/community",
      locale: "zh-CN",
    });
    expect(screen.queryByTestId("web-companion-pet")).not.toBeInTheDocument();
  });

  it("navigates to Echo assistant persistent chat when idle pet is clicked", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <LocationProbe />
        <WebCompanionPet forceVisible />
      </>,
      {
        initialRoute: "/workspace/community",
        locale: "zh-CN",
      },
    );

    const trigger = screen.getByTestId("web-companion-trigger");
    await user.click(trigger);

    expect(screen.getByTestId("location-probe")).toHaveTextContent(
      "/workspace/realtime/echo-assistant?agent=echo",
    );
  });

  it("reflects realtime turn activity and transient pet mood events", () => {
    renderWithProviders(<WebCompanionPet forceVisible />, {
      initialRoute: "/workspace/realtime/echo-assistant?agent=echo",
      locale: "zh-CN",
    });

    const pet = screen.getByTestId("web-companion-pet");
    expect(pet).toHaveAttribute("data-mood", "idle");

    const observer = createCompanionActivityObserver();
    act(() => {
      observer.notification({
        method: "turn/started",
        params: {
          threadId: "thread-sync-1",
          turn: { id: "turn-sync-1", status: "inProgress" },
        },
      });
    });

    expect(pet).toHaveAttribute("data-mood", "thinking");
    expect(screen.getByTestId("web-companion-status")).toHaveTextContent("正在思考");

    act(() => {
      observer.notification({
        method: "item/agentMessage/delta",
        params: { threadId: "thread-sync-1", turnId: "turn-sync-1" },
      });
    });

    expect(pet).toHaveAttribute("data-mood", "working");
    expect(screen.getByTestId("web-companion-status")).toHaveTextContent("正在处理");

    act(() => {
      observer.notification({
        method: "turn/completed",
        params: {
          threadId: "thread-sync-1",
          turn: { id: "turn-sync-1", status: "completed" },
        },
      });
    });

    expect(pet).toHaveAttribute("data-mood", "idle");

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PET_AGENT_MOOD_EVENT, {
          detail: { mood: "thinking", event: "thinking" },
        }),
      );
    });
    expect(pet).toHaveAttribute("data-mood", "thinking");
  });

  it("hides into wake pill and restores visibility in sync with preferences", () => {
    renderWithProviders(<WebCompanionPet forceVisible />, {
      initialRoute: "/workspace/community",
      locale: "zh-CN",
    });

    fireEvent.click(screen.getByRole("button", { name: "打开桌宠菜单" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "收起桌宠" }));

    expect(window.localStorage.getItem(COMPANION_HIDDEN_KEY)).toBe("1");
    expect(screen.queryByTestId("web-companion-pet")).not.toBeInTheDocument();

    const wakeBtn = screen.getByTestId("web-companion-wake");
    expect(wakeBtn).toHaveTextContent("唤醒 Echo");
    fireEvent.click(wakeBtn);

    expect(window.localStorage.getItem(COMPANION_HIDDEN_KEY)).toBeNull();
    expect(screen.getByTestId("web-companion-pet")).toBeInTheDocument();

    act(() => {
      setCompanionVisible(false);
    });
    expect(screen.getByTestId("web-companion-wake")).toBeInTheDocument();
  });

  it("syncs assistant nickname changes across pet labels", () => {
    renderWithProviders(<WebCompanionPet forceVisible />, {
      initialRoute: "/workspace/community",
      locale: "zh-CN",
    });

    const trigger = screen.getByTestId("web-companion-trigger");
    expect(trigger.getAttribute("aria-label")).toContain("和 Echo 聊聊");

    act(() => {
      setAssistantDisplayName("小怪兽");
    });

    expect(trigger.getAttribute("aria-label")).toContain("和 小怪兽 聊聊");
  });

  it("ignores historical settled state on mount and celebrates only live transitions", () => {
    const { rerender } = renderWithProviders(
      <>
        <PetEventsProbe
          input={{
            runState: null,
            settled: true,
            failed: false,
            streaming: false,
          }}
        />
        <WebCompanionPet forceVisible />
      </>,
      {
        initialRoute: "/workspace/realtime/echo-assistant?agent=echo",
        locale: "zh-CN",
      },
    );

    const pet = screen.getByTestId("web-companion-pet");
    expect(pet).toHaveAttribute("data-mood", "idle");

    rerender(
      <>
        <PetEventsProbe
          input={{
            runState: "running",
            settled: false,
            failed: false,
            streaming: true,
          }}
        />
        <WebCompanionPet forceVisible />
      </>,
    );
    expect(pet).toHaveAttribute("data-mood", "thinking");

    rerender(
      <>
        <PetEventsProbe
          input={{
            runState: null,
            settled: true,
            failed: false,
            streaming: false,
          }}
        />
        <WebCompanionPet forceVisible />
      </>,
    );
    expect(pet).toHaveAttribute("data-mood", "success");
    expect(screen.getByTestId("web-companion-status")).toHaveTextContent("任务已完成");
  });

  it("avoids an open right panel visually without overwriting saved coordinates", () => {
    try {
      renderWithProviders(<WebCompanionPet forceVisible />, {
        initialRoute: "/workspace/realtime/new",
        locale: "zh-CN",
      });
      const pet = screen.getByTestId("web-companion-pet");
      const initialLeft = Number.parseFloat(pet.style.left);
      expect(pet).toHaveAttribute("data-avoiding-panel", "false");

      act(() => {
        setCompanionRightInset(420);
      });
      expect(pet).toHaveAttribute("data-avoiding-panel", "true");
      expect(Number.parseFloat(pet.style.left)).toBeLessThan(initialLeft);

      act(() => {
        setCompanionRightInset(0);
      });
      expect(pet).toHaveAttribute("data-avoiding-panel", "false");
      expect(Number.parseFloat(pet.style.left)).toBe(initialLeft);
    } finally {
      setCompanionRightInset(0);
    }
  });

  it("re-anchors to bottom-right on viewport restore unless a custom position is saved", () => {
    const setViewport = (width: number, height: number) => {
      Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
      Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
    };

    try {
      window.localStorage.clear();
      setViewport(1121, 909);
      const { unmount } = renderWithProviders(<WebCompanionPet forceVisible />, {
        initialRoute: "/workspace/realtime/new",
        locale: "zh-CN",
      });
      const pet = screen.getByTestId("web-companion-pet");
      expect(pet).toHaveClass("pointer-events-none");
      const expectedDefault = defaultCompanionPosition("/workspace/realtime/new");
      expect(Number.parseFloat(pet.style.left)).toBe(expectedDefault.x);
      expect(Number.parseFloat(pet.style.top)).toBe(expectedDefault.y);

      setViewport(960, 760);
      expect(Number.parseFloat(pet.style.left)).toBeLessThan(expectedDefault.x);
      expect(Number.parseFloat(pet.style.top)).toBeGreaterThanOrEqual(580);

      setViewport(1121, 909);
      expect(Number.parseFloat(pet.style.left)).toBe(expectedDefault.x);
      expect(Number.parseFloat(pet.style.top)).toBe(expectedDefault.y);

      unmount();

      saveCompanionPosition("/workspace/realtime/new", { x: 240, y: 310 });
      renderWithProviders(<WebCompanionPet forceVisible />, {
        initialRoute: "/workspace/realtime/new",
        locale: "zh-CN",
      });
      const savedPet = screen.getByTestId("web-companion-pet");
      setViewport(960, 760);
      setViewport(1121, 909);
      expect(Number.parseFloat(savedPet.style.left)).toBe(240);
      expect(Number.parseFloat(savedPet.style.top)).toBe(310);
    } finally {
      window.localStorage.clear();
      setViewport(1280, 800);
    }
  });

  it("stops polling when hidden and pauses periodic polling after 401 until focus", async () => {
    vi.useFakeTimers();
    let rejectTaskRuns = false;
    let taskRunCalls = 0;
    try {
      vi.mocked(apiGet).mockImplementation(async (path: string) => {
        if (path === "/api/task-runs") {
          taskRunCalls += 1;
          if (rejectTaskRuns) {
            throw new EchoAPIError("Unauthorized", 401, "unauthorized");
          }
        }
        return {};
      });

      renderWithProviders(<WebCompanionPet forceVisible />, {
        initialRoute: "/workspace/realtime/new",
        locale: "zh-CN",
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(taskRunCalls).toBe(1);

      act(() => {
        setCompanionVisible(false);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(12_000);
      });
      expect(taskRunCalls).toBe(1);

      rejectTaskRuns = true;
      act(() => {
        setCompanionVisible(true);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(taskRunCalls).toBe(2);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(12_000);
      });
      expect(taskRunCalls).toBe(2);

      rejectTaskRuns = false;
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(taskRunCalls).toBe(3);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_100);
      });
      expect(taskRunCalls).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fades out and suppresses interaction while a modal drawer overlay is active", () => {
    try {
      renderWithProviders(<WebCompanionPet forceVisible />, {
        initialRoute: "/workspace/realtime/new",
        locale: "zh-CN",
      });
      const pet = screen.getByTestId("web-companion-pet");
      const trigger = screen.getByTestId("web-companion-trigger");
      expect(pet).toHaveAttribute("data-overlay-suppressed", "false");
      expect(pet).toHaveClass("opacity-100");
      expect(trigger).not.toHaveAttribute("tabindex", "-1");

      act(() => {
        setCompanionOverlayActive(true);
      });
      expect(pet).toHaveAttribute("data-overlay-suppressed", "true");
      expect(pet).toHaveAttribute("aria-hidden", "true");
      expect(pet).toHaveClass("opacity-0");
      expect(trigger).toHaveAttribute("tabindex", "-1");

      act(() => {
        setCompanionOverlayActive(false);
      });
      expect(pet).toHaveAttribute("data-overlay-suppressed", "false");
      expect(pet).not.toHaveAttribute("aria-hidden");
      expect(pet).toHaveClass("opacity-100");
    } finally {
      setCompanionOverlayActive(false);
    }
  });
});
