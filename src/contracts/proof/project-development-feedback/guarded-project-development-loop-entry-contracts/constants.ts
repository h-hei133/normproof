import type {
  GuardedLoopEntryBlockedReasonCode,
  GuardedLoopEntryHostStepKind,
  GuardedLoopEntryNextAction,
  GuardedLoopEntryRepairReason,
  GuardedLoopEntryStageName,
  GuardedLoopEntryStatus
} from "./types.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION = "0.92" as const;
export const GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME = "ProjectDevelopmentGuardedProjectDevelopmentLoopEntry" as const;

export const guardedLoopEntryPolicy = "guardedLoopEntryPolicy" as const;
export const guardedLoopEntryStageSummary = "guardedLoopEntryStageSummary" as const;
export const guardedLoopEntryRepairItem = "guardedLoopEntryRepairItem" as const;
export const guardedLoopEntryBlockedReason = "guardedLoopEntryBlockedReason" as const;
export const guardedLoopEntryResult = "guardedLoopEntryResult" as const;
export const guardedLoopEntryAudit = "guardedLoopEntryAudit" as const;

export const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export const STAGE_NAMES: GuardedLoopEntryStageName[] = [
  "inventory",
  "selected_evidence_read",
  "binding_candidate",
  "feedback",
  "dry_run",
  "approval_gate",
  "shadow_binding",
  "shadow_ledger_binding",
  "sidecar_shadow_artifact"
];

export const STAGE_NAME_SET = new Set<string>(STAGE_NAMES);
export const HOST_STEP_KINDS = new Set<string>(["work_step", "repair_step", "finalization_attempt"]);
export const STATUSES = new Set<string>(["guarded_continue", "guarded_repair", "guarded_blocked", "guarded_failed"]);
export const NEXT_ACTIONS = new Set<string>(["continue", "repair", "stop"]);
export const REPAIR_REASONS = new Set<string>([
  "missing_selected_evidence",
  "oversized_selected_evidence",
  "missing_selected_read_hash",
  "repair_feedback",
  "human_review_required",
  "stronger_evidence_required"
]);
export const BLOCKED_REASONS = new Set<string>([
  "finalization_attempt",
  "candidate_blocked",
  "dry_run_rejected",
  "approval_rejected",
  "shadow_binding_blocked",
  "shadow_ledger_blocked",
  "proof_binding_unavailable",
  "ledger_writing_unavailable"
]);

export const BOUNDARY_KEYS = new Set([
  "guardedEntryOnly",
  "adapterLevelOnly",
  "publicCommandEntry",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence"
]);

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "requireFeedbackContinueAllowed",
  "requireReadyCandidate",
  "requireAcceptedDryRun",
  "requireApprovedApprovalGate",
  "requireReadyShadowBinding",
  "allowPartialShadowLedger",
  "requireValidSidecarArtifact",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);

export const STAGE_KEYS = new Set(["stageName", "stageResultId", "stageStatus", "auditStatus", "metadataOnly", "proofEvidence", "rawContentIncluded", "canBindToProof", "canWriteLedger", "canCloseObligations"]);
export const REPAIR_KEYS = new Set(["repairItemId", "stageName", "repairReason", "targetId"]);
export const BLOCKED_KEYS = new Set(["blockedReasonId", "stageName", "blockedReason", "targetId"]);

export const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "loopRunId",
  "hostStepId",
  "hostStepKind",
  "loopCreatedAt",
  "status",
  "nextAction",
  "stageSummaries",
  "repairItems",
  "blockedReasons",
  "unsafeMetadataIds",
  "rawContentCarrierIds",
  "artifactSummaryMismatchIds",
  "shadowArtifactAvailable",
  "guardBoundaries",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);

export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedStageNames",
  "statusMismatchIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "rawContentCarrierIds",
  "artifactSummaryMismatchIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);
