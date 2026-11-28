import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EchoAPIError, untypedApi } from "@/core/api/request";
import { VoyagerTradingStatus } from "./voyager-trading-status";

afterEach(() => vi.restoreAllMocks());

it("shows readiness only after the authenticated status request succeeds", async () => {
  const get = vi.spyOn(untypedApi, "get").mockResolvedValue({
    mode: "local_simulation",
    quote_source: "synthetic",
    running: true,
    market_open: false,
    live_trading: false,
  });
  const view = render(<VoyagerTradingStatus zh />);
  expect(
    await screen.findByText("模拟条件单就绪 · 券商实盘未连接"),
  ).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    "/api/securities/simulation/status",
    expect.any(Object),
  );
  const signal = get.mock.calls[0]?.[1]?.signal;
  expect(signal?.aborted).toBe(false);
  view.unmount();
  expect(signal?.aborted).toBe(true);
  window.dispatchEvent(new Event("focus"));
  expect(get).toHaveBeenCalledOnce();
});

it("reports the session error and rechecks the service on reconnect", async () => {
  const get = vi
    .spyOn(untypedApi, "get")
    .mockRejectedValueOnce(new EchoAPIError("auth", 401, {}));
  render(<VoyagerTradingStatus zh />);
  expect(
    await screen.findByText("登录 Echo 后可使用模拟条件单 · 券商实盘未连接"),
  ).toBeVisible();
  get.mockResolvedValue({
    mode: "local_simulation",
    quote_source: "synthetic",
    running: false,
  });
  await act(async () => {
    window.dispatchEvent(new Event("online"));
  });
  expect(
    screen.getByText("模拟条件单引擎未运行 · 券商实盘未连接"),
  ).toBeVisible();
});
