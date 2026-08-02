import { describe, expect, it } from "vitest";
import { parseStableCommand, StableInvocationError } from "../../../src/adapters/cli-supervisor/stable-attach/command.js";

describe("stable local control command", () => {
  it("preserves the exact Supervisor argument array after the separator", () => {
    expect(parseStableCommand([
      "control",
      "--json",
      "--manifest",
      "config/task.json",
      "--",
      "/np",
      "intake",
      "repair",
      "雪",
      ""
    ])).toEqual({
      kind: "control",
      json: true,
      manifest: { kind: "explicit", path: "config/task.json" },
      supervisorCommand: ["/np", "intake", "repair", "雪", ""]
    });
  });

  it("accepts only the exact default manifest for the convenience form", () => {
    expect(parseStableCommand(["control", "--", "/np", "status"])).toEqual({
      kind: "control",
      json: false,
      manifest: { kind: "default" },
      supervisorCommand: ["/np", "status"]
    });
  });

  it.each([
    { argv: ["control"] },
    { argv: ["control", "--manifest", "task.json", "/np", "status"] },
    { argv: ["control", "--", "/np", "status", "extra"] },
    { argv: ["control", "--terminal", "--", "/np", "status"] },
    { argv: ["control", "--json", "--json", "--", "/np", "status"] },
    { argv: ["control", "--unknown", "--", "/np", "status"] },
    { argv: ["control", "--manifest", "--", "/np", "status"] },
    { argv: ["control", "--", "status"] }
  ])("rejects malformed invocation $argv before connection", ({ argv }) => {
    expect(() => parseStableCommand(argv)).toThrow(StableInvocationError);
  });
});
