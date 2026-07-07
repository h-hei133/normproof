export const PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION = "0.95" as const;
export const AGENT_WORK_PACKET_CONTRACT_NAME = "ProjectDevelopmentAgentWorkPacket" as const;
export const EXPECTED_AGENT_RESULT_CONTRACT_NAME = "ProjectDevelopmentAgentResultIntake" as const;
export const EXPECTED_AGENT_RESULT_CONTRACT_VERSION = "0.96" as const;

export const agentWorkPacketPolicy = "agentWorkPacketPolicy" as const;
export const agentWorkPacketInput = "agentWorkPacketInput" as const;
export const agentWorkPacket = "agentWorkPacket" as const;
export const agentPromptProjection = "agentPromptProjection" as const;
export const agentWorkPacketAudit = "agentWorkPacketAudit" as const;

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export const AGENT_PACKET_STATUSES = ["ready_for_agent", "repair_packet_ready", "blocked_packet", "failed_packet"] as const;
export const AGENT_RESULT_STATUSES = ["completed", "partially_completed", "needs_repair", "blocked", "failed"] as const;
export const REQUIRED_AGENT_RESULT_FIELDS = [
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

export const PROOF_BOUNDARY_KEYS = new Set([
  "proofEvidence",
  "agentOutputIsProof",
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

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "deterministicJson",
  "requiresRuntimeAdmissionEnvelope",
  "jsonPacketIsTruth",
  "promptIsProjection",
  "expectedResultContract",
  "requiredResultFields",
  "allowedResultStatuses",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
export const EXPECTED_RESULT_CONTRACT_KEYS = new Set(["contract", "version"]);
export const INPUT_KEYS = new Set([
  "contract",
  "version",
  "packetId",
  "runtimeAdmissionEnvelope",
  "taskSummary",
  "allowedMutationPaths",
  "requiredEvidenceReturnIds",
  "requiredVerificationClaims",
  "createdAt"
]);
export const PACKET_KEYS = new Set([
  "contract",
  "version",
  "packetId",
  "sourceEnvelopeId",
  "sourceCommandRunId",
  "admissionStatus",
  "nextAction",
  "packetStatus",
  "taskSummary",
  "allowedScope",
  "forbiddenScope",
  "repairInstructions",
  "expectedResultContract",
  "requiredResultFields",
  "allowedResultStatuses",
  "requiredEvidenceReturnIds",
  "allowedMutationPaths",
  "requiredVerificationClaims",
  "proofBoundary",
  "promptProjectionId",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
export const PROJECTION_KEYS = new Set([
  "contract",
  "version",
  "projectionId",
  "packetId",
  "promptText",
  "promptHashStrategy",
  "promptHashValue",
  "promptDerivedFromPacket",
  "noExtraTaskSemantics",
  "proofBoundary",
  "createdAt"
]);
export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "packetId",
  "projectionId",
  "policyId",
  "invalidBoundaryFlagIds",
  "auditFailureIds",
  "rawContentCarrierIds",
  "notes",
  "proofBoundary",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
