import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fetchHithinkDaily } from "@/core/workbench/hithink-web-market";
import { MarketKeyForm } from "./market-key-form";

vi.mock("@/core/workbench/hithink-web-market", () => ({
  fetchHithinkDaily: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
});

function openQuery() {
  fireEvent.click(screen.getByRole("button", { name: "同花顺行情 · API Key" }));
  fireEvent.change(screen.getByLabelText(/行情 API Key/), {
    target: { value: "fixture-key" },
  });
  fireEvent.change(screen.getByLabelText("证券代码"), {
    target: { value: "000001" },
  });
  fireEvent.change(screen.getByLabelText("交易所"), {
    target: { value: "sz" },
  });
  fireEvent.click(screen.getByRole("button", { name: "查询日线" }));
}

it("only delivers the returned series, and clears the key when the panel closes", async () => {
  const data = {
    symbol: "sz000001",
    name: "",
    asOf: "2026-11-23",
    source: "fixture",
    daily: [],
    intraday: [],
  };
  vi.mocked(fetchHithinkDaily).mockResolvedValue(data);
  const onData = vi.fn(() => true);
  render(<MarketKeyForm zh onData={onData} />);
  openQuery();
  expect(await screen.findByRole("status")).toHaveTextContent(
    "000001.SZ · 2026-11-23",
  );
  expect(onData).toHaveBeenCalledExactlyOnceWith(data);
  expect(fetchHithinkDaily).toHaveBeenCalledExactlyOnceWith(
    "fixture-key",
    "sz000001",
    expect.any(AbortSignal),
  );
  fireEvent.click(screen.getByRole("button", { name: "关闭并清除密钥" }));
  fireEvent.click(screen.getByRole("button", { name: "同花顺行情 · API Key" }));
  expect(screen.getByLabelText(/行情 API Key/)).toHaveValue("");
});

it("revokes an outstanding request on navigation and hides provider error details", async () => {
  vi.mocked(fetchHithinkDaily).mockRejectedValueOnce(
    new Error("HT_AUTH_REQUIRED fixture-secret-diagnostic"),
  );
  const onData = vi.fn(() => true);
  render(<MarketKeyForm zh onData={onData} />);
  openQuery();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "行情密钥无效或已失效",
  );
  expect(screen.getByLabelText(/行情 API Key/)).toHaveValue("");
  expect(screen.queryByText(/fixture-secret/)).toBeNull();
  vi.mocked(fetchHithinkDaily).mockImplementation(() => new Promise(() => {}));
  fireEvent.change(screen.getByLabelText(/行情 API Key/), {
    target: { value: "next-key" },
  });
  fireEvent.click(screen.getByRole("button", { name: "查询日线" }));
  const signal = vi.mocked(fetchHithinkDaily).mock.calls.at(-1)![2];
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
  expect(signal.aborted).toBe(true);
  expect(screen.queryByLabelText(/行情 API Key/)).toBeNull();
  expect(onData).not.toHaveBeenCalled();
});
