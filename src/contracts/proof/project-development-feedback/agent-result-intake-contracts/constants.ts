export const PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION = "0.96" as const;
export const PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME = "ProjectDevelopmentAgentResultIntake" as const;

export const agentStructuredResult = "agentStructuredResult" as const;
export const agentResultIntakeInput = "agentResultIntakeInput" as const;
export const agentResultIntake = "agentResultIntake" as const;
export const postWorkReconciliationResult = "postWorkReconciliationResult" as const;
export const postWorkReconciliationAudit = "postWorkReconciliationAudit" as const;
export const agentResultIntakePolicy = "agentResultIntakePolicy" as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;

export const AGENT_RESULT_INTAKE_STATUSES = ["completed", "partially_completed", "needs_repair", "blocked", "failed"] as const;
export const POST_WORK_RECONCILIATION_STATUSES = [
  "accepted_for_review",
  "needs_observation",
  "needs_repair",
  "blocked",
  "failed"
] as const;
export const CHANGED_PATH_CLAIM_STATUSES = ["changed", "unchanged", "not_applicable"] as const;
export const EVIDENCE_RETURN_CLAIM_STATUSES = ["returned", "missing", "not_applicable"] as const;
export const VERIFICATION_CLAIM_STATUSES = ["passed", "failed", "not_run", "not_applicable"] as const;

export const REQUIRED_AGENT_STRUCTURED_RESULT_FIELDS = [
  "contract",
  "version",
  "resultId",
  "packetId",
  "status",
  "summary",
  "changedPaths",
  "evidenceReturns",
  "verificationClaims",
  "blockedReasons",
  "repairRequests",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
] as const;

export const REQUIRED_EVIDENCE_RETURN_FIELDS = [
  "evidenceReturnId",
  "requiredEvidenceReturnId",
  "targetEvidenceId",
  "observedEvidenceId",
  "claimedPath",
  "claimStatus"
] as const;

export const REQUIRED_VERIFICATION_CLAIM_FIELDS = [
  "verificationClaimId",
  "requiredVerificationClaimId",
  "claimStatus",
  "commandStatusPointerId",
  "notes"
] as const;

export const REQUIRED_INTAKE_FIELDS = [
  "contract",
  "version",
  "intakeId",
  "packet",
  "promptProjection",
  "agentResult",
  "postWorkInventoryResult",
  "postWorkSelectedReadResult",
  "createdAt"
] as const;

export const REQUIRED_RECONCILIATION_RESULT_FIELDS = [
  "contract",
  "version",
  "reconciliationId",
  "intakeId",
  "packetId",
  "agentResultId",
  "status",
  "agentClaimAcceptedAsMetadata",
  "observedEvidenceAvailable",
  "proofAdmissionReady",
  "missingObservationIds",
  "unmatchedChangedPathIds",
  "unmatchedEvidenceReturnIds",
  "claimOnlyCommandIds",
  "repairInstructionIds",
  "blockedReasonIds",
  "acceptedEvidenceReturnIds",
  "acceptedChangedPathIds",
  "createdAt",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
] as const;

export const PROOF_BOUNDARY_KEYS = new Set([
  "proofEvidence",
  "agentOutputIsProof",
  "observedMetadataIsProof",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "canExecuteAgent",
  "canExecuteCommand",
  "canValidateCommandOutput",
  "canValidateDiff",
  "canInvokeContinuousIntegration",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence"
]);

export const RAW_CONTENT_CARRIER_KEYS = new Set([
  "rawContent",
  "rawText",
  "rawBody",
  "commandOutput",
  "diffContent",
  "fileBody",
  "evidenceContent"
]);

export const CHANGED_PATH_KEYS = new Set(["changedPathId", "path", "claimStatus"]);
export const EVIDENCE_RETURN_KEYS = new Set(REQUIRED_EVIDENCE_RETURN_FIELDS);
export const VERIFICATION_CLAIM_KEYS = new Set(REQUIRED_VERIFICATION_CLAIM_FIELDS);
export const STRUCTURED_RESULT_KEYS = new Set(REQUIRED_AGENT_STRUCTURED_RESULT_FIELDS);
export const INTAKE_INPUT_KEYS = new Set(REQUIRED_INTAKE_FIELDS);
export const INTAKE_KEYS = new Set(REQUIRED_INTAKE_FIELDS);
export const RECONCILIATION_RESULT_KEYS = new Set(REQUIRED_RECONCILIATION_RESULT_FIELDS);
export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "deterministicJson",
  "requiresAgentWorkPacket",
  "requiresPromptProjection",
  "requiresPromptHashMatch",
  "requiresPostWorkObservation",
  "agentResultIsClaimOnly",
  "observedMetadataIsProofEvidence",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "reconciliationId",
  "intakeId",
  "packetId",
  "agentResultId",
  "policyId",
  "auditFailureIds",
  "repairInstructionIds",
  "blockedReasonIds",
  "invalidBoundaryFlagIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
