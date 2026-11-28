import { openDB, type DBSchema } from "idb";
import type { MarketBar, SecurityMarketData } from "./market-data";

export interface PriceRule {
  symbol: string;
  direction: "above" | "below";
  threshold: number;
}

export interface DeskState {
  imports: SecurityMarketData[];
  watchlist: string[];
  rules: PriceRule[];
}

interface DeskDatabase extends DBSchema {
  accounts: { key: string; value: DeskState };
}

function emptyDesk(): DeskState {
  return { imports: [], watchlist: [], rules: [] };
}

function connect() {
  return openDB<DeskDatabase>("echo-securities-v1", 1, {
    upgrade(db) {
      db.createObjectStore("accounts");
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPriceRule(value: unknown): value is PriceRule {
  return (
    isRecord(value) &&
    typeof value.symbol === "string" &&
    (value.direction === "above" || value.direction === "below") &&
    typeof value.threshold === "number"
  );
}

function isSecurityMarketData(value: unknown): value is SecurityMarketData {
  return (
    isRecord(value) &&
    typeof value.symbol === "string" &&
    typeof value.name === "string" &&
    typeof value.source === "string" &&
    typeof value.asOf === "string" &&
    Array.isArray(value.daily) &&
    Array.isArray(value.intraday)
  );
}

function parseDeskState(raw: unknown): DeskState {
  if (!isRecord(raw)) return emptyDesk();
  return {
    imports: Array.isArray(raw.imports)
      ? raw.imports.filter(isSecurityMarketData)
      : [],
    watchlist: Array.isArray(raw.watchlist)
      ? raw.watchlist.filter((item): item is string => typeof item === "string")
      : [],
    rules: Array.isArray(raw.rules) ? raw.rules.filter(isPriceRule) : [],
  };
}

export async function readDesk(scope: string): Promise<DeskState> {
  if (typeof indexedDB === "undefined") {
    const value = localStorage.getItem(`echo.securities.v1.${scope}`);
    if (!value) return emptyDesk();
    const parsed: unknown = JSON.parse(value);
    return parseDeskState(parsed);
  }
  const db = await connect();
  try {
    return (await db.get("accounts", scope)) ?? emptyDesk();
  } finally {
    db.close();
  }
}

export async function updateDesk(
  scope: string,
  update: (previous: DeskState) => DeskState,
): Promise<DeskState> {
  if (typeof indexedDB === "undefined") {
    const next = update(await readDesk(scope));
    localStorage.setItem(`echo.securities.v1.${scope}`, JSON.stringify(next));
    return next;
  }
  const db = await connect();
  try {
    const tx = db.transaction("accounts", "readwrite");
    const next = update((await tx.store.get(scope)) ?? emptyDesk());
    await tx.store.put(next, scope);
    await tx.done;
    return next;
  } finally {
    db.close();
  }
}

/** Report only crossings supported by the preceding and current observations. */
export function priceCrossings(
  bars: readonly { time: string; close: number }[],
  rule: PriceRule,
) {
  return bars.filter((bar, i) => {
    const previous = bars[i - 1];
    if (!previous) return false;
    return rule.direction === "above"
      ? previous.close < rule.threshold && bar.close >= rule.threshold
      : previous.close > rule.threshold && bar.close <= rule.threshold;
  });
}

export function movingAverageCrossings(bars: readonly MarketBar[]) {
  let shortSum = 0;
  let longSum = 0;
  let previousDifference: number | undefined;
  const signals: { time: string; close: number; direction: "up" | "down" }[] =
    [];
  bars.forEach((bar, i) => {
    shortSum += bar.close - (bars[i - 5]?.close ?? 0);
    longSum += bar.close - (bars[i - 10]?.close ?? 0);
    if (i < 9) return;
    const difference = shortSum / 5 - longSum / 10;
    if (
      previousDifference !== undefined &&
      difference !== 0 &&
      Math.sign(difference) !== Math.sign(previousDifference)
    ) {
      signals.push({
        time: bar.time,
        close: bar.close,
        direction: difference > 0 ? "up" : "down",
      });
    }
    if (difference !== 0) previousDifference = difference;
  });
  return signals;
}
