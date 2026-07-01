import { beforeEach, describe, expect, it } from "vitest";
import { buildAuditReplaySummary, AUDIT_REPLAY_VERSION } from "../../../src/engine/audit/audit-replay.js";
import { convertTraceEventToRecord } from "../../../src/contracts/artifacts/trace-store-contracts.js";
import type { TraceStoreRecord } from "../../../src/contracts/artifacts/trace-store-contracts.js";
import { buildTaskIRBuiltEvent, buildGateEvaluatedEvent, buildReviewResultBuiltEvent, resetSequence } from "../../../src/engine/artifacts/norm-review-result.js";
import { buildTaskIR } from "../../../src/engine/task/task-ir-builder.js";
import type { GateResult } from "../../../src/contracts/proof/gate-contracts.js";

const gatePass: GateResult = { id: "g1", type: "artifact_exists", severity: "blocking", status: "pass", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } };
const gateFail: GateResult = { id: "g2", type: "command_passed", severity: "blocking", status: "fail", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } };

describe("v0.33.2 - Audit Replay summary", () => {
  beforeEach(() => resetSequence());

  it("produces required compact summary fields", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const records: TraceStoreRecord[] = [
      convertTraceEventToRecord(buildTaskIRBuiltEvent(taskIR)),
      convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gatePass)),
      convertTraceEventToRecord(buildReviewResultBuiltEvent("r1", "proof_proven", taskIR))
    ];
    const s = buildAuditReplaySummary({ records, terminalVerdictStatus: "proven", proofStatus: "proof_proven" });
    expect(s.replayVersion).toBe(AUDIT_REPLAY_VERSION);
    expect(s.recordCount).toBe(3);
    expect(s.eventIds.length).toBe(3);
    expect(s.taskIds).toContain("t1");
    expect(s.gateIds).toContain("g1");
    expect(s.reviewIds).toContain("r1");
    expect(s.statusCounts.ok).toBe(3);
    expect(s.terminalVerdictStatus).toBe("proven");
    expect(s.proofStatus).toBe("proof_proven");
    expect(Array.isArray(s.consistencyWarnings)).toBe(true);
  });

  it("proofStatus and terminalVerdictStatus copied from input, not derived", () => {
    const records: TraceStoreRecord[] = [];
    const s = buildAuditReplaySummary({ records, terminalVerdictStatus: "not_proven", proofStatus: "proof_not_proven" });
    expect(s.terminalVerdictStatus).toBe("not_proven");
    expect(s.proofStatus).toBe("proof_not_proven");
  });

  it("proofStatus null when not provided", () => {
    const s = buildAuditReplaySummary({ records: [] });
    expect(s.proofStatus).toBeNull();
    expect(s.terminalVerdictStatus).toBeNull();
  });

  it("detects sequence gaps as consistencyWarnings", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const r1 = convertTraceEventToRecord(buildTaskIRBuiltEvent(taskIR));
    const r2 = convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gatePass));
    (r2 as Record<string, unknown>).sequence = 5;
    const s = buildAuditReplaySummary({ records: [r1, r2 as TraceStoreRecord] });
    expect(s.consistencyWarnings.some((w) => w.code === "sequence_gap")).toBe(true);
  });

  it("includes input reviewId in reviewIds, deduplicates and sorts id arrays", () => {
    const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
    const records: TraceStoreRecord[] = [
      convertTraceEventToRecord(buildReviewResultBuiltEvent("r1", "proof_proven", taskIR)),
      convertTraceEventToRecord(buildReviewResultBuiltEvent("r1", "proof_proven", taskIR))
    ];
    const s = buildAuditReplaySummary({ records, reviewId: "input-id" });
    expect(s.reviewIds).toContain("input-id");
    expect(s.reviewIds).toContain("r1");
    // r1 appears twice — deduplicated
    expect(s.reviewIds.filter((id) => id === "r1").length).toBe(1);
    // Arrays are sorted
    for (let i = 1; i < s.reviewIds.length; i++) {
      expect(s.reviewIds[i] >= s.reviewIds[i - 1]).toBe(true);
    }
  });

  it("top-level fields are exactly the required contract shape", () => {
    const s = buildAuditReplaySummary({ records: [] });
    const keys = Object.keys(s).sort();
    const expected = [
      "replayVersion", "recordCount", "eventIds", "taskIds", "gateIds",
      "artifactIds", "obligationIds", "reviewIds", "statusCounts",
      "terminalVerdictStatus", "proofStatus", "consistencyWarnings"
    ].sort();
    expect(keys).toEqual(expected);
  });

  it("does not contain terminal verdict fields", () => {
    const s = buildAuditReplaySummary({ records: [] });
    expect((s as unknown as Record<string, unknown>).verdict).toBeUndefined();
  });
});
