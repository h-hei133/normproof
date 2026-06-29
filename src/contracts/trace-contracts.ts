import type { EvidenceAuthority } from "./types.js";

/** Five trace event types for v0.31. Metadata-only audit artifacts. */
export type TraceEventType =
  | "task_ir_built"
  | "artifact_requirement_compiled"
  | "gate_evaluated"
  | "proof_summary_attached"
  | "review_result_built";

/** Compact source metadata for trace events. Must not carry raw body text. */
export type TraceSource = {
  kind: string;
  detail?: string;
};

export type TraceEvent = {
  eventType: TraceEventType;
  taskId: string;
  timestamp: string;
  reason: string;
  source: TraceSource;
};

/** Compact proof summary. Controls review result status. */
export type ProofSummary = {
  status: "proof_proven" | "proof_not_proven" | "proof_failed";
  verdictStatus: string;
  gapCount: number;
};

/** Deterministic trace builder input. */
export type TraceEventInput = {
  eventType: TraceEventType;
  taskId: string;
  reason: string;
  sourceKind?: string;
  sourceDetail?: string;
};

/**
 * Builds a single compact trace event.
 * All text fields pass through compactText guard.
 * Trace events are diagnostics, not terminal truth.
 */
export function buildTraceEvent(input: TraceEventInput): TraceEvent {
  return {
    eventType: input.eventType,
    taskId: input.taskId,
    timestamp: new Date().toISOString(),
    reason: input.reason,
    source: {
      kind: input.sourceKind ?? "trace",
      detail: input.sourceDetail
    }
  };
}
