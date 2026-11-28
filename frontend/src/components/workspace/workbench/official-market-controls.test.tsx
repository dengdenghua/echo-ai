import { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import { OfficialMarketControls } from "./official-market-controls";

const account = vi.hoisted(() => ({ actor: "local:alice", enabled: true }));
vi.mock("@/providers/AuthProvider", () => ({
  useOptionalAuth: () => ({
    isAuthenticated: !!account.actor,
    authStatus: { enabled: account.enabled },
    user: account.actor
      ? { actor_id: account.actor, user_id: account.actor }
      : null,
  }),
}));

const bars: SecurityMarketData = {
  symbol: "000001.SZ",
  name: "Fixture",
  source: "test fixture",
  asOf: "2025-06-10",
  daily: ["2025-06-03", "2025-06-02"].map((time) => ({
    time,
    open: 10,
    close: 11,
    high: 12,
    low: 9,
    volume: null,
    amount: null,
    average: null,
  })),
  intraday: [],
};
function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function desktop(authorized = false, platform = "win32") {
  const bridge = {
    status: vi.fn().mockResolvedValue({ available: true, authorized }),
    authorize: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    daily: vi.fn().mockResolvedValue(bars),
  };
  vi.stubGlobal("echo", { isElectron: true, platform, hithinkMarket: bridge });
  return bridge;
}
afterEach(() => {
  account.actor = "local:alice";
  account.enabled = true;
  vi.unstubAllGlobals();
});
const button = (name: string) => screen.getByRole("button", { name });
const controls = (onData = vi.fn()) => (
  <OfficialMarketControls zh={true} onData={onData} />
);

it("waits for an explicit connection and an explicit exchange and code, then reports the newest trading date", async () => {
  const bridge = desktop();
  const onData = vi.fn();
  const view = render(<StrictMode>{controls(onData)}</StrictMode>);
  await screen.findByRole("button", { name: "连接同花顺行情" });
  expect(bridge.status).toHaveBeenCalledOnce();
  expect(bridge.disconnect).not.toHaveBeenCalled();
  expect(bridge.authorize).not.toHaveBeenCalled();
  fireEvent.click(button("连接同花顺行情"));
  await screen.findByText("同花顺行情已连接");
  expect(bridge.daily).not.toHaveBeenCalled();
  fireEvent.click(button("查询日线"));
  expect(screen.getByRole("alert")).toHaveTextContent("六位证券代码");
  expect(bridge.daily).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("交易所"), {
    target: { value: "sz" },
  });
  fireEvent.change(screen.getByLabelText("证券代码"), {
    target: { value: "000001" },
  });
  fireEvent.click(button("查询日线"));
  await screen.findByText("000001.SZ · 数据日期 2025-06-03");
  expect(bridge.daily).toHaveBeenCalledExactlyOnceWith("sz000001");
  expect(onData).toHaveBeenCalledExactlyOnceWith(bars);
  view.unmount();
  expect(bridge.disconnect).toHaveBeenCalledOnce();
});

it("explains the official callback port conflict after a connection attempt", async () => {
  const bridge = desktop();
  bridge.authorize.mockRejectedValueOnce(new Error("HT_CALLBACK_PORT"));
  render(controls());
  fireEvent.click(
    await screen.findByRole("button", { name: "连接同花顺行情" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "18765 端口，该端口已被占用",
  );
  expect(button("连接同花顺行情")).toBeEnabled();
});

it("cancels pending authorization and ignores a later browser callback", async () => {
  const bridge = desktop();
  const auth = pending<void>();
  bridge.authorize.mockReturnValue(auth.promise);
  const view = render(controls());
  fireEvent.click(
    await screen.findByRole("button", { name: "连接同花顺行情" }),
  );
  fireEvent.click(button("取消并断开"));
  await screen.findByRole("button", { name: "连接同花顺行情" });
  await act(async () => auth.resolve());
  expect(screen.queryByText("同花顺行情已连接")).toBeNull();
  view.unmount();
  expect(bridge.disconnect).toHaveBeenCalledOnce();
});

it("cancels an in-flight daily query without forwarding late data", async () => {
  const bridge = desktop(true);
  const result = pending<SecurityMarketData>();
  bridge.daily.mockReturnValue(result.promise);
  const onData = vi.fn();
  render(controls(onData));
  fireEvent.change(await screen.findByLabelText("交易所"), {
    target: { value: "bj" },
  });
  fireEvent.change(screen.getByLabelText("证券代码"), {
    target: { value: "430047" },
  });
  fireEvent.click(button("查询日线"));
  expect(bridge.daily).toHaveBeenCalledExactlyOnceWith("bj430047");
  fireEvent.click(button("取消并断开"));
  await screen.findByRole("button", { name: "连接同花顺行情" });
  await act(async () => result.resolve(bars));
  expect(onData).not.toHaveBeenCalled();
  expect(bridge.disconnect).toHaveBeenCalledOnce();
});

it("clears the previous actor, waits for disconnect and discards their pending query on account change", async () => {
  const bridge = desktop(true);
  const close = pending<void>(),
    result = pending<SecurityMarketData>();
  bridge.disconnect.mockReturnValue(close.promise);
  bridge.daily.mockReturnValue(result.promise);
  const onData = vi.fn();
  const view = render(controls(onData));
  fireEvent.change(await screen.findByLabelText("证券代码"), {
    target: { value: "600519" },
  });
  fireEvent.click(button("查询日线"));
  expect(bridge.daily).toHaveBeenCalledExactlyOnceWith("sh600519");
  account.actor = "local:bob";
  bridge.status.mockResolvedValue({ available: true, authorized: false });
  view.rerender(controls(onData));
  expect(bridge.disconnect).toHaveBeenCalledOnce();
  expect(screen.queryByText("同花顺行情已连接")).toBeNull();
  expect(bridge.status).toHaveBeenCalledOnce();
  await act(async () => {
    result.resolve(bars);
    close.resolve();
  });
  await screen.findByRole("button", { name: "连接同花顺行情" });
  expect(onData).not.toHaveBeenCalled();
  expect(bridge.status).toHaveBeenCalledTimes(2);
});

it("disconnects on navigation during authorization without affecting a fresh StrictMode route", async () => {
  const bridge = desktop();
  const auth = pending<void>();
  bridge.authorize.mockReturnValue(auth.promise);
  const first = render(controls());
  fireEvent.click(
    await screen.findByRole("button", { name: "连接同花顺行情" }),
  );
  first.unmount();
  const next = render(<StrictMode>{controls()}</StrictMode>);
  await screen.findByRole("button", { name: "连接同花顺行情" });
  await act(async () => auth.resolve());
  expect(screen.queryByText("同花顺行情已连接")).toBeNull();
  expect(bridge.disconnect).toHaveBeenCalledOnce();
  next.unmount();
});

it("surfaces a localized authorization expiry and never forwards empty data", async () => {
  const bridge = desktop(true);
  bridge.daily
    .mockResolvedValueOnce({ ...bars, daily: [] })
    .mockRejectedValueOnce(
      new Error("Error invoking remote method: HT_AUTH_REQUIRED: expired"),
    );
  const onData = vi.fn();
  render(<OfficialMarketControls zh={false} onData={onData} />);
  fireEvent.change(await screen.findByLabelText("Security code"), {
    target: { value: "600519" },
  });
  fireEvent.click(button("Get daily bars"));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("No daily bars"),
  );
  fireEvent.click(button("Get daily bars"));
  await screen.findByRole("button", {
    name: "Connect Tonghuashun market data",
  });
  expect(screen.getByRole("alert")).toHaveTextContent("authorization expired");
  expect(onData).not.toHaveBeenCalled();
});

it("reports an unready chart without claiming the data was displayed", async () => {
  desktop(true);
  render(
    controls(
      vi.fn(() => {
        throw new Error("HT_VIEW");
      }),
    ),
  );
  fireEvent.change(await screen.findByLabelText("证券代码"), {
    target: { value: "600519" },
  });
  fireEvent.click(button("查询日线"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "行情图表尚未就绪，请重试",
  );
  expect(screen.queryByText(/数据日期/)).toBeNull();
  expect(button("查询日线")).toBeEnabled();
});

it("does not touch the service on other platforms or in account-free mode", () => {
  const other = desktop(false, "darwin");
  const view = render(controls());
  expect(view.container).toBeEmptyDOMElement();
  expect(other.status).not.toHaveBeenCalled();
  const local = desktop();
  account.enabled = false;
  view.rerender(controls());
  expect(screen.getByText("请登录 Echo 帐号后连接行情。")).toBeVisible();
  expect(local.status).not.toHaveBeenCalled();
});

it("offers status retry and explains when the official desktop service is unavailable", async () => {
  const bridge = desktop();
  bridge.status
    .mockRejectedValueOnce(new Error("HT_TIMEOUT"))
    .mockResolvedValueOnce({ available: false, authorized: false });
  render(controls());
  fireEvent.click(await screen.findByRole("button", { name: "重新检查连接" }));
  await screen.findByText("此桌面版本无法使用同花顺行情服务。");
  expect(bridge.authorize).not.toHaveBeenCalled();
});
