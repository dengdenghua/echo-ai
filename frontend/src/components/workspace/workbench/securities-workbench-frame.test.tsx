import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SecuritiesWorkbenchFrame } from "./securities-workbench-frame";

afterEach(() => vi.unstubAllGlobals());

it("opens the analysis package when requested explicitly from its own marketplace entry", () => {
  const status = vi.fn();
  vi.stubGlobal("echo", {
    isElectron: true,
    platform: "win32",
    voyagerApp: { status },
  });
  render(
    <SecuritiesWorkbenchFrame initialView="analysis">
      <p>独立行情包</p>
    </SecuritiesWorkbenchFrame>,
  );
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByText("独立行情包")).toBeVisible();
  expect(status).not.toHaveBeenCalled();
});

it.each(["web", "windows"])(
  "uses the original as the entire securities route on %s",
  async (platform) => {
    const status = vi.fn(async () => ({ state: "absent" }));
    const install = vi.fn();
    if (platform === "windows")
      vi.stubGlobal("echo", {
        isElectron: true,
        platform: "win32",
        voyagerApp: { status, install },
      });
    render(
      <SecuritiesWorkbenchFrame>
        <iframe title="Echo 行情工作台" src="about:blank" />
      </SecuritiesWorkbenchFrame>,
    );
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByTitle("Echo 行情工作台")).toBeNull();
    if (platform === "windows") {
      expect(
        await screen.findByRole("button", { name: "安装同花顺远航版" }),
      ).toBeVisible();
      expect(install).not.toHaveBeenCalled();
    } else {
      expect(screen.getByText(/此工作台尚未连接/)).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "安装同花顺远航版" }),
      ).toBeNull();
    }
    expect(screen.queryByRole("button", { name: "打开远航版" })).toBeNull();
  },
);
