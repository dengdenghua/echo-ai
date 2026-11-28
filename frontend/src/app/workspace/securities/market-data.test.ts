import { describe, expect, it } from "vitest";
import {
  mergeMarketData,
  parseMarketText,
  readMarketFile,
} from "./market-data";

const header =
  "证券代码,证券名称,日期,开盘价,最高价,最低价,收盘价,成交量(手),成交额(万元)";
const one = "600519,贵州茅台,2026/11/25,1480,1500,1470,1490,125,18.7";
const two = "600519,贵州茅台,2026/11/26,1490,1501,1481,1492,130,19.3";

describe("locally imported securities prices", () => {
  it("uses an explicit exchange for ambiguous bare codes and accepts multiline quoted CSV fields", () => {
    const csv =
      '证券代码,证券名称,时间,现价\n000001,"上证\n指数",2026-11-27 09:35,3210.50';
    const [index] = parseMarketText(csv, "index.csv", { symbol: "sh000001" });
    expect(index?.symbol).toBe("sh000001");
    expect(index?.name).toBe("上证\n指数");
    expect(index?.intraday[0]?.price).toBe(3210.5);
  });

  it("reads a browser File directly", async () => {
    const file = new File(["时间,现价\n2026-11-27 09:30,50.01"], "分时.csv");
    const [stock] = await readMarketFile(file, { symbol: "600519" });
    expect(stock?.source).toBe("分时.csv");
    expect(stock?.intraday[0]?.price).toBe(50.01);
  });
  it("retains actual OHLC, sorts days and converts only explicitly identified units", () => {
    const [stock] = parseMarketText(
      [header, two, one].join("\r\n"),
      "D:\\导出\\日线.csv",
    );
    expect(stock?.symbol).toBe("sh600519");
    expect(stock?.name).toBe("贵州茅台");
    expect(stock?.source).toBe("日线.csv");
    expect(stock?.daily.map(({ time }) => time)).toEqual([
      "2026-11-25",
      "2026-11-26",
    ]);
    expect(stock?.daily[0]).toMatchObject({
      open: 1480,
      high: 1500,
      low: 1470,
      close: 1490,
      volume: 12500,
      amount: 187000,
      average: null,
    });
    expect(stock?.asOf).toBe("2026-11-26");
    expect(stock?.intraday).toEqual([]);
  });

  it("handles tab separated, quoted prices, multiple exchanges, and timezone-normalized points", () => {
    const txt = [
      "交易时间\t代码\t现价\t均价\t成交量\t成交额",
      '2026-11-27T01:30:00Z\t600519.SH\t"1,493.5"\t1490.55\t800\t123',
      "2026-11-27 09:31\tSZ000001\t10.01\t--\t--\t--",
    ].join("\n");
    const [sh, sz] = parseMarketText(txt, "分时.txt");
    expect(sh?.intraday[0]).toMatchObject({
      time: "2026-11-27T09:30:00+08:00",
      close: 1493.5,
      price: 1493.5,
      average: 1490.55,
      volume: null,
      amount: null,
    });
    expect(sz?.symbol).toBe("sz000001");
    expect(sz?.intraday[0]?.average).toBeNull();
    expect(sh?.daily).toEqual([]);
  });

  it("accepts a plain desktop TXT preamble, separate date/time, fallback symbol and explicit units", () => {
    const txt =
      "导出行情\n日期 时间 最新价 成交量 成交额\n20261127 9:30 15.30 10 1.53\n";
    const [stock] = parseMarketText(txt, "data.txt", {
      symbol: "920001.BJ",
      name: "示例",
      volumeUnit: "lots",
      amountUnit: "wan-yuan",
    });
    expect(stock?.symbol).toBe("bj920001");
    expect(stock?.intraday[0]).toMatchObject({
      price: 15.3,
      time: "2026-11-27T09:30:00+08:00",
      volume: 1000,
      amount: 15300,
    });
  });

  it("requires an explicit trading day for a time-only file", () => {
    const txt = "时间,price\n09:30,10.5";
    expect(() =>
      parseMarketText(txt, "minute.txt", { symbol: "sz000001" }),
    ).toThrow(/日期/);
    expect(
      parseMarketText(txt, "minute.txt", {
        symbol: "sz000001",
        date: "2026-11-27",
      })[0]?.asOf,
    ).toBe("2026-11-27T09:30:00+08:00");
  });

  it("rejects invalid data without constructing candles, skipping broken prices or filling gaps", () => {
    expect(() =>
      parseMarketText("代码,日期,收盘\n600519,2026/11/25,10", "partial.csv"),
    ).toThrow(/第 2 行/);
    expect(() =>
      parseMarketText(
        [header, one.replace("1500", "1450")].join("\n"),
        "bad.csv",
      ),
    ).toThrow(/高低价/);
    expect(() =>
      parseMarketText(
        [header, one.replace("2026/11/25", "2026/2/30")].join("\n"),
        "bad.csv",
      ),
    ).toThrow(/日期/);
    expect(() =>
      parseMarketText(
        [header, one, one.replace("1490", "1491")].join("\n"),
        "bad.csv",
      ),
    ).toThrow(/同一时间/);
    expect(() =>
      parseMarketText("时间,现价\n9:30,--", "bad.csv", {
        symbol: "600519",
        date: "2026-11-27",
      }),
    ).toThrow(/价格/);
  });

  it("replaces matching observations and keeps the source for every unaffected observation", () => {
    const first = parseMarketText([header, one, two].join("\n"), "第一次.csv");
    const second = parseMarketText(
      [header, two.replace("1492", "1493")].join("\n"),
      "修订.csv",
    );
    const intraday = parseMarketText(
      "交易时间,代码,现价\n2026-11-27 09:32,600519,1495",
      "分钟.csv",
    );
    const [joined] = mergeMarketData(first, [...second, ...intraday]);
    expect(joined?.daily.map(({ close, source }) => [close, source])).toEqual([
      [1490, "第一次.csv"],
      [1493, "修订.csv"],
    ]);
    expect(joined?.intraday[0]?.source).toBe("分钟.csv");
    expect(joined?.source).toBe("第一次.csv、修订.csv、分钟.csv");
    expect(joined?.asOf).toBe("2026-11-27T09:32:00+08:00");
    expect(first[0]?.daily[1]?.close).toBe(1492);
  });

  it("reads a real GBK byte sequence, UTF-16LE, and UTF-8 BOM in memory", async () => {
    // GBK 编码的“时间,现价”。
    const gbk = Uint8Array.from([
      0xca,
      0xb1,
      0xbc,
      0xe4,
      0x2c,
      0xcf,
      0xd6,
      0xbc,
      0xdb,
      0x0a,
      ...new TextEncoder().encode("09:30,10.25"),
    ]);
    const input = "时间,现价\n09:30,10.25";
    const utf16 = Uint8Array.from([
      255,
      254,
      ...[...input].flatMap((c) => [
        c.charCodeAt(0) & 255,
        c.charCodeAt(0) >> 8,
      ]),
    ]);
    for (const bytes of [
      gbk,
      utf16,
      new TextEncoder().encode("\uFEFF" + input),
    ]) {
      const file = {
        size: bytes.byteLength,
        name: "本地导出.txt",
        arrayBuffer: async () => bytes.buffer,
      } as File;
      const [stock] = await readMarketFile(file, {
        symbol: "000001",
        date: "2026-11-27",
      });
      expect(stock?.intraday[0]?.price).toBe(10.25);
    }
  });
});
