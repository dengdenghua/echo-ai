import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/harness";
import { requestSecuritiesAssistant } from "@/workbenches/securities-assistant";
import { readDesk } from "./desk-state";
import SecuritiesPage from "./page";
import { officialDailyMessage, readOfficialDaily } from "./official-daily";

vi.mock("@/workbenches/securities-assistant", () => ({
  requestSecuritiesAssistant: vi.fn(() => true),
}));
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

const officialBar = {
  time: "2026-10-09",
  open: 10,
  high: 12,
  low: 9,
  close: 11,
  volume: 600,
  amount: null,
  average: null,
};
const officialMessage = {
  type: officialDailyMessage,
  data: {
    symbol: "sh000001",
    name: "官方样本",
    daily: [officialBar],
    intraday: [],
    asOf: officialBar.time,
    source: "同花顺金融数据 · A股日线（不复权）",
  },
};

it("validates complete official sequences, real calendar dates, prices and quantities", () => {
  const read = (data: object) =>
    readOfficialDaily({
      type: officialDailyMessage,
      data: { ...officialMessage.data, ...data },
    });
  expect(
    read({ name: "", daily: [{ ...officialBar, volume: null }] })?.name,
  ).toBe("SH000001");
  for (const daily of [
    [officialBar, officialBar],
    [{ ...officialBar, time: "2026-02-31" }],
    [{ ...officialBar, close: 20 }],
    [{ ...officialBar, low: Number.NaN }],
    [{ ...officialBar, open: 0 }],
    [{ ...officialBar, volume: -1 }],
    [{ ...officialBar, volume: 0.5 }],
    [{ ...officialBar, amount: Infinity }],
  ])
    expect(read({ daily })).toBeNull();
  for (const invalid of [
    { symbol: "600519" },
    { asOf: "2026-10-10" },
    { intraday: [officialBar] },
  ]) {
    expect(read(invalid)).toBeNull();
  }
});

it("receives daily data only from the named parent, selects its chart and forgets it on unmount", async () => {
  const hostFrame = document.createElement("iframe");
  document.body.append(hostFrame);
  const host = hostFrame.contentWindow!;
  vi.stubGlobal("parent", host);
  const referrer = vi
    .spyOn(document, "referrer", "get")
    .mockReturnValue(window.location.origin + "/workspace/securities");
  try {
    const app = renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
    const post = (source: Window, origin: string) =>
      act(() => {
        window.dispatchEvent(
          new MessageEvent("message", {
            source,
            origin,
            data: officialMessage,
          }),
        );
      });
    post(window, window.location.origin);
    post(host, "https://unrelated.invalid");
    expect(screen.queryByRole("heading", { name: "官方样本" })).toBeNull();
    post(host, window.location.origin);
    expect(
      await screen.findByRole("heading", { name: "官方样本" }),
    ).toBeVisible();
    expect(screen.getByText(/同花顺官方行情/)).toBeVisible();
    expect(screen.getByText(/数据截至 2026-10-09/)).toBeVisible();
    expect(screen.queryByText("本机导入")).toBeNull();
    expect(
      screen.getByRole("button", { name: /上证综指.*000001/ }),
    ).toBeVisible();
    app.unmount();
    renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
    expect(screen.queryByRole("button", { name: /官方样本/ })).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain("官方样本");
  } finally {
    referrer.mockRestore();
    vi.unstubAllGlobals();
    hostFrame.remove();
  }
});

it("opens published history, switches instruments and passes the selected dated observations to Echo", () => {
  renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
  expect(screen.getByRole("heading", { name: "证券工作台" })).toBeVisible();
  expect(
    screen.getByRole("link", { name: /上证统计月报 2021-12/ }),
  ).toHaveAttribute("href", expect.stringContaining("sse.com.cn"));
  fireEvent.click(screen.getByRole("button", { name: /科创50.*000688/ }));
  expect(screen.getByRole("heading", { name: "科创50" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Echo 复盘" }));
  const prompt = vi.mocked(requestSecuritiesAssistant).mock.calls[0]![0];
  expect(prompt).toContain("sh000688");
  expect(prompt).toContain("2021-12-31");
  expect(prompt).toContain("1398.19");
  fireEvent.click(screen.getByRole("button", { name: "分时" }));
  expect(screen.getByRole("button", { name: "Echo 复盘" })).toBeDisabled();
  expect(screen.queryByRole("link", { name: /Windows/ })).toBeNull();
});

it("persists watchlist edits and replays historical price crossings for the selected symbol", async () => {
  const view = renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
  const star = screen.getByRole("button", { name: "加入自选" });
  await waitFor(() => expect(star).toBeEnabled());
  fireEvent.click(star);
  await screen.findByRole("button", { name: "移出自选" });
  fireEvent.click(screen.getByRole("button", { name: "策略信号" }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "价格阈值" }), {
    target: { value: "3600" },
  });
  fireEvent.click(screen.getByRole("button", { name: "添加条件" }));
  await screen.findByText(/次触发/);
  view.unmount();
  renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
  await screen.findByRole("button", { name: "移出自选" });
  fireEvent.click(screen.getByRole("button", { name: /^自选/ }));
  expect(screen.queryByRole("button", { name: /科创50/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "策略信号" }));
  fireEvent.click(screen.getByRole("button", { name: "移除条件" }));
  await waitFor(() => expect(screen.queryByText(/次触发/)).toBeNull());
});

it("imports an actual daily file, keeps its source, and restores its rows on reopen", async () => {
  const root = renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
  const open = screen.getByRole("button", { name: "导入行情" });
  await waitFor(() => expect(open).toBeEnabled());
  fireEvent.click(open);
  const dialog = within(screen.getByRole("dialog"));
  const file = new File(
    [
      "证券代码,名称,日期,开盘,最高,最低,收盘,成交量(股)\nsh600000,测试证券,2024-01-02,9,11,8,10,500",
    ],
    "market.csv",
    { type: "text/csv" },
  );
  const user = userEvent.setup();
  await user.upload(dialog.getByLabelText("行情文件"), file);
  const field = dialog.getByLabelText<HTMLInputElement>("行情文件");
  expect(field.files?.[0]).toBe(file);
  expect(dialog.getByRole("button", { name: "导入并打开" })).toBeEnabled();
  expect(field.form?.checkValidity()).toBe(true);
  await user.click(dialog.getByRole("button", { name: "导入并打开" }));
  await waitFor(() => {
    const error = dialog.queryByRole("alert");
    if (error) throw new Error(error.textContent || "Import failed");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(
    await screen.findByRole("heading", { name: "测试证券" }),
  ).toBeVisible();
  expect(screen.getByText(/数据来源.*market\.csv/)).toBeVisible();
  expect((await readDesk("another-account")).imports).toEqual([]);
  root.unmount();
  renderWithProviders(<SecuritiesPage />, { locale: "zh-CN" });
  expect(
    await screen.findByRole("button", { name: /测试证券.*600000/ }),
  ).toBeVisible();
});
