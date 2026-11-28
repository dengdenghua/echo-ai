import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { securitiesCopy } from "@/core/i18n/locales/securities";

export type MarketChartMode = "daily" | "intraday";

export interface MarketChartBar {
  /** Exchange-local trading date or timestamp, ordered below before drawing. */
  time: string;
  close: number;
  open?: number | null;
  high?: number | null;
  low?: number | null;
  volume?: number | null;
  amount?: number | null;
  average?: number | null;
}

export interface MarketChartProps {
  mode: MarketChartMode;
  bars: readonly MarketChartBar[];
  locale?: string;
  /** Opt in only for complete sessions with incremental yuan and share counts. */
  intradayVolumeBasis?: "per-bar-shares";
}

const periods = [5, 10, 20] as const;
const colors = {
  up: "#e55562",
  down: "#098f76",
  flat: "#8291a3",
  price: "#488cf0",
  averages: ["#cf901b", "#9c74df", "#2badb2"],
};
const price = (n: number | null | undefined) =>
  n == null ? "—" : n.toFixed(2);
const quoteFormat = new Intl.NumberFormat("en", {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 10,
});
const quote = (n: number | null | undefined) =>
  n == null ? "—" : quoteFormat.format(n);
const positive = (n: number | null | undefined): n is number =>
  n != null && Number.isFinite(n) && n > 0;
const quantity = (n: number | null | undefined): n is number =>
  n != null && Number.isFinite(n) && n >= 0;

function chartSeries({ bars, mode, intradayVolumeBasis }: MarketChartProps) {
  const rows = new Map<string, MarketChartBar>();
  for (const bar of bars) {
    if (!bar.time || !positive(bar.close)) continue;
    if (
      mode === "daily" &&
      (!positive(bar.open) ||
        !positive(bar.high) ||
        !positive(bar.low) ||
        bar.high < Math.max(bar.open, bar.close) ||
        bar.low > Math.min(bar.open, bar.close))
    )
      continue;
    rows.set(bar.time, bar);
  }
  const sorted = [...rows.values()].sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  let session = "",
    shares = 0,
    amount = 0,
    complete = false;
  const totals = [0, 0, 0];
  return sorted.map((bar, index) => {
    const day = /^\d{4}-\d{2}-\d{2}/.exec(bar.time)?.[0] ?? "session";
    let average = positive(bar.average) ? bar.average : null;
    if (mode === "intraday" && intradayVolumeBasis) {
      if (day !== session) {
        session = day;
        shares = 0;
        amount = 0;
        complete = true;
      }
      if (!quantity(bar.volume) || !quantity(bar.amount)) complete = false;
      else {
        shares += bar.volume;
        amount += bar.amount;
      }
      if (average === null && complete && shares > 0 && amount > 0)
        average = amount / shares;
    }
    const means =
      mode === "daily"
        ? periods.map((period, k) => {
            const prior = sorted[index - period];
            totals[k] = (totals[k] ?? 0) + bar.close - (prior?.close ?? 0);
            return index + 1 >= period ? totals[k] / period : null;
          })
        : [];
    return {
      ...bar,
      day,
      volume: quantity(bar.volume) ? bar.volume : null,
      average,
      means,
    };
  });
}

/** One shared horizontal scale keeps candle bodies, volume and the cursor aligned. */
function timeScale(
  data: ReturnType<typeof chartSeries>,
  mode: MarketChartMode,
) {
  if (
    data.length &&
    mode === "intraday" &&
    data.every((row) => row.day === data[0]?.day)
  ) {
    const minutes = data.map((row) => {
      const m = /(?:^|[T ])(\d{2}):(\d{2})(?::(\d{2}))?/.exec(row.time);
      if (!m) return NaN;
      return Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60;
    });
    if (
      minutes.every((n) => (n >= 570 && n <= 690) || (n >= 780 && n <= 900))
    ) {
      // A partial cash-equity session retains its actual place on the clock.
      // Leave one slot between 11:30 and 13:00 so both bars are selectable.
      const position = (minute: number) =>
        ((minute >= 780 ? minute - 89 : minute) - 570) / 241;
      return {
        positions: minutes.map(position),
        ticks: [
          { p: 0, label: "09:30" },
          { p: position(630), label: "10:30" },
          { p: position(690), label: "11:30 / 13:00" },
          { p: position(840), label: "14:00" },
          { p: 1, label: "15:00" },
        ],
      };
    }
  }
  const positions = data.map((_, i) => (i + 0.5) / data.length);
  const ticks = [
    ...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]),
  ]
    .filter((i) => i >= 0 && i < data.length)
    .map((i) => ({
      p: positions[i]!,
      label:
        mode === "daily"
          ? data[i]!.time.slice(0, 10)
          : data[i]!.time.replace("T", " ").slice(0, 16),
    }));
  return { positions, ticks };
}

export function MarketChart({
  mode,
  bars,
  locale = "zh-CN",
  intradayVolumeBasis,
}: MarketChartProps) {
  const copy = securitiesCopy(locale).marketChart;
  const daily = mode === "daily";
  const name = daily ? copy.dailyTitle : copy.intradayTitle;
  const volLabel = copy.volume;
  const history = useMemo(
    () => chartSeries({ mode, bars, intradayVolumeBasis }),
    [mode, bars, intradayVolumeBasis],
  );
  // Limit only the drawing surface. Earlier records still contribute to
  // moving averages and can be inspected a page at a time.
  const pageSize = daily ? 180 : 600;
  const [page, setPage] = useState<{
    series: readonly MarketChartBar[];
    back: number;
  } | null>(null);
  const back = page?.series === bars ? page.back : 0;
  const end = Math.max(0, history.length - back * pageSize);
  const data = useMemo(
    () => history.slice(Math.max(0, end - pageSize), end),
    [history, end, pageSize],
  );
  const scale = useMemo(() => timeScale(data, mode), [data, mode]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 720, height: 300 });
  const plot = useRef<HTMLDivElement>(null);
  const number = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );
  const hasData = data.length > 0;
  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0)
        setSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasData]);
  if (!data.length)
    return (
      <div
        role="status"
        className="grid min-h-56 place-items-center text-sm text-muted-foreground"
      >
        {daily ? copy.noDailyData : copy.noIntradayData}
      </div>
    );

  const found = cursor ? data.findIndex((row) => row.time === cursor) : -1;
  const index = found < 0 ? data.length - 1 : found;
  const current = data[index]!;
  const width = Math.max(160, size.width),
    height = Math.max(180, size.height);
  const left = 7,
    right = width - 57,
    top = 11,
    bottom = Math.round(height * 0.66);
  const volumeTop = bottom + 25,
    volumeBottom = height - 20;
  const x = (i: number) => left + (right - left) * scale.positions[i]!;
  const extent = data.reduce(
    (ext, row) => {
      const values = daily
        ? [row.low, row.high, ...row.means]
        : [row.close, row.average];
      for (const v of values)
        if (positive(v)) {
          ext.low = Math.min(ext.low, v);
          ext.high = Math.max(ext.high, v);
        }
      ext.volume = Math.max(ext.volume, row.volume ?? 0);
      return ext;
    },
    { low: Infinity, high: -Infinity, volume: 0 },
  );
  const padding = Math.max(
    (extent.high - extent.low) * 0.06,
    extent.high * 0.0005,
    0.005,
  );
  const lo = extent.low - padding,
    hi = extent.high + padding;
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const body = Math.max(
    0.7,
    Math.min(12, ((right - left) / data.length) * 0.65),
  );
  const line = (value: (bar: typeof current) => number | null | undefined) => {
    let move = true,
      previousDay = "";
    return data
      .map((row, i) => {
        const val = value(row);
        if (!positive(val)) {
          move = true;
          return "";
        }
        const command = move || (!daily && previousDay !== row.day) ? "M" : "L";
        move = false;
        previousDay = row.day;
        return `${command}${x(i).toFixed(2)},${y(val).toFixed(2)}`;
      })
      .join(" ");
  };
  const colorAt = (i: number) => {
    const row = data[i]!;
    const prior = daily
      ? row.open
      : data[i - 1]?.day === row.day
        ? data[i - 1]?.close
        : null;
    return prior == null || row.close === prior
      ? colors.flat
      : row.close > prior
        ? colors.up
        : colors.down;
  };
  const pairs: [string, string][] = daily
    ? [
        [copy.openShort, quote(current.open)],
        [copy.highShort, quote(current.high)],
        [copy.lowShort, quote(current.low)],
        [copy.closeShort, quote(current.close)],
      ]
    : [
        [copy.price, quote(current.close)],
        [copy.average, quote(current.average)],
      ];
  pairs.push([
    volLabel,
    current.volume === null ? "—" : number.format(current.volume),
  ]);
  const details = [current.time, ...pairs.map(([k, v]) => `${k} ${v}`)].join(
    " · ",
  );
  const timeTicks = scale.ticks.filter(
    (_, i, all) => right - left >= 390 || i === 0 || i === all.length - 1,
  );
  function inspectPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const px = ((event.clientX - rect.left) * width) / rect.width;
    let first = 0,
      last = data.length - 1;
    while (first < last) {
      const mid = Math.floor((first + last) / 2);
      if (px > (x(mid) + x(mid + 1)) / 2) first = mid + 1;
      else last = mid;
    }
    setCursor(data[first]!.time);
  }
  return (
    <section
      aria-label={name}
      className="flex h-full min-h-64 min-w-0 flex-col gap-1 text-xs tabular-nums"
    >
      <div
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-2 pt-2"
        aria-live="off"
      >
        <strong>{current.time}</strong>
        {pairs.map(([key, value]) => (
          <span key={key}>
            <span className="text-muted-foreground">{key}</span> {value}
          </span>
        ))}
      </div>
      <div className="flex min-h-5 flex-wrap items-center gap-x-4 px-2 font-mono text-xs">
        {daily ? (
          periods.map((period, k) => (
            <span key={period} style={{ color: colors.averages[k] }}>
              MA{period} {price(current.means[k])}
            </span>
          ))
        ) : (
          <>
            <span style={{ color: colors.price }}>{copy.legendPrice}</span>
            <span style={{ color: colors.averages[0] }}>{copy.average}</span>
          </>
        )}
        {history.length > pageSize && (
          <div className="ml-auto flex gap-2 font-sans">
            <button
              type="button"
              className="cursor-pointer text-muted-foreground hover:text-foreground disabled:opacity-40"
              disabled={end <= pageSize}
              onClick={() => setPage({ series: bars, back: back + 1 })}
            >
              {copy.earlier}
            </button>
            <button
              type="button"
              className="cursor-pointer text-muted-foreground hover:text-foreground disabled:opacity-40"
              disabled={back === 0}
              onClick={() => setPage({ series: bars, back: back - 1 })}
            >
              {copy.later}
            </button>
          </div>
        )}
      </div>
      <div
        ref={plot}
        role="slider"
        tabIndex={0}
        aria-label={copy.cursorAriaLabel}
        aria-valuemin={1}
        aria-valuemax={data.length}
        aria-valuenow={index + 1}
        aria-valuetext={details}
        className="relative min-h-48 flex-1 touch-pan-y outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
        onKeyDown={(event) => {
          const target: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowRight: index + 1,
            Home: 0,
            End: data.length - 1,
          };
          const next = target[event.key];
          if (next !== undefined) {
            event.preventDefault();
            setCursor(data[Math.max(0, Math.min(data.length - 1, next))]!.time);
          }
        }}
        onPointerMove={inspectPointer}
        onPointerDown={inspectPointer}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 size-full select-none overflow-visible"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line
                x1={left}
                x2={right}
                y1={top + t * (bottom - top)}
                y2={top + t * (bottom - top)}
                className="stroke-border"
                strokeDasharray="2 4"
              />
              <text
                x={right + 5}
                y={top + t * (bottom - top) + 3}
                className="fill-muted-foreground"
                fontSize={10}
              >
                {price(hi - t * (hi - lo))}
              </text>
            </g>
          ))}
          {daily ? (
            data.map((row, i) => (
              <g key={row.time} stroke={colorAt(i)}>
                <line x1={x(i)} x2={x(i)} y1={y(row.high!)} y2={y(row.low!)} />
                <rect
                  x={x(i) - body / 2}
                  y={Math.min(y(row.open!), y(row.close))}
                  width={body}
                  height={Math.max(1, Math.abs(y(row.open!) - y(row.close)))}
                  fill={colorAt(i)}
                />
              </g>
            ))
          ) : (
            <path
              d={line((row) => row.close)}
              fill="none"
              stroke={colors.price}
              strokeWidth={1.8}
            />
          )}
          {daily ? (
            periods.map((period, k) => (
              <path
                key={period}
                d={line((row) => row.means[k])}
                fill="none"
                stroke={colors.averages[k]}
                strokeWidth={1.3}
              />
            ))
          ) : (
            <path
              d={line((row) => row.average)}
              fill="none"
              stroke={colors.averages[0]}
              strokeWidth={1.4}
            />
          )}
          <line
            x1={left}
            x2={right}
            y1={volumeTop - 15}
            y2={volumeTop - 15}
            className="stroke-border"
          />
          <text
            x={left}
            y={volumeTop - 3}
            className="fill-muted-foreground"
            fontSize={10}
          >
            {volLabel}
          </text>
          {extent.volume > 0 && (
            <text
              x={right + 5}
              y={volumeTop + 3}
              className="fill-muted-foreground"
              fontSize={10}
            >
              {extent.volume.toLocaleString(locale, {
                notation: "compact",
                maximumFractionDigits: 1,
              })}
            </text>
          )}
          {data.map(
            (row, i) =>
              row.volume != null &&
              row.volume > 0 && (
                <rect
                  key={row.time}
                  x={x(i) - body / 2}
                  width={body}
                  y={
                    volumeBottom -
                    ((volumeBottom - volumeTop) * row.volume) / extent.volume
                  }
                  height={
                    ((volumeBottom - volumeTop) * row.volume) / extent.volume
                  }
                  fill={colorAt(i)}
                  opacity={0.72}
                />
              ),
          )}
          <line
            x1={x(index)}
            x2={x(index)}
            y1={top}
            y2={volumeBottom}
            className="stroke-muted-foreground"
            strokeDasharray="3 3"
          />
          {!daily && (
            <circle
              cx={x(index)}
              cy={y(current.close)}
              r={3}
              fill={colors.price}
            />
          )}
          {timeTicks.map((tick, j) => (
            <text
              key={tick.p}
              x={left + (right - left) * tick.p}
              y={height - 4}
              textAnchor={
                j === 0
                  ? "start"
                  : j === timeTicks.length - 1
                    ? "end"
                    : "middle"
              }
              className="fill-muted-foreground"
              fontSize={10}
            >
              {tick.label}
            </text>
          ))}
        </svg>
      </div>
    </section>
  );
}
