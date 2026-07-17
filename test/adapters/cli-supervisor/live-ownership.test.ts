import { describe, expect, it } from "vitest";
import { confirmControlOwnership } from "../../../src/adapters/cli-supervisor/session-lifecycle/live-ownership.js";
import {
  operationClass,
  parseSupervisorOperation
} from "../../../src/adapters/cli-supervisor/command/command-model.js";
import type { ControlInputClass } from "../../../src/adapters/cli-supervisor/input-classifier.js";

function access(...args: string[]) {
  const control: ControlInputClass = { kind: "control", command: "/np", args, raw: ["/np", ...args].join(" ") };
  const parsed = parseSupervisorOperation(control);
  if (parsed.status !== "ok") throw new Error("expected supported command");
  return operationClass(parsed.operation);
}

describe("production ownership for run-mutating controls", () => {
  it("classifies repair control, intake, and reconcile as run mutations", () => {
    for (const command of ["start", "next", "approve", "stop", "execute", "run"]) {
      expect(access(command)).toBe("run_mutating");
    }
    expect(access("intake", "repair", "delivery_x", "result.json")).toBe("run_mutating");
    expect(access("reconcile", "repair", "result_record_x")).toBe("run_mutating");
    expect(access("observe", "final")).toBe("run_mutating");
    expect(access("checkpoint")).toBe("run_mutating");
    expect(access("status")).toBe("read_only");
    expect(access("exit")).toBe("session_exit");
  });

  it("rejects missing ownership before any mutation without the test-only bypass", async () => {
    const denied = await confirmControlOwnership({
      runRoot: "/tmp/normproof-ownership-guard",
      ownership: undefined
    });
    expect(denied).toMatchObject({
      status: "failed",
      failure: { reason: "ownership_missing" }
    });

    const testOnly = await confirmControlOwnership({
      runRoot: "/tmp/normproof-ownership-guard",
      ownership: undefined,
      allowMissingOwnershipForTests: true
    });
    expect(testOnly).toMatchObject({ status: "ok" });
  });
});
