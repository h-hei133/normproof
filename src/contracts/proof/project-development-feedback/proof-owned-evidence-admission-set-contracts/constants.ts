export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION = "0.97" as const;
export const PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME = "ProjectDevelopmentProofOwnedEvidenceAdmissionSet" as const;

export const proofOwnedEvidenceAdmissionPolicy = "proofOwnedEvidenceAdmissionPolicy" as const;
export const proofOwnedEvidenceAdmissionInput = "proofOwnedEvidenceAdmissionInput" as const;
export const proofOwnedEvidenceAdmissionSet = "proofOwnedEvidenceAdmissionSet" as const;
export const admittedEvidencePointer = "admittedEvidencePointer" as const;
export const rejectedEvidenceAdmissionItem = "rejectedEvidenceAdmissionItem" as const;
export const proofOwnedEvidenceAdmissionAudit = "proofOwnedEvidenceAdmissionAudit" as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);

export const PROOF_OWNED_EVIDENCE_ADMISSION_DECISIONS = ["admitted", "rejected", "needs_observation", "failed"] as const;
export const PROOF_OWNED_EVIDENCE_ADMISSION_AUDIT_STATUSES = ["passed", "failed"] as const;
export const ADMISSIBLE_AUTHORITIES = ["A0", "A1"] as const;
export const ADMISSIBLE_SHADOW_LEDGER_STATUSES = ["ready", "partial"] as const;

export const REJECTED_ADMISSION_REASON_CODES = [
  "required_observation_missing",
  "reconciliation_not_ready",
  "selected_read_result_not_passed",
  "selected_read_item_not_accepted",
  "authority_not_allowed",
  "hash_metadata_missing",
  "target_evidence_id_mismatch",
  "source_evidence_return_not_accepted",
  "candidate_not_ready",
  "approval_gate_not_approved",
  "shadow_ledger_preview_not_ready"
] as const;

export const RUN_INPUTS_PROJECTION_KEYS = new Set([
  "projectionKind",
  "mayConvertLater",
  "mutatesRunInputs",
  "writesVerdict",
  "writesLedger",
  "closesObligations",
  "runsProofReevaluation"
]);

export const PROOF_BOUNDARY_KEYS = new Set([
  "proofEvidence",
  "agentOutputIsProof",
  "observedMetadataIsProof",
  "admissionSetIsProof",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "canMutateRunInputs",
  "canRunProofReevaluation",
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

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "requiresAcceptedReconciliation",
  "requiresProofAdmissionReady",
  "requiresPassedSelectedReadResult",
  "requiresAcceptedSelectedReadItem",
  "requiresHashMetadata",
  "allowedAuthorities",
  "requiresAcceptedSourceEvidenceReturn",
  "requiresReadyCandidate",
  "requiresApprovedShadowBindingGate",
  "allowedShadowLedgerPreviewStatuses",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

export const INPUT_KEYS = new Set([
  "contract",
  "version",
  "inputId",
  "policy",
  "reconciliation",
  "intake",
  "postWorkSelectedReadResult",
  "candidateResult",
  "approvalGateResult",
  "shadowLedgerPreviewResult",
  "admissionSetId",
  "createdAt"
]);

export const ADMITTED_POINTER_KEYS = new Set([
  "admittedEvidencePointerId",
  "targetEvidenceId",
  "sourceSelectedReadItemId",
  "sourceEvidenceReturnId",
  "normalizedPath",
  "authority",
  "byteSize",
  "hashStrategy",
  "hashValue",
  "admissionReason",
  "runInputsProjection"
]);

export const REJECTED_ITEM_KEYS = new Set([
  "rejectedAdmissionItemId",
  "targetEvidenceId",
  "sourceSelectedReadItemId",
  "sourceEvidenceReturnId",
  "reasonCode"
]);

export const ADMISSION_SET_KEYS = new Set([
  "contract",
  "version",
  "admissionSetId",
  "reconciliationId",
  "intakeId",
  "packetId",
  "agentResultId",
  "admissionDecision",
  "admittedEvidencePointers",
  "rejectedAdmissionItems",
  "admissionReadySource",
  "createdAt",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "admissionSetId",
  "policyId",
  "reconciliationId",
  "intakeId",
  "admittedEvidencePointerIds",
  "rejectedAdmissionItemIds",
  "invalidBoundaryFlagIds",
  "bucketMismatchIds",
  "rawContentCarrierIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
