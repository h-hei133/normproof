export const PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION = "0.94" as const;
export const RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME = "ProjectDevelopmentRuntimeAdmissionEnvelope" as const;

export const runtimeAdmissionEnvelopePolicy = "runtimeAdmissionEnvelopePolicy" as const;
export const runtimeAdmissionEnvelopeInput = "runtimeAdmissionEnvelopeInput" as const;
export const runtimeAdmissionEnvelope = "runtimeAdmissionEnvelope" as const;
export const runtimeAdmissionEnvelopeSummary = "runtimeAdmissionEnvelopeSummary" as const;
export const runtimeAdmissionEnvelopeAudit = "runtimeAdmissionEnvelopeAudit" as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export const PROOF_BOUNDARY_KEYS = new Set([
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "canExecuteCommand",
  "canValidateCommandOutput",
  "canValidateDiff",
  "canInvokeContinuousIntegration",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence"
]);

export const DENIED_PROOF_SIGNALS = [
  "proof_evidence",
  "proof_binding",
  "ledger_writing",
  "obligation_closure",
  "command_execution",
  "command_output_validation",
  "diff_validation",
  "continuous_integration_invocation",
  "finalization"
] as const;

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "deterministicJson",
  "requiresGuardedCommandEntryOutput",
  "agentWorkPacketReady",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

export const INPUT_KEYS = new Set(["contract", "version", "envelopeId", "createdAt", "guardedCommandEntryOutput"]);
export const ALLOWED_HOST_SIGNAL_KEYS = new Set(["admissionStatus", "nextAction", "repairIds", "blockedIds", "stageIds", "shadowArtifactAvailable"]);
export const SUMMARY_KEYS = new Set([
  "summaryId",
  "envelopeId",
  "commandRunId",
  "admissionStatus",
  "nextAction",
  "requiredHostActions",
  "deniedProofSignals",
  "repairIdCount",
  "blockedIdCount",
  "stageIdCount",
  "shadowArtifactAvailable",
  "proofEvidence"
]);
export const ENVELOPE_KEYS = new Set([
  "contract",
  "version",
  "envelopeId",
  "commandRunId",
  "sourceGuardedStatus",
  "admissionStatus",
  "nextAction",
  "allowedHostSignals",
  "requiredHostActions",
  "deniedProofSignals",
  "repairIds",
  "blockedIds",
  "stageIds",
  "shadowArtifactAvailable",
  "proofBoundary",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  "summary"
]);
export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "envelopeId",
  "commandRunId",
  "policyId",
  "admissionStatus",
  "invalidBoundaryFlagIds",
  "auditFailureIds",
  "rawContentCarrierIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
