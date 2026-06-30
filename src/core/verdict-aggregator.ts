import type { ProofGap } from "./proof-gaps.js";
import type { Obligation, Verdict } from "../contracts/base/types.js";

export type VerdictDerivationSummary = {
  verdictStatus: Verdict["status"];
  blockingProblemCount: number;
  failedBlockingObligationCount: number;
  missingBlockingObligationCount: number;
  blockingProofGapCount: number;
  failedBlockingProofGapCount: number;
  summary: string;
};

const FAILED_PROOF_GAP_KINDS = new Set<ProofGap["kind"]>([
  "verification_failed",
  "unexpected_mutation",
  "unauthorized_mutation",
  "contradictory_evidence"
]);

export async function deriveVerdict(
  obligations: Obligation[],
  proofGaps: ProofGap[] = []
): Promise<VerdictDerivationSummary> {
  const blockingObligations = obligations.filter((obligation) => obligation.blocking);
  const blockingIds = new Set(blockingObligations.map((obligation) => obligation.id));
  const failedBlockingObligations = blockingObligations.filter(
    (obligation) => obligation.status === "failed"
  );
  const missingBlockingObligations = blockingObligations.filter(
    (obligation) => obligation.status !== "satisfied" && obligation.status !== "failed"
  );
  const blockingProofGaps = proofGaps.filter((gap) => blockingIds.has(gap.obligationId));
  const failedBlockingProofGaps = blockingProofGaps.filter((gap) => FAILED_PROOF_GAP_KINDS.has(gap.kind));
  const blockingProblemCount = missingBlockingObligations.length + failedBlockingObligations.length;

  let verdictStatus: Verdict["status"];
  if (failedBlockingObligations.length > 0 || failedBlockingProofGaps.length > 0) {
    verdictStatus = "failed";
  } else if (missingBlockingObligations.length > 0 || blockingProofGaps.length > 0) {
    verdictStatus = "not_proven";
  } else {
    const nonBlockingObligations = obligations.filter((o) => !o.blocking);
    const hasUnsatisfiedNonBlocking = nonBlockingObligations.some((o) => o.status !== "satisfied");
    if (hasUnsatisfiedNonBlocking) {
      verdictStatus = "partial";
    } else {
      verdictStatus = "proven";
    }
  }

  return {
    verdictStatus,
    blockingProblemCount,
    failedBlockingObligationCount: failedBlockingObligations.length,
    missingBlockingObligationCount: missingBlockingObligations.length,
    blockingProofGapCount: blockingProofGaps.length,
    failedBlockingProofGapCount: failedBlockingProofGaps.length,
    summary:
      verdictStatus === "proven"
        ? "All blocking obligations are satisfied and no blocking proof gaps remain."
        : `${blockingProblemCount} blocking obligation(s) are open or failed; ${blockingProofGaps.length} blocking proof gap(s) remain.`
  };
}
