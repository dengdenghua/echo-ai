import { afterEach, expect, it, vi } from "vitest";
import { untypedApi } from "@/core/api/request";
import { installPageAgentBridge } from "@/core/page-agent-bridge";
import { registerVoyagerLiveTrading } from "./voyager-live-trading";

const prefix = "/api/securities/live";
const input = {
  mode: "live",
  request_id: "live-1",
  code: "600000",
  side: "buy",
  price: "12.34",
  qty: 100,
};
function invoke(
  tool: string,
  params?: Record<string, unknown>,
  confirm = false,
) {
  return window.__echoPageAgent!.run({
    type: "capability",
    id: `voyager.${tool}`,
    input: params,
    confirm,
  });
}

afterEach(() => vi.restoreAllMocks());

it("never posts a real order without confirmation and an explicit live intent", async () => {
  const post = vi
    .spyOn(untypedApi, "post")
    .mockResolvedValue({ ok: true, executed: true, command: "buy 600000 12.34 100" });
  installPageAgentBridge();
  const off = registerVoyagerLiveTrading();
  try {
    expect(await invoke("livePlaceOrder", input)).toMatchObject({
      requiresConfirmation: true,
    });
    expect(post).not.toHaveBeenCalled();
    for (const invalid of [
      { ...input, mode: "simulation" },
      { ...input, qty: 1 },
      { ...input, price: "zxjg 100 -notip" },
      { ...input, code: "60000" },
    ])
      expect(await invoke("livePlaceOrder", invalid, true)).toMatchObject({
        ok: false,
      });
    expect(post).not.toHaveBeenCalled();
    expect(await invoke("livePlaceOrder", input, true)).toMatchObject({
      ok: true,
      result: { executed: true },
    });
    const { mode: _intentGate, ...order } = input;
    expect(post).toHaveBeenCalledWith(`${prefix}/orders`, {
      reason: expect.any(String),
      errorMessage: expect.any(Function),
      body: { ...order, confirmed: true },   // mode 只是前端意图闸门，不进请求体
    });

    expect(
      await invoke("liveCancelOrder", { mode: "live", request_id: "c1" }, true),
    ).toMatchObject({ ok: false });
    expect(
      await invoke("liveCancelOrder", { mode: "dry_run", request_id: "c1", htbh: "123456" }, true),
    ).toMatchObject({ ok: false });
    expect(post).toHaveBeenCalledTimes(1);
    expect(
      await invoke("liveCancelOrder", { mode: "live", request_id: "c1", htbh: "123456" }, true),
    ).toMatchObject({ ok: true });
    expect(post).toHaveBeenLastCalledWith(
      `${prefix}/orders/cancel`,
      expect.objectContaining({
        body: { request_id: "c1", htbh: "123456", confirmed: true },
      }),
    );
  } finally {
    off();
  }
  expect(await invoke("liveStatus")).toMatchObject({ ok: false });
  expect(await invoke("livePlaceOrder", input, true)).toMatchObject({ ok: false });
});

it("reports bridge mode and confirmation behaviour on status", async () => {
  vi.spyOn(untypedApi, "get").mockResolvedValue({
    connected: true,
    live_trading: false,
    auto_confirm: false,
    bridge: { mode: "dry_run", orders_today: 2 },
  });
  installPageAgentBridge();
  const off = registerVoyagerLiveTrading();
  try {
    expect(await invoke("liveStatus")).toMatchObject({
      ok: true,
      result: { connected: true, live_trading: false, mode: "dry_run", orders_today: 2 },
    });
    expect(await invoke("liveAccount")).toMatchObject({ ok: true, result: { connected: true } });
    expect(await invoke("liveOrders")).toMatchObject({ ok: true });
  } finally {
    off();
  }
});

it("reports a disconnected bridge instead of failing", async () => {
  installPageAgentBridge();
  const off = registerVoyagerLiveTrading();
  try {
    vi.spyOn(untypedApi, "get").mockRejectedValue(new Error("HTTP 503"));
    expect(await invoke("liveStatus")).toMatchObject({
      ok: true,
      result: { connected: false, live_trading: false, reason: "HTTP 503" },
    });
  } finally {
    off();
  }
});
