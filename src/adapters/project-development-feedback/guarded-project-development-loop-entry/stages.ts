import type {
  GuardedLoopEntryBlockedReason,
  GuardedLoopEntryRepairItem,
  GuardedLoopEntryStageName,
  GuardedLoopEntryStageSummary
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";

export type StageParts = {
  stageSummaries: GuardedLoopEntryStageSummary[];
  repairItems: GuardedLoopEntryRepairItem[];
  blockedReasons: GuardedLoopEntryBlockedReason[];
  unsafeMetadataIds: string[];
  rawContentCarrierIds: string[];
  artifactSummaryMismatchIds: string[];
};

export function compactId(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120) || "guarded_loop_entry_item";
}

export function stage(
  stageName: GuardedLoopEntryStageName,
  stageResultId: string,
  stageStatus: string,
  auditStatus: string
): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: compactId(stageResultId),
    stageStatus: compactId(stageStatus),
    auditStatus: compactId(auditStatus),
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}
