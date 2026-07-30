import { describe, expect, it } from "vitest";
import {
  confirmedProcessAbsence,
  recordSettlementCleanup
} from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/settlement.js";

describe("Agent session settlement", () => {
  it("cannot turn ownership cleanup failure into a clean session", () => {
    expect(recordSettlementCleanup(confirmedProcessAbsence(), "failed")).toEqual({
      status: "unconfirmed",
      kind: "cleanup_failed",
      cleanup: "failed",
      processMayExist: false,
      exitOutcome: null,
      ownership: "retain"
    });
  });

  it("preserves confirmed settlement after idempotent ownership cleanup", () => {
    const settlement = confirmedProcessAbsence();
    expect(recordSettlementCleanup(settlement, "released")).toBe(settlement);
    expect(recordSettlementCleanup(settlement, "missing")).toBe(settlement);
  });
});
