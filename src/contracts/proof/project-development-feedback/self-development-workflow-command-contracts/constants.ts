export const PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION = "0.99" as const;
export const PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME = "ProjectDevelopmentSelfDevelopmentWorkflowCommand" as const;

export const selfDevelopmentWorkflowCommandPolicy = "selfDevelopmentWorkflowCommandPolicy" as const;
export const selfDevelopmentWorkflowCommandInput = "selfDevelopmentWorkflowCommandInput" as const;
export const selfDevelopmentWorkflowCommandResult = "selfDevelopmentWorkflowCommandResult" as const;
export const selfDevelopmentWorkflowCommandAudit = "selfDevelopmentWorkflowCommandAudit" as const;

export const SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES = ["prepare_agent_work", "intake_agent_result", "admit_evidence", "reevaluate_proof"] as const;
export const SELF_DEVELOPMENT_WORKFLOW_COMMAND_RESULT_STATUSES = ["prepared", "reconciled", "admitted", "reevaluated", "blocked", "failed"] as const;
export const SELF_DEVELOPMENT_WORKFLOW_COMMAND_AUDIT_STATUSES = ["passed", "failed"] as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);

export const PROOF_BOUNDARY_KEYS = new Set([
  "publicCommandOnly",
  "stepModeOnly",
  "proofEvidence",
  "canExecuteAgent",
  "canExecuteCommand",
  "canPatchLedger",
  "canWriteLedger",
  "canWriteVerdict",
  "canWriteProofArtifacts",
  "canCloseObligationsByCommand",
  "canMutateBaselineRunInputs",
  "canValidateCommandOutput",
  "canValidateDiff",
  "canInvokeContinuousIntegration",
  "rawContentIncluded",
  "rawContentAllowed"
]);

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "deterministicJson",
  "requiresExplicitStepMode",
  "allowedModes",
  "proofBoundary"
]);

export const INPUT_KEYS = new Set(["contract", "version", "commandId", "mode", "payload", "policy", "createdAt"]);
export const RESULT_KEYS = new Set([
  "contract",
  "version",
  "commandId",
  "mode",
  "status",
  "resultPayload",
  "blockedReasonIds",
  "createdAt",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noArtifactWrite"
]);
export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "commandId",
  "mode",
  "policyId",
  "blockedReasonIds",
  "invalidBoundaryFlagIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noArtifactWrite"
]);

export const PREPARE_AGENT_WORK_PAYLOAD_KEYS = new Set([
  "guardedCommandEntryOutput",
  "runtimeAdmissionEnvelopePolicy",
  "agentWorkPacketPolicy",
  "runtimeAdmissionEnvelopeId",
  "packetId",
  "taskSummary",
  "allowedMutationPaths",
  "requiredEvidenceReturnIds",
  "requiredVerificationClaims"
]);

export const INTAKE_AGENT_RESULT_PAYLOAD_KEYS = new Set([
  "packet",
  "promptProjection",
  "agentResult",
  "postWorkInventoryResult",
  "postWorkSelectedReadResult",
  "agentResultIntakePolicy",
  "intakeId",
  "reconciliationId"
]);

export const ADMIT_EVIDENCE_PAYLOAD_KEYS = new Set([
  "reconciliation",
  "intake",
  "postWorkSelectedReadResult",
  "candidateResult",
  "approvalGateResult",
  "shadowLedgerPreviewResult",
  "proofOwnedEvidenceAdmissionPolicy",
  "inputId",
  "admissionSetId"
]);

export const REEVALUATE_PROOF_PAYLOAD_KEYS = new Set([
  "admissionSet",
  "baselineRunInputs",
  "compiledObligations",
  "task",
  "localPreviewInput",
  "controlledProofReevaluationPolicy",
  "resultId",
  "augmentationId",
  "evaluateOptions"
]);
