import { describe, expect, it } from "vitest";
import { isControlCommand, routeInputLine } from "../../../src/adapters/cli-supervisor/input-router.js";

describe("cli-supervisor input router", () => {
  it("routes non-/np input to the agent and preserves text", () => {
    const routed = routeInputLine("implement the shell\n");
    expect(routed).toEqual({ kind: "agent", text: "implement the shell\n" });
    expect(isControlCommand("hello")).toBe(false);
  });

  it("routes /np lines as control commands and never as agent input", () => {
    for (const line of ["/np status\n", "/np checkpoint", "/np exit\r\n", "/np gate\n", "/np unknown arg"]) {
      const routed = routeInputLine(line);
      expect(routed.kind).toBe("control");
      if (routed.kind === "control") {
        expect(routed.command).toBe("/np");
        expect(routed.raw.startsWith("/np")).toBe(true);
      }
      expect(isControlCommand(line)).toBe(true);
    }
  });

  it("parses control args without implying agent forwarding", () => {
    const routed = routeInputLine("/np status verbose");
    expect(routed).toEqual({
      kind: "control",
      command: "/np",
      args: ["status", "verbose"],
      raw: "/np status verbose"
    });
  });
});
