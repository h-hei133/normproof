import type {
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_AUDIT_STATUSES,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_RESULT_STATUSES,
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME
} from "./constants.js";

export type SelfDevelopmentWorkflowCommandMode = typeof SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES[number];
export type SelfDevelopmentWorkflowCommandResultStatus = typeof SELF_DEVELOPMENT_WORKFLOW_COMMAND_RESULT_STATUSES[number];
export type SelfDevelopmentWorkflowCommandAuditStatus = typeof SELF_DEVELOPMENT_WORKFLOW_COMMAND_AUDIT_STATUSES[number];

export type SelfDevelopmentWorkflowCommandProofBoundary = {
  publicCommandOnly: true;
  stepModeOnly: true;
  proofEvidence: false;
  canExecuteAgent: false;
  canExecuteCommand: false;
  canPatchLedger: false;
  canWriteLedger: false;
  canWriteVerdict: false;
  canWriteProofArtifacts: false;
  canCloseObligationsByCommand: false;
  canMutateBaselineRunInputs: false;
  canValidateCommandOutput: false;
  canValidateDiff: false;
  canInvokeContinuousIntegration: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
};

export type SelfDevelopmentWorkflowCommandRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noArtifactWrite: true;
};

export type SelfDevelopmentWorkflowCommandPolicy = {
  contract: typeof PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION;
  policyId: string;
  deterministicJson: true;
  requiresExplicitStepMode: true;
  allowedModes: SelfDevelopmentWorkflowCommandMode[];
  proofBoundary: SelfDevelopmentWorkflowCommandProofBoundary;
};

export type PrepareAgentWorkPayload = {
  guardedCommandEntryOutput: unknown;
  runtimeAdmissionEnvelopePolicy?: unknown;
  agentWorkPacketPolicy?: unknown;
  runtimeAdmissionEnvelopeId: string;
  packetId: string;
  taskSummary: string;
  allowedMutationPaths: string[];
  requiredEvidenceReturnIds: string[];
  requiredVerificationClaims: string[];
};

export type IntakeAgentResultPayload = {
  packet: unknown;
  promptProjection: unknown;
  agentResult: unknown;
  postWorkInventoryResult: unknown | null;
  postWorkSelectedReadResult: unknown | null;
  agentResultIntakePolicy?: unknown;
  intakeId: string;
  reconciliationId: string;
};

export type AdmitEvidencePayload = {
  reconciliation: unknown;
  intake: unknown;
  postWorkSelectedReadResult: unknown | null;
  candidateResult: unknown;
  approvalGateResult: unknown;
  shadowLedgerPreviewResult: unknown;
  proofOwnedEvidenceAdmissionPolicy?: unknown;
  inputId: string;
  admissionSetId: string;
};

export type ReevaluateProofPayload = {
  admissionSet: unknown;
  baselineRunInputs: unknown;
  compiledObligations?: unknown;
  task?: unknown;
  localPreviewInput?: unknown;
  controlledProofReevaluationPolicy?: unknown;
  resultId: string;
  augmentationId: string;
  evaluateOptions?: unknown;
};

export type SelfDevelopmentWorkflowCommandPayload =
  | PrepareAgentWorkPayload
  | IntakeAgentResultPayload
  | AdmitEvidencePayload
  | ReevaluateProofPayload;

export type SelfDevelopmentWorkflowCommandInput = {
  contract: typeof PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION;
  commandId: string;
  mode: SelfDevelopmentWorkflowCommandMode;
  payload: SelfDevelopmentWorkflowCommandPayload;
  policy: SelfDevelopmentWorkflowCommandPolicy;
  createdAt: string;
};

export type SelfDevelopmentWorkflowCommandResult = SelfDevelopmentWorkflowCommandRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION;
  commandId: string;
  mode: SelfDevelopmentWorkflowCommandMode;
  status: SelfDevelopmentWorkflowCommandResultStatus;
  resultPayload: Record<string, unknown>;
  blockedReasonIds: string[];
  createdAt: string;
  proofBoundary: SelfDevelopmentWorkflowCommandProofBoundary;
};

export type SelfDevelopmentWorkflowCommandAudit = SelfDevelopmentWorkflowCommandRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION;
  status: SelfDevelopmentWorkflowCommandAuditStatus;
  commandId: string;
  mode: SelfDevelopmentWorkflowCommandMode;
  policyId: string;
  blockedReasonIds: string[];
  invalidBoundaryFlagIds: string[];
  notes: string[];
  proofBoundary: SelfDevelopmentWorkflowCommandProofBoundary;
};
