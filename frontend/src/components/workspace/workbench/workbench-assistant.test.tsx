import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  installPageAgentBridge,
  registerPageAgentCapability,
} from "@/core/page-agent-bridge";
import { renderWithProviders } from "@/test/harness";

import { WorkbenchApplicationLayout } from "./workbench-application-layout";
import { VoyagerPrivateApp } from "./voyager-private-app";

const threadMocks = vi.hoisted(() => ({
  messages: [] as Array<{
    id: string;
    type: "human" | "ai";
    content: string;
  }>,
  isLoading: false,
  error: null as Error | null,
  connectionPhase: "ready",
  subscribe: vi.fn(),
  sendMessage: vi.fn(),
  stop: vi.fn(),
}));

vi.mock("@/core/threads/hooks", () => ({
  useThreadStream: (options: { threadId: string }) => {
    threadMocks.subscribe(options);
    return [
    {
      messages: threadMocks.messages,
      isLoading: threadMocks.isLoading,
      error: threadMocks.error,
      connectionPhase: threadMocks.connectionPhase,
      stop: threadMocks.stop,
    },
    threadMocks.sendMessage,
    ];
  },
}));

vi.mock("@/core/agents/hooks", () => ({
  useAgents: () => ({
    agents: [
      {
        name: "general",
        display_name: "白幽灵",
        description: "通用协调助手",
      },
    ],
  }),
}));

vi.mock("@/core/workbench/use-workbench-packages", () => ({
  useWorkbenchPackages: () => ({
    installedSet: new Set(["projects"]),
    packageStatuses: new Map(),
    runtimeStatuses: new Map(),
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
    invalidate: vi.fn(),
  }),
}));

vi.mock("@/components/store/use-personal-apps", () => ({
  usePersonalApps: () => ({
    data: { apps: [] },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const folderSwitchSpy = vi.fn();
const sendDraftSpy = vi.fn();

function MockMailStage() {
  useEffect(() => {
    const cleanups = [
      registerPageAgentCapability({
        id: "mail.switchFolder",
        label: "切换邮箱文件夹",
        description: "Mock folder switch",
        risk: "low",
        riskReasons: [],
        requiresConfirmation: false,
        run: (input) => {
          folderSwitchSpy(input);
          return { folder: input?.folder ?? "inbox" };
        },
      }),
      registerPageAgentCapability({
        id: "mail.sendDraft",
        label: "发送当前邮件",
        description: "High-risk mail send",
        risk: "high",
        riskReasons: ["send"],
        requiresConfirmation: true,
        run: () => {
          sendDraftSpy();
          return { sent: true };
        },
      }),
    ];
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  return <div data-testid="mock-mail-stage">收件箱内容区</div>;
}

describe("Workbench AI Copilot", () => {
  beforeEach(() => {
    localStorage.clear();
    installPageAgentBridge();
    threadMocks.messages = [];
    threadMocks.isLoading = false;
    threadMocks.error = null;
    threadMocks.connectionPhase = "ready";
    threadMocks.subscribe.mockClear();
    threadMocks.sendMessage.mockReset();
    threadMocks.stop.mockReset();
    folderSwitchSpy.mockReset();
    sendDraftSpy.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderMailWorkbench() {
    return renderWithProviders(
      <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
        <Routes>
          <Route path="/workspace/mail" element={<MockMailStage />} />
        </Routes>
      </WorkbenchApplicationLayout>,
      { initialRoute: "/workspace/mail", locale: "zh-CN" },
    );
  }

  it("subscribes to a valid realtime thread and starts a distinct thread for a new chat", async () => {
    const user = userEvent.setup();
    renderMailWorkbench();
    await user.click(screen.getByTestId("workbench-ai-toggle"));
    await user.click(screen.getByRole("button", { name: "展开对话记录" }));
    const initial = threadMocks.subscribe.mock.lastCall?.[0].threadId;
    const realtimeThreadId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
    expect(initial).toMatch(realtimeThreadId);
    await user.click(screen.getByTestId("workbench-ai-new-chat"));
    const next = threadMocks.subscribe.mock.lastCall?.[0].threadId;
    expect(next).toMatch(realtimeThreadId);
    expect(next).not.toBe(initial);
  });

  it("shows turn failures and connection recovery errors with history collapsed", async () => {
    const user = userEvent.setup();
    threadMocks.error = new Error("session unavailable");
    const view = renderMailWorkbench();
    await user.click(screen.getByTestId("workbench-ai-toggle"));
    expect(screen.getByRole("alert")).toHaveTextContent("session unavailable");
    threadMocks.error = null;
    threadMocks.connectionPhase = "recovery_error";
    view.rerender(
      <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
        <Routes>
          <Route path="/workspace/mail" element={<MockMailStage />} />
        </Routes>
      </WorkbenchApplicationLayout>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(/连接恢复失败/);
  });

  it.each([
    [1149, "docked"],
    [670, "stacked"],
  ])("reserves space for Voyager at %ipx and gives it back when chat closes", async (width, placement) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, Number(width), 600),
    );
    vi.stubGlobal("echo", { isElectron: true, platform: "win32" });
    try {
      const user = userEvent.setup();
      renderWithProviders(
        <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
          <div />
        </WorkbenchApplicationLayout>,
        { initialRoute: "/workspace/securities", locale: "zh-CN" },
      );
      const toggle = screen.getByTestId("workbench-ai-toggle");
      const surface = screen.getByTestId("workbench-assistant-surface");
      expect(toggle).toHaveAttribute("aria-pressed", "true");
      expect(surface).toBeVisible();
      expect(surface).toHaveAccessibleName("Echo Agent");
      expect(surface).toHaveAttribute("data-presentation", placement);
      expect(surface).not.toHaveClass("absolute");
      expect(surface.parentElement).toHaveClass("grid");
      expect(screen.getByTestId("workbench-stage")).toHaveClass("col-start-2");
      if (placement === "docked") {
        expect(surface).toHaveClass("col-start-1", "border-r");
        const divider = within(surface).getByRole("separator");
        const original = Number(divider.getAttribute("aria-valuenow"));
        fireEvent.keyDown(divider, { key: "ArrowRight" });
        expect(divider).toHaveAttribute("aria-valuenow", String(original + 20));
      } else {
        expect(surface).toHaveClass("row-start-2", "col-span-full");
      }
      expect(screen.queryByRole("button", { name: "悬浮聊天" })).toBeNull();
      await user.click(toggle);
      expect(surface).toHaveStyle({ display: "none" });
      expect(localStorage.getItem("echo:workbench:copilot-open.v1")).toBeNull();
      fireEvent.keyDown(window, { key: "j", ctrlKey: true });
      expect(screen.getAllByTestId("workbench-assistant-surface")).toEqual([surface]);
      expect(surface).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps the analysis page on its own assistant preference", () => {
    vi.stubGlobal("echo", { isElectron: true, platform: "win32" });
    try {
      renderWithProviders(
        <WorkbenchApplicationLayout returnTo="/workspace/realtime/new"><div /></WorkbenchApplicationLayout>,
        { initialRoute: "/workspace/securities?view=analysis", locale: "zh-CN" },
      );
      expect(screen.getByTestId("workbench-ai-toggle")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByTestId("workbench-assistant-surface")).toHaveAccessibleName("");
      expect(screen.getByTestId("workbench-stage")).not.toHaveClass("col-start-2");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("restores only the original securities agent preference after leaving and reopening the app", async () => {
    vi.stubGlobal("echo", { isElectron: true, platform: "win32" });
    try {
      const user = userEvent.setup();
      renderWithProviders(
        <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
          <Link to="/workspace/workbench">测试返回工作台</Link>
          <Link to="/workspace/securities">测试打开远航版</Link>
        </WorkbenchApplicationLayout>,
        { initialRoute: "/workspace/securities", locale: "zh-CN" },
      );
      const toggle = screen.getByTestId("workbench-ai-toggle");
      expect(toggle).toHaveAttribute("aria-pressed", "true");
      await user.click(screen.getByRole("link", { name: "测试返回工作台" }));
      expect(toggle).toHaveAttribute("aria-pressed", "false");
      await user.click(screen.getByRole("link", { name: "测试打开远航版" }));
      expect(toggle).toHaveAttribute("aria-pressed", "true");
      await user.click(toggle);
      await user.click(screen.getByRole("link", { name: "测试返回工作台" }));
      await user.click(screen.getByRole("link", { name: "测试打开远航版" }));
      expect(toggle).toHaveAttribute("aria-pressed", "false");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("sends a market navigation action through the selected Echo agent and returns the native result", async () => {
    const state = { state: "running", view: "main" };
    const host = {
      status: vi.fn(async () => state),
      resize: vi.fn(async () => state),
      navigateMarketPage: vi.fn(async (page: string) => ({ ...state, page, changed: true })),
    };
    vi.stubGlobal("echo", { isElectron: true, platform: "win32", voyagerApp: host });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 1149, 600));
    localStorage.setItem("echo.active-agent", "luna");
    try {
      const content = () => (
        <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
          <VoyagerPrivateApp zh />
        </WorkbenchApplicationLayout>
      );
      const view = renderWithProviders(content(), { initialRoute: "/workspace/securities", locale: "zh-CN" });
      const user = userEvent.setup();
      await waitFor(() => expect(host.resize).toHaveBeenCalled());
      await user.click(screen.getByRole("button", { name: "看个股" }));
      expect(threadMocks.subscribe).toHaveBeenCalledWith(expect.objectContaining({
        context: { agent_name: "luna", mode: "chat" },
      }));
      const [threadId, prompt] = threadMocks.sendMessage.mock.calls[0]!;
      expect(prompt.text).toContain("voyager.openMarketPage");
      threadMocks.messages = [{
        id: "chart-action",
        type: "ai",
        content: ['```action', '{"type":"pageCapability","id":"voyager.openMarketPage","input":{"page":"stock"}}', '```'].join("\n"),
      }];
      view.rerender(content());
      await waitFor(() => expect(host.navigateMarketPage).toHaveBeenCalledExactlyOnceWith("stock"));
      await waitFor(() => expect(threadMocks.sendMessage).toHaveBeenCalledTimes(2));
      const [resultThread, result] = threadMocks.sendMessage.mock.calls[1]!;
      expect(resultThread).toBe(threadId);
      expect(result.text).toContain("stock");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("toggles via header button & Ctrl+J, shows Mail quick actions, and leaves an active dot on minimize", async () => {
    const user = userEvent.setup();
    renderMailWorkbench();

    const toggle = screen.getByTestId("workbench-ai-toggle");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("workbench-ai-active-dot")).toBeNull();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    const surface = screen.getByTestId("workbench-assistant-surface");
    expect(surface).toBeVisible();
    await user.click(screen.getByRole("button", { name: "展开对话记录" }));
    expect(screen.getByTestId("workbench-ai-app-badge")).toHaveTextContent(
      "邮箱",
    );

    const quick = screen.getByTestId("workbench-ai-quick-actions");
    expect(within(quick).getByRole("button", { name: "总结当前邮件" })).toBeTruthy();
    expect(within(quick).getByRole("button", { name: "筛选未读邮件" })).toBeTruthy();
    expect(within(quick).getByRole("button", { name: "起草回复" })).toBeTruthy();
    expect(within(quick).getByRole("button", { name: "整理待办" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "j", ctrlKey: true });
    await waitFor(() => {
      expect(screen.getByTestId("workbench-assistant-surface")).toHaveStyle({
        display: "none",
      });
    });
    expect(screen.getByTestId("workbench-ai-active-dot")).toBeVisible();
    expect(screen.queryByRole("button", { name: /继续对话/ })).toBeNull();
  });

  it("drives safe Workbench capabilities automatically in AUTO mode and pauses high-risk actions for confirmation", async () => {
    const user = userEvent.setup();
    const view = renderMailWorkbench();

    await user.click(screen.getByTestId("workbench-ai-toggle"));
    await user.click(screen.getByRole("button", { name: "展开对话记录" }));

    const input = screen.getByTestId("workbench-ai-input");
    await user.type(input, "切到已发送{Enter}");
    expect(threadMocks.sendMessage).toHaveBeenCalledTimes(1);

    threadMocks.messages = [
      { id: "u-1", type: "human", content: "切到已发送" },
      {
        id: "ai-1",
        type: "ai",
        content: [
          "我先切换到已发送文件夹。",
          "```action",
          '{"type":"pageCapability","id":"mail.switchFolder","input":{"folder":"sent"}}',
          "```",
        ].join("\n"),
      },
    ];
    view.rerender(
      <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
        <Routes>
          <Route path="/workspace/mail" element={<MockMailStage />} />
        </Routes>
      </WorkbenchApplicationLayout>,
    );

    await waitFor(() => {
      expect(folderSwitchSpy).toHaveBeenCalledWith({ folder: "sent" });
    });
    await waitFor(() => {
      expect(threadMocks.sendMessage).toHaveBeenCalledTimes(2);
    });

    threadMocks.messages = [
      ...threadMocks.messages,
      {
        id: "ai-2",
        type: "ai",
        content: [
          "准备发送邮件。",
          "```action",
          '{"type":"pageCapability","id":"mail.sendDraft"}',
          "```",
        ].join("\n"),
      },
    ];
    view.rerender(
      <WorkbenchApplicationLayout returnTo="/workspace/realtime/new">
        <Routes>
          <Route path="/workspace/mail" element={<MockMailStage />} />
        </Routes>
      </WorkbenchApplicationLayout>,
    );

    const confirmBanner = await screen.findByTestId(
      "workbench-ai-confirmations",
    );
    expect(confirmBanner).toBeVisible();
    expect(sendDraftSpy).not.toHaveBeenCalled();

    await user.click(within(confirmBanner).getByRole("button", { name: "确认执行" }));
    await waitFor(() => {
      expect(sendDraftSpy).toHaveBeenCalledTimes(1);
    });
  });
});
