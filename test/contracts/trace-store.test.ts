import { beforeEach, describe, expect, it } from "vitest";
import {
  validateTraceStoreRecord,
  serializeTraceStoreRecords,
  parseTraceStoreRecords,
  queryByTaskId,
  queryByGateId,
  queryByArtifactId,
  queryByObligationId,
  queryByReviewId,
  queryByEventType
} from "../../src/contracts/trace-store-contracts.js";
import { buildTaskIRBuiltEvent, buildGateEvaluatedEvent, buildReviewResultBuiltEvent, resetSequence } from "../../src/engine/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";
import type { GateResult } from "../../src/contracts/gate-contracts.js";

function validRecord() {
  return buildTaskIRBuiltEvent(buildTaskIR({
    taskId: "t1", domain: "software", mode: "read_only",
    mutationAllowed: false, normProfileId: "p",
    requiredEvidenceIds: ["ev1"]
  }));
}

const gateResult: GateResult = {
  id: "g1", type: "artifact_exists", severity: "blocking", status: "pass",
  description: "", requiredEvidenceIds: [], observedEvidenceIds: [],
  reason: "", source: { kind: "t" }
};

describe("v0.33 - Trace Store validation", () => {
  beforeEach(() => resetSequence());

  it("validates well-formed record", () => {
    expect(() => validateTraceStoreRecord(validRecord())).not.toThrow();
  });

  it("rejects unknown fields", () => {
    const bad = { ...validRecord(), extra: 1 };
    expect(() => validateTraceStoreRecord(bad)).toThrow("unknown field");
  });

  it("rejects invalid eventType", () => {
    const bad = { ...validRecord(), eventType: "bad_type" };
    expect(() => validateTraceStoreRecord(bad)).toThrow("eventType invalid");
  });

  it("rejects invalid status", () => {
    const bad = { ...validRecord(), status: "bad_status" };
    expect(() => validateTraceStoreRecord(bad)).toThrow("status invalid");
  });

  it("rejects negative sequence", () => {
    const bad = { ...validRecord(), sequence: -1 };
    expect(() => validateTraceStoreRecord(bad)).toThrow("positive integer");
  });

  it("rejects zero sequence", () => {
    const bad = { ...validRecord(), sequence: 0 };
    expect(() => validateTraceStoreRecord(bad)).toThrow("positive integer");
  });

  it("rejects decimal sequence", () => {
    const bad = { ...validRecord(), sequence: 1.5 };
    expect(() => validateTraceStoreRecord(bad)).toThrow("positive integer");
  });

  it("rejects raw content sentinels", () => {
    const bad = { ...validRecord(), reason: "RAW_DATASET_SENTINEL leaked" };
    expect(() => validateTraceStoreRecord(bad)).toThrow("must not contain");
  });

  it("rejects large record (>10KB)", () => {
    const bad = { ...validRecord(), reason: "x".repeat(10_000) };
    expect(() => validateTraceStoreRecord(bad)).toThrow("compact");
  });
});

describe("v0.33 - Trace Store JSONL serialization", () => {
  beforeEach(() => resetSequence());

  it("serializes records to JSONL", () => {
    const r1 = validRecord();
    const jsonl = serializeTraceStoreRecords([r1]);
    expect(jsonl).toContain("\n");
    expect(jsonl.trim()).toBe(JSON.stringify(r1));
  });

  it("round-trips through serialize and parse", () => {
    const r1 = validRecord();
    const jsonl = serializeTraceStoreRecords([r1]);
    const parsed = parseTraceStoreRecords(jsonl);
    expect(parsed.length).toBe(1);
    expect(parsed[0].eventId).toBe(r1.eventId);
  });
});

describe("v0.33 - Trace Store query helpers", () => {
  beforeEach(() => resetSequence());

  const taskIR = buildTaskIR({
    taskId: "t1", domain: "software", mode: "read_only",
    mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
  });

  const records = [
    buildTaskIRBuiltEvent(taskIR),
    buildGateEvaluatedEvent(taskIR, gateResult),
    buildReviewResultBuiltEvent("r1", "proof_proven", taskIR)
  ];

  it("queryByTaskId returns matching records", () => {
    expect(queryByTaskId(records, "t1").length).toBe(3);
  });

  it("queryByGateId returns matching records", () => {
    expect(queryByGateId(records, "g1").length).toBe(1);
  });

  it("queryByArtifactId returns matching records", () => {
    expect(queryByArtifactId(records, "ev1").length).toBe(0);
  });

  it("queryByReviewId returns matching records", () => {
    expect(queryByReviewId(records, "r1").length).toBe(1);
  });

  it("queryByObligationId returns matching records", () => {
    expect(queryByObligationId(records, "obl_x").length).toBe(0);
  });

  it("queryByEventType returns matching records", () => {
    expect(queryByEventType(records, "task_ir_built").length).toBe(1);
    expect(queryByEventType(records, "gate_evaluated").length).toBe(1);
    expect(queryByEventType(records, "review_result_built").length).toBe(1);
  });
});
