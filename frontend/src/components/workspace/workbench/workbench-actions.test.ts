import { afterEach, describe, expect, it, vi } from "vitest";

import {
  installPageAgentBridge,
  registerPageAgentCapability,
} from "@/core/page-agent-bridge";

import {
  describeWorkbenchAction,
  isSafeWorkbenchRoute,
  parseWorkbenchActions,
  runWorkbenchAction,
  stripActionBlocks,
} from "./workbench-actions";

describe("workbench actions protocol & runner", () => {
  it("shows the simulated trigger and quantity even when a long request ID comes first", () => {
    const description = describeWorkbenchAction({
      type: "pageCapability", id: "voyager.createSimulationCondition",
      input: { request_id: "r".repeat(128), mode: "simulation", code: "000001", side: "buy", qty: 200, comparison: "lte", trigger_price: 10.12 },
    });
    expect(description).toBe("模拟行情中，000001 的报价达到或低于 10.12 元时，以模拟市价买入 200 股。");
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses action blocks and strips them from display copy", () => {
    const raw = [
      "好的，我来切换到已发送并筛选未读邮件。",
      "```action",
      "# comment ignored",
      '{"type":"pageCapability","id":"mail.switchFolder","input":{"folder":"sent"}}',
      '{"type":"navigate","route":"/workspace/projects"}',
      "```",
      "完成。",
    ].join("\n");

    expect(parseWorkbenchActions(raw)).toEqual([
      {
        type: "pageCapability",
        id: "mail.switchFolder",
        input: { folder: "sent" },
      },
      { type: "navigate", route: "/workspace/projects" },
    ]);

    expect(stripActionBlocks(raw)).toBe(
      "好的，我来切换到已发送并筛选未读邮件。\n\n完成。",
    );
  });

  it("validates safe internal /workspace/ routes only", () => {
    expect(isSafeWorkbenchRoute("/workspace/mail")).toBe(true);
    expect(isSafeWorkbenchRoute("/workspace/projects?tab=today")).toBe(true);
    expect(isSafeWorkbenchRoute("//evil.example/phish")).toBe(false);
    expect(isSafeWorkbenchRoute("https://evil.example")).toBe(false);
    expect(isSafeWorkbenchRoute("/login")).toBe(false);
  });

  it("executes capabilities and gates high-risk actions until confirmed", async () => {
    installPageAgentBridge();
    const sentSpy = vi.fn();
    const navigateSpy = vi.fn();

    const unregister = registerPageAgentCapability({
      id: "mail.testSend",
      label: "发送测试邮件",
      description: "High risk send test",
      risk: "high",
      riskReasons: ["send"],
      requiresConfirmation: true,
      run: () => {
        sentSpy();
        return { sent: true };
      },
    });

    try {
      const navResult = await runWorkbenchAction(
        { type: "navigate", route: "/workspace/mail" },
        { navigate: navigateSpy },
      );
      expect(navResult.ok).toBe(true);
      expect(navigateSpy).toHaveBeenCalledWith("/workspace/mail");

      const blockedNav = await runWorkbenchAction(
        { type: "navigate", route: "https://external.example" },
        { navigate: navigateSpy },
      );
      expect(blockedNav.ok).toBe(false);

      const unconfirmed = await runWorkbenchAction(
        { type: "pageCapability", id: "mail.testSend" },
        { navigate: navigateSpy },
      );
      expect(unconfirmed.ok).toBe(false);
      expect(unconfirmed.requiresConfirmation).toBe(true);
      expect(sentSpy).not.toHaveBeenCalled();

      const confirmed = await runWorkbenchAction(
        { type: "pageCapability", id: "mail.testSend" },
        { navigate: navigateSpy, confirm: true },
      );
      expect(confirmed.ok).toBe(true);
      expect(sentSpy).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });
});
