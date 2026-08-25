import type { EvidenceAuthority, VerdictStatus } from "../../src/contracts/base/types.js";

/**
 * Independent verdict recomputer in test form.
 *
 * Reads only a `ledger.json` artifact to re-derive proof gaps, blocking problem counts,
 * and the final verdict status without accessing the norm pack or workspace filesystem.
 * This turns "the verdict is independently verifiable" from a claim into an executable mechanism.
 */

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4
};

export type RecomputedVerdict = {
  recomputedStatus: VerdictStatus;
  matchesLedger: boolean;
  blockingProblemCount: number;
  openObligationIds: string[];
  proofGaps: Array<{ obligationId?: string; kind: string; reason?: string }>;
  mismatches: string[];
};

export function hasWeakEvidence(
  requiredAuthority: EvidenceAuthority,
  providedAuthorities: readonly EvidenceAuthority[]
): boolean {
  if (providedAuthorities.length === 0) return false;
  const reqRank = AUTHORITY_RANK[requiredAuthority] ?? 0;
  return providedAuthorities.every((auth) => (AUTHORITY_RANK[auth] ?? 9) > reqRank);
}

export function recomputeVerdictFromLedger(ledger: Record<string, unknown>): RecomputedVerdict {
  const mismatches: string[] = [];

  if (!ledger || typeof ledger !== "object") {
    throw new Error("Invalid ledger: must be a JSON object");
  }

  const obligations = Array.isArray(ledger["obligations"])
    ? (ledger["obligations"] as Array<Record<string, unknown>>)
    : [];
  const derivation = (ledger["derivation"] as Record<string, unknown>) ?? {};

  const recomputedGaps: Array<{ obligationId?: string; kind: string; reason?: string }> = [];
  const openObligationIds: string[] = [];
  let blockingProblemCount = 0;
  let hasFailedBlocking = false;
  let hasMissingBlocking = false;
  let hasAdvisoryOpen = false;

  for (const ob of obligations) {
    const id = typeof ob["id"] === "string" ? ob["id"] : "unknown";
    const status = typeof ob["status"] === "string" ? ob["status"] : "open";
    const blocking = ob["blocking"] === true;
    const requiredAuthority = (typeof ob["requiredAuthority"] === "string"
      ? ob["requiredAuthority"]
      : "A0") as EvidenceAuthority;
    const providedAuthorities = (Array.isArray(ob["providedAuthorities"])
      ? ob["providedAuthorities"]
      : []) as EvidenceAuthority[];

    // 1. Check authority compliance
    if (hasWeakEvidence(requiredAuthority, providedAuthorities)) {
      recomputedGaps.push({
        obligationId: id,
        kind: "untrusted_evidence",
        reason: `Required ${requiredAuthority} evidence but received weaker authority.`
      });
      if (blocking) {
        blockingProblemCount += 1;
        hasMissingBlocking = true;
      }
    }

    // 2. Track open/failed obligations
    if (status !== "satisfied" && status !== "waived") {
      openObligationIds.push(id);
      if (blocking) {
        blockingProblemCount += 1;
        if (status === "failed") {
          hasFailedBlocking = true;
        } else {
          hasMissingBlocking = true;
        }
      } else {
        hasAdvisoryOpen = true;
      }
    }
  }

  // Determine recomputed verdict status
  let recomputedStatus: VerdictStatus;
  if (hasFailedBlocking) {
    recomputedStatus = "failed";
  } else if (hasMissingBlocking || blockingProblemCount > 0) {
    recomputedStatus = "not_proven";
  } else if (hasAdvisoryOpen) {
    recomputedStatus = "partial";
  } else {
    recomputedStatus = "proven";
  }

  // Cross-check against ledger derivation
  const summaryObj = (ledger["summary"] && typeof ledger["summary"] === "object")
    ? (ledger["summary"] as Record<string, unknown>)
    : undefined;
  const recordedVerdictStatus = derivation["verdictStatus"] ?? summaryObj?.["verdictStatus"];
  if (recordedVerdictStatus !== undefined && recordedVerdictStatus !== recomputedStatus) {
    mismatches.push(
      `Verdict status mismatch: recomputed '${recomputedStatus}', ledger recorded '${recordedVerdictStatus}'`
    );
  }

  const recordedBlockingProblems = derivation["blockingProblemCount"];
  if (
    typeof recordedBlockingProblems === "number" &&
    recordedBlockingProblems !== blockingProblemCount
  ) {
    mismatches.push(
      `Blocking problem count mismatch: recomputed ${blockingProblemCount}, ledger recorded ${recordedBlockingProblems}`
    );
  }

  return {
    recomputedStatus,
    matchesLedger: mismatches.length === 0,
    blockingProblemCount,
    openObligationIds,
    proofGaps: recomputedGaps,
    mismatches
  };
}
