import { describe, expect, it } from "vitest";
import {
  confirmedProcessAbsence,
  recordSettlementCleanup,
  settlementFromShutdownOutcome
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

  it("never converts an explicit unconfirmed shutdown into confirmed settlement", () => {
    const termination = {
      kind: "termination_unconfirmed",
      exitCode: null,
      signal: null,
      error: "termination_unconfirmed"
    } as unknown as Parameters<typeof settlementFromShutdownOutcome>[0];
    const operation = {
      kind: "operation_settlement_unconfirmed",
      exitCode: null,
      signal: null,
      error: "operation_settlement_unconfirmed"
    } as unknown as Parameters<typeof settlementFromShutdownOutcome>[0];
    expect(settlementFromShutdownOutcome(termination, false)).toEqual({
      status: "unconfirmed",
      kind: "termination_unconfirmed",
      cleanup: "not_confirmed",
      processMayExist: true,
      exitOutcome: null,
      ownership: "retain"
    });
    expect(settlementFromShutdownOutcome(operation, true))
      .toMatchObject({
        status: "unconfirmed",
        ownership: "retain"
      });
  });

  it("retains ownership when a nominal shutdown outcome lacks confirmed process absence", () => {
    expect(settlementFromShutdownOutcome({
      kind: "normal",
      exitCode: 0,
      signal: null
    }, false)).toEqual({
      status: "unconfirmed",
      kind: "termination_unconfirmed",
      cleanup: "not_confirmed",
      processMayExist: true,
      exitOutcome: null,
      ownership: "retain"
    });
  });
});
