import type { EnforcementMode } from "./enforcement-mode.js";
import type {
  EnforcementOpenBlockingObligation,
  EnforcementResult
} from "./enforcement-result.js";
import type { Verdict } from "../contracts/base/types.js";

export type EvaluateEnforcementOptions = {
  mode: EnforcementMode;
  repairPlanAvailable: boolean;
  createdAt?: string;
};

function reasonFor(
  mode: EnforcementMode,
  status: Verdict["status"],
  wouldBlock: boolean,
  didBlock: boolean
): string {
  if (!wouldBlock) {
    return status === "partial"
      ? "Every blocking obligation is satisfied; open advisory obligations do not block."
      : "Proof verdict is proven; enforcement does not block.";
  }

  if (didBlock) {
    return "Blocking mode blocks failed and not_proven proof verdicts.";
  }

  if (mode === "advisory") {
    return "Advisory mode reports open blocking proof gaps but does not block.";
  }

  return "Shadow mode records that the proof verdict would block in blocking mode but does not block.";
}

function openBlockingObligations(verdict: Verdict): EnforcementOpenBlockingObligation[] {
  return verdict.obligations
    .filter((obligation) => obligation.blocking && obligation.status !== "satisfied")
    .map((obligation) => ({
      id: obligation.id,
      title: obligation.title,
      status: obligation.status,
      reason: obligation.reason
    }));
}

/**
 * Whether the verdict blocks.
 *
 * `partial` means every blocking obligation holds and only advisory ones are open, so it does not
 * block — that distinction is the entire point of the advisory tier. Blocking on `partial` would
 * make an advisory obligation behave exactly like a blocking one.
 */
function verdictBlocks(status: Verdict["status"]): boolean {
  return status === "failed" || status === "not_proven";
}

export function evaluateEnforcement(
  verdict: Verdict,
  options: EvaluateEnforcementOptions
): EnforcementResult {
  const openObligations = openBlockingObligations(verdict);
  const wouldBlock = verdictBlocks(verdict.status);
  const didBlock = options.mode === "blocking" && wouldBlock;

  return {
    enforcementVersion: "0.10",
    runId: verdict.runId,
    mode: options.mode,
    sourceVerdict: verdict.status,
    wouldBlock,
    didBlock,
    exitCode: didBlock ? 1 : 0,
    reason: reasonFor(options.mode, verdict.status, wouldBlock, didBlock),
    openBlockingObligationCount: openObligations.length,
    openBlockingObligations: openObligations,
    proofGapSummary: openObligations.map(
      (obligation) => `${obligation.id}: ${obligation.status} - ${obligation.reason}`
    ),
    repairPlanAvailable: options.repairPlanAvailable,
    createdAt: options.createdAt ?? new Date().toISOString()
  };
}
