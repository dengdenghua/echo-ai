import type { MarketBar, SecurityMarketData } from "./market-data";

export const officialDailyMessage = "echo.securities.official-daily";

/** The package is served with frame-ancestors 'self'. Require a named, matching parent. */
export function officialMarketHostOrigin(): string | null {
  if (window.parent === window || window.location.origin === "null")
    return null;
  const requested = new URLSearchParams(window.location.search).get(
    "echo_host_origin",
  );
  try {
    const referrerOrigin = document.referrer
      ? new URL(document.referrer).origin
      : null;
    const origin = requested || referrerOrigin;
    return origin === window.location.origin &&
      (!referrerOrigin || referrerOrigin === origin)
      ? origin
      : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tradingDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function positivePrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function optionalTotal(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" && Number.isFinite(value) && value >= 0)
  );
}

/** Reject the whole series if any value, date, ordering or source field is inconsistent. */
export function readOfficialDaily(payload: unknown): SecurityMarketData | null {
  if (
    !isRecord(payload) ||
    payload.type !== officialDailyMessage ||
    !isRecord(payload.data)
  )
    return null;
  const { symbol, name, daily, intraday, source, asOf } = payload.data;
  if (
    typeof symbol !== "string" ||
    !/^(?:sh|sz|bj)\d{6}$/.test(symbol) ||
    typeof name !== "string" ||
    name.length > 128 ||
    typeof source !== "string" ||
    !source.trim() ||
    source.length > 200 ||
    !tradingDate(asOf) ||
    !Array.isArray(intraday) ||
    intraday.length !== 0 ||
    !Array.isArray(daily) ||
    !daily.length ||
    daily.length > 20000
  )
    return null;
  const bars: MarketBar[] = [];
  let previous = "";
  for (const row of daily) {
    if (!isRecord(row)) return null;
    const { time, open, high, low, close, volume, amount, average } = row;
    if (
      !tradingDate(time) ||
      time <= previous ||
      !positivePrice(open) ||
      !positivePrice(high) ||
      !positivePrice(low) ||
      !positivePrice(close) ||
      low > Math.min(open, close) ||
      high < Math.max(open, close) ||
      !optionalTotal(volume) ||
      (volume !== null && !Number.isSafeInteger(volume)) ||
      !optionalTotal(amount) ||
      (average !== null && !positivePrice(average))
    )
      return null;
    bars.push({
      time,
      open,
      high,
      low,
      close,
      volume,
      amount,
      average,
      source,
    });
    previous = time;
  }
  if (asOf !== previous) return null;
  return {
    symbol,
    name: name.trim() || symbol.toUpperCase(),
    daily: bars,
    intraday: [],
    source,
    asOf,
  };
}
