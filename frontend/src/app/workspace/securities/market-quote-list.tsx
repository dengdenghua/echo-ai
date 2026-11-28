import { useMemo, useState } from "react";
import { securitiesCopy } from "@/core/i18n/locales/securities";
import type { SecurityMarketData } from "./market-data";
import { archiveSource } from "./archive";
import "./market-quote-list.css";

type SortColumn = "price" | "change";
type Sort = { column: SortColumn; ascending: boolean } | null;

/** All three input paths supply observations in chronological, exchange-local order. */
function quoteFor(asset: SecurityMarketData) {
  const day = asset.daily.at(-1);
  const tick = asset.intraday.at(-1);
  // A completed daily bar takes precedence over intraday samples from the same date.
  const useTick =
    !!tick && (!day || tick.time.slice(0, 10) > day.time.slice(0, 10));
  const latest = useTick ? tick : day;
  const reference = useTick ? day : asset.daily.at(-2);
  const change =
    latest && reference && reference.close > 0
      ? (latest.close / reference.close - 1) * 100
      : null;
  return {
    price: latest?.close ?? null,
    time: latest?.time,
    source: latest?.source ?? asset.source,
    reference,
    change,
  };
}

export function MarketQuoteList({
  assets,
  selected,
  keyFor,
  isOfficial,
  onSelect,
  locale,
  empty,
}: {
  assets: readonly SecurityMarketData[];
  selected: SecurityMarketData;
  keyFor: (asset: SecurityMarketData) => string;
  isOfficial: (asset: SecurityMarketData) => boolean;
  onSelect: (asset: SecurityMarketData) => void;
  locale: string;
  empty: string;
}) {
  const copy = securitiesCopy(locale).marketQuoteList;
  const [sort, setSort] = useState<Sort>(null);
  const numeric = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 8,
      }),
    [locale],
  );
  const percent = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        signDisplay: "exceptZero",
      }),
    [locale],
  );
  const rows = useMemo(() => {
    const result = assets.map((asset) => ({ asset, ...quoteFor(asset) }));
    if (sort)
      result.sort((a, b) => {
        const left = a[sort.column],
          right = b[sort.column];
        if (left === null) return right === null ? 0 : 1;
        if (right === null) return -1;
        return sort.ascending ? left - right : right - left;
      });
    return result;
  }, [assets, sort]);
  function sortHeader(column: SortColumn, label: string) {
    const active = sort?.column === column;
    const direction = active
      ? sort.ascending
        ? "ascending"
        : "descending"
      : "none";
    return (
      <th scope="col" aria-sort={direction}>
        <button
          type="button"
          onClick={() =>
            setSort(
              !active
                ? { column, ascending: false }
                : !sort.ascending
                  ? { column, ascending: true }
                  : null,
            )
          }
        >
          {label}
          <span aria-hidden="true">
            {active ? (sort.ascending ? "↑" : "↓") : "↕"}
          </span>
        </button>
      </th>
    );
  }
  return (
    <div className="sd-quote-list">
      <table aria-label={copy.tableAriaLabel}>
        <thead>
          <tr>
            <th scope="col">{copy.instrument}</th>
            {sortHeader("price", copy.last)}
            {sortHeader("change", copy.change)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ asset, price, change, time, source, reference }) => {
            const kind = isOfficial(asset)
              ? copy.officialDaily
              : asset.source === archiveSource
                ? copy.bulletin
                : copy.localFile;
            const timeLabel = time?.slice(0, 16).replace("T", " ");
            const comparison = reference
              ? copy.againstDailyClose(
                  reference.time.slice(0, 10),
                  numeric.format(reference.close),
                )
              : copy.noEarlierDailyClose;
            return (
              <tr
                key={keyFor(asset)}
                data-selected={selected === asset}
                onClick={() => onSelect(asset)}
              >
                <td>
                  <button
                    type="button"
                    className="sd-quote-select"
                    aria-pressed={selected === asset}
                    aria-description={comparison}
                  >
                    <strong>{asset.name}</strong>
                    <small>
                      {asset.symbol
                        .toUpperCase()
                        .replace(/^([A-Z]+)(\d+)/, "$1 $2")}
                    </small>
                    <span className="sr-only">{kind}</span>
                  </button>
                </td>
                <td title={timeLabel}>
                  <b>{price == null ? "—" : numeric.format(price)}</b>
                  <small>{timeLabel ?? "—"}</small>
                </td>
                <td title={comparison}>
                  <b
                    className={
                      change === null || change === 0
                        ? undefined
                        : change > 0
                          ? "sd-up"
                          : "sd-down"
                    }
                  >
                    {change === null ? "—" : `${percent.format(change)}%`}
                  </b>
                  <small title={source}>{kind}</small>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length ? (
        <p className="sd-quote-note">{copy.quoteNote}</p>
      ) : (
        <p className="sd-hint">{empty}</p>
      )}
    </div>
  );
}
