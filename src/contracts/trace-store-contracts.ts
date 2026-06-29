import type { TraceEvent, TraceEventType, TraceStatus } from "./trace-contracts.js";
import { compactText, COMPACT_SOURCE_DETAIL_MAX } from "./compact-text.js";

/** Trace Store record is the persisted form of TraceEvent. Same shape, validated on write. */
export type TraceStoreRecord = TraceEvent;

const VALID_EVENT_TYPES: ReadonlySet<string> = new Set([
  "task_ir_built", "artifact_requirement_compiled", "gate_evaluated",
  "proof_summary_attached", "review_result_built"
]);

const VALID_STATUSES: ReadonlySet<string> = new Set(["ok", "warn", "error"]);

const ALLOWED_KEYS = new Set([
  "eventId", "eventType", "sequence", "source", "relatedTaskId",
  "relatedGateId", "relatedArtifactId", "relatedObligationId",
  "relatedReviewId", "status", "reason"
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

/** Validates a single Trace Store record. Rejects unknown fields, invalid types, negative sequences, and raw content. */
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
  if (typeof obj.sequence !== "number" || !Number.isInteger(obj.sequence) || obj.sequence < 1) throw new Error("sequence must be positive integer");
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status)) throw new Error(`status invalid: ${obj.status}`);
  if (typeof obj.relatedTaskId !== "string") throw new Error("relatedTaskId must be string");
  if (typeof obj.reason !== "string") throw new Error("reason must be string");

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

/** Serializes Trace Store records to JSONL format (one JSON object per line). */
export function serializeTraceStoreRecords(records: TraceStoreRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

/** Parses JSONL format back into validated Trace Store records. */
export function parseTraceStoreRecords(jsonl: string): TraceStoreRecord[] {
  return jsonl
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => validateTraceStoreRecord(JSON.parse(line)));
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
