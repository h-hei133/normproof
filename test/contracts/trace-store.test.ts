import { beforeEach, describe, expect, it } from "vitest";
import {
  validateTraceStoreRecord,
  serializeTraceStoreRecords,
  parseTraceStoreRecords,
  queryByTaskId, queryByGateId, queryByArtifactId,
  queryByObligationId, queryByReviewId, queryByEventType,
  convertTraceEventToRecord,
  TRACE_STORE_VERSION
} from "../../src/contracts/artifacts/trace-store-contracts.js";
import { buildTaskIRBuiltEvent, buildGateEvaluatedEvent, buildReviewResultBuiltEvent, buildArtifactRequirementCompiledEvent, resetSequence } from "../../src/engine/artifacts/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task/task-ir-builder.js";
import type { GateResult } from "../../src/contracts/proof/gate-contracts.js";
import type { TraceStoreRecord } from "../../src/contracts/artifacts/trace-store-contracts.js";

function validRecord(): TraceStoreRecord {
  return convertTraceEventToRecord(buildTaskIRBuiltEvent(buildTaskIR({
    taskId: "t1", domain: "software", mode: "read_only",
    mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
  })));
}

const gateResult: GateResult = {
  id: "g1", type: "artifact_exists", severity: "blocking", status: "pass",
  description: "", requiredEvidenceIds: [], observedEvidenceIds: [],
  reason: "", source: { kind: "t" }
};

describe("v0.33.1 - Trace Store validation", () => {
  beforeEach(() => resetSequence());

  it("validates well-formed record", () => {
    expect(() => validateTraceStoreRecord(validRecord())).not.toThrow();
  });

  it("has version and timestamp", () => {
    const r = validRecord();
    expect(r.version).toBe(TRACE_STORE_VERSION);
    expect(r.timestamp.length).toBeGreaterThan(0);
  });

  it("allows sequence zero (non-negative integer)", () => {
    const r = { ...validRecord(), sequence: 0 };
    expect(() => validateTraceStoreRecord(r)).not.toThrow();
  });

  it("rejects negative sequence", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), sequence: -1 })).toThrow("non-negative");
  });

  it("rejects decimal sequence", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), sequence: 1.5 })).toThrow("non-negative");
  });

  it("rejects NaN sequence", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), sequence: NaN })).toThrow("non-negative");
  });

  it("rejects Infinity sequence", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), sequence: Infinity })).toThrow("non-negative");
  });

  it("reason is optional", () => {
    const r = { ...validRecord() };
    delete r.reason;
    expect(() => validateTraceStoreRecord(r)).not.toThrow();
  });

  it("rejects unknown fields", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), extra: 1 })).toThrow("unknown field");
  });

  it("rejects invalid eventType", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), eventType: "bad" })).toThrow("eventType invalid");
  });

  it("rejects invalid status", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), status: "bad" })).toThrow("status invalid");
  });

  it("rejects raw content sentinels", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), reason: "RAW_DATASET_SENTINEL" })).toThrow("must not contain");
  });

  it("rejects missing version", () => {
    const r = { ...validRecord() }; delete (r as Record<string, unknown>).version;
    expect(() => validateTraceStoreRecord(r)).toThrow("version");
  });

  it("rejects wrong version", () => {
    expect(() => validateTraceStoreRecord({ ...validRecord(), version: "0.2.0" })).toThrow("version must be");
  });

  it("rejects missing timestamp", () => {
    const r = { ...validRecord() }; delete (r as Record<string, unknown>).timestamp;
    expect(() => validateTraceStoreRecord(r)).toThrow("timestamp");
  });
});

describe("v0.33.1 - convertTraceEventToRecord", () => {
  beforeEach(() => resetSequence());

  it("converts TraceEvent to validated TraceStoreRecord with version and timestamp", () => {
    const event = buildTaskIRBuiltEvent(buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"]
    }));
    const record = convertTraceEventToRecord(event);
    expect(record.version).toBe(TRACE_STORE_VERSION);
    expect(record.timestamp.length).toBeGreaterThan(0);
    expect(record.eventId).toBe(event.eventId);
    expect(record.eventType).toBe(event.eventType);
  });
});

describe("v0.33.1 - JSONL round-trip with sorting", () => {
  beforeEach(() => resetSequence());

  it("serializes and parses records", () => {
    const r = validRecord();
    const jsonl = serializeTraceStoreRecords([r]);
    const parsed = parseTraceStoreRecords(jsonl);
    expect(parsed.length).toBe(1);
    expect(parsed[0].eventId).toBe(r.eventId);
  });

  it("parser validates every line (rejects invalid JSON on parse)", () => {
    expect(() => parseTraceStoreRecords("not json")).toThrow();
  });

  it("parser preserves input order for equal sequences (stable sort)", () => {
    const r1 = { ...validRecord(), sequence: 1, eventId: "trace-a" };
    const r2 = { ...validRecord(), sequence: 1, eventId: "trace-b" };
    const r3 = { ...validRecord(), sequence: 1, eventId: "trace-c" };
    const jsonl = serializeTraceStoreRecords([r1, r2, r3]);
    const parsed = parseTraceStoreRecords(jsonl);
    expect(parsed.length).toBe(3);
    expect(parsed[0].eventId).toBe("trace-a");
    expect(parsed[1].eventId).toBe("trace-b");
    expect(parsed[2].eventId).toBe("trace-c");
  });

  it("parser returns records sorted by sequence ascending", () => {
    const r1 = { ...validRecord(), sequence: 5 };
    const r2 = { ...validRecord(), sequence: 1, eventId: "trace-2" };
    const r3 = { ...validRecord(), sequence: 3, eventId: "trace-3" };
    const jsonl = serializeTraceStoreRecords([r1, r2, r3]);
    const parsed = parseTraceStoreRecords(jsonl);
    expect(parsed.length).toBe(3);
    expect(parsed[0].sequence).toBeLessThan(parsed[1].sequence);
    expect(parsed[1].sequence).toBeLessThan(parsed[2].sequence);
  });
});

describe("v0.33.4 - query helpers with all ids", () => {
  beforeEach(() => resetSequence());
  const taskIR = buildTaskIR({ taskId: "t1", domain: "software", mode: "read_only", mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: ["ev1"] });
  const artifactEvent = buildArtifactRequirementCompiledEvent(taskIR, "art-1");
  const obligEvent = convertTraceEventToRecord({
    ...buildTaskIRBuiltEvent(taskIR),
    eventId: "trace-oblig",
    relatedObligationId: "obl-1"
  } as import("../../src/contracts/artifacts/trace-contracts.js").TraceEvent);
  const records: TraceStoreRecord[] = [
    convertTraceEventToRecord(buildTaskIRBuiltEvent(taskIR)),
    convertTraceEventToRecord(buildGateEvaluatedEvent(taskIR, gateResult)),
    convertTraceEventToRecord(buildReviewResultBuiltEvent("r1", "proof_proven", taskIR)),
    convertTraceEventToRecord(artifactEvent),
    obligEvent
  ];

  it("queryByTaskId", () => expect(queryByTaskId(records, "t1").length).toBe(5));
  it("queryByGateId", () => expect(queryByGateId(records, "g1").length).toBe(1));
  it("queryByReviewId", () => expect(queryByReviewId(records, "r1").length).toBe(1));
  it("queryByArtifactId finds matching record", () => expect(queryByArtifactId(records, "art-1").length).toBe(1));
  it("queryByObligationId finds matching record", () => expect(queryByObligationId(records, "obl-1").length).toBe(1));
  it("queryByEventType", () => expect(queryByEventType(records, "task_ir_built").length).toBe(2));
});
