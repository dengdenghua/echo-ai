import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBackendBaseURL } from "@/core/config";
import { fetchHithinkDaily } from "./hithink-web-market";

vi.mock("@/core/config", () => ({ getBackendBaseURL: vi.fn(() => "") }));

const clock = Date.parse("2026-11-27T14:00:00+08:00");
const exampleKey = "example-only";
const day = (date: string, volume: number | null = null) => ({
  date_ms: Date.parse(date + "T00:00:00+08:00"),
  open_price: 11,
  high_price: 13,
  low_price: 9,
  close_price: 12,
  volume,
  turnover: null,
});

describe("HiThink direct browser daily history", () => {
  const fetchMock = vi.fn<typeof fetch>();
  let control: AbortController;
  beforeEach(() => {
    control = new AbortController();
    vi.spyOn(Date, "now").mockReturnValue(clock);
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(getBackendBaseURL).mockReturnValue("");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });
  const query = () => fetchHithinkDaily(exampleKey, "sh600519", control.signal);
  function response(body: unknown, status = 200) {
    fetchMock.mockResolvedValue(Response.json(body, { status }));
  }
  it("sends a single provider-only read with a 180-day Shanghai window and no session or Key in its URL", async () => {
    response({
      code: 0,
      data: {
        item: [
          day("2026-11-25", 0),
          { ...day("2026-11-26", 12300), turnover: 145600.25 },
        ],
      },
    });
    const output = await query();
    const [url, options] = fetchMock.mock.calls[0]!;
    const target = new URL(String(url));
    expect(target.origin + target.pathname).toBe(
      "https://fuyao.aicubes.cn/api/a-share/prices/historical",
    );
    expect(Object.fromEntries(target.searchParams)).toEqual({
      thscode: "600519.SH",
      interval: "1d",
      adjust: "none",
      start: String(Date.parse("2026-11-27T00:00:00+08:00") - 179 * 86400000),
      end: String(clock),
    });
    expect(target.href).not.toContain(exampleKey);
    expect(options).toMatchObject({
      method: "GET",
      mode: "cors",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: control.signal,
    });
    expect([...new Headers(options?.headers).entries()]).toEqual([
      ["x-api-key", exampleKey],
    ]);
    expect(output).toMatchObject({
      symbol: "sh600519",
      asOf: "2026-11-26",
      intraday: [],
      daily: [
        { time: "2026-11-25", volume: 0, amount: null },
        { time: "2026-11-26", volume: 12300, amount: 145600.25 },
      ],
    });
  });
  it("validates the full series and does not turn bad OHLC or missing data into prices", async () => {
    for (const rows of [
      [{ ...day("2026-11-25"), close_price: null }],
      [day("2026-11-25", 2.5)],
      [day("2026-11-25"), day("2026-11-25")],
      [day("2026-11-28")],
    ]) {
      response({ code: 0, data: { item: rows } });
      await expect(query()).rejects.toThrow("HT_SERVICE");
    }
    response({ code: 0, data: { item: [] } });
    await expect(query()).rejects.toThrow("HT_NO_DATA");
  });
  it.each([
    [2001, "HT_AUTH_REQUIRED"],
    [2003, "HT_PERMISSION"],
    [3004, "HT_NO_DATA"],
    [5002, "HT_SERVICE"],
  ])(
    "maps provider business code %s without returning arbitrary diagnostics",
    async (code, expected) => {
      response({ code, message: "UNTRUSTED_DETAIL", data: null });
      await expect(query()).rejects.toThrow(String(expected));
      await expect(query()).rejects.not.toThrow("UNTRUSTED_DETAIL");
    },
  );
  it("rejects invalid inputs, credential conflict and an already cancelled signal before fetching", async () => {
    await expect(
      fetchHithinkDaily("a\r\nb", "sz000001", control.signal),
    ).rejects.toThrow("HT_AUTH_REQUIRED");
    await expect(
      fetchHithinkDaily(exampleKey, "sh600519&url=x", control.signal),
    ).rejects.toThrow("HT_SYMBOL");
    vi.mocked(getBackendBaseURL).mockReturnValue("https://fuyao.aicubes.cn");
    await expect(query()).rejects.toThrow("HT_SERVICE");
    control.abort();
    await expect(query()).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("preserves user cancellation during a query and sanitizes network failures", async () => {
    fetchMock.mockRejectedValueOnce(new Error(exampleKey));
    await expect(query()).rejects.toThrow("HT_SERVICE");
    fetchMock.mockImplementationOnce(async () => {
      control.abort();
      throw new Error("cancelled");
    });
    await expect(query()).rejects.toMatchObject({ name: "AbortError" });
  });
});
