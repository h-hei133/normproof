import type { TraceStoreRecord } from "../contracts/trace-store-contracts.js";

export type AuditReplayWarning = {
  eventId: string;
  severity: "warn" | "error";
  reason: string;
};

export type AuditReplaySummary = {
  totalRecords: number;
  passCount: number;
  warnCount: number;
  errorCount: number;
  firstSequence: number | null;
  lastSequence: number | null;
  sequenceGaps: number[];
  proofStatus: "ok" | "warn" | "error";
  warnings: AuditReplayWarning[];
};

/**
 * Builds compact Audit Replay summary from parsed Trace Store records.
 * Diagnostic only. Does not override proof summary or decide terminal truth.
 * proofStatus is derived from record statuses only — never from proof verdict.
 */
export function buildAuditReplaySummary(records: TraceStoreRecord[]): AuditReplaySummary {
  const sorted = [...records].sort((a, b) => a.sequence - b.sequence);

  const passCount = sorted.filter((r) => r.status === "ok").length;
  const warnCount = sorted.filter((r) => r.status === "warn").length;
  const errorCount = sorted.filter((r) => r.status === "error").length;
  const firstSequence = sorted.length > 0 ? sorted[0].sequence : null;
  const lastSequence = sorted.length > 0 ? sorted[sorted.length - 1].sequence : null;

  const sequenceGaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const expected = sorted[i - 1].sequence + 1;
    const actual = sorted[i].sequence;
    if (actual > expected) {
      for (let gap = expected; gap < actual; gap++) sequenceGaps.push(gap);
    }
  }

  const proofStatus: AuditReplaySummary["proofStatus"] =
    errorCount > 0 ? "error" : warnCount > 0 ? "warn" : "ok";

  const warnings: AuditReplayWarning[] = sorted
    .filter((r) => r.status === "warn" || r.status === "error")
    .map((r) => ({
      eventId: r.eventId,
      severity: r.status === "error" ? "error" : "warn",
      reason: (r.reason ?? "").slice(0, 200)
    }));

  return {
    totalRecords: sorted.length,
    passCount, warnCount, errorCount,
    firstSequence, lastSequence,
    sequenceGaps,
    proofStatus,
    warnings
  };
}
