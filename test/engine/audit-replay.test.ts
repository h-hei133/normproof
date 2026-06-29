import { beforeEach, describe, expect, it } from "vitest";
import { buildAuditReplaySummary } from "../../src/engine/audit-replay.js";
import { convertTraceEventToRecord } from "../../src/contracts/trace-store-contracts.js";
import type { TraceStoreRecord } from "../../src/contracts/trace-store-contracts.js";
import { buildTaskIRBuiltEvent, buildGateEvaluatedEvent, buildReviewResultBuiltEvent, resetSequence } from "../../src/engine/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";
import type { GateResult } from "../../src/contracts/gate-contracts.js";

const gatePass: GateResult = { id: "g1", type: "artifact_exists", severity: "blocking", status: "pass", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } };
const gateFail: GateResult = { id: "g2", type: "command_passed", severity: "blocking", status: "fail", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } };

describe("v0.33.1 - Audit Replay summary", () => {
  beforeEach(() => resetSequence());

  it("builds summary with correct counts and proofStatus ok", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const records: TraceStoreRecord[] = [
      convertTraceEventToRecord(buildTaskIRBuiltEvent(taskIR)),
      convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gatePass)),
      convertTraceEventToRecord(buildReviewResultBuiltEvent("r1", "proof_proven", taskIR))
    ];
    const s = buildAuditReplaySummary(records);
    expect(s.totalRecords).toBe(3);
    expect(s.passCount).toBe(3);
    expect(s.errorCount).toBe(0);
    expect(s.proofStatus).toBe("ok");
  });

  it("detects error events and sets proofStatus error", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const records: TraceStoreRecord[] = [convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gateFail))];
    const s = buildAuditReplaySummary(records);
    expect(s.errorCount).toBe(1);
    expect(s.proofStatus).toBe("error");
  });

  it("detects sequence gaps", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const r1 = convertTraceEventToRecord(buildTaskIRBuiltEvent(taskIR));
    const r2 = convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gatePass));
    (r2 as Record<string, unknown>).sequence = 5;
    const s = buildAuditReplaySummary([r1, r2 as TraceStoreRecord]);
    expect(s.sequenceGaps).toContain(2);
  });

  it("handles empty records", () => {
    const s = buildAuditReplaySummary([]);
    expect(s.totalRecords).toBe(0);
    expect(s.firstSequence).toBeNull();
    expect(s.proofStatus).toBe("ok");
  });

  it("is diagnostic only — no terminal verdict fields", () => {
    const s = buildAuditReplaySummary([]);
    expect((s as unknown as Record<string, unknown>).verdict).toBeUndefined();
    expect((s as unknown as Record<string, unknown>).terminalVerdict).toBeUndefined();
  });
});
