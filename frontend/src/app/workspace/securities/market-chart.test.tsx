import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MarketChart, type MarketChartBar } from "./market-chart";

const originalResizeObserver = window.ResizeObserver;
afterEach(() => {
  window.ResizeObserver = originalResizeObserver;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function candle(day: number, close = day): MarketChartBar {
  return {
    time: `2025-01-${String(day).padStart(2, "0")}`,
    close,
    open: close + 0.5,
    high: close + 1,
    low: close - 0.5,
    volume: day * 100,
  };
}

it("shows no daily plot for incomplete or inconsistent OHLC, and no synthetic intraday rows", () => {
  const { rerender } = render(
    <MarketChart
      mode="daily"
      bars={[
        { time: "2025-01-01", close: 12 },
        { ...candle(1), low: 20 },
      ]}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("暂无日K数据");
  expect(screen.queryByRole("slider")).toBeNull();
  rerender(<MarketChart mode="intraday" locale="en-US" bars={[]} />);
  expect(screen.getByRole("status")).toHaveTextContent("No intraday data");
});

it("sorts and de-duplicates daily observations, computes full-window MA values and exposes real OHLCV to the cursor", () => {
  const rows = Array.from({ length: 20 }, (_, k) => candle(k + 1));
  render(
    <MarketChart mode="daily" bars={[candle(1, 99), ...rows.reverse()]} />,
  );
  const cursor = screen.getByRole("slider", { name: "行情光标" });
  expect(cursor).toHaveAttribute("aria-valuemax", "20");
  expect(cursor).toHaveAttribute(
    "aria-valuetext",
    "2025-01-20 · 开 20.50 · 高 21.00 · 低 19.50 · 收 20.00 · 成交量 2,000",
  );
  expect(screen.getByText("MA5 18.00")).toBeVisible();
  expect(screen.getByText("MA10 15.50")).toBeVisible();
  expect(screen.getByText("MA20 10.50")).toBeVisible();
  fireEvent.keyDown(cursor, { key: "Home" });
  expect(cursor.getAttribute("aria-valuetext")).toContain("收 1.00");
  expect(screen.getByText("MA5 —")).toBeVisible();
  fireEvent.keyDown(cursor, { key: "ArrowRight" });
  expect(cursor.getAttribute("aria-valuetext")).toContain("2025-01-02");
  fireEvent.keyDown(cursor, { key: "End" });
  expect(cursor).toHaveAttribute("aria-valuenow", "20");
});

it("uses original minute averages and leaves unknown or cumulative units unconverted", () => {
  const bars = [
    { time: "09:30", close: 5, average: 5.1, volume: 20, amount: 200 },
    { time: "09:31", close: 6, volume: 0, amount: 0 },
  ];
  render(<MarketChart mode="intraday" bars={bars} />);
  const cursor = screen.getByRole("slider");
  expect(cursor.getAttribute("aria-valuetext")).toContain("均价 — · 成交量 0");
  fireEvent.keyDown(cursor, { key: "ArrowLeft" });
  expect(cursor.getAttribute("aria-valuetext")).toContain(
    "现价 5.00 · 均价 5.10",
  );
});

it("preserves a fractional source quote and puts partial-session observations on the full exchange clock", () => {
  render(
    <MarketChart
      mode="intraday"
      bars={[{ time: "10:00", close: 1.234, volume: 12 }]}
    />,
  );
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toContain(
    "现价 1.234",
  );
  expect(screen.getByText("09:30")).toBeInTheDocument();
  expect(screen.getByText("15:00")).toBeInTheDocument();
});

it("keeps older candles reachable and carries pre-window records into MA calculations", () => {
  const bars = Array.from({ length: 190 }, (_, i) => ({
    ...candle(i + 1),
    time: new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10),
  }));
  render(<MarketChart mode="daily" bars={bars} locale="en-US" />);
  const slider = screen.getByRole("slider");
  expect(slider).toHaveAttribute("aria-valuemax", "180");
  fireEvent.keyDown(slider, { key: "Home" });
  expect(slider.getAttribute("aria-valuetext")).toContain("C 11.00");
  expect(screen.getByText("MA10 6.50")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Earlier" }));
  expect(slider).toHaveAttribute("aria-valuemax", "10");
  expect(screen.getByRole("button", { name: "Earlier" })).toBeDisabled();
  fireEvent.keyDown(slider, { key: "Home" });
  expect(slider.getAttribute("aria-valuetext")).toContain("C 1.00");
  fireEvent.click(screen.getByRole("button", { name: "Later" }));
  expect(slider.getAttribute("aria-valuetext")).toContain("C 190.00");
});

it("computes share-weighted average only for documented incremental amount/volume and resets at the next session", () => {
  const bars = [
    { time: "2025-01-02T09:30:00+08:00", close: 10, volume: 100, amount: 1000 },
    { time: "2025-01-02T09:31:00+08:00", close: 20, volume: 300, amount: 6000 },
    { time: "2025-01-02T09:32:00+08:00", close: 20, volume: null, amount: 100 },
    { time: "2025-01-02T09:33:00+08:00", close: 20, volume: 100, amount: 2000 },
    { time: "2025-01-03T09:30:00+08:00", close: 12, volume: 100, amount: 1200 },
  ];
  render(
    <MarketChart
      mode="intraday"
      bars={bars}
      intradayVolumeBasis="per-bar-shares"
    />,
  );
  const cursor = screen.getByRole("slider");
  expect(cursor.getAttribute("aria-valuetext")).toContain("均价 12.00");
  fireEvent.keyDown(cursor, { key: "ArrowLeft" });
  expect(cursor.getAttribute("aria-valuetext")).toContain("均价 —");
  fireEvent.keyDown(cursor, { key: "ArrowLeft" });
  expect(cursor.getAttribute("aria-valuetext")).toContain("成交量 —");
  fireEvent.keyDown(cursor, { key: "ArrowLeft" });
  expect(cursor.getAttribute("aria-valuetext")).toContain("均价 17.50");
});

it("resizes the plot, picks the nearest real point under the pointer and disconnects its observer", () => {
  let resized!: ResizeObserverCallback;
  const disconnect = vi.fn();
  window.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) {
      resized = cb;
    }
    observe() {}
    unobserve() {}
    disconnect = disconnect;
  };
  const { container, unmount } = render(
    <MarketChart
      mode="intraday"
      bars={[
        { time: "09:30", close: 10 },
        { time: "15:00", close: 11 },
      ]}
    />,
  );
  const cursor = screen.getByRole("slider");
  const rect = new DOMRect(100, 70, 330, 225);
  vi.spyOn(cursor, "getBoundingClientRect").mockReturnValue(rect);
  act(() =>
    resized(
      [{ contentRect: rect } as ResizeObserverEntry],
      {} as ResizeObserver,
    ),
  );
  expect(container.querySelector("svg")).toHaveAttribute(
    "viewBox",
    "0 0 330 225",
  );
  fireEvent.pointerMove(cursor, { clientX: 110, clientY: 100 });
  expect(cursor.getAttribute("aria-valuetext")).toContain("09:30");
  fireEvent.pointerMove(cursor, { clientX: 390, clientY: 100 });
  expect(cursor.getAttribute("aria-valuetext")).toContain("15:00");
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
