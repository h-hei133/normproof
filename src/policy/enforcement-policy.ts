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

function reasonFor(mode: EnforcementMode, wouldBlock: boolean, didBlock: boolean): string {
  if (!wouldBlock) {
    return "Proof verdict is proven; enforcement does not block.";
  }

  if (didBlock) {
    return "Blocking mode blocks failed, partial, or not_proven proof verdicts.";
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

export function evaluateEnforcement(
  verdict: Verdict,
  options: EvaluateEnforcementOptions
): EnforcementResult {
  const openObligations = openBlockingObligations(verdict);
  const wouldBlock = verdict.status !== "proven";
  const didBlock = options.mode === "blocking" && wouldBlock;

  return {
    enforcementVersion: "0.10",
    runId: verdict.runId,
    mode: options.mode,
    sourceVerdict: verdict.status,
    wouldBlock,
    didBlock,
    exitCode: didBlock ? 1 : 0,
    reason: reasonFor(options.mode, wouldBlock, didBlock),
    openBlockingObligationCount: openObligations.length,
    openBlockingObligations: openObligations,
    proofGapSummary: openObligations.map(
      (obligation) => `${obligation.id}: ${obligation.status} - ${obligation.reason}`
    ),
    repairPlanAvailable: options.repairPlanAvailable,
    createdAt: options.createdAt ?? new Date().toISOString()
  };
}
