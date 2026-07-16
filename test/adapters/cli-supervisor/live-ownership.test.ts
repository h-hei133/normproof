import { describe, expect, it } from "vitest";
import {
  confirmControlOwnership,
  isRunMutatingControl
} from "../../../src/adapters/cli-supervisor/session-lifecycle/live-ownership.js";

describe("production ownership for run-mutating controls", () => {
  it("classifies repair control, intake, and reconcile as run mutations", () => {
    for (const command of ["start", "next", "approve", "stop", "execute", "run"]) {
      expect(isRunMutatingControl([command])).toBe(true);
    }
    expect(isRunMutatingControl(["intake", "repair", "delivery_x", "result.json"])).toBe(true);
    expect(isRunMutatingControl(["reconcile", "repair", "result_record_x"])).toBe(true);
    expect(isRunMutatingControl(["checkpoint"])).toBe(true);
    expect(isRunMutatingControl(["status"])).toBe(false);
    expect(isRunMutatingControl(["exit"])).toBe(false);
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
