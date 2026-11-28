import { EchoAPIError, untypedApi, type ApiFailure } from "@/core/api/request";
import { registerPageAgentCapability } from "@/core/page-agent-bridge";
import { isRecord } from "@/core/utils/guards";

const base = "/api/securities/simulation";
const read = {
  risk: "low" as const,
  riskReasons: [],
  requiresConfirmation: false,
};
const write = {
  risk: "medium" as const,
  riskReasons: ["更改 Echo 模拟账户的条件委托"],
  requiresConfirmation: true,
};
const requestOptions = {
  reason: "Securities workbench local simulation routes",
  errorMessage: (failure: ApiFailure) =>
    isRecord(failure.payload) && typeof failure.payload.detail === "string"
      ? failure.payload.detail
      : `Echo 模拟交易服务请求失败（${failure.status}）。`,
};

function conditionPath(id: unknown) {
  if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id))
    throw new Error("请提供从模拟条件委托回报取得的委托 ID。");
  return `${base}/conditions/${id}`;
}

function simulatedOrder(input: Record<string, unknown>) {
  const { mode, request_id, code, side, qty, comparison, trigger_price } =
    input;
  if (mode !== "simulation")
    throw new Error("该工具仅接受明确指定的模拟委托。");
  if (
    typeof request_id !== "string" ||
    !/^[a-zA-Z0-9._:-]{1,128}$/.test(request_id)
  )
    throw new Error("每笔模拟委托需要独立的请求号；重试时沿用原请求号。");
  if (typeof code !== "string" || !/^\d{6}$/.test(code))
    throw new Error("请提供六位证券代码。");
  if (side !== "buy" && side !== "sell") throw new Error("请指定买入或卖出。");
  if (
    typeof qty !== "number" ||
    !Number.isSafeInteger(qty) ||
    qty <= 0 ||
    qty > 2147483647 ||
    qty % 100 !== 0
  )
    throw new Error(
      "模拟委托股数必须是 100 股的正整数倍，且在模拟交易引擎的数量范围内。",
    );
  if (comparison !== "gte" && comparison !== "lte")
    throw new Error("请指定触发价的比较方向。");
  if (
    typeof trigger_price !== "number" ||
    !Number.isFinite(trigger_price) ||
    trigger_price <= 0
  )
    throw new Error("触发价格必须是正数。");
  return { request_id, code, side, qty, comparison, trigger_price };
}

const mode = "simulation";

type VoyagerTradingStatus = {
  live: { connected: boolean; message: string };
  simulation: Record<string, unknown> & {
    running: boolean;
    httpStatus?: number;
    error?: string;
  };
};

async function readLive(signal?: AbortSignal): Promise<VoyagerTradingStatus["live"]> {
  const disconnected = {
    connected: false,
    message: "当前工作台没有接入券商委托、撤单和成交回报。",
  };
  try {
    const state = await untypedApi.get(`${base.replace("/simulation", "/live")}/status`, {
      ...requestOptions,
      signal,
    });
    if (!isRecord(state) || state.connected !== true) return disconnected;
    return {
      connected: true,
      message:
        state.live_trading === true
          ? "同花顺委托终端的实盘桥已连接，处于实盘模式：确认后的委托会真实提交。"
          : "实盘桥已连接，处于干跑模式：委托只校验、不会提交。",
    };
  } catch {
    return disconnected;
  }
}

export async function readSimulationTradingStatus(
  signal?: AbortSignal,
): Promise<VoyagerTradingStatus["simulation"]> {
  try {
    const state = await untypedApi.get(base + "/status", {
      ...requestOptions,
      signal,
    });
    if (
      !isRecord(state) ||
      state.mode !== "local_simulation" ||
      state.quote_source !== "synthetic" ||
      typeof state.running !== "boolean"
    )
      throw new Error("未收到 Echo 模拟交易引擎的状态。");
    return { ...state, running: state.running };
  } catch (error) {
    return {
      running: false,
      httpStatus: error instanceof EchoAPIError ? error.status : undefined,
      error: error instanceof Error ? error.message : "模拟交易服务不可用。",
    };
  }
}

export async function readVoyagerTradingStatus(
  signal?: AbortSignal,
): Promise<VoyagerTradingStatus> {
  const [live, simulation] = await Promise.all([
    readLive(signal),
    readSimulationTradingStatus(signal),
  ]);
  return { live, simulation };
}

export function registerVoyagerTrading() {
  const unregister = [
    registerPageAgentCapability({
      ...read,
      id: "voyager.tradingStatus",
      label: "查看模拟交易和券商实盘连接状态",
      description:
        "查询 Echo 模拟条件委托引擎和行情来源。当前远航版没有已连接的券商实盘委托通道；用户要求实盘时报告此状态。",
      run: () => readVoyagerTradingStatus(),
    }),
    registerPageAgentCapability({
      ...write,
      id: "voyager.createSimulationCondition",
      label: "创建模拟条件委托",
      description:
        "仅在用户明确指定模拟交易时使用。确认后，Echo 服务按自己的合成行情判断阈值并尝试按模拟市价成交。不同委托使用不同请求号，同一委托重试必须沿用原请求号。",
      inputSchema: {
        mode: ["simulation"],
        request_id: "每笔意图唯一的 1–128 位英文请求号",
        code: "六位证券代码",
        side: ["buy", "sell"],
        qty: "100 股的正整数倍",
        comparison: ["gte", "lte"],
        trigger_price: "触发价（元）",
      },
      run: async (input) => ({
        mode,
        ...(await untypedApi.post<Record<string, unknown>>(
          base + "/conditions",
          {
            ...requestOptions,
            body: simulatedOrder(input ?? {}),
          },
        )),
      }),
    }),
    registerPageAgentCapability({
      ...read,
      id: "voyager.simulationConditions",
      label: "查询模拟条件委托及成交回报",
      description:
        "列出 Echo 模拟条件委托；传入 id 可查看该笔的状态、成交价和模拟订单号。仅 filled 表示模拟成交。",
      inputSchema: { id: "可选，模拟条件委托 ID" },
      run: async (input) => ({
        mode,
        ...(await untypedApi.get<Record<string, unknown>>(
          input?.id === undefined
            ? base + "/conditions"
            : conditionPath(input.id),
          requestOptions,
        )),
      }),
    }),
    registerPageAgentCapability({
      ...write,
      id: "voyager.cancelSimulationCondition",
      label: "撤销待触发的模拟条件委托",
      description:
        "仅撤销明确指定的、尚未触发的 Echo 模拟条件委托，返回实际状态。",
      inputSchema: { mode: ["simulation"], id: "模拟条件委托 ID" },
      run: async (input) => {
        if (input?.mode !== mode)
          throw new Error("该工具仅接受明确指定的模拟委托。");
        return {
          mode,
          ...(await untypedApi.post<Record<string, unknown>>(
            conditionPath(input.id) + "/cancel",
            requestOptions,
          )),
        };
      },
    }),
  ];
  return () => unregister.forEach((off) => off());
}
