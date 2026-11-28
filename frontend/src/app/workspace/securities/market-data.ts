/** User-selected desktop exports. All values are read and parsed in this browser. */
export interface MarketBar {
  time: string;
  source?: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
  amount: number | null;
  average: number | null;
}

export interface IntradayPoint {
  time: string;
  source?: string;
  price: number;
  close: number;
  volume: number | null;
  amount: number | null;
  average: number | null;
}

export interface SecurityMarketData {
  symbol: string;
  name: string;
  daily: MarketBar[];
  intraday: IntradayPoint[];
  source: string;
  asOf: string;
}

export interface MarketImportOptions {
  /** Explicit fallbacks for single-security or time-only exports. */
  symbol?: string;
  name?: string;
  date?: string;
  /** Unit for a volume column which has neither a header nor a cell unit. */
  volumeUnit?: "shares" | "lots";
  amountUnit?: "yuan" | "wan-yuan";
}

const maxFileBytes = 12 * 1024 * 1024;
const columnNames = {
  symbol: [
    "证券代码",
    "股票代码",
    "代码",
    "标的代码",
    "symbol",
    "code",
    "ticker",
  ],
  exchange: ["市场", "交易所", "市场代码", "exchange", "market"],
  name: ["证券名称", "股票名称", "股票简称", "证券简称", "名称", "name"],
  date: ["日期", "交易日期", "交易日", "date", "tradedate"],
  time: [
    "时间",
    "时刻",
    "日期时间",
    "交易时间",
    "成交时间",
    "分钟",
    "time",
    "datetime",
    "timestamp",
  ],
  open: ["开盘", "开盘价", "今开", "open"],
  high: ["最高", "最高价", "high"],
  low: ["最低", "最低价", "low"],
  close: ["收盘", "收盘价", "close"],
  price: ["现价", "最新", "最新价", "价格", "成交价", "price", "last"],
  volume: ["成交量", "成交股数", "成交手数", "总手", "现手", "volume", "vol"],
  amount: ["成交金额", "成交额", "金额", "amount", "turnover"],
  average: [
    "均价",
    "平均价",
    "成交均价",
    "日内均价",
    "average",
    "avgprice",
    "vwap",
  ],
} as const;

type Column = keyof typeof columnNames;
type Columns = Partial<Record<Column, number>>;
const missing = /^(?:|[-—–]+|N\/?A|NULL|无)$/i;

function fields(line: string, separator: string): string[] {
  const result: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line.charAt(i);
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (separator === " " && /\s/.test(ch) && !quoted) {
      if (cell) result.push(cell.trim());
      cell = "";
    } else if (ch === separator && !quoted) {
      result.push(cell.trim());
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (quoted) throw new Error("单元格的双引号没有闭合");
  if (cell || separator !== " ") result.push(cell.trim());
  return result;
}

const columns: readonly Column[] = [
  "symbol",
  "exchange",
  "name",
  "date",
  "time",
  "open",
  "high",
  "low",
  "close",
  "price",
  "volume",
  "amount",
  "average",
];

function identify(headers: string[]): Columns {
  const result: Columns = {};
  headers.forEach((raw, index) => {
    const label = raw
      .normalize("NFKC")
      .trim()
      .toLowerCase()
      .replace(/\([^)]*\)|\[[^\]]*\]/g, "")
      .replace(/[\s_-]/g, "");
    for (const column of columns) {
      if (columnNames[column].some((alias) => alias === label)) {
        if (result[column] !== undefined)
          throw new Error(`多列对应同一字段：${raw}`);
        result[column] = index;
      }
    }
  });
  return result;
}

function normalizeSymbol(raw: string, market: string): string {
  const code = raw
    .normalize("NFKC")
    .trim()
    .toUpperCase()
    .replace(/^['=]/, "")
    .replace(/"/g, "");
  const match =
    /^(?:(SH|SZ|BJ|SHSE|SZSE|BSE)[.:-]?)?(\d{6})(?:[.:-](SH|SZ|BJ|XSHG|XSHE|BSE))?$/.exec(
      code,
    );
  if (!match)
    throw new Error("需要六位证券代码，可使用 sh600519、000001.SZ 等格式");
  const exchangeNames: Record<string, string> = {
    SH: "sh",
    SHSE: "sh",
    XSHG: "sh",
    SSE: "sh",
    沪: "sh",
    沪市: "sh",
    上海: "sh",
    上海证券交易所: "sh",
    上交所: "sh",
    沪A: "sh",
    上海A股: "sh",
    SZ: "sz",
    SZSE: "sz",
    XSHE: "sz",
    深: "sz",
    深市: "sz",
    深圳: "sz",
    深圳证券交易所: "sz",
    深交所: "sz",
    深A: "sz",
    深圳A股: "sz",
    BJ: "bj",
    BSE: "bj",
    北: "bj",
    北交所: "bj",
    北京: "bj",
    北京证券交易所: "bj",
  };
  const exchanges = [match[1], match[3], market.trim().toUpperCase()].filter(
    (v): v is string => Boolean(v),
  );
  const venues = exchanges.map((exchange) => exchangeNames[exchange]);
  if (venues.some((venue) => !venue) || new Set(venues).size > 1) {
    throw new Error("交易市场无法识别或与证券代码冲突");
  }
  const digits = match[2]!;
  const venue =
    venues[0] ||
    (/^(?:[48]|92)/.test(digits)
      ? "bj"
      : /^[569]/.test(digits)
        ? "sh"
        : /^[013]/.test(digits)
          ? "sz"
          : "");
  if (!venue) throw new Error("请提供带交易所前缀或后缀的证券代码");
  return venue + digits;
}

function datePart(raw: string): string {
  const match =
    /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(raw) ||
    /^(\d{4})(\d{2})(\d{2})$/.exec(raw);
  if (!match) throw new Error("无法识别交易日期，请使用 YYYY-MM-DD");
  const y = match[1]!,
    m = match[2]!,
    d = match[3]!;
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  if (
    +y < 1900 ||
    date.getUTCFullYear() !== +y ||
    date.getUTCMonth() !== +m - 1 ||
    date.getUTCDate() !== +d
  ) {
    throw new Error("交易日期无效");
  }
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function observationTime(date: string, time: string, fallback: string): string {
  const full = /^(\d{4}[-/.年]?\d{1,2}[-/.月]?\d{1,2}日?)(?:T|\s+)(.+)$/i;
  const combined = full.exec(time) ?? (time ? null : full.exec(date));
  const datedTime =
    !date && /^(?:\d{8}|\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?)$/.test(time);
  const day = datePart(combined?.[1] || date || (datedTime ? time : fallback));
  if (combined && date && time && day !== datePart(date))
    throw new Error("日期与时间列冲突");
  const clock = combined?.[2] || (datedTime ? "" : time);
  if (!clock) return day;
  const match =
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?(\.\d{1,3})?(Z|[+-]\d{2}:?\d{2})?$/i.exec(
      clock,
    );
  if (
    !match ||
    Number(match[1]) > 23 ||
    Number(match[2]) > 59 ||
    Number(match[3] || 0) > 59
  ) {
    throw new Error("无法识别分时时间，请使用 HH:mm 或 HH:mm:ss");
  }
  const [, h, min, s = "00", ms = "", zone = "+08:00"] = match;
  const instant = Date.parse(
    `${day}T${h!.padStart(2, "0")}:${min}:${s}${ms}${zone}`,
  );
  if (!Number.isFinite(instant)) throw new Error("时区或时间无效");
  const china = new Date(instant + 8 * 3600000).toISOString();
  return china.replace(/(?:\.000)?Z$/, "+08:00");
}

function positive(raw: string, label: string): number {
  const text = raw.normalize("NFKC").trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text))
    throw new Error(`${label}缺失或无效`);
  const value = Number(text.replaceAll(",", ""));
  if (!Number.isFinite(value) || value <= 0)
    throw new Error(`${label}必须大于零`);
  return value;
}

function quantity(
  raw: string,
  header: string,
  kind: "volume" | "amount",
  options: MarketImportOptions,
): number | null {
  if (missing.test(raw)) return null;
  const text = raw.normalize("NFKC").trim();
  const match =
    /^((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)([亿万千百]?[元股手]?)$/.exec(text);
  if (!match) throw new Error("成交量或成交额数值无效");
  const head = header.normalize("NFKC").toLowerCase();
  const englishUnit: Record<string, string> = {
    shares: "股",
    share: "股",
    lots: "手",
    lot: "手",
    cny: "元",
    yuan: "元",
  };
  const rawUnit =
    /[([]\s*([亿万千百]?(?:元|股|手)?|shares?|lots?|cny|yuan)\s*[)\]]/.exec(
      head,
    )?.[1] || "";
  const headerUnit = englishUnit[rawUnit] || rawUnit;
  const inferred =
    kind === "volume" &&
    (head === "成交手数" || head === "总手" || head === "现手")
      ? "手"
      : kind === "volume" && head === "成交股数"
        ? "股"
        : "";
  let unit = match[2] || headerUnit || inferred;
  if (match[2] && !/[元股手]/.test(match[2]))
    unit += /[元股手]$/.exec(headerUnit || inferred)?.[0] || "";
  if (
    (kind === "amount" && /股|手/.test(unit)) ||
    (kind === "volume" && /元/.test(unit))
  )
    throw new Error("成交量或成交额的单位不符");
  if (kind === "volume" && !/[股手]/.test(unit)) {
    if (!options.volumeUnit) return null; // A bare 成交量 can be expressed in shares or in lots.
    unit += options.volumeUnit === "lots" ? "手" : "股";
  }
  if (kind === "amount" && !unit) {
    if (!options.amountUnit) return null;
    unit = options.amountUnit === "wan-yuan" ? "万元" : "元";
  }
  const multiple = unit.includes("亿")
    ? 1e8
    : unit.includes("万")
      ? 1e4
      : unit.includes("千")
        ? 1e3
        : unit.includes("百")
          ? 100
          : 1;
  const value =
    Number(match[1]!.replaceAll(",", "")) *
    multiple *
    (unit.includes("手") ? 100 : 1);
  if (!Number.isFinite(value)) throw new Error("成交量或成交额超出范围");
  return value;
}

export function parseMarketText(
  text: string,
  source: string,
  options: MarketImportOptions = {},
): SecurityMarketData[] {
  if (text.length > maxFileBytes)
    throw new Error("行情文件超过 12 MB，请缩小导出范围");
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  let separator = ",";
  let headerIndex = -1;
  let headers: string[] = [];
  let columns: Columns = {};
  for (let index = 0; index < Math.min(24, lines.length); index++) {
    const line = lines[index]!;
    for (const candidate of ["\t", ",", ";", " "]) {
      if (!line.includes(candidate)) continue;
      const row = fields(line, candidate);
      const found = identify(row);
      if (
        (found.date !== undefined || found.time !== undefined) &&
        (found.close !== undefined || found.price !== undefined)
      ) {
        separator = candidate;
        headerIndex = index;
        headers = row;
        columns = found;
        break;
      }
    }
    if (headerIndex >= 0) break;
  }
  if (headerIndex < 0)
    throw new Error(
      "未找到行情表头。日线需要日期及开高低收，分时需要时间及最新价",
    );
  const sourceName = source.split(/[\\/]/).pop()?.trim() || "本地行情文件";
  type Series = {
    name: string;
    daily: Map<string, MarketBar>;
    intraday: Map<string, IntradayPoint>;
  };
  const series = new Map<string, Series>();
  const fallbackSymbol = options.symbol
    ? normalizeSymbol(options.symbol, "")
    : "";
  for (let index = headerIndex + 1; index < lines.length; index++) {
    let line = lines[index]!;
    const lineNumber = index + 1;
    if (
      !line.trim() ||
      /^(?:数据来源|数据由|数据出自)\s*[:：]/.test(line.trim())
    )
      continue;
    try {
      if (line.includes('"')) {
        const parts = [line];
        let unclosed = (line.match(/"/g)?.length ?? 0) % 2;
        while (unclosed && index + 1 < lines.length) {
          const continuation = lines[++index]!;
          parts.push(continuation);
          unclosed = (unclosed + (continuation.match(/"/g)?.length ?? 0)) % 2;
        }
        if (unclosed) throw new Error("单元格的双引号没有闭合");
        line = parts.join("\n");
      }
      const row = fields(line, separator);
      if (row.every((cell) => !cell)) continue;
      if (
        separator === " " &&
        row.length === headers.length + 1 &&
        (columns.date === undefined || columns.time === undefined)
      ) {
        const offset = columns.date ?? columns.time ?? -1;
        if (offset >= 0 && /^\d{1,2}:\d{2}/.test(row[offset + 1] || "")) {
          row.splice(offset, 2, row[offset] + " " + row[offset + 1]);
        }
      }
      if (row.length !== headers.length) throw new Error("列数与表头不一致");
      const cell = (key: Column) => row[columns[key] ?? -1] || "";
      const code = cell("symbol");
      const qualified =
        fallbackSymbol && code === fallbackSymbol.slice(2) && !cell("exchange");
      const symbol = normalizeSymbol(
        qualified ? fallbackSymbol : code || fallbackSymbol,
        cell("exchange"),
      );
      const time = observationTime(
        cell("date"),
        cell("time"),
        options.date || "",
      );
      const values = {
        time,
        source: sourceName,
        volume: quantity(
          cell("volume"),
          headers[columns.volume ?? -1] || "",
          "volume",
          options,
        ),
        amount: quantity(
          cell("amount"),
          headers[columns.amount ?? -1] || "",
          "amount",
          options,
        ),
        average: missing.test(cell("average"))
          ? null
          : positive(cell("average"), "均价"),
      };
      const item = series.get(symbol) ?? {
        name: "",
        daily: new Map(),
        intraday: new Map(),
      };
      if (cell("name")) item.name = cell("name");
      if (!item.name && fallbackSymbol === symbol)
        item.name = options.name || "";
      if (time.length === 10) {
        const open = positive(cell("open"), "日线开盘价");
        const high = positive(cell("high"), "日线最高价");
        const low = positive(cell("low"), "日线最低价");
        const close = positive(cell("close"), "日线收盘价");
        if (high < Math.max(open, close, low) || low > Math.min(open, close))
          throw new Error("日线高低价与开收盘价矛盾");
        record(item.daily, { ...values, open, high, low, close });
      } else {
        const price = positive(cell("price") || cell("close"), "分时价格");
        record(item.intraday, { ...values, price, close: price });
      }
      series.set(symbol, item);
    } catch (error) {
      throw new Error(
        `第 ${lineNumber} 行：${error instanceof Error ? error.message : "行情数据无效"}`,
      );
    }
  }
  if (!series.size) throw new Error("行情文件只有表头，没有数据");
  return [...series].map(([symbol, item]) => {
    const daily = [...item.daily.values()].sort(timeOrder);
    const intraday = [...item.intraday.values()].sort(timeOrder);
    const lastDay = daily.at(-1)?.time || "";
    const lastTick = intraday.at(-1)?.time || "";
    return {
      symbol,
      name: item.name,
      daily,
      intraday,
      source: sourceName,
      asOf: lastDay >= lastTick.slice(0, 10) ? lastDay : lastTick,
    };
  });
}

function record<T extends { time: string }>(rows: Map<string, T>, entry: T) {
  const previous = rows.get(entry.time);
  if (previous && JSON.stringify(previous) !== JSON.stringify(entry))
    throw new Error("同一证券同一时间出现不同的数据");
  rows.set(entry.time, entry);
}

function timeOrder(a: { time: string }, b: { time: string }): number {
  if (a.time.length === 10) return a.time.localeCompare(b.time);
  return Date.parse(a.time) - Date.parse(b.time);
}

/** New observations replace only matching symbol, series and trading timestamp. */
export function mergeMarketData(
  previous: readonly SecurityMarketData[],
  incoming: readonly SecurityMarketData[],
): SecurityMarketData[] {
  const result = new Map(
    previous.map((security) => [security.symbol, security]),
  );
  for (const next of incoming) {
    const prior = result.get(next.symbol);
    const daily = mergeObservations(
      prior?.daily ?? [],
      next.daily,
      prior?.source ?? "",
      next.source,
    );
    const intraday = mergeObservations(
      prior?.intraday ?? [],
      next.intraday,
      prior?.source ?? "",
      next.source,
    );
    const sources = new Set<string>();
    for (const row of daily) sources.add(row.source);
    for (const row of intraday) sources.add(row.source);
    const day = daily.at(-1)?.time || "";
    const tick = intraday.at(-1)?.time || "";
    result.set(next.symbol, {
      symbol: next.symbol,
      name: next.name || prior?.name || "",
      daily,
      intraday,
      source: [...sources].join("、"),
      asOf: day >= tick.slice(0, 10) ? day : tick,
    });
  }
  return [...result.values()];
}

function mergeObservations<T extends { time: string; source?: string }>(
  prior: readonly T[],
  next: readonly T[],
  priorSource: string,
  nextSource: string,
) {
  const rows = new Map<string, T & { source: string }>();
  for (const row of prior)
    rows.set(row.time, { ...row, source: row.source || priorSource });
  for (const row of next)
    rows.set(row.time, { ...row, source: row.source || nextSource });
  return [...rows.values()].sort(timeOrder);
}

export async function readMarketFile(
  file: File,
  options: MarketImportOptions = {},
): Promise<SecurityMarketData[]> {
  if (file.size > maxFileBytes)
    throw new Error("行情文件超过 12 MB，请缩小导出范围");
  const buffer =
    typeof file.arrayBuffer === "function"
      ? await file.arrayBuffer()
      : await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (reader.result instanceof ArrayBuffer) {
              resolve(reader.result);
            } else {
              reject(new Error("无法读取行情文件"));
            }
          };
          reader.onerror = () =>
            reject(reader.error || new Error("无法读取行情文件"));
          reader.readAsArrayBuffer(file);
        });
  const bytes = new Uint8Array(buffer);
  let text: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    text = new TextDecoder("utf-16le").decode(bytes);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff)
    text = new TextDecoder("utf-16be").decode(bytes);
  else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("gb18030", { fatal: true }).decode(bytes);
    }
  }
  return parseMarketText(text, file.name, options);
}
