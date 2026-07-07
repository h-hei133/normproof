import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION
} from "./constants.js";

export type GuardedLoopEntryStatus = "guarded_continue" | "guarded_repair" | "guarded_blocked" | "guarded_failed";
export type GuardedLoopEntryNextAction = "continue" | "repair" | "stop";
export type GuardedLoopEntryAuditStatus = "passed" | "failed";
export type GuardedLoopEntryHostStepKind = "work_step" | "repair_step" | "finalization_attempt";
export type GuardedLoopEntryStageName =
  | "inventory"
  | "selected_evidence_read"
  | "binding_candidate"
  | "feedback"
  | "dry_run"
  | "approval_gate"
  | "shadow_binding"
  | "shadow_ledger_binding"
  | "sidecar_shadow_artifact";

export type GuardedLoopEntryRepairReason =
  | "missing_selected_evidence"
  | "oversized_selected_evidence"
  | "missing_selected_read_hash"
  | "repair_feedback"
  | "human_review_required"
  | "stronger_evidence_required";

export type GuardedLoopEntryBlockedReasonCode =
  | "finalization_attempt"
  | "candidate_blocked"
  | "dry_run_rejected"
  | "approval_rejected"
  | "shadow_binding_blocked"
  | "shadow_ledger_blocked"
  | "proof_binding_unavailable"
  | "ledger_writing_unavailable";

export type GuardedBoundaryFlags = {
  guardedEntryOnly: true;
  adapterLevelOnly: true;
  publicCommandEntry: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  finalizationAllowed: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type RuntimeBoundaryFlags = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type GuardedLoopEntryPolicy = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    policyId: string;
    requireFeedbackContinueAllowed: true;
    requireReadyCandidate: true;
    requireAcceptedDryRun: true;
    requireApprovedApprovalGate: true;
    requireReadyShadowBinding: true;
    allowPartialShadowLedger: true;
    requireValidSidecarArtifact: true;
  };

export type GuardedLoopEntryStageSummary = {
  stageName: GuardedLoopEntryStageName;
  stageResultId: string;
  stageStatus: string;
  auditStatus: string;
  metadataOnly: true;
  proofEvidence: false;
  rawContentIncluded: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
};

export type GuardedLoopEntryRepairItem = {
  repairItemId: string;
  stageName: GuardedLoopEntryStageName;
  repairReason: GuardedLoopEntryRepairReason;
  targetId: string;
};

export type GuardedLoopEntryBlockedReason = {
  blockedReasonId: string;
  stageName: GuardedLoopEntryStageName;
  blockedReason: GuardedLoopEntryBlockedReasonCode;
  targetId: string;
};

export type GuardedLoopEntryResult = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    resultId: string;
    policyId: string;
    loopRunId: string;
    hostStepId: string;
    hostStepKind: GuardedLoopEntryHostStepKind;
    loopCreatedAt: string;
    status: GuardedLoopEntryStatus;
    nextAction: GuardedLoopEntryNextAction;
    stageSummaries: GuardedLoopEntryStageSummary[];
    repairItems: GuardedLoopEntryRepairItem[];
    blockedReasons: GuardedLoopEntryBlockedReason[];
    unsafeMetadataIds: string[];
    rawContentCarrierIds: string[];
    artifactSummaryMismatchIds: string[];
    shadowArtifactAvailable: boolean;
    guardBoundaries: GuardedBoundaryFlags;
  };

export type GuardedLoopEntryAudit = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    status: GuardedLoopEntryAuditStatus;
    resultId: string;
    policyId: string;
    checkedStageNames: GuardedLoopEntryStageName[];
    statusMismatchIds: string[];
    invalidBoundaryFlagIds: string[];
    unsafeMetadataIds: string[];
    rawContentCarrierIds: string[];
    artifactSummaryMismatchIds: string[];
    notes: string[];
  };

export type GuardedLoopEntryBuildInput = {
  resultId: string;
  loopRunId: string;
  hostStepId: string;
  hostStepKind: GuardedLoopEntryHostStepKind;
  loopCreatedAt: string;
  stageSummaries: GuardedLoopEntryStageSummary[];
  repairItems?: GuardedLoopEntryRepairItem[];
  blockedReasons?: GuardedLoopEntryBlockedReason[];
  unsafeMetadataIds?: string[];
  rawContentCarrierIds?: string[];
  artifactSummaryMismatchIds?: string[];
};
