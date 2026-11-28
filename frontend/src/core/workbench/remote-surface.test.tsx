import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";

import { EchoAPIError } from "@/core/api/request";
import { getBackendBaseURL } from "@/core/config";
import type { ReactNode } from "react";
import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import type { AuthStatus, User } from "@/core/auth/types";
import type * as AuthProviderModule from "@/providers/AuthProvider";

import { WORKBENCH_BUILTIN_APPS } from "./apps";
import { RemoteWorkbenchSurface } from "./remote-surface";
import { verifyBundledSecurities } from "./securities-release";
import type * as SecuritiesRelease from "./securities-release";

vi.mock("./securities-release", async (load) => ({
  ...(await load<typeof SecuritiesRelease>()),
  verifyBundledSecurities: vi.fn(),
}));

const apiMocks = vi.hoisted(() => ({
  fetchWorkbenchInstalled: vi.fn(),
  fetchRuntimePluginStatus: vi.fn(),
  installCloudPlugin: vi.fn(),
  setCloudPluginEnabled: vi.fn(),
  setRuntimePluginEnabled: vi.fn(),
}));

vi.mock("@/core/agents/agent-world-api", () => apiMocks);

// ``undefined`` is "no auth shell": the surface keeps offering actions and the
// server decides. Tests that need a signed-in account set it explicitly.
const authState = vi.hoisted(() => {
  const state: {
    current: { authStatus: AuthStatus | null; user: User | null } | undefined;
  } = { current: undefined };
  return state;
});

vi.mock("@/providers/AuthProvider", async (importOriginal) => ({
  ...(await importOriginal<typeof AuthProviderModule>()),
  useOptionalAuth: () => authState.current,
}));

const READER = {
  authStatus: {
    enabled: true,
    jwt_available: true,
    allow_registration: false,
    exempt_paths: [],
  },
  user: { user_id: "local:reader", username: "reader", roles: ["user"] },
};

vi.mock("@/core/config", () => ({
  getBackendBaseURL: vi.fn(() => "http://localhost:8000"),
}));
vi.mock("@/components/workspace/workbench/securities-workbench-frame", () => ({
  SecuritiesWorkbenchFrame: ({
    children,
    onOfficialDaily,
  }: {
    children: ReactNode;
    onOfficialDaily?: (data: SecurityMarketData) => boolean;
  }) => (
    <section data-testid="securities-frame">
      {children}
      {onOfficialDaily && (
        <button onClick={() => onOfficialDaily(marketSample)}>
          Deliver daily
        </button>
      )}
    </section>
  ),
}));
vi.mock("@/core/i18n/hooks", () => ({ useI18n: () => ({ locale: "zh-CN" }) }));

vi.mock("@/core/auth/api", () => ({
  authHeaders: () => ({ Authorization: "Bearer test-token" }),
}));

const APP = WORKBENCH_BUILTIN_APPS.find(
  (candidate) => candidate.id === "narrative",
)!;

const marketSample: SecurityMarketData = {
  symbol: "sh600519",
  name: "Sample",
  daily: [],
  intraday: [],
  source: "Test",
  asOf: "2026-10-09",
};

const MANIFEST = {
  schema: "echo.workbench_app.v1",
  id: "narrative_studio",
  name: "Narrative Studio",
  description: "Narrative tools",
  route: "/workspace/narrative",
  module_id: "narrative",
  version: "1.0.0",
  entry: "dist/index.html",
  entry_url: "/api/workbench-packages/narrative_studio/assets/dist/index.html",
  isolation: "iframe",
  permissions: [],
};

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function renderSurface() {
  return render(
    <MemoryRouter initialEntries={["/workspace/narrative?chapter=1"]}>
      <RemoteWorkbenchSurface app={APP} />
      <LocationProbe />
    </MemoryRouter>,
  );
}

function manifestResponse() {
  return new Response(JSON.stringify(MANIFEST), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("RemoteWorkbenchSurface", () => {
  beforeEach(() => {
    vi.mocked(getBackendBaseURL).mockReturnValue("http://localhost:8000");
    authState.current = undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => manifestResponse()),
    );
    apiMocks.fetchRuntimePluginStatus.mockReset().mockResolvedValue({
      installed: true,
      enabled: true,
      lifecycle_state: "enabled",
    });
    apiMocks.setRuntimePluginEnabled.mockReset().mockResolvedValue({
      installed: true,
      enabled: true,
      lifecycle_state: "enabled",
    });
    apiMocks.fetchWorkbenchInstalled.mockReset().mockResolvedValue({
      plugins: ["narrative_studio"],
      skills: [],
      plugin_states: {
        narrative_studio: {
          installed: true,
          enabled: true,
          lifecycle_state: "enabled",
        },
      },
    });
    apiMocks.setCloudPluginEnabled.mockReset().mockResolvedValue({
      installed: true,
      enabled: true,
      lifecycle_state: "enabled",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates the installed manifest and mounts its entry in a restricted iframe", async () => {
    renderSurface();

    const iframe = await screen.findByTitle("Narrative Studio");
    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:8000/api/workbench-packages/narrative_studio/manifest",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-token" },
      }),
    );
    expect(iframe).toHaveAttribute(
      "sandbox",
      expect.stringContaining("allow-scripts"),
    );
    expect(iframe).not.toHaveAttribute(
      "sandbox",
      expect.stringContaining("allow-top-navigation"),
    );
    expect(iframe.getAttribute("src")).toContain(
      "http://localhost:8000/api/workbench-packages/narrative_studio/assets/dist/index.html",
    );
    expect(iframe.getAttribute("src")).toContain(
      "echo_host_path=%2Fworkspace%2Fnarrative%3Fchapter%3D1",
    );
  });

  it("preserves the frame during navigation and resets it for a new task", async () => {
    const surface = (hostPath: string) => (
      <MemoryRouter>
        <RemoteWorkbenchSurface app={APP} hostPath={hostPath} />
      </MemoryRouter>
    );
    const view = render(surface("/workspace/narrative?chapter=1"));
    const original = (await screen.findByTitle(
      "Narrative Studio",
    )) as HTMLIFrameElement;
    const originalSrc = original.getAttribute("src");
    const postMessage = vi.spyOn(original.contentWindow!, "postMessage");

    view.rerender(surface("/workspace/narrative?chapter=2"));
    expect(screen.getByTitle("Narrative Studio")).toBe(original);
    expect(original).toHaveAttribute("src", originalSrc);
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "echo.host.context",
        route: "/workspace/narrative?chapter=2",
      }),
      "http://localhost:8000",
    );

    const freshPath = "/workspace/narrative?new_task=task-2";
    view.rerender(surface(freshPath));
    const fresh = screen.getByTitle("Narrative Studio");
    expect(fresh).not.toBe(original);
    expect(
      new URL(fresh.getAttribute("src")!).searchParams.get("echo_host_path"),
    ).toBe(freshPath);

    // The app can consume the new-task parameter without loading the frame again.
    view.rerender(surface("/workspace/narrative?chapter=3"));
    expect(screen.getByTitle("Narrative Studio")).toBe(fresh);
    expect(
      new URL(fresh.getAttribute("src")!).searchParams.get("echo_host_path"),
    ).toBe(freshPath);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("accepts navigation only from the mounted frame and trusted backend origin", async () => {
    renderSurface();
    const iframe = (await screen.findByTitle(
      "Narrative Studio",
    )) as HTMLIFrameElement;

    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "http://malicious.invalid",
          source: iframe.contentWindow,
          data: {
            type: "echo.workbench.navigate",
            href: "/workspace/design",
          },
        }),
      );
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "http://localhost:8000",
          source: window,
          data: {
            type: "echo.workbench.navigate",
            href: "/workspace/design",
          },
        }),
      );
    });
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/workspace/narrative?chapter=1",
    );

    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "http://localhost:8000",
          source: iframe.contentWindow,
          data: {
            type: "echo.workbench.navigate",
            href: "/workspace/design?canvas=2",
          },
        }),
      );
    });
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/workspace/design?canvas=2",
    );
  });

  it("shows a repair path for missing packages and can retry without a reload", async () => {
    vi.mocked(fetch)
      .mockReset()
      .mockResolvedValueOnce(new Response("missing", { status: 404 }))
      .mockResolvedValueOnce(manifestResponse());

    renderSurface();
    expect(
      await screen.findByRole("heading", { name: "安装叙事工坊" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/安装后即可在这里直接使用/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /重新检查/ }));
    await waitFor(() =>
      expect(screen.getByTitle("Narrative Studio")).toBeInTheDocument(),
    );
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("installs a missing app in place and then mounts it", async () => {
    vi.mocked(fetch)
      .mockReset()
      .mockResolvedValueOnce(new Response("missing", { status: 404 }))
      .mockResolvedValueOnce(manifestResponse());
    apiMocks.installCloudPlugin.mockResolvedValueOnce({ operation: "install" });

    renderSurface();
    fireEvent.click(await screen.findByRole("button", { name: "安装" }));

    await waitFor(() =>
      expect(screen.getByTitle("Narrative Studio")).toBeInTheDocument(),
    );
    expect(apiMocks.installCloudPlugin).toHaveBeenCalledWith(APP.cloudId);
  });

  it("mounts the original securities workspace without fetching the analysis package", () => {
    const voyager = WORKBENCH_BUILTIN_APPS.find((app) => app.id === "securities")!;
    render(
      <MemoryRouter initialEntries={[voyager.workspaceRoute]}>
        <RemoteWorkbenchSurface app={voyager} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("securities-frame")).toBeInTheDocument();
    expect(apiMocks.fetchWorkbenchInstalled).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("upgrades the separately selected analysis package before loading its iframe", async () => {
    const voyager = WORKBENCH_BUILTIN_APPS.find(
      (app) => app.id === "securities",
    )!;
    apiMocks.fetchWorkbenchInstalled.mockResolvedValue({
      plugins: ["securities"],
    });
    const securities = {
      ...MANIFEST,
      id: "securities",
      name: "Securities Workbench",
      route: voyager.workspaceRoute,
      entry_url: "/api/workbench-packages/securities/assets/dist/index.html",
    };
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify(securities)))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...securities, version: "1.2.0" })),
      );
    render(
      <MemoryRouter initialEntries={[voyager.workspaceRoute + "?view=analysis"]}>
        <RemoteWorkbenchSurface app={voyager} />
      </MemoryRouter>,
    );
    const install = await screen.findByRole("button", { name: "更新" });
    expect(screen.getByTestId("securities-frame")).toContainElement(install);
    expect(document.querySelector("iframe")).toBeNull();
    fireEvent.click(install);
    const frame = await screen.findByTitle("Securities Workbench");
    expect(screen.getByTestId("securities-frame")).toContainElement(frame);
    expect(frame.getAttribute("src")).toContain(securities.entry_url);
    expect(apiMocks.installCloudPlugin).toHaveBeenCalledWith(
      "workbench_securities",
    );
  });

  it.each([
    ["1.2.0", true, false, true],
    ["1.2.0", false, true, false],
    ["1.1.0", true, true, false],
    ["1.2.0", undefined, true, true],
    ["1.2.0", undefined, false, false],
  ] as const)(
    "delivers licensed data to a ready, verified package %s grant %s local proof %s",
    async (version, grant, localProof, allowed) => {
      const origin = window.location.origin;
      vi.mocked(getBackendBaseURL).mockReturnValue(origin);
      vi.mocked(verifyBundledSecurities).mockResolvedValue(localProof);
      const app = WORKBENCH_BUILTIN_APPS.find(
        (item) => item.id === "securities",
      )!;
      apiMocks.fetchWorkbenchInstalled.mockResolvedValue({
        plugins: ["securities"],
        plugin_states: {
          securities: {
            installed: true,
            enabled: true,
            trust: { integrity_verified: true },
          },
        },
      });
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...MANIFEST,
            id: app.packageId,
            route: app.workspaceRoute,
            module_id: app.moduleId,
            entry_url:
              "/api/workbench-packages/securities/assets/dist/index.html",
            version,
            permissions: ["host.same_origin", "host.securities.official_daily"],
            host_official_daily: grant,
          }),
        ),
      );
      render(
        <MemoryRouter>
          <RemoteWorkbenchSurface app={app} hostPath={app.workspaceRoute + "?view=analysis"} />
        </MemoryRouter>,
      );
      const frame = (await screen.findByTitle(
        MANIFEST.name,
      )) as HTMLIFrameElement;
      const deliver = () =>
        screen.queryByRole("button", { name: "Deliver daily" });
      if (version === "1.1.0")
        expect(
          screen.getByRole("button", { name: "更新到 1.2.0" }),
        ).toBeVisible();
      const child = frame.contentWindow!;
      const send = vi.spyOn(child, "postMessage");
      const ready = (source: Window, from: string) =>
        act(() => {
          window.dispatchEvent(
            new MessageEvent("message", {
              source,
              origin: from,
              data: { type: "echo.securities.official-daily-ready" },
            }),
          );
        });
      expect(deliver()).toBeNull();
      ready(window, origin);
      ready(child, "https://other.invalid");
      expect(deliver()).toBeNull();
      ready(child, origin);
      if (allowed) {
        fireEvent.click(
          await screen.findByRole("button", { name: "Deliver daily" }),
        );
        expect(send).toHaveBeenCalledWith(
          { type: "echo.securities.official-daily", data: marketSample },
          origin,
        );
      } else {
        await act(async () => {});
        expect(deliver()).toBeNull();
      }
    },
  );

  it.each([
    ["securities", true, true, 1],
    ["securities", false, true, 0],
    ["securities", true, false, 0],
    ["narrative", true, true, 0],
  ] as const)(
    "verifies the assistant grant for %s, trusted %s, permission %s",
    async (id, trusted, permission, count) => {
      const app = WORKBENCH_BUILTIN_APPS.find((item) => item.id === id)!;
      apiMocks.fetchWorkbenchInstalled.mockResolvedValue({
        plugins: [app.packageId],
      });
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...MANIFEST,
            id: app.packageId,
            name: app.name,
            version: "1.1.0",
            host_assistant: trusted,
            entry_url: `/api/workbench-packages/${app.packageId}/assets/dist/index.html`,
            permissions: permission
              ? ["host.assistant", "host.same_origin"]
              : [],
          }),
        ),
      );
      const open = vi.fn();
      render(
        <MemoryRouter initialEntries={[app.workspaceRoute + "?view=analysis"]}>
          <RemoteWorkbenchSurface app={app} onOpenAssistant={open} />
        </MemoryRouter>,
      );
      const frame = (await screen.findByTitle(app.name)) as HTMLIFrameElement;
      const data = {
        type: "echo.securities.open-assistant",
        prompt: "Review this chart",
      };
      for (const [origin, source] of [
        ["https://other.invalid", frame.contentWindow],
        ["http://localhost:8000", window],
      ] as const) {
        act(() => {
          window.dispatchEvent(
            new MessageEvent("message", { origin, source, data }),
          );
        });
      }
      expect(open).not.toHaveBeenCalled();
      act(() => {
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "http://localhost:8000",
            source: frame.contentWindow,
            data,
          }),
        );
      });
      expect(open).toHaveBeenCalledTimes(count);
    },
  );

  it.each([
    ["old gateway", undefined, true, true, true],
    ["explicit denial", false, true, true, false],
    ["unverified installation", undefined, false, true, false],
    ["cross-origin host", undefined, true, false, false],
  ] as const)(
    "only offers a host-owned draft for a verified legacy frame: %s",
    async (_name, grant, verified, sameOrigin, allowed) => {
      const origin = sameOrigin
        ? window.location.origin
        : "https://different.example";
      vi.mocked(getBackendBaseURL).mockReturnValue(origin);
      const app = WORKBENCH_BUILTIN_APPS.find(
        (item) => item.id === "securities",
      )!;
      apiMocks.fetchWorkbenchInstalled.mockResolvedValue({
        plugins: ["securities"],
        plugin_states: {
          securities: {
            installed: true,
            enabled: true,
            trust: { integrity_verified: verified },
          },
        },
      });
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...MANIFEST,
            id: "securities",
            module_id: "securities",
            name: app.name,
            route: app.workspaceRoute,
            entry_url:
              "/api/workbench-packages/securities/assets/dist/index.html",
            version: "1.1.0",
            permissions: [
              "host.same_origin",
              "backend.api",
              "workspace.storage",
              "host.assistant",
            ],
            host_assistant: grant,
          }),
        ),
      );
      const open = vi.fn();
      render(
        <MemoryRouter initialEntries={[app.workspaceRoute + "?view=analysis"]}>
          <RemoteWorkbenchSurface app={app} onOpenAssistant={open} />
        </MemoryRouter>,
      );
      const frame = (await screen.findByTitle(app.name)) as HTMLIFrameElement;
      const data = {
        type: "echo.securities.open-assistant",
        prompt: "Initial question",
      };
      const post = (source: MessageEventSource | null, messageOrigin: string) =>
        act(() => {
          window.dispatchEvent(
            new MessageEvent("message", {
              source,
              origin: messageOrigin,
              data,
            }),
          );
        });
      post(window, origin);
      post(frame.contentWindow, "https://other.invalid");
      expect(screen.queryByRole("dialog")).toBeNull();
      post(frame.contentWindow, origin);
      expect(open).not.toHaveBeenCalled();
      if (!allowed) {
        expect(screen.queryByRole("dialog")).toBeNull();
        return;
      }
      const field = await screen.findByRole("textbox", { name: "复盘问题" });
      expect(field).toHaveValue("Initial question");
      fireEvent.change(field, { target: { value: "My edited question" } });
      post(frame.contentWindow, origin);
      expect(field).toHaveValue("My edited question");
      // An iframe/script cannot confirm its own request with a synthetic click.
      fireEvent.click(screen.getByRole("button", { name: "发送给 Echo" }));
      expect(open).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "取消" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(open).not.toHaveBeenCalled();
    },
  );

  it("checks the installed list before asking for the package", async () => {
    // Regression: opening a workbench that is not installed fired the
    // manifest and runtime reads anyway, logging two 404s on the way to the
    // designed install card.
    let finishInstalled!: (value: unknown) => void;
    apiMocks.fetchWorkbenchInstalled.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishInstalled = resolve;
        }),
    );
    renderSurface();
    expect(apiMocks.fetchWorkbenchInstalled).toHaveBeenCalledWith(
      "narrative_studio",
    );
    expect(apiMocks.fetchRuntimePluginStatus).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByTitle("Narrative Studio")).not.toBeInTheDocument();
    await act(async () => {
      finishInstalled({
        plugins: ["narrative_studio"],
        plugin_states: {
          narrative_studio: {
            installed: true,
            enabled: false,
            lifecycle_state: "disabled",
          },
        },
      });
    });
    expect(
      await screen.findByRole("heading", { name: "叙事工坊已停用" }),
    ).toBeInTheDocument();
    expect(screen.queryByTitle("Narrative Studio")).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not request the package of an app that is not installed", async () => {
    apiMocks.fetchWorkbenchInstalled.mockReset().mockResolvedValue({
      plugins: [],
      plugin_states: {},
    });
    renderSurface();
    expect(
      await screen.findByRole("heading", { name: "安装叙事工坊" }),
    ).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(apiMocks.fetchRuntimePluginStatus).not.toHaveBeenCalled();
  });

  it("offers one-click enable when the runtime is installed but disabled", async () => {
    apiMocks.fetchRuntimePluginStatus
      .mockReset()
      .mockResolvedValueOnce({
        installed: true,
        enabled: false,
        lifecycle_state: "disabled",
      })
      .mockResolvedValueOnce({
        installed: true,
        enabled: true,
        lifecycle_state: "enabled",
      });

    renderSurface();
    expect(
      await screen.findByRole("heading", { name: "叙事工坊已停用" }),
    ).toBeInTheDocument();
    expect(screen.queryByTitle("Narrative Studio")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "启用应用" }));
    await waitFor(() =>
      expect(apiMocks.setCloudPluginEnabled).toHaveBeenCalledWith(
        "workbench_narrative",
        true,
      ),
    );
    expect(await screen.findByTitle("Narrative Studio")).toBeInTheDocument();
  });

  it("explains integrity failures without exposing raw backend JSON", async () => {
    vi.mocked(fetch)
      .mockReset()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "digest mismatch: abc123" }), {
          status: 422,
          headers: { "Content-Type": "application/json" },
        }),
      );

    renderSurface();
    expect(
      await screen.findByText(/安装包损坏或完整性校验失败/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/digest mismatch/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "前往重新安装" }),
    ).toBeInTheDocument();
  });

  it("tells an ordinary account that the admin installs a missing app", async () => {
    authState.current = READER;
    apiMocks.installCloudPlugin.mockReset();
    apiMocks.fetchWorkbenchInstalled.mockReset().mockResolvedValue({
      plugins: [],
      plugin_states: {},
    });

    renderSurface();
    expect(
      await screen.findByRole("heading", { name: "叙事工坊尚未安装" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/工作台由本机管理员安装和管理/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "安装" })).toBeNull();
    expect(apiMocks.installCloudPlugin).not.toHaveBeenCalled();
  });

  it("does not offer enable to an ordinary account", async () => {
    authState.current = READER;
    apiMocks.fetchWorkbenchInstalled.mockReset().mockResolvedValue({
      plugins: ["narrative_studio"],
      plugin_states: {
        narrative_studio: {
          installed: true,
          enabled: false,
          lifecycle_state: "disabled",
        },
      },
    });

    renderSurface();
    expect(
      await screen.findByRole("heading", { name: "叙事工坊已停用" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "启用应用" })).toBeNull();
    expect(screen.getByText(/需要时请联系管理员/)).toBeInTheDocument();
  });

  it("shows the server's sentence when an install is refused", async () => {
    apiMocks.fetchWorkbenchInstalled.mockReset().mockResolvedValue({
      plugins: [],
      plugin_states: {},
    });
    apiMocks.installCloudPlugin
      .mockReset()
      .mockRejectedValueOnce(
        new EchoAPIError(
          "云插件安装失败: HTTP 403",
          403,
          "只有管理员可以安装或移除工作台，请联系本机管理员。",
        ),
      );

    renderSurface();
    fireEvent.click(await screen.findByRole("button", { name: "安装" }));
    expect(
      await screen.findByText(
        "安装失败：只有管理员可以安装或移除工作台，请联系本机管理员。",
      ),
    ).toBeInTheDocument();
  });

  it("distinguishes an unreachable local service from a missing app", async () => {
    vi.mocked(fetch)
      .mockReset()
      .mockRejectedValueOnce(new TypeError("offline"));

    renderSurface();
    expect(await screen.findByText(/无法连接本地服务/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "重新检查" }),
    ).toBeInTheDocument();
  });
});
