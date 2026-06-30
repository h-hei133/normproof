import type { FeedbackToNormProposalV0, ProposedChange } from "../contracts/feedback-to-norm-proposal-contracts.js";
import { FEEDBACK_TO_NORM_PROPOSAL_VERSION } from "../contracts/feedback-to-norm-proposal-contracts.js";
import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../contracts/compact-text.js";
import type { ProofGap } from "../core/proof-gaps.js";

export type FeedbackSignal = {
  /** Which proof gap kind triggered this signal. */
  gapKind: string;
  /** Compact reason — must not contain raw bodies. */
  reason: string;
};

export type BuildFeedbackProposalInput = {
  taskId: string;
  proofGaps: Pick<ProofGap, "kind" | "reason" | "obligationId">[];
  signals?: FeedbackSignal[];
};

function deriveTarget(gapKind: string): string {
  const targets: Record<string, string> = {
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
  return targets[gapKind] ?? "norm-pack.general";
}

function deriveReason(gapKind: string, gapReason: string): string {
  return compactText(
    `Proof gap "${gapKind}" detected: ${gapReason}`,
    COMPACT_TEXT_MAX,
    "reason"
  );
}

export function buildFeedbackToNormProposal(input: BuildFeedbackProposalInput): FeedbackToNormProposalV0 {
  const proposalId = `proposal-${input.taskId}`;
  const proposedChanges: ProposedChange[] = [];

  // Derive proposed changes from proof gaps
  for (let i = 0; i < input.proofGaps.length; i++) {
    const gap = input.proofGaps[i];
    proposedChanges.push({
      changeId: `${proposalId}-c${i + 1}`,
      target: deriveTarget(gap.kind),
      reason: deriveReason(gap.kind, gap.reason),
      severity: "advisory",
      requiresHumanApproval: true,
      source: {
        kind: "proof-gap",
        detail: compactText(gap.obligationId ?? gap.kind, COMPACT_SOURCE_DETAIL_MAX, "source.detail")
      }
    });
  }

  // Append feedback signals
  for (let i = 0; i < (input.signals ?? []).length; i++) {
    const sig = input.signals![i];
    proposedChanges.push({
      changeId: `${proposalId}-s${i + 1}`,
      target: deriveTarget(sig.gapKind),
      reason: compactText(sig.reason, COMPACT_TEXT_MAX, "signal-reason"),
      severity: "advisory",
      requiresHumanApproval: true,
      source: { kind: "feedback-signal" }
    });
  }

  return {
    version: FEEDBACK_TO_NORM_PROPOSAL_VERSION,
    proposalId,
    taskId: compactText(input.taskId, COMPACT_SOURCE_DETAIL_MAX, "taskId"),
    summary: compactText(
      `Generated ${proposedChanges.length} proposed changes from ${input.proofGaps.length} proof gaps and ${(input.signals ?? []).length} feedback signals. All changes require human approval.`,
      COMPACT_TEXT_MAX,
      "summary"
    ),
    proposedChanges
  };
}
