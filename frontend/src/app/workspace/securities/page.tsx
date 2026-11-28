import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowUpFromLine,
  ChartCandlestick,
  ChevronsUpDown,
  ExternalLink,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { currentActorScope } from "@/core/auth/api";
import { useI18n } from "@/core/i18n/hooks";
import { isChineseLocale, securitiesCopy } from "@/core/i18n/locales/securities";
import { useOptionalAuth } from "@/providers/AuthProvider";
import { requestSecuritiesAssistant } from "@/workbenches/securities-assistant";
import { archives, archiveSource, archiveUrl } from "./archive";
import {
  movingAverageCrossings,
  priceCrossings,
  readDesk,
  updateDesk,
  type DeskState,
  type PriceRule,
} from "./desk-state";
import { ImportDialog } from "./import-dialog";
import { FileFollow } from "./file-follow";
import { MarketChart, type MarketChartMode } from "./market-chart";
import { MarketQuoteList } from "./market-quote-list";
import { mergeMarketData, type SecurityMarketData } from "./market-data";
import { officialMarketHostOrigin, readOfficialDaily } from "./official-daily";
import "./desk.css";

function print(
  value: number | null | undefined,
  locale: string,
  digits?: number,
) {
  return value == null
    ? "—"
    : value.toLocaleString(locale, {
        minimumFractionDigits: digits ?? 2,
        maximumFractionDigits: digits ?? 8,
      });
}

function symbolLabel(symbol: string) {
  return symbol.toUpperCase().replace(/^([A-Z]+)(\d+)/, "$1 $2");
}

function readableTime(time?: string) {
  return time ? time.slice(0, 19).replace("T", " ") : "—";
}

function SecuritiesDesk({ scope, locale }: { scope: string; locale: string }) {
  const zh = isChineseLocale(locale);
  const copy = securitiesCopy(locale).desk;
  const [desk, setDesk] = useState<DeskState>({
    imports: [],
    watchlist: [],
    rules: [],
  });
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const [officialSeries, setOfficialSeries] = useState<
    ReadonlyMap<string, SecurityMarketData>
  >(() => new Map());
  const [storageError, setStorageError] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const [selected, setSelected] = useState(archives[0]!.symbol);
  const [mode, setMode] = useState<MarketChartMode>("daily");
  const [day, setDay] = useState("");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [importing, setImporting] = useState(false);
  const [panel, setPanel] = useState<"history" | "strategy">("history");
  const [recordLimit, setRecordLimit] = useState(10);
  const [threshold, setThreshold] = useState("");
  const [direction, setDirection] = useState<PriceRule["direction"]>("above");
  useEffect(() => {
    const origin = officialMarketHostOrigin();
    if (!origin) return;
    const receive = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent || event.origin !== origin) return;
      const data = readOfficialDaily(event.data);
      if (!data) return;
      setOfficialSeries((previous) => new Map(previous).set(data.symbol, data));
      select(data, true);
      setFavoritesOnly(false);
      setQuery("");
    };
    window.addEventListener("message", receive);
    window.parent.postMessage(
      { type: "echo.securities.official-daily-ready" },
      origin,
    );
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    let mounted = true;
    const reload = () => {
      void readDesk(scope)
        .then((value) => {
          if (mounted) {
            setDesk(value);
            setReady(true);
            setStorageError(false);
          }
        })
        .catch(() => {
          if (mounted) setStorageError(true);
        });
    };
    reload();
    const changes =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(`echo-securities:${scope}`)
        : null;
    channel.current = changes;
    if (changes) changes.onmessage = reload;
    return () => {
      mounted = false;
      changes?.close();
      channel.current = null;
    };
  }, [scope]);

  async function persist(mutate: (previous: DeskState) => DeskState) {
    const next = await updateDesk(scope, mutate);
    setDesk(next);
    channel.current?.postMessage("changed");
  }
  function save(mutate: (previous: DeskState) => DeskState) {
    void persist(mutate).catch(() => setStatus(copy.saveError));
  }

  const assets = useMemo(() => {
    const imported = new Map(
      desk.imports.map((asset) => [asset.symbol, asset]),
    );
    return [
      ...officialSeries.values(),
      ...desk.imports,
      ...archives.filter((asset) => !imported.has(asset.symbol)),
    ];
  }, [desk.imports, officialSeries]);
  const keyFor = (item: SecurityMarketData) =>
    officialSeries.get(item.symbol) === item
      ? `official:${item.symbol}`
      : item.symbol;
  const asset = assets.find((item) => keyFor(item) === selected) ?? assets[0]!;
  const isOfficial = officialSeries.get(asset.symbol) === asset;
  const isArchive = !isOfficial && asset.source === archiveSource;
  const starred = desk.watchlist.includes(asset.symbol);
  const days = useMemo(
    () =>
      [
        ...new Set(asset.intraday.map((point) => point.time.slice(0, 10))),
      ].reverse(),
    [asset.intraday],
  );
  const activeDay = days.includes(day) ? day : days[0];
  const bars = useMemo(
    () =>
      mode === "daily"
        ? asset.daily
        : asset.intraday.filter((point) =>
            point.time.startsWith(activeDay ?? "!"),
          ),
    [asset, mode, activeDay],
  );
  const latest = bars.at(-1);
  const previous = bars.at(-2);
  const change =
    latest && previous && previous.close > 0
      ? (latest.close / previous.close - 1) * 100
      : undefined;
  const visible = assets.filter(
    (item) =>
      (!favoritesOnly || desk.watchlist.includes(item.symbol)) &&
      `${item.symbol} ${item.name}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const signals = useMemo(
    () => movingAverageCrossings(asset.daily),
    [asset.daily],
  );
  const rules = desk.rules.filter((rule) => rule.symbol === asset.symbol);

  function select(asset: SecurityMarketData, official = false) {
    setSelected(official ? `official:${asset.symbol}` : asset.symbol);
    setMode(asset.daily.length ? "daily" : "intraday");
    setDay("");
    setThreshold("");
    setRecordLimit(10);
    setStatus("");
  }
  async function importData(records: SecurityMarketData[]) {
    if (!records[0]) throw new Error(copy.noReadableData);
    await persist((previous) => ({
      ...previous,
      imports: mergeMarketData(previous.imports, records),
    }));
    select(records[0]);
    setFavoritesOnly(false);
    setQuery("");
    setStatus(copy.importedStatus);
  }
  function askAssistant() {
    const data = bars.slice(-5).map((bar) => ({
      time: bar.time,
      close: bar.close,
      volumeShares: bar.volume,
      source: bar.source?.slice(0, 100),
    }));
    const opened = requestSecuritiesAssistant(
      `${copy.assistantPrompt}\n${JSON.stringify({ symbol: asset.symbol, name: asset.name.slice(0, 100), mode, asOf: asset.asOf, observations: data })}`,
    );
    if (!opened) setStatus(copy.assistantDisconnected);
  }
  function addRule(event: FormEvent) {
    event.preventDefault();
    const value = Number(threshold);
    if (!Number.isFinite(value) || value <= 0) return;
    const rule = { symbol: asset.symbol, threshold: value, direction };
    save((previous) =>
      previous.rules.some(
        (r) =>
          r.symbol === rule.symbol &&
          r.direction === direction &&
          r.threshold === value,
      )
        ? previous
        : { ...previous, rules: [...previous.rules, rule] },
    );
    setThreshold("");
  }
  const changeLabel =
    mode === "daily" ? copy.vsPrevDaily : copy.vsPrevObs;
  const latestDaily =
    mode === "daily" && latest && "open" in latest ? latest : null;
  return (
    <main className="securities-desk bg-background text-foreground">
      <header className="sd-bar">
        <div className="sd-title">
          <span className="sd-logo">
            <ChartCandlestick size={19} />
          </span>
          <h1>{copy.title}</h1>
        </div>
        <div className="sd-actions">
          {ready && (
            <FileFollow
              zh={zh}
              onData={async (records) => {
                const isNew =
                  records[0] &&
                  !desk.imports.some(
                    (item) => item.symbol === records[0]!.symbol,
                  );
                await persist((previous) => ({
                  ...previous,
                  imports: mergeMarketData(previous.imports, records),
                }));
                if (isNew && records[0]) {
                  select(records[0]);
                  setFavoritesOnly(false);
                  setQuery("");
                }
              }}
            />
          )}
          <button
            type="button"
            className="sd-button"
            disabled={!ready}
            onClick={() => setImporting(true)}
          >
            <ArrowUpFromLine size={15} />
            {copy.importData}
          </button>
          <button
            type="button"
            className="sd-button sd-accent"
            disabled={!latest}
            onClick={askAssistant}
          >
            <Sparkles size={15} />
            {copy.reviewWithEcho}
          </button>
        </div>
      </header>
      {storageError && (
        <p className="sd-notice" role="alert">
          {copy.storageError}
        </p>
      )}
      {status && (
        <p className="sd-notice" role="status">
          {status}
        </p>
      )}
      <div className="sd-layout">
        <aside className="sd-library" aria-label={copy.instrumentsAria}>
          <div className="sd-tabs">
            <button
              className="sd-tab"
              aria-pressed={!favoritesOnly}
              onClick={() => setFavoritesOnly(false)}
            >
              {copy.allInstruments}
            </button>
            <button
              className="sd-tab"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(true)}
            >
              {copy.watchlist} <small>{desk.watchlist.length}</small>
            </button>
          </div>
          <label className="sd-search">
            <Search size={14} />
            <input
              aria-label={copy.searchAria}
              placeholder={copy.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <MarketQuoteList
            assets={visible}
            selected={asset}
            keyFor={keyFor}
            isOfficial={(item) => officialSeries.get(item.symbol) === item}
            onSelect={(item) =>
              select(item, officialSeries.get(item.symbol) === item)
            }
            locale={locale}
            empty={query ? copy.noMatch : copy.emptyWatchlistHint}
          />
        </aside>
        <section className="sd-analysis" aria-label={copy.analysisAria}>
          <div className="sd-heading">
            <div>
              <div className="sd-name">
                <h2>{asset.name}</h2>
                <button
                  className="sd-star"
                  disabled={!ready}
                  aria-pressed={starred}
                  aria-label={starred ? copy.removeWatchlist : copy.addWatchlist}
                  onClick={() =>
                    save((previous) => ({
                      ...previous,
                      watchlist: previous.watchlist.includes(asset.symbol)
                        ? previous.watchlist.filter((s) => s !== asset.symbol)
                        : [...previous.watchlist, asset.symbol],
                    }))
                  }
                >
                  <Star size={16} fill={starred ? "currentColor" : "none"} />
                </button>
              </div>
              <div className="sd-meta">
                {symbolLabel(asset.symbol)}
                <span>·</span>
                {isArchive
                  ? copy.sourceArchive
                  : isOfficial
                    ? copy.sourceOfficial
                    : copy.sourceLocal}
              </div>
            </div>
            <div className="sd-last">
              <strong>{print(latest?.close, locale)}</strong>
              <small
                className={
                  change == null
                    ? ""
                    : change > 0
                      ? "sd-up"
                      : change < 0
                        ? "sd-down"
                        : ""
                }
              >
                {change == null
                  ? "—"
                  : `${change > 0 ? "+" : ""}${print(change, locale, 2)}%`}{" "}
                <span>{changeLabel}</span>
              </small>
            </div>
          </div>
          <div className="sd-facts">
            {(latestDaily
              ? [
                  [copy.open, print(latestDaily.open, locale)],
                  [copy.high, print(latestDaily.high, locale)],
                  [copy.low, print(latestDaily.low, locale)],
                ]
              : []
            ).map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <b>{value}</b>
              </div>
            ))}
            <div>
              <span>{copy.volumeShares}</span>
              <b>{print(latest?.volume, locale, 0)}</b>
            </div>
            <div>
              <span>{copy.observationTime}</span>
              <b>{readableTime(latest?.time)}</b>
            </div>
          </div>
          <div className="sd-chart-bar">
            <div className="sd-segment">
              {(["daily", "intraday"] as const).map((value) => (
                <button
                  key={value}
                  aria-pressed={mode === value}
                  onClick={() => {
                    setMode(value);
                    setRecordLimit(10);
                  }}
                >
                  {value === "daily" ? copy.dailyTab : copy.intradayTab}
                </button>
              ))}
            </div>
            {mode === "intraday" && days.length > 0 ? (
              <select
                className="sd-date"
                aria-label={copy.intradaySessionAria}
                value={activeDay}
                onChange={(e) => {
                  setDay(e.target.value);
                  setRecordLimit(10);
                }}
              >
                {days.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            ) : (
              <small>
                {copy.period}　
                {bars.length
                  ? `${readableTime(bars[0]!.time).slice(0, 10)} — ${readableTime(latest?.time).slice(0, 10)}`
                  : "—"}
              </small>
            )}
          </div>
          <div className="sd-chart">
            <MarketChart mode={mode} bars={bars} locale={locale} />
          </div>
          <div className="sd-source">
            {isArchive ? (
              <a href={archiveUrl} target="_blank" rel="noreferrer">
                {archiveSource}
                <ExternalLink size={12} />
              </a>
            ) : (
              <span>
                {copy.source}　{latest?.source ?? asset.source}
                {isOfficial && ` · ${copy.asOf} ${asset.asOf}`}
              </span>
            )}
          </div>
          <div className="sd-tabs sd-lower-tabs">
            <button
              className="sd-tab"
              aria-pressed={panel === "history"}
              onClick={() => setPanel("history")}
            >
              {copy.observationsTab}
            </button>
            <button
              className="sd-tab"
              aria-pressed={panel === "strategy"}
              onClick={() => setPanel("strategy")}
            >
              {copy.strategyTab}
            </button>
          </div>
          {panel === "history" ? (
            <div className="sd-history">
              <table>
                <thead>
                  <tr>
                    {[
                      copy.time,
                      ...(mode === "daily"
                        ? [copy.open, copy.high, copy.low]
                        : []),
                      mode === "daily" ? copy.close : copy.price,
                      copy.volumeShares,
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bars
                    .slice(-recordLimit)
                    .reverse()
                    .map((bar) => (
                      <tr key={bar.time}>
                        <td>{readableTime(bar.time)}</td>
                        {"open" in bar && (
                          <>
                            <td>{print(bar.open, locale)}</td>
                            <td>{print(bar.high, locale)}</td>
                            <td>{print(bar.low, locale)}</td>
                          </>
                        )}
                        <td>{print(bar.close, locale)}</td>
                        <td>{print(bar.volume, locale, 0)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!bars.length && <p className="sd-hint">{copy.emptyInterval}</p>}
              {bars.length > recordLimit && (
                <button
                  className="sd-more"
                  onClick={() => setRecordLimit((limit) => limit + 50)}
                >
                  <ChevronsUpDown size={14} />
                  {copy.moreObservations}
                </button>
              )}
            </div>
          ) : (
            <section className="sd-strategies">
              <h3>
                <Activity size={15} />
                {copy.maCrossHeading}
              </h3>
              <p className="sd-hint">{copy.maCrossHint}</p>
              {signals.length ? (
                <ul className="sd-signals">
                  {signals
                    .slice()
                    .reverse()
                    .map((signal) => (
                      <li key={signal.time}>
                        <time>{signal.time}</time>
                        <b>
                          {signal.direction === "up"
                            ? copy.maCrossAbove
                            : copy.maCrossBelow}
                        </b>
                        <span>{print(signal.close, locale)}</span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="sd-hint">{copy.noCrossovers}</p>
              )}
              <h3>{copy.priceConditionHeading}</h3>
              <p className="sd-hint">{copy.priceConditionHint}</p>
              <form className="sd-rule" onSubmit={addRule}>
                <select
                  aria-label={copy.directionAria}
                  value={direction}
                  onChange={(e) =>
                    setDirection(e.target.value === "below" ? "below" : "above")
                  }
                >
                  <option value="above">{copy.crossAbove}</option>
                  <option value="below">{copy.crossBelow}</option>
                </select>
                <input
                  aria-label={copy.priceThreshold}
                  type="number"
                  step="any"
                  min="0"
                  required
                  placeholder={copy.priceThresholdPlaceholder}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
                <button
                  className="sd-button"
                  disabled={!ready || !(Number(threshold) > 0)}
                >
                  {copy.addCondition}
                </button>
              </form>
              {rules.map((rule) => {
                const hits = priceCrossings(bars, rule);
                return (
                  <div
                    className="sd-rule-result"
                    key={rule.direction + rule.threshold}
                  >
                    <b>
                      {rule.direction === "above" ? "↑" : "↓"}{" "}
                      {print(rule.threshold, locale)}
                    </b>
                    <span>
                      {copy.crossingsCount(hits.length)}
                      {hits.length > 0 &&
                        ` · ${readableTime(hits.at(-1)?.time)}`}
                    </span>
                    <button
                      aria-label={copy.removeCondition}
                      onClick={() =>
                        save((previous) => ({
                          ...previous,
                          rules: previous.rules.filter(
                            (r) =>
                              !(
                                r.symbol === rule.symbol &&
                                r.direction === rule.direction &&
                                r.threshold === rule.threshold
                              ),
                          ),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </section>
          )}
        </section>
      </div>
      {importing && (
        <ImportDialog
          zh={zh}
          onClose={() => setImporting(false)}
          onImport={importData}
        />
      )}
    </main>
  );
}

export default function SecuritiesPage() {
  const { locale } = useI18n();
  const scope = currentActorScope(useOptionalAuth()?.user);
  return <SecuritiesDesk key={scope} scope={scope} locale={locale} />;
}
