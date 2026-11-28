import { untypedApi, type ApiFailure } from "@/core/api/request";
import { registerPageAgentCapability } from "@/core/page-agent-bridge";
import { isRecord } from "@/core/utils/guards";

// Real orders. The terminal-side bridge (extensions/ths-bridge) owns every
// risk limit; this file only shapes the request and insists on an explicit
// "live" intent plus the page-agent confirmation card.
const base = "/api/securities/live";
const read = {
  risk: "low" as const,
  riskReasons: [],
  requiresConfirmation: false,
};
const write = {
  risk: "high" as const,
  riskReasons: ["通过同花顺委托终端向券商提交真实委托，涉及真实资金"],
  requiresConfirmation: true,
};
const requestOptions = {
  reason: "Securities workbench live-order routes",
  errorMessage: (failure: ApiFailure) =>
    isRecord(failure.payload) && typeof failure.payload.detail === "string"
      ? failure.payload.detail
      : `实盘桥请求失败（${failure.status}）。`,
};
const live = "live";

function requestInput(input: Record<string, unknown>) {
  if (input.mode !== live)
    throw new Error("这是实盘委托工具，必须明确指定 mode=live。");
  const { request_id, code, side, price, qty } = input;
  if (
    typeof request_id !== "string" ||
    !/^[a-zA-Z0-9._:-]{1,128}$/.test(request_id)
  )
    throw new Error("每笔委托需要独立的请求号；重试同一笔时沿用原请求号。");
  if (typeof code !== "string" || !/^\d{6}$/.test(code))
    throw new Error("请提供六位证券代码。");
  if (side !== "buy" && side !== "sell") throw new Error("请指定买入或卖出。");
  if (
    typeof price !== "string" ||
    !/^(?:zxjg|ztjg|dtjg|(?:mrj|mcj|dsj)[1-5]|\d{1,5}(?:\.\d{1,3})?)$/.test(
      price,
    )
  )
    throw new Error(
      "价格必须是数字，或 zxjg/dsj1~5/mrj1~5/mcj1~5/ztjg/dtjg 之一。",
    );
  if (
    typeof qty !== "number" ||
    !Number.isSafeInteger(qty) ||
    qty <= 0 ||
    qty % 100 !== 0
  )
    throw new Error("委托股数必须是 100 股的正整数倍。");
  return { request_id, code, side, price, qty };
}

export type LiveTradingStatus = {
  connected: boolean;
  live_trading: boolean;
  auto_confirm: boolean;
  reason?: string;
  mode?: "live" | "dry_run";
  orders_today?: number;
};

export async function readLiveTradingStatus(
  signal?: AbortSignal,
): Promise<LiveTradingStatus> {
  try {
    const state = await untypedApi.get<Record<string, unknown>>(`${base}/status`, {
      ...requestOptions,
      signal,
    });
    if (!isRecord(state) || typeof state.connected !== "boolean")
      throw new Error("未收到实盘桥的状态。");
    const bridge = isRecord(state.bridge) ? state.bridge : {};
    return {
      connected: state.connected,
      live_trading: state.live_trading === true,
      auto_confirm: state.auto_confirm === true,
      reason: typeof state.reason === "string" ? state.reason : undefined,
      mode: bridge.mode === "live" ? "live" : "dry_run",
      orders_today:
        typeof bridge.orders_today === "number" ? bridge.orders_today : undefined,
    };
  } catch (error) {
    return {
      connected: false,
      live_trading: false,
      auto_confirm: false,
      reason: error instanceof Error ? error.message : "实盘桥状态不可用。",
    };
  }
}

export function registerVoyagerLiveTrading() {
  const unregister = [
    registerPageAgentCapability({
      ...read,
      id: "voyager.liveStatus",
      label: "查看实盘桥连接状态",
      description:
        "查询同花顺委托终端内的实盘桥是否在运行、处于干跑还是实盘、终端是否会对每笔委托弹确认框。实盘操作前必须先调用。",
      run: () => readLiveTradingStatus(),
    }),
    registerPageAgentCapability({
      ...read,
      id: "voyager.liveAccount",
      label: "查询券商账户资金与持仓",
      description:
        "读取同花顺委托终端当前登录账户的资金和持仓，来自终端实时数据而非模拟行情。",
      run: () =>
        untypedApi.get<Record<string, unknown>>(`${base}/account`, requestOptions),
    }),
    registerPageAgentCapability({
      ...read,
      id: "voyager.liveOrders",
      label: "查询当前可撤委托",
      description:
        "读取同花顺委托终端当前的可撤委托与委托汇总；撤单需要的合同编号 htbh 从这里获取。",
      run: () =>
        untypedApi.get<Record<string, unknown>>(`${base}/orders`, requestOptions),
    }),
    registerPageAgentCapability({
      ...write,
      id: "voyager.livePlaceOrder",
      label: "提交真实委托（实盘）",
      description:
        "向券商提交真实买入或卖出委托，使用真实资金。仅在用户明确要求实盘下单时使用；先调用 voyager.liveStatus 确认状态，再向用户复述证券、方向、价格、数量并取得确认。桥处于 dry_run 时只返回将要执行的命令而不会下单。返回 executed=false 表示终端没有执行。",
      inputSchema: {
        mode: ["live"],
        request_id: "每笔意图唯一的 1–128 位英文请求号",
        code: "六位证券代码",
        side: ["buy", "sell"],
        price: "数字价格，或 zxjg/dsj1~5/mrj1~5/mcj1~5",
        qty: "100 股的正整数倍",
      },
      run: (input) =>
        untypedApi.post<Record<string, unknown>>(`${base}/orders`, {
          ...requestOptions,
          body: { ...requestInput(input ?? {}), confirmed: true },
        }),
    }),
    registerPageAgentCapability({
      ...write,
      id: "voyager.liveCancelOrder",
      label: "撤销一笔真实委托（实盘）",
      description:
        "按合同编号撤销一笔尚未成交的真实委托。不支持批量撤单；合同编号从 voyager.liveOrders 获取。",
      inputSchema: {
        mode: ["live"],
        request_id: "本次撤单意图的请求号",
        htbh: "委托合同编号",
      },
      run: (input) => {
        if (input?.mode !== live)
          throw new Error("这是实盘撤单工具，必须明确指定 mode=live。");
        const { request_id, htbh } = input;
        if (
          typeof request_id !== "string" ||
          !/^[a-zA-Z0-9._:-]{1,128}$/.test(request_id)
        )
          throw new Error("请提供本次撤单的请求号。");
        if (typeof htbh !== "string" || !/^[0-9A-Za-z]{1,24}$/.test(htbh))
          throw new Error("请提供委托合同编号。");
        return untypedApi.post<Record<string, unknown>>(`${base}/orders/cancel`, {
          ...requestOptions,
          body: { request_id, htbh, confirmed: true },
        });
      },
    }),
  ];
  return () => unregister.forEach((off) => off());
}
