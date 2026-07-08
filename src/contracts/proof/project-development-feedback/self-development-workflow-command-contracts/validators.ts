import {
  ADMIT_EVIDENCE_PAYLOAD_KEYS,
  AUDIT_KEYS,
  COMPACT_IDENTIFIER,
  INPUT_KEYS,
  INTAKE_AGENT_RESULT_PAYLOAD_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  POLICY_KEYS,
  PREPARE_AGENT_WORK_PAYLOAD_KEYS,
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS,
  REEVALUATE_PROOF_PAYLOAD_KEYS,
  RESULT_KEYS,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_AUDIT_STATUSES,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_RESULT_STATUSES
} from "./constants.js";
import type {
  AdmitEvidencePayload,
  IntakeAgentResultPayload,
  PrepareAgentWorkPayload,
  ReevaluateProofPayload,
  SelfDevelopmentWorkflowCommandAudit,
  SelfDevelopmentWorkflowCommandAuditStatus,
  SelfDevelopmentWorkflowCommandInput,
  SelfDevelopmentWorkflowCommandMode,
  SelfDevelopmentWorkflowCommandPayload,
  SelfDevelopmentWorkflowCommandPolicy,
  SelfDevelopmentWorkflowCommandProofBoundary,
  SelfDevelopmentWorkflowCommandResult,
  SelfDevelopmentWorkflowCommandResultStatus
} from "./types.js";

export function selfDevelopmentWorkflowCommandBoundaryFlags(): SelfDevelopmentWorkflowCommandProofBoundary {
  return {
    publicCommandOnly: true,
    stepModeOnly: true,
    proofEvidence: false,
    canExecuteAgent: false,
    canExecuteCommand: false,
    canPatchLedger: false,
    canWriteLedger: false,
    canWriteVerdict: false,
    canWriteProofArtifacts: false,
    canCloseObligationsByCommand: false,
    canMutateBaselineRunInputs: false,
    canValidateCommandOutput: false,
    canValidateDiff: false,
    canInvokeContinuousIntegration: false,
    rawContentIncluded: false,
    rawContentAllowed: false
  };
}

function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label}.${key} is not allowed`);
  }
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be a string`);
  return value;
}

function requireCompactId(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${label} must be a compact identifier`);
  return text;
}

function requireIsoTimestamp(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${label} must be an ISO timestamp with timezone`);
  return text;
}

function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new Error(`${label} must be one of ${allowed.join(", ")}`);
  return value as T;
}

function requireStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => requireStr(item, `${label}[${index}]`));
}

function requireCompactIdArray(value: unknown, label: string): string[] {
  const values = requireStringArray(value, label);
  for (const [index, value] of values.entries()) {
    requireCompactId(value, `${label}[${index}]`);
  }
  return values;
}

function unique(values: string[], label: string): void {
  if (new Set(values).size !== values.length) throw new Error(`${label} must contain unique ids`);
}

function requireContract(value: unknown, label: string) {
  const text = requireStr(value, label);
  if (text !== PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME}`);
  }
  return PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string) {
  const text = requireStr(value, label);
  if (text !== PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION;
}

function scanRawContentCarriers(value: unknown, path = "$"): string[] {
  if (typeof value !== "object" || value === null) return [];
  if (Array.isArray(value)) return value.flatMap((item, index) => scanRawContentCarriers(item, `${path}[${index}]`));
  return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) => {
    const nextPath = `${path}.${key}`;
    return RAW_CONTENT_CARRIER_KEYS.has(key)
      ? [nextPath, ...scanRawContentCarriers(nested, nextPath)]
      : scanRawContentCarriers(nested, nextPath);
  });
}

export function findSelfDevelopmentWorkflowCommandRawContentCarrierIds(value: unknown): string[] {
  return scanRawContentCarriers(value);
}

function requireProofBoundary(value: unknown, label: string): SelfDevelopmentWorkflowCommandProofBoundary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, label);
  return {
    publicCommandOnly: requireTrue(obj.publicCommandOnly, `${label}.publicCommandOnly`),
    stepModeOnly: requireTrue(obj.stepModeOnly, `${label}.stepModeOnly`),
    proofEvidence: requireFalse(obj.proofEvidence, `${label}.proofEvidence`),
    canExecuteAgent: requireFalse(obj.canExecuteAgent, `${label}.canExecuteAgent`),
    canExecuteCommand: requireFalse(obj.canExecuteCommand, `${label}.canExecuteCommand`),
    canPatchLedger: requireFalse(obj.canPatchLedger, `${label}.canPatchLedger`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${label}.canWriteLedger`),
    canWriteVerdict: requireFalse(obj.canWriteVerdict, `${label}.canWriteVerdict`),
    canWriteProofArtifacts: requireFalse(obj.canWriteProofArtifacts, `${label}.canWriteProofArtifacts`),
    canCloseObligationsByCommand: requireFalse(obj.canCloseObligationsByCommand, `${label}.canCloseObligationsByCommand`),
    canMutateBaselineRunInputs: requireFalse(obj.canMutateBaselineRunInputs, `${label}.canMutateBaselineRunInputs`),
    canValidateCommandOutput: requireFalse(obj.canValidateCommandOutput, `${label}.canValidateCommandOutput`),
    canValidateDiff: requireFalse(obj.canValidateDiff, `${label}.canValidateDiff`),
    canInvokeContinuousIntegration: requireFalse(obj.canInvokeContinuousIntegration, `${label}.canInvokeContinuousIntegration`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${label}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${label}.rawContentAllowed`)
  };
}

function optionalObject(value: unknown, label: string): unknown {
  if (value === undefined) return undefined;
  return requireObj(value, label);
}

function requireObjectOrNull(value: unknown, label: string): unknown | null {
  if (value === null) return null;
  return requireObj(value, label);
}

function validatePreparePayload(value: unknown): PrepareAgentWorkPayload {
  const obj = requireObj(value, "SelfDevelopmentWorkflowCommandInput.payload");
  rejectUnknown(obj, PREPARE_AGENT_WORK_PAYLOAD_KEYS, "SelfDevelopmentWorkflowCommandInput.payload");
  return {
    guardedCommandEntryOutput: requireObj(obj.guardedCommandEntryOutput, "SelfDevelopmentWorkflowCommandInput.payload.guardedCommandEntryOutput"),
    ...(obj.runtimeAdmissionEnvelopePolicy !== undefined ? { runtimeAdmissionEnvelopePolicy: optionalObject(obj.runtimeAdmissionEnvelopePolicy, "SelfDevelopmentWorkflowCommandInput.payload.runtimeAdmissionEnvelopePolicy") } : {}),
    ...(obj.agentWorkPacketPolicy !== undefined ? { agentWorkPacketPolicy: optionalObject(obj.agentWorkPacketPolicy, "SelfDevelopmentWorkflowCommandInput.payload.agentWorkPacketPolicy") } : {}),
    runtimeAdmissionEnvelopeId: requireCompactId(obj.runtimeAdmissionEnvelopeId, "SelfDevelopmentWorkflowCommandInput.payload.runtimeAdmissionEnvelopeId"),
    packetId: requireCompactId(obj.packetId, "SelfDevelopmentWorkflowCommandInput.payload.packetId"),
    taskSummary: requireStr(obj.taskSummary, "SelfDevelopmentWorkflowCommandInput.payload.taskSummary"),
    allowedMutationPaths: requireStringArray(obj.allowedMutationPaths, "SelfDevelopmentWorkflowCommandInput.payload.allowedMutationPaths"),
    requiredEvidenceReturnIds: requireCompactIdArray(obj.requiredEvidenceReturnIds, "SelfDevelopmentWorkflowCommandInput.payload.requiredEvidenceReturnIds"),
    requiredVerificationClaims: requireCompactIdArray(obj.requiredVerificationClaims, "SelfDevelopmentWorkflowCommandInput.payload.requiredVerificationClaims")
  };
}

function validateIntakePayload(value: unknown): IntakeAgentResultPayload {
  const obj = requireObj(value, "SelfDevelopmentWorkflowCommandInput.payload");
  rejectUnknown(obj, INTAKE_AGENT_RESULT_PAYLOAD_KEYS, "SelfDevelopmentWorkflowCommandInput.payload");
  return {
    packet: requireObj(obj.packet, "SelfDevelopmentWorkflowCommandInput.payload.packet"),
    promptProjection: requireObj(obj.promptProjection, "SelfDevelopmentWorkflowCommandInput.payload.promptProjection"),
    agentResult: requireObj(obj.agentResult, "SelfDevelopmentWorkflowCommandInput.payload.agentResult"),
    postWorkInventoryResult: requireObjectOrNull(obj.postWorkInventoryResult, "SelfDevelopmentWorkflowCommandInput.payload.postWorkInventoryResult"),
    postWorkSelectedReadResult: requireObjectOrNull(obj.postWorkSelectedReadResult, "SelfDevelopmentWorkflowCommandInput.payload.postWorkSelectedReadResult"),
    ...(obj.agentResultIntakePolicy !== undefined ? { agentResultIntakePolicy: optionalObject(obj.agentResultIntakePolicy, "SelfDevelopmentWorkflowCommandInput.payload.agentResultIntakePolicy") } : {}),
    intakeId: requireCompactId(obj.intakeId, "SelfDevelopmentWorkflowCommandInput.payload.intakeId"),
    reconciliationId: requireCompactId(obj.reconciliationId, "SelfDevelopmentWorkflowCommandInput.payload.reconciliationId")
  };
}

function validateAdmitPayload(value: unknown): AdmitEvidencePayload {
  const obj = requireObj(value, "SelfDevelopmentWorkflowCommandInput.payload");
  rejectUnknown(obj, ADMIT_EVIDENCE_PAYLOAD_KEYS, "SelfDevelopmentWorkflowCommandInput.payload");
  return {
    reconciliation: requireObj(obj.reconciliation, "SelfDevelopmentWorkflowCommandInput.payload.reconciliation"),
    intake: requireObj(obj.intake, "SelfDevelopmentWorkflowCommandInput.payload.intake"),
    postWorkSelectedReadResult: requireObjectOrNull(obj.postWorkSelectedReadResult, "SelfDevelopmentWorkflowCommandInput.payload.postWorkSelectedReadResult"),
    candidateResult: requireObj(obj.candidateResult, "SelfDevelopmentWorkflowCommandInput.payload.candidateResult"),
    approvalGateResult: requireObj(obj.approvalGateResult, "SelfDevelopmentWorkflowCommandInput.payload.approvalGateResult"),
    shadowLedgerPreviewResult: requireObj(obj.shadowLedgerPreviewResult, "SelfDevelopmentWorkflowCommandInput.payload.shadowLedgerPreviewResult"),
    ...(obj.proofOwnedEvidenceAdmissionPolicy !== undefined ? { proofOwnedEvidenceAdmissionPolicy: optionalObject(obj.proofOwnedEvidenceAdmissionPolicy, "SelfDevelopmentWorkflowCommandInput.payload.proofOwnedEvidenceAdmissionPolicy") } : {}),
    inputId: requireCompactId(obj.inputId, "SelfDevelopmentWorkflowCommandInput.payload.inputId"),
    admissionSetId: requireCompactId(obj.admissionSetId, "SelfDevelopmentWorkflowCommandInput.payload.admissionSetId")
  };
}

function validateReevaluatePayload(value: unknown): ReevaluateProofPayload {
  const obj = requireObj(value, "SelfDevelopmentWorkflowCommandInput.payload");
  rejectUnknown(obj, REEVALUATE_PROOF_PAYLOAD_KEYS, "SelfDevelopmentWorkflowCommandInput.payload");
  return {
    admissionSet: requireObj(obj.admissionSet, "SelfDevelopmentWorkflowCommandInput.payload.admissionSet"),
    baselineRunInputs: requireObj(obj.baselineRunInputs, "SelfDevelopmentWorkflowCommandInput.payload.baselineRunInputs"),
    ...(obj.compiledObligations !== undefined ? { compiledObligations: optionalObject(obj.compiledObligations, "SelfDevelopmentWorkflowCommandInput.payload.compiledObligations") } : {}),
    ...(obj.task !== undefined ? { task: optionalObject(obj.task, "SelfDevelopmentWorkflowCommandInput.payload.task") } : {}),
    ...(obj.localPreviewInput !== undefined ? { localPreviewInput: optionalObject(obj.localPreviewInput, "SelfDevelopmentWorkflowCommandInput.payload.localPreviewInput") } : {}),
    ...(obj.controlledProofReevaluationPolicy !== undefined ? { controlledProofReevaluationPolicy: optionalObject(obj.controlledProofReevaluationPolicy, "SelfDevelopmentWorkflowCommandInput.payload.controlledProofReevaluationPolicy") } : {}),
    resultId: requireCompactId(obj.resultId, "SelfDevelopmentWorkflowCommandInput.payload.resultId"),
    augmentationId: requireCompactId(obj.augmentationId, "SelfDevelopmentWorkflowCommandInput.payload.augmentationId"),
    ...(obj.evaluateOptions !== undefined ? { evaluateOptions: optionalObject(obj.evaluateOptions, "SelfDevelopmentWorkflowCommandInput.payload.evaluateOptions") } : {})
  };
}

function validatePayload(mode: SelfDevelopmentWorkflowCommandMode, value: unknown): SelfDevelopmentWorkflowCommandPayload {
  if (scanRawContentCarriers(value).length > 0) throw new Error("SelfDevelopmentWorkflowCommandInput.payload must not carry raw content");
  if (mode === "prepare_agent_work") return validatePreparePayload(value);
  if (mode === "intake_agent_result") return validateIntakePayload(value);
  if (mode === "admit_evidence") return validateAdmitPayload(value);
  return validateReevaluatePayload(value);
}

export function validateSelfDevelopmentWorkflowCommandPolicy(data: unknown): SelfDevelopmentWorkflowCommandPolicy {
  const obj = requireObj(data, "SelfDevelopmentWorkflowCommandPolicy");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("SelfDevelopmentWorkflowCommandPolicy must not carry raw content");
  rejectUnknown(obj, POLICY_KEYS, "SelfDevelopmentWorkflowCommandPolicy");
  const allowedModes = Array.isArray(obj.allowedModes)
    ? obj.allowedModes.map((item, index) => requireEnum<SelfDevelopmentWorkflowCommandMode>(item, SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES, `SelfDevelopmentWorkflowCommandPolicy.allowedModes[${index}]`))
    : undefined;
  if (!allowedModes) throw new Error("SelfDevelopmentWorkflowCommandPolicy.allowedModes must be an array");
  unique(allowedModes, "SelfDevelopmentWorkflowCommandPolicy.allowedModes");
  return {
    contract: requireContract(obj.contract, "SelfDevelopmentWorkflowCommandPolicy.contract"),
    version: requireVersion(obj.version, "SelfDevelopmentWorkflowCommandPolicy.version"),
    policyId: requireCompactId(obj.policyId, "SelfDevelopmentWorkflowCommandPolicy.policyId"),
    deterministicJson: requireTrue(obj.deterministicJson, "SelfDevelopmentWorkflowCommandPolicy.deterministicJson"),
    requiresExplicitStepMode: requireTrue(obj.requiresExplicitStepMode, "SelfDevelopmentWorkflowCommandPolicy.requiresExplicitStepMode"),
    allowedModes,
    proofBoundary: requireProofBoundary(obj.proofBoundary, "SelfDevelopmentWorkflowCommandPolicy.proofBoundary")
  };
}

export function validateSelfDevelopmentWorkflowCommandInput(data: unknown): SelfDevelopmentWorkflowCommandInput {
  const obj = requireObj(data, "SelfDevelopmentWorkflowCommandInput");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("SelfDevelopmentWorkflowCommandInput must not carry raw content");
  rejectUnknown(obj, INPUT_KEYS, "SelfDevelopmentWorkflowCommandInput");
  const mode = requireEnum<SelfDevelopmentWorkflowCommandMode>(obj.mode, SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES, "SelfDevelopmentWorkflowCommandInput.mode");
  const policy = validateSelfDevelopmentWorkflowCommandPolicy(obj.policy);
  if (!policy.allowedModes.includes(mode)) throw new Error("SelfDevelopmentWorkflowCommandInput.mode must be allowed by policy");
  return {
    contract: requireContract(obj.contract, "SelfDevelopmentWorkflowCommandInput.contract"),
    version: requireVersion(obj.version, "SelfDevelopmentWorkflowCommandInput.version"),
    commandId: requireCompactId(obj.commandId, "SelfDevelopmentWorkflowCommandInput.commandId"),
    mode,
    payload: validatePayload(mode, obj.payload),
    policy,
    createdAt: requireIsoTimestamp(obj.createdAt, "SelfDevelopmentWorkflowCommandInput.createdAt")
  };
}

export function validateSelfDevelopmentWorkflowCommandResult(data: unknown): SelfDevelopmentWorkflowCommandResult {
  const obj = requireObj(data, "SelfDevelopmentWorkflowCommandResult");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("SelfDevelopmentWorkflowCommandResult must not carry raw content");
  rejectUnknown(obj, RESULT_KEYS, "SelfDevelopmentWorkflowCommandResult");
  return {
    contract: requireContract(obj.contract, "SelfDevelopmentWorkflowCommandResult.contract"),
    version: requireVersion(obj.version, "SelfDevelopmentWorkflowCommandResult.version"),
    commandId: requireCompactId(obj.commandId, "SelfDevelopmentWorkflowCommandResult.commandId"),
    mode: requireEnum<SelfDevelopmentWorkflowCommandMode>(obj.mode, SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES, "SelfDevelopmentWorkflowCommandResult.mode"),
    status: requireEnum<SelfDevelopmentWorkflowCommandResultStatus>(obj.status, SELF_DEVELOPMENT_WORKFLOW_COMMAND_RESULT_STATUSES, "SelfDevelopmentWorkflowCommandResult.status"),
    resultPayload: requireObj(obj.resultPayload, "SelfDevelopmentWorkflowCommandResult.resultPayload"),
    blockedReasonIds: requireCompactIdArray(obj.blockedReasonIds, "SelfDevelopmentWorkflowCommandResult.blockedReasonIds"),
    createdAt: requireIsoTimestamp(obj.createdAt, "SelfDevelopmentWorkflowCommandResult.createdAt"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "SelfDevelopmentWorkflowCommandResult.proofBoundary"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "SelfDevelopmentWorkflowCommandResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "SelfDevelopmentWorkflowCommandResult.proofSurfaceBehaviorUnchanged"),
    noArtifactWrite: requireTrue(obj.noArtifactWrite, "SelfDevelopmentWorkflowCommandResult.noArtifactWrite")
  };
}

export function validateSelfDevelopmentWorkflowCommandAudit(data: unknown): SelfDevelopmentWorkflowCommandAudit {
  const obj = requireObj(data, "SelfDevelopmentWorkflowCommandAudit");
  rejectUnknown(obj, AUDIT_KEYS, "SelfDevelopmentWorkflowCommandAudit");
  return {
    auditVersion: requireVersion(obj.auditVersion, "SelfDevelopmentWorkflowCommandAudit.auditVersion"),
    status: requireEnum<SelfDevelopmentWorkflowCommandAuditStatus>(obj.status, SELF_DEVELOPMENT_WORKFLOW_COMMAND_AUDIT_STATUSES, "SelfDevelopmentWorkflowCommandAudit.status"),
    commandId: requireCompactId(obj.commandId, "SelfDevelopmentWorkflowCommandAudit.commandId"),
    mode: requireEnum<SelfDevelopmentWorkflowCommandMode>(obj.mode, SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES, "SelfDevelopmentWorkflowCommandAudit.mode"),
    policyId: requireCompactId(obj.policyId, "SelfDevelopmentWorkflowCommandAudit.policyId"),
    blockedReasonIds: requireCompactIdArray(obj.blockedReasonIds, "SelfDevelopmentWorkflowCommandAudit.blockedReasonIds"),
    invalidBoundaryFlagIds: requireStringArray(obj.invalidBoundaryFlagIds, "SelfDevelopmentWorkflowCommandAudit.invalidBoundaryFlagIds"),
    notes: requireStringArray(obj.notes, "SelfDevelopmentWorkflowCommandAudit.notes"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "SelfDevelopmentWorkflowCommandAudit.proofBoundary"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "SelfDevelopmentWorkflowCommandAudit.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "SelfDevelopmentWorkflowCommandAudit.proofSurfaceBehaviorUnchanged"),
    noArtifactWrite: requireTrue(obj.noArtifactWrite, "SelfDevelopmentWorkflowCommandAudit.noArtifactWrite")
  };
}
