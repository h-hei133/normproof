export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION = "0.98" as const;
export const PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME = "ProjectDevelopmentControlledProofReevaluation" as const;

export const controlledProofReevaluationPolicy = "controlledProofReevaluationPolicy" as const;
export const controlledProofReevaluationInput = "controlledProofReevaluationInput" as const;
export const controlledRunInputsAugmentation = "controlledRunInputsAugmentation" as const;
export const controlledProjectedEvidenceInput = "controlledProjectedEvidenceInput" as const;
export const controlledProofReevaluationResult = "controlledProofReevaluationResult" as const;
export const controlledProofReevaluationDelta = "controlledProofReevaluationDelta" as const;
export const controlledProofReevaluationAudit = "controlledProofReevaluationAudit" as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);

export const CONTROLLED_PROOF_REEVALUATION_STATUSES = ["integrated", "no_change", "blocked", "failed"] as const;
export const CONTROLLED_PROOF_REEVALUATION_AUDIT_STATUSES = ["passed", "failed"] as const;
export const CONTROLLED_PROJECTED_EVIDENCE_INPUT_STATUSES = ["projected", "rejected"] as const;
export const CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES = ["A0", "A1"] as const;
export const CONTROLLED_PROOF_REEVALUATION_HASH_STRATEGIES = ["none", "sha256"] as const;

export const PROOF_BOUNDARY_KEYS = new Set([
  "admissionSetIsProof",
  "canPatchLedger",
  "canWriteLedger",
  "canWriteVerdict",
  "canCloseObligationsByAdapter",
  "canMutateBaselineRunInputs",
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
  "requiresAdmittedAdmissionSet",
  "requiresMetadataOnlyProjection",
  "allowedAuthorities",
  "requiresHashMetadata",
  "proofBoundary"
]);

export const RUN_INPUTS_KEYS = new Set(["runId", "taskText", "taskAllowsMutation", "evidences"]);
export const EVIDENCE_POINTER_KEYS = new Set(["id", "path", "present", "byteSize", "contentLoaded", "hash", "modifiedTime", "error"]);

export const INPUT_KEYS = new Set([
  "contract",
  "version",
  "inputId",
  "policy",
  "admissionSet",
  "baselineRunInputs",
  "resultId",
  "augmentationId",
  "createdAt"
]);

export const PROJECTED_EVIDENCE_INPUT_KEYS = new Set([
  "projectedEvidenceInputId",
  "sourceAdmittedEvidencePointerId",
  "targetEvidenceId",
  "normalizedPath",
  "authority",
  "hashStrategy",
  "hashValue",
  "byteSize",
  "projectionStatus"
]);

export const AUGMENTATION_KEYS = new Set([
  "contract",
  "version",
  "augmentationId",
  "admissionSetId",
  "baselineRunId",
  "admittedEvidencePointerIds",
  "projectedEvidenceInputs",
  "mutatesBaselineRunInputs",
  "writesArtifacts",
  "closesObligations",
  "createdAt"
]);

export const DELTA_KEYS = new Set([
  "verdictChanged",
  "newlySatisfiedObligationIds",
  "stillUnsatisfiedObligationIds",
  "newlyBoundEvidenceIds",
  "rejectedProjectedEvidenceInputIds",
  "notes"
]);

export const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "admissionSetId",
  "baselineRunId",
  "status",
  "augmentation",
  "baselineVerdictPreview",
  "integratedVerdictPreview",
  "baselineLedgerPreview",
  "integratedLedgerPreview",
  "delta",
  "createdAt",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noArtifactWrite"
]);

export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "admissionSetId",
  "baselineRunId",
  "policyId",
  "augmentationId",
  "projectedEvidenceInputIds",
  "rejectedProjectedEvidenceInputIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noArtifactWrite"
]);
