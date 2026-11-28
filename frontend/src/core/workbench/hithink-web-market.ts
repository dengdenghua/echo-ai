import {
  officialDailyMessage,
  readOfficialDaily,
} from "@/app/workspace/securities/official-daily";
import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import { externalFetch } from "@/core/api/request";
import { getBackendBaseURL } from "@/core/config";
import { isRecord } from "@/core/utils/guards";

const endpoint = "https://fuyao.aicubes.cn/api/a-share/prices/historical";
const dayMs = 86400000;
const shanghaiOffset = 8 * 3600000;

function providerError(code: unknown): Error {
  if (code === 2001 || code === 2002 || code === 401)
    return new Error("HT_AUTH_REQUIRED API Key 无效，请检查同花顺的密钥。");
  if (code === 2003 || code === 403)
    return new Error(
      "HT_PERMISSION 此 API Key 未开通同花顺 A 股历史行情权限。",
    );
  if (code === 3001 || code === 3004)
    return new Error("HT_NO_DATA 同花顺在查询期间未返回该证券的日线。");
  return new Error("HT_SERVICE 同花顺行情服务未返回有效结果，请稍后重试。");
}

/** Query one A-share instrument directly from the user's browser. */
export async function fetchHithinkDaily(
  apiKey: string,
  symbol: string,
  signal: AbortSignal,
): Promise<SecurityMarketData> {
  signal.throwIfAborted();
  if (typeof apiKey !== "string" || !apiKey.trim() || /[^!-~]/.test(apiKey))
    throw providerError(2001);
  if (!/^(sh|sz|bj)\d{6}$/.test(symbol))
    throw new Error("HT_SYMBOL 请输入一只沪、深或北交所 A 股代码。");

  const url = new URL(endpoint);
  // The app's fetch interceptor attaches Echo auth to its configured backend.
  // Reject a conflicting custom backend before constructing the provider request.
  const echoBackend = getBackendBaseURL();
  if (
    window.location.origin === url.origin ||
    (echoBackend &&
      new URL(echoBackend, window.location.href).origin === url.origin)
  )
    throw providerError(null);
  const end = Date.now();
  const today =
    Math.floor((end + shanghaiOffset) / dayMs) * dayMs - shanghaiOffset;
  const start = today - 179 * dayMs;
  url.search = new URLSearchParams({
    thscode: symbol.slice(2) + "." + symbol.slice(0, 2).toUpperCase(),
    interval: "1d",
    adjust: "none",
    start: String(start),
    end: String(end),
  }).toString();

  let payload: unknown;
  let status: number;
  try {
    const response = await externalFetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: { "X-api-key": apiKey },
      signal,
    });
    status = response.status;
    payload = response.ok ? await response.json() : null;
  } catch {
    signal.throwIfAborted();
    throw providerError(null);
  }
  signal.throwIfAborted();
  if (status < 200 || status >= 300) throw providerError(status);
  if (!isRecord(payload) || payload.code !== 0)
    throw providerError(isRecord(payload) ? payload.code : null);
  if (
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.item) ||
    payload.data.item.length > 180
  )
    throw providerError(null);
  const daily = payload.data.item.map((row: unknown) => {
    if (
      !isRecord(row) ||
      typeof row.date_ms !== "number" ||
      !Number.isSafeInteger(row.date_ms) ||
      row.date_ms < start ||
      row.date_ms > end
    )
      throw providerError(null);
    return {
      time: new Date(row.date_ms + shanghaiOffset).toISOString().slice(0, 10),
      open: row.open_price,
      high: row.high_price,
      low: row.low_price,
      close: row.close_price,
      volume: row.volume ?? null,
      amount: row.turnover ?? null,
      average: null,
    };
  });
  const latest = daily.at(-1);
  if (!latest) throw providerError(3001);
  const data = readOfficialDaily({
    type: officialDailyMessage,
    data: {
      symbol,
      name: "",
      source: "同花顺金融数据 · A股日线（不复权）",
      daily,
      intraday: [],
      asOf: latest.time,
    },
  });
  if (!data) throw providerError(null);
  return data;
}
