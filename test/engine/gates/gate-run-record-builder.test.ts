import { describe, expect, it } from "vitest";
import { validateGateRunRecord } from "../../../src/contracts/proof/gate-run-record-contracts.js";
import type { GateRunRecordReasonCode } from "../../../src/contracts/proof/gate-run-record-contracts.js";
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

  it("maps Gate Engine reasons to compact reason codes", () => {
    const cases: Array<{
      name: string;
      gate: GateResult;
      reasonCode: GateRunRecordReasonCode;
    }> = [
      {
        name: "pass",
        gate: result({ id: "pass", status: "pass", reason: "All required evidence present" }),
        reasonCode: "evidence_present"
      },
      {
        name: "warn",
        gate: result({ id: "warn", severity: "advisory", status: "warn", reason: "Advisory warning" }),
        reasonCode: "gate_warn"
      },
      {
        name: "not_applicable",
        gate: result({ id: "not-applicable", status: "not_applicable", reason: "Gate not applicable" }),
        reasonCode: "not_applicable"
      },
      {
        name: "generic fail",
        gate: result({ id: "generic-fail", status: "fail", reason: "Gate failed for an unmapped reason" }),
        reasonCode: "gate_failed"
      },
      {
        name: "missing evidence",
        gate: result({ id: "missing-evidence", status: "fail", reason: "Missing evidence: ev1" }),
        reasonCode: "missing_evidence"
      },
      {
        name: "insufficient authority",
        gate: result({ id: "insufficient-authority", status: "fail", reason: "Evidence ev1 has insufficient authority A4 for blocking deterministic gate" }),
        reasonCode: "insufficient_authority"
      },
      {
        name: "command status missing",
        gate: result({ id: "command-status-missing", type: "command_passed", status: "fail", reason: "No command status provided" }),
        reasonCode: "command_status_missing"
      },
      {
        name: "command evidence mismatch",
        gate: result({ id: "command-evidence-mismatch", type: "command_passed", status: "fail", reason: "Command status evidence ev1 is not in required evidence ids" }),
        reasonCode: "command_evidence_mismatch"
      },
      {
        name: "command evidence missing",
        gate: result({ id: "command-evidence-missing", type: "command_passed", status: "fail", reason: "Command status evidence ev1 not found in evidence pointers" }),
        reasonCode: "command_evidence_missing"
      },
      {
        name: "command evidence not present",
        gate: result({ id: "command-evidence-not-present", type: "command_passed", status: "fail", reason: "Command status evidence ev1 is not present" }),
        reasonCode: "command_evidence_not_present"
      },
      {
        name: "command failed",
        gate: result({ id: "command-failed", type: "command_passed", status: "fail", reason: "Command exited with code 1" }),
        reasonCode: "command_failed"
      },
      {
        name: "schema result missing",
        gate: result({ id: "schema-result-missing", type: "schema_valid", status: "not_applicable", reason: "No validation result provided" }),
        reasonCode: "schema_result_missing"
      },
      {
        name: "schema failed",
        gate: result({ id: "schema-failed", type: "schema_valid", status: "fail", reason: "Schema validation failed" }),
        reasonCode: "schema_failed"
      },
      {
        name: "human review missing",
        gate: result({ id: "human-review-missing", type: "human_review_required", status: "fail", reason: "Missing human review evidence: approval" }),
        reasonCode: "human_review_missing"
      },
      {
        name: "human review authority missing",
        gate: result({ id: "human-review-authority-missing", type: "human_review_required", status: "fail", reason: "Evidence approval has authority A0; blocking human review requires explicit A2 evidence" }),
        reasonCode: "human_review_authority_missing"
      },
      {
        name: "human review authority advisory",
        gate: result({ id: "human-review-authority-advisory", type: "human_review_required", severity: "advisory", status: "warn", reason: "Evidence approval has authority A4; A2 is recommended for human review" }),
        reasonCode: "human_review_authority_advisory"
      },
      {
        name: "unknown gate type",
        gate: result({ id: "unknown-gate-type", status: "not_applicable", reason: "Unknown gate type: custom_gate" }),
        reasonCode: "unknown_gate_type"
      }
    ];

    const record = buildGateRunRecord({
      runId: "run-reason-codes",
      gateSetId: "software-completion-v0",
      gateEngineVersion: "gate-engine-v0",
      gateRun: {
        ...gateRun(cases.map(({ gate }) => gate)),
        passCount: 999,
        failCount: 999,
        warnCount: 999,
        notApplicableCount: 999,
        blockingFailCount: 999
      }
    });

    expect(record.results.map((gate) => [gate.gateId, gate.reasonCode])).toEqual(
      cases.map(({ gate, reasonCode }) => [gate.id, reasonCode])
    );
    expect(record.summary).toEqual({
      total: 17,
      pass: 1,
      fail: 11,
      warn: 2,
      notApplicable: 3,
      blockingFail: 11
    });
  });
});
