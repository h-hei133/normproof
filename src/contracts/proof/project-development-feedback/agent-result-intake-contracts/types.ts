import type {
  AgentPromptProjection,
  AgentWorkPacket
} from "../agent-work-packet-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  SelectedEvidenceReaderResultShape
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  AGENT_RESULT_INTAKE_STATUSES,
  CHANGED_PATH_CLAIM_STATUSES,
  EVIDENCE_RETURN_CLAIM_STATUSES,
  POST_WORK_RECONCILIATION_STATUSES,
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
  VERIFICATION_CLAIM_STATUSES
} from "./constants.js";

export type AgentResultIntakeStatus = typeof AGENT_RESULT_INTAKE_STATUSES[number];
export type PostWorkReconciliationStatus = typeof POST_WORK_RECONCILIATION_STATUSES[number];
export type ChangedPathClaimStatus = typeof CHANGED_PATH_CLAIM_STATUSES[number];
export type EvidenceReturnClaimStatus = typeof EVIDENCE_RETURN_CLAIM_STATUSES[number];
export type VerificationClaimStatus = typeof VERIFICATION_CLAIM_STATUSES[number];
export type PostWorkReconciliationAuditStatus = "passed" | "failed";

export type AgentResultIntakeProofBoundary = {
  proofEvidence: false;
  agentOutputIsProof: false;
  observedMetadataIsProof: false;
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

export type AgentResultIntakeRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type AgentChangedPathClaim = {
  changedPathId: string;
  path: string;
  claimStatus: ChangedPathClaimStatus;
};

export type AgentEvidenceReturn = {
  evidenceReturnId: string;
  requiredEvidenceReturnId: string;
  targetEvidenceId: string;
  observedEvidenceId: string;
  claimedPath: string;
  claimStatus: EvidenceReturnClaimStatus;
};

export type AgentVerificationClaim = {
  verificationClaimId: string;
  requiredVerificationClaimId: string;
  claimStatus: VerificationClaimStatus;
  commandStatusPointerId: string;
  notes: string[];
};

export type AgentStructuredResult = AgentResultIntakeRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
  resultId: string;
  packetId: string;
  status: AgentResultIntakeStatus;
  summary: string;
  changedPaths: AgentChangedPathClaim[];
  evidenceReturns: AgentEvidenceReturn[];
  verificationClaims: AgentVerificationClaim[];
  blockedReasons: string[];
  repairRequests: string[];
  createdAt: string;
};

export type AgentResultIntakeInput = {
  contract: typeof PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
  intakeId: string;
  packet: AgentWorkPacket;
  promptProjection: AgentPromptProjection;
  agentResult: AgentStructuredResult;
  postWorkInventoryResult: ReadOnlyWorkspaceInventoryAdapterResult | null;
  postWorkSelectedReadResult: SelectedEvidenceReaderResultShape | null;
  createdAt: string;
};

export type AgentResultIntake = AgentResultIntakeInput;

export type PostWorkReconciliationResult = AgentResultIntakeRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
  reconciliationId: string;
  intakeId: string;
  packetId: string;
  agentResultId: string;
  status: PostWorkReconciliationStatus;
  agentClaimAcceptedAsMetadata: boolean;
  observedEvidenceAvailable: boolean;
  proofAdmissionReady: boolean;
  missingObservationIds: string[];
  unmatchedChangedPathIds: string[];
  unmatchedEvidenceReturnIds: string[];
  claimOnlyCommandIds: string[];
  repairInstructionIds: string[];
  blockedReasonIds: string[];
  acceptedEvidenceReturnIds: string[];
  acceptedChangedPathIds: string[];
  createdAt: string;
  proofBoundary: AgentResultIntakeProofBoundary;
};

export type PostWorkReconciliationAudit = AgentResultIntakeRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
  status: PostWorkReconciliationAuditStatus;
  reconciliationId: string;
  intakeId: string;
  packetId: string;
  agentResultId: string;
  policyId: string;
  auditFailureIds: string[];
  repairInstructionIds: string[];
  blockedReasonIds: string[];
  invalidBoundaryFlagIds: string[];
  notes: string[];
  proofBoundary: AgentResultIntakeProofBoundary;
};

export type AgentResultIntakePolicy = AgentResultIntakeRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
  policyId: string;
  deterministicJson: true;
  requiresAgentWorkPacket: true;
  requiresPromptProjection: true;
  requiresPromptHashMatch: true;
  requiresPostWorkObservation: true;
  agentResultIsClaimOnly: true;
  observedMetadataIsProofEvidence: false;
  proofBoundary: AgentResultIntakeProofBoundary;
};
