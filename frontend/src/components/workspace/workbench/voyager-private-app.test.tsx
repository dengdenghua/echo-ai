import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { installPageAgentBridge } from "@/core/page-agent-bridge";
import { VoyagerPrivateApp } from "./voyager-private-app";
import { runWorkbenchAction } from "./workbench-actions";

type State = "absent" | "installed" | "running";
const bounds = { x: 40, y: 100, width: 500, height: 300 };
const zero = { x: 0, y: 0, width: 0, height: 0 };
function setup(initial: State) {
  let state: State = initial;
  const next = (value: State) => ({
    state: (state = value),
    version: "15.0.1.35",
  });
  const host = {
    status: vi.fn(async () => next(state)),
    install: vi.fn(async () => next("installed")),
    open: vi.fn(async (_rect: typeof bounds) => next("running")),
    resize: vi.fn(async (_rect: typeof bounds) => next(state)),
    navigateMarketTab: vi.fn(async (tab: "intraday" | "candles") => ({
      ...next(state),
      view: "main",
      tab,
    })),
    stop: vi.fn(async () => next("installed")),
    uninstall: vi.fn(),
  };
  vi.stubGlobal("echo", {
    isElectron: true,
    platform: "win32",
    voyagerApp: host,
  });
  let rect = bounds;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const { x, y, width, height } = this.hasAttribute("data-voyager-viewport")
        ? rect
        : { ...zero, width: 1024, height: 768 };
      return {
        x,
        y,
        left: x,
        top: y,
        right: x + width,
        bottom: y + height,
        width,
        height,
        toJSON: () => ({}),
      };
    },
  );
  return {
    host,
    setBounds: (value: typeof bounds) => {
      rect = value;
    },
  };
}
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("exposes original-client actions only in the active Windows workspace and forwards verified results", async () => {
  installPageAgentBridge();
  const { host } = setup("installed");
  const view = render(<VoyagerPrivateApp zh />);
  const invoke = (id: string, input?: Record<string, unknown>) =>
    runWorkbenchAction(
      { type: "pageCapability", id, input },
      { navigate: vi.fn() },
    );
  await waitFor(() => expect(host.open).toHaveBeenCalledTimes(1));
  expect(await invoke("voyager.status")).toMatchObject({
    ok: true,
    detail: { state: "running" },
  });
  await act(async () => {
    expect(await invoke("voyager.open")).toMatchObject({
      ok: true,
      detail: { state: "running" },
    });
  });
  expect(host.open).toHaveBeenCalledExactlyOnceWith(bounds);
  expect(host.install).not.toHaveBeenCalled();
  expect(await invoke("voyager.selectChart", { tab: "candles" })).toMatchObject(
    {
      ok: true,
      detail: { tab: "candles", view: "main" },
    },
  );
  expect(
    await invoke("voyager.selectChart", { tab: "任意输入" }),
  ).toMatchObject({ ok: false });
  expect(host.navigateMarketTab).toHaveBeenCalledExactlyOnceWith("candles");
  view.rerender(<VoyagerPrivateApp zh active={false} />);
  expect(await invoke("voyager.status")).toMatchObject({ ok: false });
  view.unmount();
});

it("remounts a replaced onboarding window at unchanged bounds without concurrent or hidden probes", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const { host } = setup("running");
  let nativeWindow = "onboarding";
  let mounted = "";
  const running = { state: "running" as const, version: "15.0.1.35" };
  host.resize.mockImplementation(async () => {
    mounted = nativeWindow;
    return running;
  });
  const view = render(<VoyagerPrivateApp zh />);
  await act(async () => {});
  expect(mounted).toBe("onboarding");
  expect(host.resize).toHaveBeenCalledExactlyOnceWith(bounds);
  nativeWindow = "main";
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4999);
  });
  expect(mounted).toBe("onboarding");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(mounted).toBe("main");
  expect(host.resize).toHaveBeenLastCalledWith(bounds);
  expect(host.status).toHaveBeenCalledOnce();

  let finish!: () => void;
  host.resize.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve(running);
      }),
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(host.resize).toHaveBeenCalledTimes(3);
  await act(async () => {
    finish();
  });

  const isHidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(host.resize).toHaveBeenLastCalledWith(zero);
  host.resize.mockClear();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(host.resize).not.toHaveBeenCalled();
  view.rerender(<VoyagerPrivateApp zh active={false} />);
  isHidden.mockReturnValue(false);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(host.resize).not.toHaveBeenCalled();
  view.unmount();
});

it("installs once inside the workbench and mounts without another user action", async () => {
  const { host } = setup("absent");
  render(
    <StrictMode>
      <VoyagerPrivateApp zh />
    </StrictMode>,
  );
  const install = await screen.findByRole("button", {
    name: "安装同花顺远航版",
  });
  expect(host.install).not.toHaveBeenCalled();
  expect(host.open).not.toHaveBeenCalled();
  fireEvent.click(install);
  await waitFor(() =>
    expect(host.open).toHaveBeenCalledExactlyOnceWith(bounds),
  );
  expect(host.install).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole("button", { name: /打开远航版|关闭远航版/ }),
  ).toBeNull();
  expect(host.stop).not.toHaveBeenCalled();
});

it("waits for usable space before automatically mounting an installed copy", async () => {
  const { host, setBounds } = setup("installed");
  setBounds(zero);
  render(
    <StrictMode>
      <VoyagerPrivateApp zh />
    </StrictMode>,
  );
  await screen.findByText("正在载入远航版…");
  expect(host.open).not.toHaveBeenCalled();
  setBounds(bounds);
  fireEvent(window, new Event("resize"));
  await waitFor(() =>
    expect(host.open).toHaveBeenCalledExactlyOnceWith(bounds),
  );
});

it("retries a failed automatic mount only when requested", async () => {
  const { host } = setup("installed");
  host.open.mockRejectedValueOnce(new Error("启动失败"));
  render(
    <StrictMode>
      <VoyagerPrivateApp zh />
    </StrictMode>,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("启动失败");
  fireEvent(window, new Event("resize"));
  await act(async () => {});
  expect(host.open).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await waitFor(() => expect(host.open).toHaveBeenCalledTimes(2));
});

it("clips scrolled content, hides for a dialog, restores and releases on unmount", async () => {
  const { host, setBounds } = setup("running");
  const view = render(<VoyagerPrivateApp zh />);
  await waitFor(() => expect(host.resize).toHaveBeenCalledWith(bounds));
  setBounds({ x: -12, y: 100, width: 300, height: 40 });
  fireEvent.scroll(window);
  await waitFor(() =>
    expect(host.resize).toHaveBeenLastCalledWith({
      x: 0,
      y: 100,
      width: 288,
      height: 40,
    }),
  );
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  document.body.appendChild(dialog);
  await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(zero));
  dialog.remove();
  await waitFor(() =>
    expect(host.resize).toHaveBeenLastCalledWith({
      x: 0,
      y: 100,
      width: 288,
      height: 40,
    }),
  );
  view.rerender(<VoyagerPrivateApp zh active={false} />);
  await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(zero));
  view.rerender(<VoyagerPrivateApp zh />);
  await waitFor(() =>
    expect(host.resize).toHaveBeenLastCalledWith({
      x: 0,
      y: 100,
      width: 288,
      height: 40,
    }),
  );
  view.unmount();
  expect(host.resize).toHaveBeenLastCalledWith(zero);
  expect(host.stop).not.toHaveBeenCalled();
});

it("keeps the workspace visible when a mounted menu fades out in place", async () => {
  const { host } = setup("running");
  const menu = document.createElement("div");
  menu.setAttribute("role", "menu");
  menu.style.opacity = "0";
  document.body.appendChild(menu);
  try {
    render(<VoyagerPrivateApp zh />);
    await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(bounds));
    menu.style.opacity = "1";
    await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(zero));
    menu.style.opacity = "0";
    await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(bounds));
  } finally {
    menu.remove();
  }
});

it("shows the installer's refusal and offers a status refresh", async () => {
  const { host } = setup("absent");
  host.install.mockRejectedValueOnce(new Error("缺少官方原版安装文件"));
  render(<VoyagerPrivateApp zh />);
  fireEvent.click(
    await screen.findByRole("button", { name: "安装同花顺远航版" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "缺少官方原版安装文件",
  );
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await waitFor(() => expect(host.status).toHaveBeenCalledTimes(2));
  expect(host.open).not.toHaveBeenCalled();
});

it("hides an open operation that finishes after the workspace has unmounted", async () => {
  const { host } = setup("installed");
  let finish!: (result: { state: State; version: string }) => void;
  host.open.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(<VoyagerPrivateApp zh />);
  await waitFor(() => expect(host.open).toHaveBeenCalledOnce());
  view.unmount();
  await act(async () => finish({ state: "running", version: "15.0.1.35" }));
  expect(host.resize).toHaveBeenLastCalledWith(zero);
  expect(host.stop).not.toHaveBeenCalled();
});

it("shares an in-flight mount with the next workspace owner", async () => {
  const { host } = setup("installed");
  let finish!: (result: { state: State; version: string }) => void;
  host.open.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const first = render(<VoyagerPrivateApp zh />);
  await waitFor(() => expect(host.open).toHaveBeenCalledOnce());
  first.unmount();
  host.resize.mockClear();
  host.resize.mockResolvedValue({ state: "running", version: "15.0.1.35" });
  render(
    <StrictMode>
      <VoyagerPrivateApp zh />
    </StrictMode>,
  );
  await screen.findByText("正在载入远航版…");
  await act(async () => finish({ state: "running", version: "15.0.1.35" }));
  await waitFor(() => expect(host.resize).toHaveBeenLastCalledWith(bounds));
  expect(host.open).toHaveBeenCalledOnce();
  expect(host.resize).not.toHaveBeenCalledWith(zero);
});
