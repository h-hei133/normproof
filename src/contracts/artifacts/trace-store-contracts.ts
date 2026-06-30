import type { TraceEvent, TraceEventType, TraceStatus } from "./trace-contracts.js";
import { compactText, COMPACT_SOURCE_DETAIL_MAX } from "../base/compact-text.js";

export const TRACE_STORE_VERSION = "0.1.0";

/** Versioned Trace Store record. Same shape as TraceEvent plus version and timestamp. */
export type TraceStoreRecord = {
  eventId: string;
  eventType: TraceEventType;
  sequence: number;
  source: { kind: string; detail?: string };
  relatedTaskId: string;
  relatedGateId?: string;
  relatedArtifactId?: string;
  relatedObligationId?: string;
  relatedReviewId?: string;
  status: TraceStatus;
  reason?: string;
  version: string;
  timestamp: string;
};

const VALID_EVENT_TYPES: ReadonlySet<string> = new Set([
  "task_ir_built", "artifact_requirement_compiled", "gate_evaluated",
  "proof_summary_attached", "review_result_built"
]);

const VALID_STATUSES: ReadonlySet<string> = new Set(["ok", "warn", "error"]);

const ALLOWED_KEYS = new Set([
  "eventId", "eventType", "sequence", "source", "relatedTaskId",
  "relatedGateId", "relatedArtifactId", "relatedObligationId",
  "relatedReviewId", "status", "reason", "version", "timestamp"
]);

const SOURCE_KEYS = new Set(["kind", "detail"]);

const FORBIDDEN_SENTINELS: readonly string[] = [
  "RAW_DATASET_SENTINEL", "RAW_PAPER_BODY_SENTINEL",
  "RAW_SOURCE_SNIPPET_SENTINEL", "RAW_REVIEW_NOTE_SENTINEL",
  "RAW_COMMAND_OUTPUT_SENTINEL", "COMMAND_OUTPUT_SENTINEL",
  "DIFF_CONTENT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL",
  "Host final answer body", "openObligationCards",
  "diff --git", "All tests passed", "Changes not staged",
  "# NormProof Report", "normproof.context-bundle",
  "terminalVerdictStatus", "Changed src/fix.ts"
];

export function validateTraceStoreRecord(data: unknown): TraceStoreRecord {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("TraceStoreRecord must be an object");
  }
  const obj = data as Record<string, unknown>;

  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) throw new Error(`TraceStoreRecord unknown field: ${key}`);
  }

  if (typeof obj.eventId !== "string" || obj.eventId.length === 0) throw new Error("eventId must be non-empty string");
  if (typeof obj.eventType !== "string" || !VALID_EVENT_TYPES.has(obj.eventType)) throw new Error(`eventType invalid: ${obj.eventType}`);
  if (typeof obj.sequence !== "number" || !Number.isInteger(obj.sequence) || obj.sequence < 0) throw new Error("sequence must be non-negative integer");
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status)) throw new Error(`status invalid: ${obj.status}`);
  if (typeof obj.relatedTaskId !== "string") throw new Error("relatedTaskId must be string");
  if (typeof obj.version !== "string" || obj.version !== TRACE_STORE_VERSION) throw new Error(`version must be ${TRACE_STORE_VERSION}`);
  if (typeof obj.timestamp !== "string" || obj.timestamp.length === 0) throw new Error("timestamp must be non-empty string");

  // reason is optional
  if (obj.reason !== undefined && typeof obj.reason !== "string") throw new Error("reason must be string if present");

  if (obj.relatedGateId !== undefined && typeof obj.relatedGateId !== "string") throw new Error("relatedGateId must be string if present");
  if (obj.relatedArtifactId !== undefined && typeof obj.relatedArtifactId !== "string") throw new Error("relatedArtifactId must be string if present");
  if (obj.relatedObligationId !== undefined && typeof obj.relatedObligationId !== "string") throw new Error("relatedObligationId must be string if present");
  if (obj.relatedReviewId !== undefined && typeof obj.relatedReviewId !== "string") throw new Error("relatedReviewId must be string if present");

  if (typeof obj.source !== "object" || obj.source === null) throw new Error("source must be object");
  const src = obj.source as Record<string, unknown>;
  for (const k of Object.keys(src)) { if (!SOURCE_KEYS.has(k)) throw new Error(`source unknown field: ${k}`); }
  if (typeof src.kind !== "string") throw new Error("source.kind must be string");
  if (src.detail !== undefined && typeof src.detail !== "string") throw new Error("source.detail must be string if present");

  const json = JSON.stringify(obj);
  if (json.length > 10_000) throw new Error("TraceStoreRecord must be compact (<10KB)");
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error(`TraceStoreRecord must not contain: ${sentinel}`);
  }

  return obj as unknown as TraceStoreRecord;
}

/** Converts an in-memory TraceEvent into a validated, versioned Trace Store record. */
export function convertTraceEventToRecord(event: TraceEvent): TraceStoreRecord {
  return validateTraceStoreRecord({
    ...event,
    version: TRACE_STORE_VERSION,
    timestamp: new Date().toISOString()
  });
}

/** Serializes Trace Store records to JSONL format (one JSON object per line). */
export function serializeTraceStoreRecords(records: TraceStoreRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

/** Parses JSONL format, validates every line, returns records sorted by sequence ascending.
 *  Preserves input order for equal sequence values (stable sort). */
export function parseTraceStoreRecords(jsonl: string): TraceStoreRecord[] {
  return jsonl
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line, index) => ({ record: validateTraceStoreRecord(JSON.parse(line)), index }))
    .sort((a, b) => a.record.sequence - b.record.sequence || a.index - b.index)
    .map((entry) => entry.record);
}

// ── pure query helpers ────────────────────────────────────────────

export function queryByTaskId(records: TraceStoreRecord[], taskId: string): TraceStoreRecord[] {
  return records.filter((r) => r.relatedTaskId === taskId);
}

export function queryByGateId(records: TraceStoreRecord[], gateId: string): TraceStoreRecord[] {
  return records.filter((r) => r.relatedGateId === gateId);
}

export function queryByArtifactId(records: TraceStoreRecord[], artifactId: string): TraceStoreRecord[] {
  return records.filter((r) => r.relatedArtifactId === artifactId);
}

export function queryByObligationId(records: TraceStoreRecord[], obligationId: string): TraceStoreRecord[] {
  return records.filter((r) => r.relatedObligationId === obligationId);
}

export function queryByReviewId(records: TraceStoreRecord[], reviewId: string): TraceStoreRecord[] {
  return records.filter((r) => r.relatedReviewId === reviewId);
}

export function queryByEventType(records: TraceStoreRecord[], eventType: TraceEventType): TraceStoreRecord[] {
  return records.filter((r) => r.eventType === eventType);
}
