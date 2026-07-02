import { describe, expect, it } from "vitest";
import { validateGateRunRecord } from "../../../src/contracts/proof/gate-run-record-contracts.js";
import type { GateResult, GateRunSummary } from "../../../src/contracts/proof/gate-contracts.js";
import { buildGateRunRecord } from "../../../src/engine/gates/gate-run-record-builder.js";

function result(overrides: Partial<GateResult>): GateResult {
  return {
    id: "gate-1",
    type: "artifact_exists",
    severity: "blocking",
    status: "pass",
    description: "Artifact exists",
    requiredEvidenceIds: ["ev1"],
    observedEvidenceIds: ["ev1"],
    reason: "All required evidence present",
    source: { kind: "test" },
    ...overrides
  };
}

function gateRun(gates: GateResult[]): GateRunSummary {
  return {
    gates,
    passCount: gates.filter((gate) => gate.status === "pass").length,
    failCount: gates.filter((gate) => gate.status === "fail").length,
    warnCount: gates.filter((gate) => gate.status === "warn").length,
    notApplicableCount: gates.filter((gate) => gate.status === "not_applicable").length,
    blockingFailCount: gates.filter((gate) => gate.status === "fail" && gate.severity === "blocking").length
  };
}

describe("v0.39 - Gate Run Record builder", () => {
  it("builds a valid record from existing Gate Engine output", () => {
    const record = buildGateRunRecord({
      runId: "run-1",
      gateSetId: "software-completion-v0",
      gateEngineVersion: "gate-engine-v0",
      gateRun: gateRun([
        result({ id: "gate-pass", status: "pass", observedEvidenceIds: ["ev1"] }),
        result({ id: "gate-fail", type: "command_passed", status: "fail", reason: "Command exited with code 1", observedEvidenceIds: ["verification_exit_code"] }),
        result({ id: "gate-warn", severity: "advisory", status: "warn", reason: "Evidence has authority A4" }),
        result({ id: "gate-na", status: "not_applicable", reason: "No validation result provided", observedEvidenceIds: [] })
      ])
    });

    expect(validateGateRunRecord(record)).toEqual(record);
    expect(record.summary).toEqual({
      total: 4,
      pass: 1,
      fail: 1,
      warn: 1,
      notApplicable: 1,
      blockingFail: 1
    });
    expect(record.results.map((gate) => gate.gateId)).toEqual(["gate-pass", "gate-fail", "gate-warn", "gate-na"]);
    expect(record.results[0].blocking).toBe(true);
    expect(record.results[0].evidencePointerIds).toEqual(["ev1"]);
    expect(record.results[1].reasonCode).toBe("command_failed");
    expect(record.results[2].blocking).toBe(false);
    expect(record.results[3].reasonCode).toBe("not_applicable");
    expect("generatedAt" in record).toBe(false);
  });

  it("derives summary counts from gate results instead of trusting stale summary input", () => {
    const gateRunWithStaleCounts = {
      ...gateRun([result({ id: "gate-pass", status: "pass" }), result({ id: "gate-fail", status: "fail" })]),
      passCount: 99,
      failCount: 99,
      blockingFailCount: 99
    };

    const record = buildGateRunRecord({
      runId: "run-2",
      gateSetId: "software-completion-v0",
      gateEngineVersion: "gate-engine-v0",
      gateRun: gateRunWithStaleCounts
    });

    expect(record.summary.pass).toBe(1);
    expect(record.summary.fail).toBe(1);
    expect(record.summary.blockingFail).toBe(1);
  });
});
