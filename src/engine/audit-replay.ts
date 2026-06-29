import type { TraceStoreRecord } from "../contracts/trace-store-contracts.js";
import { TRACE_STORE_VERSION } from "../contracts/trace-store-contracts.js";

export const AUDIT_REPLAY_VERSION = "0.1.0";

export type ConsistencyWarning = {
  code: string;
  reason: string;
};

export type AuditReplaySummary = {
  replayVersion: string;
  recordCount: number;
  eventIds: string[];
  taskIds: string[];
  gateIds: string[];
  artifactIds: string[];
  obligationIds: string[];
  reviewIds: string[];
  statusCounts: { ok: number; warn: number; error: number };
  terminalVerdictStatus: string | null;
  proofStatus: string | null;
  consistencyWarnings: ConsistencyWarning[];
};

export type AuditReplayInput = {
  records: TraceStoreRecord[];
  /** Copied from proof kernel verdict, never derived from trace records. */
  terminalVerdictStatus?: string;
  /** Copied from proof summary, never derived from trace records. */
  proofStatus?: string;
};

/**
 * Builds compact Audit Replay summary from parsed Trace Store records.
 * Diagnostic only. Does not override proof summary or decide terminal truth.
 * proofStatus and terminalVerdictStatus are copied from input, not derived.
 */
export function buildAuditReplaySummary(input: AuditReplayInput): AuditReplaySummary {
  const { records, terminalVerdictStatus, proofStatus } = input;
  const sorted = [...records].sort((a, b) => a.sequence - b.sequence);

  const seenTasks = new Set<string>();
  const seenGates = new Set<string>();
  const seenArtifacts = new Set<string>();
  const seenObligations = new Set<string>();
  const seenReviews = new Set<string>();
  const eventIds: string[] = [];

  const statusCounts = { ok: 0, warn: 0, error: 0 };

  for (const r of sorted) {
    eventIds.push(r.eventId);
    if (r.relatedTaskId) seenTasks.add(r.relatedTaskId);
    if (r.relatedGateId) seenGates.add(r.relatedGateId);
    if (r.relatedArtifactId) seenArtifacts.add(r.relatedArtifactId);
    if (r.relatedObligationId) seenObligations.add(r.relatedObligationId);
    if (r.relatedReviewId) seenReviews.add(r.relatedReviewId);
    if (r.status === "ok") statusCounts.ok++;
    else if (r.status === "warn") statusCounts.warn++;
    else if (r.status === "error") statusCounts.error++;
  }

  const consistencyWarnings: ConsistencyWarning[] = [];

  // Sequence gap detection (diagnostic only)
  for (let i = 1; i < sorted.length; i++) {
    const expected = sorted[i - 1].sequence + 1;
    const actual = sorted[i].sequence;
    if (actual > expected) {
      consistencyWarnings.push({
        code: "sequence_gap",
        reason: `Gap from ${expected} to ${actual}`
      });
    }
  }

  // Duplicate event id detection (diagnostic only)
  const seenEventIds = new Set<string>();
  for (const id of eventIds) {
    if (seenEventIds.has(id)) {
      consistencyWarnings.push({ code: "duplicate_event_id", reason: id });
    }
    seenEventIds.add(id);
  }

  return {
    replayVersion: AUDIT_REPLAY_VERSION,
    recordCount: sorted.length,
    eventIds,
    taskIds: [...seenTasks],
    gateIds: [...seenGates],
    artifactIds: [...seenArtifacts],
    obligationIds: [...seenObligations],
    reviewIds: [...seenReviews],
    statusCounts,
    terminalVerdictStatus: terminalVerdictStatus ?? null,
    proofStatus: proofStatus ?? null,
    consistencyWarnings
  };
}
