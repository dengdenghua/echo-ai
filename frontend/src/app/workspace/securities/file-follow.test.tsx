import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FileFollow } from "./file-follow";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function snapshot(close: string, modified: number, valid = true) {
  const text = valid
    ? `证券代码,时间,现价\n600519,2026-11-27 09:30,${close}`
    : "partial export";
  const file = new File([text], "quotes.csv", { lastModified: modified });
  const read = vi.fn(async () => new TextEncoder().encode(text).buffer);
  Object.defineProperty(file, "arrayBuffer", { value: read });
  return { file, read };
}

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

async function tick() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4000);
  });
}

it("leaves standard import available to the host when the picker is unsupported", () => {
  vi.stubGlobal("showOpenFilePicker", undefined);
  render(<FileFollow zh onData={vi.fn()} />);
  expect(screen.queryByRole("button")).toBeNull();
});

it("reads only the selected file, refreshes on metadata changes and stops polling on request", async () => {
  vi.useFakeTimers();
  let version = snapshot("10", 1000);
  const getFile = vi.fn(async () => version.file);
  const picker = vi.fn(async () => [{ name: "quotes.csv", getFile }]);
  vi.stubGlobal("showOpenFilePicker", picker);
  const onData = vi.fn().mockResolvedValue(undefined);
  const nextOnData = vi.fn().mockResolvedValue(undefined);
  const view = render(<FileFollow zh onData={onData} />);
  expect(picker).not.toHaveBeenCalled();
  await click("跟随行情文件");
  expect(picker).toHaveBeenCalledOnce();
  expect(picker).toHaveBeenCalledWith(
    expect.objectContaining({ multiple: false }),
  );
  expect(screen.getByRole("status")).toHaveTextContent("quotes.csv");
  expect(onData.mock.calls[0]?.[0][0].intraday[0].close).toBe(10);
  await tick();
  expect(version.read).toHaveBeenCalledOnce();
  view.rerender(<FileFollow zh onData={nextOnData} />);
  version = snapshot("10.5", 1000); // Changed size at the same filesystem timestamp.
  await tick();
  expect(nextOnData.mock.calls[0]?.[0][0].intraday[0].close).toBe(10.5);
  version = snapshot("10.8", 2000); // Same size, different timestamp.
  await tick();
  expect(nextOnData.mock.calls[1]?.[0][0].intraday[0].close).toBe(10.8);
  await click("停止跟随");
  const count = getFile.mock.calls.length;
  await tick();
  expect(getFile).toHaveBeenCalledTimes(count);
});

it("keeps the last good data when an export is only partially written, then follows the corrected file", async () => {
  vi.useFakeTimers();
  let version = snapshot("9", 1000);
  const getFile = vi.fn(async () => version.file);
  vi.stubGlobal(
    "showOpenFilePicker",
    vi.fn(async () => [{ name: "quotes.csv", getFile }]),
  );
  const onData = vi.fn().mockResolvedValue(undefined);
  render(<FileFollow zh onData={onData} />);
  await click("跟随行情文件");
  version = snapshot("", 2000, false);
  await tick();
  expect(screen.getByRole("alert")).toBeVisible();
  await tick();
  expect(version.read).toHaveBeenCalledOnce();
  expect(onData).toHaveBeenCalledOnce();
  version = snapshot("12", 3000);
  await tick();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(onData.mock.calls[1]?.[0][0].intraday[0].close).toBe(12);
  getFile.mockRejectedValueOnce(
    new DOMException("File busy", "NotReadableError"),
  );
  await tick();
  expect(screen.getByRole("alert")).toBeVisible();
  await tick();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(onData).toHaveBeenCalledTimes(2);
  getFile.mockRejectedValueOnce(new DOMException("revoked", "NotAllowedError"));
  await tick();
  expect(screen.getByRole("alert")).toHaveTextContent("读取许可已结束");
  expect(screen.getByRole("button", { name: "跟随行情文件" })).toBeEnabled();
  const count = getFile.mock.calls.length;
  await tick();
  expect(getFile).toHaveBeenCalledTimes(count);
});

it.each(["cancel", "unmount"])(
  "does not open a file when the chooser returns after %s",
  async (action) => {
    let finish!: (value: unknown) => void;
    vi.stubGlobal(
      "showOpenFilePicker",
      vi.fn(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      ),
    );
    const getFile = vi.fn();
    const onData = vi.fn();
    const { unmount } = render(<FileFollow zh={false} onData={onData} />);
    await click("Follow export");
    if (action === "cancel") await click("Cancel selection");
    else unmount();
    await act(async () => {
      finish([{ name: "quotes.csv", getFile }]);
    });
    expect(getFile).not.toHaveBeenCalled();
    expect(onData).not.toHaveBeenCalled();
  },
);

it("does not overlap slow deliveries or deliver a file read that finishes after navigation", async () => {
  vi.useFakeTimers();
  let finishWrite!: () => void;
  const onData = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finishWrite = resolve;
      }),
  );
  const getFile = vi.fn().mockResolvedValue(snapshot("9", 1).file);
  vi.stubGlobal(
    "showOpenFilePicker",
    vi.fn(async () => [{ name: "quotes.csv", getFile }]),
  );
  render(<FileFollow zh={false} onData={onData} />);
  await click("Follow export");
  await tick();
  expect(getFile).toHaveBeenCalledOnce();
  await act(async () => finishWrite());
  let finishRead!: (file: File) => void;
  getFile.mockImplementationOnce(
    () =>
      new Promise<File>((resolve) => {
        finishRead = resolve;
      }),
  );
  await tick();
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
  await act(async () => finishRead(snapshot("10", 2).file));
  expect(onData).toHaveBeenCalledOnce();
  await tick();
  expect(getFile).toHaveBeenCalledTimes(2);
});
