import { createHash } from "node:crypto";
import {
  AGENT_RESULT_INTAKE_STATUSES,
  AUDIT_KEYS,
  CHANGED_PATH_CLAIM_STATUSES,
  CHANGED_PATH_KEYS,
  COMPACT_IDENTIFIER,
  EVIDENCE_RETURN_CLAIM_STATUSES,
  EVIDENCE_RETURN_KEYS,
  INTAKE_INPUT_KEYS,
  INTAKE_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  POLICY_KEYS,
  POST_WORK_RECONCILIATION_STATUSES,
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS,
  RECONCILIATION_RESULT_KEYS,
  STRUCTURED_RESULT_KEYS,
  VERIFICATION_CLAIM_KEYS,
  VERIFICATION_CLAIM_STATUSES
} from "./constants.js";
import {
  validateAgentPromptProjection,
  validateAgentWorkPacket
} from "../agent-work-packet-contracts/index.js";
import {
  validateReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  validateSelectedEvidenceReaderResultShape
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  AgentChangedPathClaim,
  AgentEvidenceReturn,
  AgentResultIntake,
  AgentResultIntakeInput,
  AgentResultIntakePolicy,
  AgentResultIntakeProofBoundary,
  AgentResultIntakeRuntimeBoundary,
  AgentResultIntakeStatus,
  AgentStructuredResult,
  AgentVerificationClaim,
  ChangedPathClaimStatus,
  EvidenceReturnClaimStatus,
  PostWorkReconciliationAudit,
  PostWorkReconciliationAuditStatus,
  PostWorkReconciliationResult,
  PostWorkReconciliationStatus,
  VerificationClaimStatus
} from "./types.js";

function requireObj(data: unknown, label: string): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error(`${label} must be an object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, keys: ReadonlySet<string>, label: string): void {
  const unknown = Object.keys(obj).filter((key) => !keys.has(key));
  if (unknown.length > 0) throw new Error(`${label} has unknown keys: ${unknown.join(", ")}`);
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${label} must be a non-empty string`);
  return value;
}

function requireCompactId(value: unknown, label: string): string {
  const id = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${label} must be a compact identifier`);
  return id;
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

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function requireContract(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME {
  if (value !== PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME}`);
  }
  return PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly string[], label: string): T {
  const text = requireStr(value, label);
  if (!allowed.includes(text)) throw new Error(`${label} must be a supported value`);
  return text as T;
}

function requireStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => requireStr(item, `${label}[${index}]`));
}

function unique(values: string[], label: string): string[] {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(`${label} must not contain duplicates`);
    seen.add(value);
  }
  return values;
}

function requireCompactIdArray(value: unknown, label: string): string[] {
  return unique(requireStringArray(value, label).map((item, index) => {
    if (!COMPACT_IDENTIFIER.test(item)) throw new Error(`${label}[${index}] must be a compact identifier`);
    return item;
  }), label);
}

function requireSafePath(value: unknown, label: string): string {
  const path = requireStr(value, label);
  if (path.startsWith("/") || path.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(path)) throw new Error(`${label} must be relative`);
  if (path.replace(/\\/g, "/").split("/").includes("..")) throw new Error(`${label} must not contain parent traversal`);
  return path;
}

function requireProofBoundary(value: unknown, label: string): AgentResultIntakeProofBoundary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, label);
  return {
    proofEvidence: requireFalse(obj.proofEvidence, `${label}.proofEvidence`),
    agentOutputIsProof: requireFalse(obj.agentOutputIsProof, `${label}.agentOutputIsProof`),
    observedMetadataIsProof: requireFalse(obj.observedMetadataIsProof, `${label}.observedMetadataIsProof`),
    canBindToProof: requireFalse(obj.canBindToProof, `${label}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${label}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${label}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${label}.finalProofBinding`),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, `${label}.finalizationAllowed`),
    canExecuteAgent: requireFalse(obj.canExecuteAgent, `${label}.canExecuteAgent`),
    canExecuteCommand: requireFalse(obj.canExecuteCommand, `${label}.canExecuteCommand`),
    canValidateCommandOutput: requireFalse(obj.canValidateCommandOutput, `${label}.canValidateCommandOutput`),
    canValidateDiff: requireFalse(obj.canValidateDiff, `${label}.canValidateDiff`),
    canInvokeContinuousIntegration: requireFalse(obj.canInvokeContinuousIntegration, `${label}.canInvokeContinuousIntegration`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${label}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${label}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${label}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${label}.shadowBindingIsProofEvidence`)
  };
}

function requireRuntimeBoundary(obj: Record<string, unknown>, label: string): AgentResultIntakeRuntimeBoundary {
  return {
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${label}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${label}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, `${label}.noRuntimeProofBehavior`)
  };
}

function scanRawContentCarriers(value: unknown, prefix = "root"): string[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => scanRawContentCarriers(item, `${prefix}[${index}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const id = `${prefix}.${key}`;
    const self = RAW_CONTENT_CARRIER_KEYS.has(key) ? [id] : [];
    return [...self, ...scanRawContentCarriers(child, id)];
  });
}

export function agentResultIntakeProofBoundaryFlags(): AgentResultIntakeProofBoundary {
  return {
    proofEvidence: false,
    agentOutputIsProof: false,
    observedMetadataIsProof: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    canExecuteAgent: false,
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canValidateDiff: false,
    canInvokeContinuousIntegration: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false
  };
}

export function agentResultIntakeRuntimeBoundaryFlags(): AgentResultIntakeRuntimeBoundary {
  return {
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function validateAgentResultIntakePolicy(data: unknown): AgentResultIntakePolicy {
  const obj = requireObj(data, "AgentResultIntakePolicy");
  rejectUnknown(obj, POLICY_KEYS, "AgentResultIntakePolicy");
  return {
    contract: requireContract(obj.contract, "AgentResultIntakePolicy.contract"),
    version: requireVersion(obj.version, "AgentResultIntakePolicy.version"),
    policyId: requireCompactId(obj.policyId, "AgentResultIntakePolicy.policyId"),
    deterministicJson: requireTrue(obj.deterministicJson, "AgentResultIntakePolicy.deterministicJson"),
    requiresAgentWorkPacket: requireTrue(obj.requiresAgentWorkPacket, "AgentResultIntakePolicy.requiresAgentWorkPacket"),
    requiresPromptProjection: requireTrue(obj.requiresPromptProjection, "AgentResultIntakePolicy.requiresPromptProjection"),
    requiresPromptHashMatch: requireTrue(obj.requiresPromptHashMatch, "AgentResultIntakePolicy.requiresPromptHashMatch"),
    requiresPostWorkObservation: requireTrue(obj.requiresPostWorkObservation, "AgentResultIntakePolicy.requiresPostWorkObservation"),
    agentResultIsClaimOnly: requireTrue(obj.agentResultIsClaimOnly, "AgentResultIntakePolicy.agentResultIsClaimOnly"),
    observedMetadataIsProofEvidence: requireFalse(obj.observedMetadataIsProofEvidence, "AgentResultIntakePolicy.observedMetadataIsProofEvidence"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "AgentResultIntakePolicy.proofBoundary"),
    ...requireRuntimeBoundary(obj, "AgentResultIntakePolicy")
  };
}

function validateChangedPathClaim(data: unknown, index: number): AgentChangedPathClaim {
  const obj = requireObj(data, `AgentChangedPathClaim[${index}]`);
  rejectUnknown(obj, CHANGED_PATH_KEYS, `AgentChangedPathClaim[${index}]`);
  return {
    changedPathId: requireCompactId(obj.changedPathId, `AgentChangedPathClaim[${index}].changedPathId`),
    path: requireSafePath(obj.path, `AgentChangedPathClaim[${index}].path`),
    claimStatus: requireEnum<ChangedPathClaimStatus>(obj.claimStatus, CHANGED_PATH_CLAIM_STATUSES, `AgentChangedPathClaim[${index}].claimStatus`)
  };
}

function validateEvidenceReturn(data: unknown, index: number): AgentEvidenceReturn {
  const obj = requireObj(data, `AgentEvidenceReturn[${index}]`);
  rejectUnknown(obj, EVIDENCE_RETURN_KEYS, `AgentEvidenceReturn[${index}]`);
  return {
    evidenceReturnId: requireCompactId(obj.evidenceReturnId, `AgentEvidenceReturn[${index}].evidenceReturnId`),
    requiredEvidenceReturnId: requireCompactId(obj.requiredEvidenceReturnId, `AgentEvidenceReturn[${index}].requiredEvidenceReturnId`),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, `AgentEvidenceReturn[${index}].targetEvidenceId`),
    observedEvidenceId: requireCompactId(obj.observedEvidenceId, `AgentEvidenceReturn[${index}].observedEvidenceId`),
    claimedPath: requireSafePath(obj.claimedPath, `AgentEvidenceReturn[${index}].claimedPath`),
    claimStatus: requireEnum<EvidenceReturnClaimStatus>(obj.claimStatus, EVIDENCE_RETURN_CLAIM_STATUSES, `AgentEvidenceReturn[${index}].claimStatus`)
  };
}

function validateVerificationClaim(data: unknown, index: number): AgentVerificationClaim {
  const obj = requireObj(data, `AgentVerificationClaim[${index}]`);
  rejectUnknown(obj, VERIFICATION_CLAIM_KEYS, `AgentVerificationClaim[${index}]`);
  return {
    verificationClaimId: requireCompactId(obj.verificationClaimId, `AgentVerificationClaim[${index}].verificationClaimId`),
    requiredVerificationClaimId: requireCompactId(obj.requiredVerificationClaimId, `AgentVerificationClaim[${index}].requiredVerificationClaimId`),
    claimStatus: requireEnum<VerificationClaimStatus>(obj.claimStatus, VERIFICATION_CLAIM_STATUSES, `AgentVerificationClaim[${index}].claimStatus`),
    commandStatusPointerId: requireCompactId(obj.commandStatusPointerId, `AgentVerificationClaim[${index}].commandStatusPointerId`),
    notes: requireStringArray(obj.notes, `AgentVerificationClaim[${index}].notes`)
  };
}

export function validateAgentStructuredResult(data: unknown): AgentStructuredResult {
  const obj = requireObj(data, "AgentStructuredResult");
  rejectUnknown(obj, STRUCTURED_RESULT_KEYS, "AgentStructuredResult");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("AgentStructuredResult must not carry raw content");
  const changedPaths = Array.isArray(obj.changedPaths)
    ? obj.changedPaths.map((entry, index) => validateChangedPathClaim(entry, index))
    : undefined;
  if (!changedPaths) throw new Error("AgentStructuredResult.changedPaths must be an array");
  const evidenceReturns = Array.isArray(obj.evidenceReturns)
    ? obj.evidenceReturns.map((entry, index) => validateEvidenceReturn(entry, index))
    : undefined;
  if (!evidenceReturns) throw new Error("AgentStructuredResult.evidenceReturns must be an array");
  const verificationClaims = Array.isArray(obj.verificationClaims)
    ? obj.verificationClaims.map((entry, index) => validateVerificationClaim(entry, index))
    : undefined;
  if (!verificationClaims) throw new Error("AgentStructuredResult.verificationClaims must be an array");
  unique(changedPaths.map((item) => item.changedPathId), "AgentStructuredResult.changedPaths");
  unique(evidenceReturns.map((item) => item.evidenceReturnId), "AgentStructuredResult.evidenceReturns");
  unique(verificationClaims.map((item) => item.verificationClaimId), "AgentStructuredResult.verificationClaims");
  return {
    contract: requireContract(obj.contract, "AgentStructuredResult.contract"),
    version: requireVersion(obj.version, "AgentStructuredResult.version"),
    resultId: requireCompactId(obj.resultId, "AgentStructuredResult.resultId"),
    packetId: requireCompactId(obj.packetId, "AgentStructuredResult.packetId"),
    status: requireEnum<AgentResultIntakeStatus>(obj.status, AGENT_RESULT_INTAKE_STATUSES, "AgentStructuredResult.status"),
    summary: requireStr(obj.summary, "AgentStructuredResult.summary"),
    changedPaths,
    evidenceReturns,
    verificationClaims,
    blockedReasons: requireCompactIdArray(obj.blockedReasons, "AgentStructuredResult.blockedReasons"),
    repairRequests: requireCompactIdArray(obj.repairRequests, "AgentStructuredResult.repairRequests"),
    createdAt: requireIsoTimestamp(obj.createdAt, "AgentStructuredResult.createdAt"),
    ...requireRuntimeBoundary(obj, "AgentStructuredResult")
  };
}

function validateObservationInventory(data: unknown) {
  return data === null ? null : validateReadOnlyWorkspaceInventoryAdapterResult(data);
}

function validateObservationSelectedRead(data: unknown) {
  return data === null ? null : validateSelectedEvidenceReaderResultShape(data);
}

function validateIntakeShape(data: unknown, keys: ReadonlySet<string>, label: string): AgentResultIntakeInput {
  const obj = requireObj(data, label);
  rejectUnknown(obj, keys, label);
  const packet = validateAgentWorkPacket(obj.packet);
  const promptProjection = validateAgentPromptProjection(obj.promptProjection);
  const agentResult = validateAgentStructuredResult(obj.agentResult);
  if (promptProjection.packetId !== packet.packetId) throw new Error(`${label}.promptProjection.packetId must match packet.packetId`);
  if (promptProjection.projectionId !== packet.promptProjectionId) throw new Error(`${label}.promptProjection.projectionId must match packet.promptProjectionId`);
  const promptHash = createHash("sha256").update(promptProjection.promptText, "utf8").digest("hex");
  if (promptProjection.promptHashValue !== promptHash) throw new Error(`${label}.promptProjection prompt hash must match prompt text`);
  if (agentResult.packetId !== packet.packetId) throw new Error(`${label}.agentResult.packetId must match packet.packetId`);
  return {
    contract: requireContract(obj.contract, `${label}.contract`),
    version: requireVersion(obj.version, `${label}.version`),
    intakeId: requireCompactId(obj.intakeId, `${label}.intakeId`),
    packet,
    promptProjection,
    agentResult,
    postWorkInventoryResult: validateObservationInventory(obj.postWorkInventoryResult),
    postWorkSelectedReadResult: validateObservationSelectedRead(obj.postWorkSelectedReadResult),
    createdAt: requireIsoTimestamp(obj.createdAt, `${label}.createdAt`)
  };
}

export function validateAgentResultIntakeInput(data: unknown): AgentResultIntakeInput {
  return validateIntakeShape(data, INTAKE_INPUT_KEYS, "AgentResultIntakeInput");
}

export function validateAgentResultIntake(data: unknown): AgentResultIntake {
  return validateIntakeShape(data, INTAKE_KEYS, "AgentResultIntake");
}

export function validatePostWorkReconciliationResult(data: unknown): PostWorkReconciliationResult {
  const obj = requireObj(data, "PostWorkReconciliationResult");
  rejectUnknown(obj, RECONCILIATION_RESULT_KEYS, "PostWorkReconciliationResult");
  return {
    contract: requireContract(obj.contract, "PostWorkReconciliationResult.contract"),
    version: requireVersion(obj.version, "PostWorkReconciliationResult.version"),
    reconciliationId: requireCompactId(obj.reconciliationId, "PostWorkReconciliationResult.reconciliationId"),
    intakeId: requireCompactId(obj.intakeId, "PostWorkReconciliationResult.intakeId"),
    packetId: requireCompactId(obj.packetId, "PostWorkReconciliationResult.packetId"),
    agentResultId: requireCompactId(obj.agentResultId, "PostWorkReconciliationResult.agentResultId"),
    status: requireEnum<PostWorkReconciliationStatus>(obj.status, POST_WORK_RECONCILIATION_STATUSES, "PostWorkReconciliationResult.status"),
    agentClaimAcceptedAsMetadata: requireBoolean(obj.agentClaimAcceptedAsMetadata, "PostWorkReconciliationResult.agentClaimAcceptedAsMetadata"),
    observedEvidenceAvailable: requireBoolean(obj.observedEvidenceAvailable, "PostWorkReconciliationResult.observedEvidenceAvailable"),
    proofAdmissionReady: requireBoolean(obj.proofAdmissionReady, "PostWorkReconciliationResult.proofAdmissionReady"),
    missingObservationIds: requireCompactIdArray(obj.missingObservationIds, "PostWorkReconciliationResult.missingObservationIds"),
    unmatchedChangedPathIds: requireCompactIdArray(obj.unmatchedChangedPathIds, "PostWorkReconciliationResult.unmatchedChangedPathIds"),
    unmatchedEvidenceReturnIds: requireCompactIdArray(obj.unmatchedEvidenceReturnIds, "PostWorkReconciliationResult.unmatchedEvidenceReturnIds"),
    claimOnlyCommandIds: requireCompactIdArray(obj.claimOnlyCommandIds, "PostWorkReconciliationResult.claimOnlyCommandIds"),
    repairInstructionIds: requireCompactIdArray(obj.repairInstructionIds, "PostWorkReconciliationResult.repairInstructionIds"),
    blockedReasonIds: requireCompactIdArray(obj.blockedReasonIds, "PostWorkReconciliationResult.blockedReasonIds"),
    acceptedEvidenceReturnIds: requireCompactIdArray(obj.acceptedEvidenceReturnIds, "PostWorkReconciliationResult.acceptedEvidenceReturnIds"),
    acceptedChangedPathIds: requireCompactIdArray(obj.acceptedChangedPathIds, "PostWorkReconciliationResult.acceptedChangedPathIds"),
    createdAt: requireIsoTimestamp(obj.createdAt, "PostWorkReconciliationResult.createdAt"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "PostWorkReconciliationResult.proofBoundary"),
    ...requireRuntimeBoundary(obj, "PostWorkReconciliationResult")
  };
}

export function validatePostWorkReconciliationAudit(data: unknown): PostWorkReconciliationAudit {
  const obj = requireObj(data, "PostWorkReconciliationAudit");
  rejectUnknown(obj, AUDIT_KEYS, "PostWorkReconciliationAudit");
  const status = obj.status === "passed" || obj.status === "failed" ? obj.status as PostWorkReconciliationAuditStatus : undefined;
  if (!status) throw new Error("PostWorkReconciliationAudit.status must be passed or failed");
  return {
    auditVersion: requireVersion(obj.auditVersion, "PostWorkReconciliationAudit.auditVersion"),
    status,
    reconciliationId: requireCompactId(obj.reconciliationId, "PostWorkReconciliationAudit.reconciliationId"),
    intakeId: requireCompactId(obj.intakeId, "PostWorkReconciliationAudit.intakeId"),
    packetId: requireCompactId(obj.packetId, "PostWorkReconciliationAudit.packetId"),
    agentResultId: requireCompactId(obj.agentResultId, "PostWorkReconciliationAudit.agentResultId"),
    policyId: requireCompactId(obj.policyId, "PostWorkReconciliationAudit.policyId"),
    auditFailureIds: requireCompactIdArray(obj.auditFailureIds, "PostWorkReconciliationAudit.auditFailureIds"),
    repairInstructionIds: requireCompactIdArray(obj.repairInstructionIds, "PostWorkReconciliationAudit.repairInstructionIds"),
    blockedReasonIds: requireCompactIdArray(obj.blockedReasonIds, "PostWorkReconciliationAudit.blockedReasonIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "PostWorkReconciliationAudit.invalidBoundaryFlagIds"),
    notes: requireStringArray(obj.notes, "PostWorkReconciliationAudit.notes"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "PostWorkReconciliationAudit.proofBoundary"),
    ...requireRuntimeBoundary(obj, "PostWorkReconciliationAudit")
  };
}

export function findAgentResultIntakeRawContentCarrierIds(data: unknown): string[] {
  return scanRawContentCarriers(data);
}
