import type { FeedbackToNormProposalV0, ProposedChange, RejectedSignal } from "../../contracts/advisory/feedback-to-norm-proposal-contracts.js";
import { FEEDBACK_TO_NORM_PROPOSAL_VERSION } from "../../contracts/advisory/feedback-to-norm-proposal-contracts.js";
import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../../contracts/base/compact-text.js";
import type { ProofGap } from "../../core/proof-gaps.js";

export type CompactFeedbackSignal = {
  id: string;
  kind: string;
  reason: string;
};

export type BuildFeedbackProposalInput = {
  runId: string;
  sourceReviewId: string;
  sourceTaskId: string;
  generatedAt: string;
  proofGaps: Pick<ProofGap, "kind" | "reason" | "obligationId" | "requiredEvidenceIds">[];
  feedbackSignals?: CompactFeedbackSignal[];
  artifactIds?: string[];
  obligationIds?: string[];
  gateIds?: string[];
};

function deriveTarget(kind: string): string {
  const t: Record<string, string> = {
    missing_evidence: "norm-pack.evidence-requirements",
    missing_file: "norm-pack.file-requirements",
    verification_failed: "norm-pack.verification-rules",
    insufficient_final_answer_claim: "norm-pack.claim-requirements",
    missing_verification_command: "norm-pack.verification-commands",
    untrusted_evidence: "norm-pack.authority-rules",
    unexpected_mutation: "norm-pack.mutation-rules",
    unauthorized_mutation: "norm-pack.mutation-rules",
    contradictory_evidence: "norm-pack.evidence-requirements",
    missing_claim_map: "norm-pack.claim-requirements",
    unreadable_file: "norm-pack.file-requirements",
  };
  return t[kind] ?? "norm-pack.general";
}

export function buildFeedbackToNormProposal(input: BuildFeedbackProposalInput): FeedbackToNormProposalV0 {
  const signals = input.feedbackSignals ?? [];
  const artifactIds = input.artifactIds ?? [];
  const obligationIds = input.obligationIds ?? [];
  const gateIds = input.gateIds ?? [];

  const proposedChanges: ProposedChange[] = [];
  const rejectedSignals: RejectedSignal[] = [];

  // From proof gaps: all are actionable (compact metadata only)
  for (let i = 0; i < input.proofGaps.length; i++) {
    const gap = input.proofGaps[i];
    proposedChanges.push({
      changeId: "", // assigned after sort
      kind: gap.kind,
      target: deriveTarget(gap.kind),
      reason: compactText(gap.reason, COMPACT_TEXT_MAX, "reason"),
          evidencePointers: (gap.requiredEvidenceIds ?? []).map((eid: string) =>
        compactText(typeof eid === "string" ? eid : String(eid), COMPACT_SOURCE_DETAIL_MAX, "evidencePointer")),
      expectedEffect: "Resolve proof gap by providing required evidence",
      riskLevel: "medium",
      requiresHumanApproval: true
    });
  }

  // Process feedback signals: weak/unsafe → rejected, otherwise → proposed
  for (let i = 0; i < signals.length; i++) {
    const sig = signals[i];
    if (isWeakOrUnsafe(sig)) {
      rejectedSignals.push({
        signalId: sig.id,
        reason: compactText(sig.reason, COMPACT_TEXT_MAX, "rejected")
      });
    } else {
      proposedChanges.push({
        changeId: "", // assigned after sort
        kind: sig.kind,
        target: deriveTarget(sig.kind),
        reason: compactText(sig.reason, COMPACT_TEXT_MAX, "reason"),
        evidencePointers: [],
        expectedEffect: "Incorporate feedback into norm requirements",
        riskLevel: "low",
        requiresHumanApproval: true
      });
    }
  }

  // Sort by kind→target→reason→expectedEffect→evidencePointers for full determinism
  proposedChanges.sort((a, b) =>
    a.kind.localeCompare(b.kind) ||
    a.target.localeCompare(b.target) ||
    a.reason.localeCompare(b.reason) ||
    a.expectedEffect.localeCompare(b.expectedEffect) ||
    a.evidencePointers.join(",").localeCompare(b.evidencePointers.join(","))
  );
  for (let i = 0; i < proposedChanges.length; i++) {
    proposedChanges[i].changeId = `ch-${input.runId}-${i + 1}`;
  }
  rejectedSignals.sort((a, b) => a.signalId.localeCompare(b.signalId) || a.reason.localeCompare(b.reason));

  // Status logic
  const status =
    proposedChanges.length > 0 ? "proposed" :
    rejectedSignals.length > 0 ? "rejected" :
    "empty";

  return {
    version: FEEDBACK_TO_NORM_PROPOSAL_VERSION,
    proposalId: `proposal-${input.runId}`,
    runId: compactText(input.runId, COMPACT_SOURCE_DETAIL_MAX, "runId"),
    sourceReviewId: compactText(input.sourceReviewId, COMPACT_SOURCE_DETAIL_MAX, "sourceReviewId"),
    sourceTaskId: compactText(input.sourceTaskId, COMPACT_SOURCE_DETAIL_MAX, "sourceTaskId"),
    generatedAt: input.generatedAt,
    inputSummary: {
      proofGapCount: input.proofGaps.length,
      feedbackSignalCount: signals.length,
      artifactIds,
      obligationIds,
      gateIds
    },
    status,
    proposedChanges,
    rejectedSignals,
    safetyNotes: status !== "proposed" ? [] : [
      "All proposed changes require explicit human approval before application.",
      "This proposal is advisory only and does not modify any norm pack.",
      "Changes have not been validated against norm pack constraints."
    ]
  };
}

function isWeakOrUnsafe(sig: CompactFeedbackSignal): boolean {
  const weakKinds = new Set(["unknown", "unclear", "vague"]);
  const unsafePatterns = ["RAW_", "SENTINEL", "raw", "injection"];
  if (weakKinds.has(sig.kind)) return true;
  return unsafePatterns.some((p) => sig.reason.includes(p));
}
