import { describe, expect, it } from "vitest";
import { classifyInputLine, isControlCommand } from "../../../src/adapters/cli-supervisor/input-classifier.js";

describe("cli-supervisor input classifier", () => {
  it("classifies non-/np input as agent-bound and preserves text", () => {
    const classified = classifyInputLine("implement the shell\n");
    expect(classified).toEqual({ kind: "agent", text: "implement the shell\n" });
    expect(isControlCommand("hello")).toBe(false);
  });

  it("classifies /np lines as control commands and never as agent input", () => {
    for (const line of ["/np status\n", "/np checkpoint", "/np exit\r\n", "/np gate\n", "/np unknown arg"]) {
      const classified = classifyInputLine(line);
      expect(classified.kind).toBe("control");
      if (classified.kind === "control") {
        expect(classified.command).toBe("/np");
        expect(classified.raw.startsWith("/np")).toBe(true);
      }
      expect(isControlCommand(line)).toBe(true);
    }
  });

  it("parses control args without implying agent forwarding", () => {
    const classified = classifyInputLine("/np status verbose");
    expect(classified).toEqual({
      kind: "control",
      command: "/np",
      args: ["status", "verbose"],
      raw: "/np status verbose"
    });
  });
});
