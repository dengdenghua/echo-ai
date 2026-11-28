import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { archiveSource } from "./archive";
import type { SecurityMarketData } from "./market-data";
import { MarketQuoteList } from "./market-quote-list";

function security(
  name: string,
  symbol: string,
  daily: [string, number][],
  intraday: [string, number][] = [],
  source = "records.csv",
): SecurityMarketData {
  return {
    name,
    symbol,
    source,
    asOf: "2025-04-20",
    daily: daily.map(([time, close]) => ({
      time,
      open: close,
      high: close,
      low: close,
      close,
      volume: null,
      amount: null,
      average: null,
    })),
    intraday: intraday.map(([time, close]) => ({
      time,
      price: close,
      close,
      volume: null,
      amount: null,
      average: null,
    })),
  };
}
const historical = security(
  "历史指数",
  "sh000001",
  [
    ["2024-04-01", 200],
    ["2024-04-02", 210],
  ],
  [["2024-04-02T14:21:00", 208]],
  archiveSource,
);
const official = security("同码日线", "sh000001", [
  ["2025-04-03", 300],
  ["2025-04-04", 270],
]);
const recent = security(
  "分时更新",
  "sz000001",
  [["2025-04-08", 40]],
  [
    ["2025-04-10T09:31:00", 42],
    ["2025-04-10T10:30:00", 44],
  ],
);
const ticksOnly = security(
  "只有分时",
  "bj430047",
  [],
  [
    ["2025-04-03T14:55:00", 10],
    ["2025-04-04T09:35:00", 12],
  ],
);
const select = vi.fn();
function list(assets = [historical, official, recent, ticksOnly]) {
  return (
    <MarketQuoteList
      assets={assets}
      selected={recent}
      keyFor={(item) => (item === official ? "official:" : "") + item.symbol}
      isOfficial={(item) => item === official}
      onSelect={select}
      locale="zh-CN"
      empty="没有匹配的证券"
    />
  );
}
function row(name: string) {
  return within(screen.getByRole("row", { name: new RegExp(name) }));
}
function rowNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map(
      (row) =>
        within(row).getByRole("button").querySelector("strong")?.textContent,
    );
}

it("uses the completed daily close on ties, a later intraday observation and its latest available daily reference", () => {
  render(list());
  expect(row("历史指数").getByText("210.00")).toBeVisible();
  expect(row("历史指数").getByText("+5.00%")).toBeVisible();
  expect(row("历史指数").getByText("2024-04-02")).toBeVisible();
  expect(row("历史指数").getByTitle(archiveSource)).toHaveTextContent(
    "历史月报",
  );
  expect(row("分时更新").getByText("44.00")).toBeVisible();
  expect(row("分时更新").getByText("2025-04-10 10:30")).toBeVisible();
  expect(row("分时更新").getByTitle(/2025-04-08/)).toHaveTextContent("+10.00%");
  expect(row("只有分时").getByTitle("缺少前期日线收盘价")).toHaveTextContent(
    "—",
  );
  expect(row("同码日线").getByText("-10.00%")).toBeVisible();
  fireEvent.click(row("同码日线").getByRole("button"));
  expect(select).toHaveBeenLastCalledWith(official);
  fireEvent.click(row("历史指数").getByText("210.00"));
  expect(select).toHaveBeenLastCalledWith(historical);
  expect(row("分时更新").getByRole("button")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("sorts numerically, leaves missing values last in both directions, and restores the input order", () => {
  render(list());
  const sort = screen.getByRole("button", { name: "涨跌幅" });
  fireEvent.click(sort);
  expect(rowNames()).toEqual(["分时更新", "历史指数", "同码日线", "只有分时"]);
  expect(sort.closest("th")).toHaveAttribute("aria-sort", "descending");
  fireEvent.click(sort);
  expect(rowNames()).toEqual(["同码日线", "历史指数", "分时更新", "只有分时"]);
  fireEvent.click(sort);
  expect(rowNames()).toEqual(["历史指数", "同码日线", "分时更新", "只有分时"]);
  fireEvent.click(screen.getByRole("button", { name: "最新价" }));
  expect(rowNames()).toEqual(["同码日线", "历史指数", "分时更新", "只有分时"]);
});

it("recomputes a sorted watchlist when its data changes and renders an empty search result", () => {
  const view = render(list([recent, historical]));
  fireEvent.click(screen.getByRole("button", { name: "涨跌幅" }));
  const newer = security(
    "分时更新",
    "sz000001",
    [["2025-04-08", 40]],
    [["2025-04-10T11:30:00", 38]],
  );
  view.rerender(list([newer, historical]));
  expect(rowNames()).toEqual(["历史指数", "分时更新"]);
  expect(row("分时更新").getByText("-5.00%")).toBeVisible();
  view.rerender(list([]));
  expect(screen.getByText("没有匹配的证券")).toBeVisible();
});
