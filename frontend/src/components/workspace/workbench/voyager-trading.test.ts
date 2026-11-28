import { afterEach, expect, it, vi } from "vitest";
import { untypedApi } from "@/core/api/request";
import { installPageAgentBridge } from "@/core/page-agent-bridge";
import { registerVoyagerTrading } from "./voyager-trading";

const prefix = "/api/securities/simulation";
const input = {
  mode: "simulation",
  request_id: "example-1",
  code: "000001",
  side: "buy",
  qty: 100,
  comparison: "lte",
  trigger_price: 10,
};
const id = "0".repeat(32);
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

it("dispatches an explicitly simulated order only after confirmation and supports receipt lookup and cancellation", async () => {
  const post = vi
    .spyOn(untypedApi, "post")
    .mockResolvedValue({ ok: true, condition: { id } });
  const get = vi
    .spyOn(untypedApi, "get")
    .mockResolvedValue({ condition: { id, status: "filled" } });
  installPageAgentBridge();
  const off = registerVoyagerTrading();
  try {
    expect(await invoke("createSimulationCondition", input)).toMatchObject({
      requiresConfirmation: true,
    });
    expect(post).not.toHaveBeenCalled();
    expect(
      await invoke(
        "createSimulationCondition",
        { ...input, mode: "live" },
        true,
      ),
    ).toMatchObject({ ok: false });
    expect(
      await invoke("createSimulationCondition", { ...input, qty: 1 }, true),
    ).toMatchObject({ ok: false });
    expect(post).not.toHaveBeenCalled();
    expect(
      await invoke("createSimulationCondition", input, true),
    ).toMatchObject({
      ok: true,
      result: { mode: "simulation", condition: { id } },
    });
    const { mode: _, ...body } = input;
    expect(post).toHaveBeenCalledWith(
      `${prefix}/conditions`,
      expect.objectContaining({ body }),
    );
    expect(await invoke("simulationConditions", { id })).toMatchObject({
      result: { mode: "simulation", condition: { status: "filled" } },
    });
    expect(get).toHaveBeenCalledWith(
      `${prefix}/conditions/${id}`,
      expect.anything(),
    );
    expect(
      await invoke(
        "cancelSimulationCondition",
        { mode: "simulation", id },
        true,
      ),
    ).toMatchObject({ ok: true });
    expect(post).toHaveBeenCalledWith(
      `${prefix}/conditions/${id}/cancel`,
      expect.anything(),
    );
  } finally {
    off();
  }
  expect(await invoke("simulationConditions")).toMatchObject({ ok: false });
});

it("reports the broker as disconnected even if the running server lacks the simulation routes", async () => {
  installPageAgentBridge();
  const off = registerVoyagerTrading();
  try {
    vi.spyOn(untypedApi, "get").mockRejectedValue(new Error("HTTP 404"));
    expect(await invoke("tradingStatus")).toMatchObject({
      result: {
        live: { connected: false },
        simulation: { running: false, error: "HTTP 404" },
      },
    });
  } finally {
    off();
  }
});
