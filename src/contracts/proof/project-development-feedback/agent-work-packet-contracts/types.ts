import type { RuntimeAdmissionEnvelope, RuntimeAdmissionStatus } from "../runtime-admission-envelope-contracts/index.js";
import {
  AGENT_RESULT_STATUSES,
  AGENT_PACKET_STATUSES,
  AGENT_WORK_PACKET_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION
} from "./constants.js";

export type AgentWorkPacketStatus = typeof AGENT_PACKET_STATUSES[number];
export type AgentResultStatus = typeof AGENT_RESULT_STATUSES[number];
export type AgentWorkPacketAuditStatus = "passed" | "failed";

export type AgentWorkPacketProofBoundary = {
  proofEvidence: false;
  agentOutputIsProof: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  finalizationAllowed: false;
  canExecuteAgent: false;
  canExecuteCommand: false;
  canValidateCommandOutput: false;
  canValidateDiff: false;
  canInvokeContinuousIntegration: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type AgentWorkPacketRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type AgentExpectedResultContract = {
  contract: typeof EXPECTED_AGENT_RESULT_CONTRACT_NAME;
  version: typeof EXPECTED_AGENT_RESULT_CONTRACT_VERSION;
};

export type AgentWorkPacketPolicy = AgentWorkPacketRuntimeBoundary & {
  contract: typeof AGENT_WORK_PACKET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION;
  policyId: string;
  deterministicJson: true;
  requiresRuntimeAdmissionEnvelope: true;
  jsonPacketIsTruth: true;
  promptIsProjection: true;
  expectedResultContract: AgentExpectedResultContract;
  requiredResultFields: string[];
  allowedResultStatuses: AgentResultStatus[];
  proofBoundary: AgentWorkPacketProofBoundary;
};

export type AgentWorkPacketInput = {
  contract: typeof AGENT_WORK_PACKET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION;
  packetId: string;
  runtimeAdmissionEnvelope: RuntimeAdmissionEnvelope;
  taskSummary: string;
  allowedMutationPaths: string[];
  requiredEvidenceReturnIds: string[];
  requiredVerificationClaims: string[];
  createdAt: string;
};

export type AgentWorkPacket = AgentWorkPacketRuntimeBoundary & {
  contract: typeof AGENT_WORK_PACKET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION;
  packetId: string;
  sourceEnvelopeId: string;
  sourceCommandRunId: string;
  admissionStatus: RuntimeAdmissionStatus;
  nextAction: RuntimeAdmissionEnvelope["nextAction"];
  packetStatus: AgentWorkPacketStatus;
  taskSummary: string;
  allowedScope: string[];
  forbiddenScope: string[];
  repairInstructions: string[];
  expectedResultContract: AgentExpectedResultContract;
  requiredResultFields: string[];
  allowedResultStatuses: AgentResultStatus[];
  requiredEvidenceReturnIds: string[];
  allowedMutationPaths: string[];
  requiredVerificationClaims: string[];
  proofBoundary: AgentWorkPacketProofBoundary;
  promptProjectionId: string;
  createdAt: string;
};

export type AgentPromptProjection = {
  contract: typeof AGENT_WORK_PACKET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION;
  projectionId: string;
  packetId: string;
  promptText: string;
  promptHashStrategy: "sha256";
  promptHashValue: string;
  promptDerivedFromPacket: true;
  noExtraTaskSemantics: true;
  proofBoundary: AgentWorkPacketProofBoundary;
  createdAt: string;
};

export type AgentWorkPacketAudit = AgentWorkPacketRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION;
  status: AgentWorkPacketAuditStatus;
  packetId: string;
  projectionId: string;
  policyId: string;
  invalidBoundaryFlagIds: string[];
  auditFailureIds: string[];
  rawContentCarrierIds: string[];
  notes: string[];
  proofBoundary: AgentWorkPacketProofBoundary;
};
