import { createHash } from "node:crypto";
import {
  AGENT_RESULT_STATUSES,
  AGENT_PACKET_STATUSES,
  AGENT_WORK_PACKET_CONTRACT_NAME,
  AUDIT_KEYS,
  COMPACT_IDENTIFIER,
  EXPECTED_AGENT_RESULT_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_VERSION,
  EXPECTED_RESULT_CONTRACT_KEYS,
  INPUT_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  PACKET_KEYS,
  POLICY_KEYS,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  PROJECTION_KEYS,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS,
  REQUIRED_AGENT_RESULT_FIELDS
} from "./constants.js";
import {
  validateRuntimeAdmissionEnvelope,
  type RuntimeAdmissionStatus
} from "../runtime-admission-envelope-contracts/index.js";
import type {
  AgentExpectedResultContract,
  AgentPromptProjection,
  AgentResultStatus,
  AgentWorkPacket,
  AgentWorkPacketAudit,
  AgentWorkPacketInput,
  AgentWorkPacketPolicy,
  AgentWorkPacketProofBoundary,
  AgentWorkPacketStatus,
  AgentWorkPacketRuntimeBoundary
} from "./types.js";

function requireObj(data: unknown, label: string): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error(`${label} must be an object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, label: string): void {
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

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireContract(value: unknown, label: string): typeof AGENT_WORK_PACKET_CONTRACT_NAME {
  if (value !== AGENT_WORK_PACKET_CONTRACT_NAME) throw new Error(`${label} must be ${AGENT_WORK_PACKET_CONTRACT_NAME}`);
  return value;
}

function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION) throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION}`);
  return value;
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

function requireExpectedResultContract(value: unknown, label: string): AgentExpectedResultContract {
  const obj = requireObj(value, label);
  rejectUnknown(obj, EXPECTED_RESULT_CONTRACT_KEYS, label);
  if (obj.contract !== EXPECTED_AGENT_RESULT_CONTRACT_NAME) throw new Error(`${label}.contract must be ${EXPECTED_AGENT_RESULT_CONTRACT_NAME}`);
  if (obj.version !== EXPECTED_AGENT_RESULT_CONTRACT_VERSION) throw new Error(`${label}.version must be ${EXPECTED_AGENT_RESULT_CONTRACT_VERSION}`);
  return { contract: EXPECTED_AGENT_RESULT_CONTRACT_NAME, version: EXPECTED_AGENT_RESULT_CONTRACT_VERSION };
}

function requireAllowedResultStatuses(value: unknown, label: string): AgentResultStatus[] {
  const statuses = requireStringArray(value, label);
  const allowed = new Set<string>(AGENT_RESULT_STATUSES);
  for (const status of statuses) {
    if (!allowed.has(status)) throw new Error(`${label} contains unsupported status ${status}`);
  }
  if (JSON.stringify(statuses) !== JSON.stringify([...AGENT_RESULT_STATUSES])) throw new Error(`${label} must match the required v0.96 statuses`);
  return statuses as AgentResultStatus[];
}

function requirePacketStatus(value: unknown, label: string): AgentWorkPacketStatus {
  if (!AGENT_PACKET_STATUSES.includes(value as AgentWorkPacketStatus)) throw new Error(`${label} must be a supported packet status`);
  return value as AgentWorkPacketStatus;
}

function requireAdmissionStatus(value: unknown, label: string): RuntimeAdmissionStatus {
  if (value !== "continue" && value !== "repair" && value !== "blocked" && value !== "failed") throw new Error(`${label} must be a runtime admission status`);
  return value;
}

function expectedPacketStatus(status: RuntimeAdmissionStatus): AgentWorkPacketStatus {
  if (status === "continue") return "ready_for_agent";
  if (status === "repair") return "repair_packet_ready";
  if (status === "blocked") return "blocked_packet";
  return "failed_packet";
}

export function agentWorkPacketProofBoundaryFlags(): AgentWorkPacketProofBoundary {
  return {
    proofEvidence: false,
    agentOutputIsProof: false,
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

export function agentWorkPacketRuntimeBoundaryFlags(): AgentWorkPacketRuntimeBoundary {
  return {
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function requireProofBoundary(value: unknown, label: string): AgentWorkPacketProofBoundary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, label);
  return {
    proofEvidence: requireFalse(obj.proofEvidence, `${label}.proofEvidence`),
    agentOutputIsProof: requireFalse(obj.agentOutputIsProof, `${label}.agentOutputIsProof`),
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

function requireRuntimeBoundary(obj: Record<string, unknown>, label: string): AgentWorkPacketRuntimeBoundary {
  return {
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${label}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${label}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, `${label}.noRuntimeProofBehavior`)
  };
}

function requireRequiredResultFields(value: unknown, label: string): string[] {
  const fields = unique(requireStringArray(value, label), label);
  if (JSON.stringify(fields) !== JSON.stringify([...REQUIRED_AGENT_RESULT_FIELDS])) throw new Error(`${label} must match the required v0.96 fields`);
  return fields;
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

export function validateAgentWorkPacketPolicy(data: unknown): AgentWorkPacketPolicy {
  const obj = requireObj(data, "AgentWorkPacketPolicy");
  rejectUnknown(obj, POLICY_KEYS, "AgentWorkPacketPolicy");
  return {
    contract: requireContract(obj.contract, "AgentWorkPacketPolicy.contract"),
    version: requireVersion(obj.version, "AgentWorkPacketPolicy.version"),
    policyId: requireCompactId(obj.policyId, "AgentWorkPacketPolicy.policyId"),
    deterministicJson: requireTrue(obj.deterministicJson, "AgentWorkPacketPolicy.deterministicJson"),
    requiresRuntimeAdmissionEnvelope: requireTrue(obj.requiresRuntimeAdmissionEnvelope, "AgentWorkPacketPolicy.requiresRuntimeAdmissionEnvelope"),
    jsonPacketIsTruth: requireTrue(obj.jsonPacketIsTruth, "AgentWorkPacketPolicy.jsonPacketIsTruth"),
    promptIsProjection: requireTrue(obj.promptIsProjection, "AgentWorkPacketPolicy.promptIsProjection"),
    expectedResultContract: requireExpectedResultContract(obj.expectedResultContract, "AgentWorkPacketPolicy.expectedResultContract"),
    requiredResultFields: requireRequiredResultFields(obj.requiredResultFields, "AgentWorkPacketPolicy.requiredResultFields"),
    allowedResultStatuses: requireAllowedResultStatuses(obj.allowedResultStatuses, "AgentWorkPacketPolicy.allowedResultStatuses"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "AgentWorkPacketPolicy.proofBoundary"),
    ...requireRuntimeBoundary(obj, "AgentWorkPacketPolicy")
  };
}

export function validateAgentWorkPacketInput(data: unknown): AgentWorkPacketInput {
  const obj = requireObj(data, "AgentWorkPacketInput");
  rejectUnknown(obj, INPUT_KEYS, "AgentWorkPacketInput");
  return {
    contract: requireContract(obj.contract, "AgentWorkPacketInput.contract"),
    version: requireVersion(obj.version, "AgentWorkPacketInput.version"),
    packetId: requireCompactId(obj.packetId, "AgentWorkPacketInput.packetId"),
    runtimeAdmissionEnvelope: validateRuntimeAdmissionEnvelope(obj.runtimeAdmissionEnvelope),
    taskSummary: requireStr(obj.taskSummary, "AgentWorkPacketInput.taskSummary"),
    allowedMutationPaths: unique(requireStringArray(obj.allowedMutationPaths, "AgentWorkPacketInput.allowedMutationPaths"), "AgentWorkPacketInput.allowedMutationPaths"),
    requiredEvidenceReturnIds: unique(requireStringArray(obj.requiredEvidenceReturnIds, "AgentWorkPacketInput.requiredEvidenceReturnIds"), "AgentWorkPacketInput.requiredEvidenceReturnIds"),
    requiredVerificationClaims: unique(requireStringArray(obj.requiredVerificationClaims, "AgentWorkPacketInput.requiredVerificationClaims"), "AgentWorkPacketInput.requiredVerificationClaims"),
    createdAt: requireIsoTimestamp(obj.createdAt, "AgentWorkPacketInput.createdAt")
  };
}

export function validateAgentWorkPacket(data: unknown): AgentWorkPacket {
  const obj = requireObj(data, "AgentWorkPacket");
  rejectUnknown(obj, PACKET_KEYS, "AgentWorkPacket");
  const admissionStatus = requireAdmissionStatus(obj.admissionStatus, "AgentWorkPacket.admissionStatus");
  const packetStatus = requirePacketStatus(obj.packetStatus, "AgentWorkPacket.packetStatus");
  if (packetStatus !== expectedPacketStatus(admissionStatus)) throw new Error("AgentWorkPacket.packetStatus must match admissionStatus");
  return {
    contract: requireContract(obj.contract, "AgentWorkPacket.contract"),
    version: requireVersion(obj.version, "AgentWorkPacket.version"),
    packetId: requireCompactId(obj.packetId, "AgentWorkPacket.packetId"),
    sourceEnvelopeId: requireCompactId(obj.sourceEnvelopeId, "AgentWorkPacket.sourceEnvelopeId"),
    sourceCommandRunId: requireCompactId(obj.sourceCommandRunId, "AgentWorkPacket.sourceCommandRunId"),
    admissionStatus,
    nextAction: requireStr(obj.nextAction, "AgentWorkPacket.nextAction") as AgentWorkPacket["nextAction"],
    packetStatus,
    taskSummary: requireStr(obj.taskSummary, "AgentWorkPacket.taskSummary"),
    allowedScope: unique(requireStringArray(obj.allowedScope, "AgentWorkPacket.allowedScope"), "AgentWorkPacket.allowedScope"),
    forbiddenScope: unique(requireStringArray(obj.forbiddenScope, "AgentWorkPacket.forbiddenScope"), "AgentWorkPacket.forbiddenScope"),
    repairInstructions: requireStringArray(obj.repairInstructions, "AgentWorkPacket.repairInstructions"),
    expectedResultContract: requireExpectedResultContract(obj.expectedResultContract, "AgentWorkPacket.expectedResultContract"),
    requiredResultFields: requireRequiredResultFields(obj.requiredResultFields, "AgentWorkPacket.requiredResultFields"),
    allowedResultStatuses: requireAllowedResultStatuses(obj.allowedResultStatuses, "AgentWorkPacket.allowedResultStatuses"),
    requiredEvidenceReturnIds: unique(requireStringArray(obj.requiredEvidenceReturnIds, "AgentWorkPacket.requiredEvidenceReturnIds"), "AgentWorkPacket.requiredEvidenceReturnIds"),
    allowedMutationPaths: unique(requireStringArray(obj.allowedMutationPaths, "AgentWorkPacket.allowedMutationPaths"), "AgentWorkPacket.allowedMutationPaths"),
    requiredVerificationClaims: unique(requireStringArray(obj.requiredVerificationClaims, "AgentWorkPacket.requiredVerificationClaims"), "AgentWorkPacket.requiredVerificationClaims"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "AgentWorkPacket.proofBoundary"),
    promptProjectionId: requireCompactId(obj.promptProjectionId, "AgentWorkPacket.promptProjectionId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "AgentWorkPacket.createdAt"),
    ...requireRuntimeBoundary(obj, "AgentWorkPacket")
  };
}

export function validateAgentPromptProjection(data: unknown): AgentPromptProjection {
  const obj = requireObj(data, "AgentPromptProjection");
  rejectUnknown(obj, PROJECTION_KEYS, "AgentPromptProjection");
  const promptHashValue = requireStr(obj.promptHashValue, "AgentPromptProjection.promptHashValue");
  if (!/^[a-f0-9]{64}$/.test(promptHashValue)) throw new Error("AgentPromptProjection.promptHashValue must be a sha256 hex digest");
  if (obj.promptHashStrategy !== "sha256") throw new Error("AgentPromptProjection.promptHashStrategy must be sha256");
  const promptText = requireStr(obj.promptText, "AgentPromptProjection.promptText");
  const expectedPromptHashValue = createHash("sha256").update(promptText, "utf8").digest("hex");
  if (promptHashValue !== expectedPromptHashValue) throw new Error("AgentPromptProjection.promptHashValue must match promptText");
  return {
    contract: requireContract(obj.contract, "AgentPromptProjection.contract"),
    version: requireVersion(obj.version, "AgentPromptProjection.version"),
    projectionId: requireCompactId(obj.projectionId, "AgentPromptProjection.projectionId"),
    packetId: requireCompactId(obj.packetId, "AgentPromptProjection.packetId"),
    promptText,
    promptHashStrategy: "sha256",
    promptHashValue,
    promptDerivedFromPacket: requireTrue(obj.promptDerivedFromPacket, "AgentPromptProjection.promptDerivedFromPacket"),
    noExtraTaskSemantics: requireTrue(obj.noExtraTaskSemantics, "AgentPromptProjection.noExtraTaskSemantics"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "AgentPromptProjection.proofBoundary"),
    createdAt: requireIsoTimestamp(obj.createdAt, "AgentPromptProjection.createdAt")
  };
}

export function validateAgentWorkPacketAudit(data: unknown): AgentWorkPacketAudit {
  const obj = requireObj(data, "AgentWorkPacketAudit");
  rejectUnknown(obj, AUDIT_KEYS, "AgentWorkPacketAudit");
  const status = obj.status === "passed" || obj.status === "failed" ? obj.status : undefined;
  if (!status) throw new Error("AgentWorkPacketAudit.status must be passed or failed");
  return {
    auditVersion: requireVersion(obj.auditVersion, "AgentWorkPacketAudit.auditVersion"),
    status,
    packetId: requireCompactId(obj.packetId, "AgentWorkPacketAudit.packetId"),
    projectionId: requireCompactId(obj.projectionId, "AgentWorkPacketAudit.projectionId"),
    policyId: requireCompactId(obj.policyId, "AgentWorkPacketAudit.policyId"),
    invalidBoundaryFlagIds: requireStringArray(obj.invalidBoundaryFlagIds, "AgentWorkPacketAudit.invalidBoundaryFlagIds"),
    auditFailureIds: requireStringArray(obj.auditFailureIds, "AgentWorkPacketAudit.auditFailureIds"),
    rawContentCarrierIds: requireStringArray(obj.rawContentCarrierIds, "AgentWorkPacketAudit.rawContentCarrierIds"),
    notes: requireStringArray(obj.notes, "AgentWorkPacketAudit.notes"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "AgentWorkPacketAudit.proofBoundary"),
    ...requireRuntimeBoundary(obj, "AgentWorkPacketAudit")
  };
}

export function findAgentWorkPacketRawContentCarrierIds(data: unknown): string[] {
  return scanRawContentCarriers(data);
}
