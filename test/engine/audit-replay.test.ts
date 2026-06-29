import { beforeEach, describe, expect, it } from "vitest";
import { buildAuditReplaySummary } from "../../src/engine/audit-replay.js";
import type { TraceStoreRecord } from "../../src/contracts/trace-store-contracts.js";
import { buildTaskIRBuiltEvent, buildGateEvaluatedEvent, buildReviewResultBuiltEvent, resetSequence } from "../../src/engine/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";
import type { GateResult } from "../../src/contracts/gate-contracts.js";

const gatePass: GateResult = {
  id: "g1", type: "artifact_exists", severity: "blocking", status: "pass",
  description: "", requiredEvidenceIds: [], observedEvidenceIds: [],
  reason: "", source: { kind: "t" }
};
const gateFail: GateResult = {
  id: "g2", type: "command_passed", severity: "blocking", status: "fail",
  description: "", requiredEvidenceIds: [], observedEvidenceIds: [],
  reason: "", source: { kind: "t" }
};

describe("v0.33 - Audit Replay summary", () => {
  beforeEach(() => resetSequence());

  it("builds summary with correct counts", () => {
    const taskIR = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
    });
    const records: TraceStoreRecord[] = [
      buildTaskIRBuiltEvent(taskIR),
      buildGateEvaluatedEvent(taskIR, gatePass),
      buildReviewResultBuiltEvent("r1", "proof_proven", taskIR)
    ];
    const summary = buildAuditReplaySummary(records);
    expect(summary.totalRecords).toBe(3);
    expect(summary.passCount).toBe(3);
    expect(summary.warnCount).toBe(0);
    expect(summary.errorCount).toBe(0);
    expect(summary.firstSequence).toBe(1);
    expect(summary.lastSequence).toBe(3);
  });

  it("detects error events", () => {
    const taskIR = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
    });
    const records: TraceStoreRecord[] = [
      buildGateEvaluatedEvent(taskIR, gateFail)
    ];
    const summary = buildAuditReplaySummary(records);
    expect(summary.errorCount).toBe(1);
    expect(summary.warnings.length).toBe(1);
    expect(summary.warnings[0].severity).toBe("error");
  });

  it("detects sequence gaps", () => {
    const taskIR = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
    });
    const r1 = buildTaskIRBuiltEvent(taskIR);
    const r2 = buildGateEvaluatedEvent(taskIR, gatePass);
    // Manually adjust sequence to create a gap (2 → 5)
    (r2 as Record<string, unknown>).sequence = 5;
    const summary = buildAuditReplaySummary([r1, r2 as TraceStoreRecord]);
    expect(summary.sequenceGaps).toContain(2);
    expect(summary.sequenceGaps).toContain(3);
    expect(summary.sequenceGaps).toContain(4);
  });

  it("handles empty records", () => {
    const summary = buildAuditReplaySummary([]);
    expect(summary.totalRecords).toBe(0);
    expect(summary.firstSequence).toBeNull();
    expect(summary.sequenceGaps).toEqual([]);
  });

  it("does not contain terminal verdict fields", () => {
    const summary = buildAuditReplaySummary([]);
    expect((summary as unknown as Record<string, unknown>).verdict).toBeUndefined();
    expect((summary as unknown as Record<string, unknown>).proven).toBeUndefined();
  });
});
