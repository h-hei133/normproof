/** Five trace event types for v0.31. Metadata-only audit artifacts. */
export type TraceEventType =
  | "task_ir_built"
  | "artifact_requirement_compiled"
  | "gate_evaluated"
  | "proof_summary_attached"
  | "review_result_built";

export type TraceStatus = "ok" | "warn" | "error";

export type TraceSource = {
  kind: string;
  detail?: string;
};

/** Complete trace event with typed link fields. Contracts layer only — types only. */
export type TraceEvent = {
  eventId: string;
  eventType: TraceEventType;
  sequence: number;
  source: TraceSource;
  relatedTaskId: string;
  relatedGateId?: string;
  relatedArtifactId?: string;
  relatedObligationId?: string;
  relatedReviewId?: string;
  status: TraceStatus;
  reason: string;
};

/** Compact proof summary. Controls review result status. */
export type ProofSummary = {
  status: "proof_proven" | "proof_not_proven" | "proof_failed";
  verdictStatus: string;
  gapCount: number;
};
