import {
  validateAgentResultIntake,
  validatePostWorkReconciliationResult
} from "../agent-result-intake-contracts/index.js";
import {
  validateProofOwnedEvidenceBindingCandidateResult,
  validateSelectedEvidenceReaderResultShape
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  validateProofOwnedBindingApprovalGateResult
} from "../proof-owned-binding-approval-gate-contracts/index.js";
import {
  validateShadowLedgerBindingResult
} from "../shadow-ledger-binding-integration-contracts/index.js";
import {
  ADMISSIBLE_AUTHORITIES,
  ADMISSIBLE_SHADOW_LEDGER_STATUSES,
  ADMISSION_SET_KEYS,
  ADMITTED_POINTER_KEYS,
  AUDIT_KEYS,
  COMPACT_IDENTIFIER,
  INPUT_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  POLICY_KEYS,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  PROOF_BOUNDARY_KEYS,
  PROOF_OWNED_EVIDENCE_ADMISSION_AUDIT_STATUSES,
  PROOF_OWNED_EVIDENCE_ADMISSION_DECISIONS,
  RAW_CONTENT_CARRIER_KEYS,
  REJECTED_ADMISSION_REASON_CODES,
  REJECTED_ITEM_KEYS,
  RUN_INPUTS_PROJECTION_KEYS
} from "./constants.js";
import type {
  AdmittedEvidencePointer,
  ProofOwnedEvidenceAdmissionAudit,
  ProofOwnedEvidenceAdmissionAuditStatus,
  ProofOwnedEvidenceAdmissionDecision,
  ProofOwnedEvidenceAdmissionInput,
  ProofOwnedEvidenceAdmissionPolicy,
  ProofOwnedEvidenceAdmissionProofBoundary,
  ProofOwnedEvidenceAdmissionRuntimeBoundary,
  ProofOwnedEvidenceAdmissionSet,
  RejectedEvidenceAdmissionItem,
  RejectedEvidenceAdmissionReasonCode,
  RunInputsProjectionMetadata
} from "./types.js";
import type {
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateHashStrategy
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import type { ShadowLedgerBindingResultStatus } from "../shadow-ledger-binding-integration-contracts/index.js";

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

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`${label} must be a non-negative integer`);
  return value as number;
}

function requireContract(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME {
  if (value !== PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME}`);
  }
  return PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  const text = requireStr(value, label);
  if (!allowed.includes(text as T)) throw new Error(`${label} must be a supported value`);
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

function requireRuntimeBoundary(obj: Record<string, unknown>, label: string): ProofOwnedEvidenceAdmissionRuntimeBoundary {
  return {
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${label}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${label}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, `${label}.noRuntimeProofBehavior`)
  };
}

function requireProofBoundary(value: unknown, label: string): ProofOwnedEvidenceAdmissionProofBoundary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, label);
  return {
    proofEvidence: requireFalse(obj.proofEvidence, `${label}.proofEvidence`),
    agentOutputIsProof: requireFalse(obj.agentOutputIsProof, `${label}.agentOutputIsProof`),
    observedMetadataIsProof: requireFalse(obj.observedMetadataIsProof, `${label}.observedMetadataIsProof`),
    admissionSetIsProof: requireFalse(obj.admissionSetIsProof, `${label}.admissionSetIsProof`),
    canBindToProof: requireFalse(obj.canBindToProof, `${label}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${label}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${label}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${label}.finalProofBinding`),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, `${label}.finalizationAllowed`),
    canMutateRunInputs: requireFalse(obj.canMutateRunInputs, `${label}.canMutateRunInputs`),
    canRunProofReevaluation: requireFalse(obj.canRunProofReevaluation, `${label}.canRunProofReevaluation`),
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

function requireRunInputsProjection(value: unknown, label: string): RunInputsProjectionMetadata {
  const obj = requireObj(value, label);
  rejectUnknown(obj, RUN_INPUTS_PROJECTION_KEYS, label);
  if (obj.projectionKind !== "metadata_only") throw new Error(`${label}.projectionKind must be metadata_only`);
  return {
    projectionKind: "metadata_only",
    mayConvertLater: requireTrue(obj.mayConvertLater, `${label}.mayConvertLater`),
    mutatesRunInputs: requireFalse(obj.mutatesRunInputs, `${label}.mutatesRunInputs`),
    writesVerdict: requireFalse(obj.writesVerdict, `${label}.writesVerdict`),
    writesLedger: requireFalse(obj.writesLedger, `${label}.writesLedger`),
    closesObligations: requireFalse(obj.closesObligations, `${label}.closesObligations`),
    runsProofReevaluation: requireFalse(obj.runsProofReevaluation, `${label}.runsProofReevaluation`)
  };
}

function requireAuthorities(value: unknown, label: string): ProofOwnedEvidenceBindingCandidateAuthority[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  const authorities = value.map((item, index) => requireEnum(item, ADMISSIBLE_AUTHORITIES, `${label}[${index}]`));
  return unique(authorities, label) as ProofOwnedEvidenceBindingCandidateAuthority[];
}

function requireShadowLedgerStatuses(value: unknown, label: string): ShadowLedgerBindingResultStatus[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  const statuses = value.map((item, index) => requireEnum(item, ADMISSIBLE_SHADOW_LEDGER_STATUSES, `${label}[${index}]`));
  return unique(statuses, label) as ShadowLedgerBindingResultStatus[];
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

export function proofOwnedEvidenceAdmissionBoundaryFlags(): ProofOwnedEvidenceAdmissionProofBoundary {
  return {
    proofEvidence: false,
    agentOutputIsProof: false,
    observedMetadataIsProof: false,
    admissionSetIsProof: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    canMutateRunInputs: false,
    canRunProofReevaluation: false,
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

export function proofOwnedEvidenceAdmissionRuntimeBoundaryFlags(): ProofOwnedEvidenceAdmissionRuntimeBoundary {
  return {
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function validateProofOwnedEvidenceAdmissionPolicy(data: unknown): ProofOwnedEvidenceAdmissionPolicy {
  const obj = requireObj(data, "ProofOwnedEvidenceAdmissionPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedEvidenceAdmissionPolicy");
  return {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceAdmissionPolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceAdmissionPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceAdmissionPolicy.policyId"),
    requiresAcceptedReconciliation: requireTrue(obj.requiresAcceptedReconciliation, "ProofOwnedEvidenceAdmissionPolicy.requiresAcceptedReconciliation"),
    requiresProofAdmissionReady: requireTrue(obj.requiresProofAdmissionReady, "ProofOwnedEvidenceAdmissionPolicy.requiresProofAdmissionReady"),
    requiresPassedSelectedReadResult: requireTrue(obj.requiresPassedSelectedReadResult, "ProofOwnedEvidenceAdmissionPolicy.requiresPassedSelectedReadResult"),
    requiresAcceptedSelectedReadItem: requireTrue(obj.requiresAcceptedSelectedReadItem, "ProofOwnedEvidenceAdmissionPolicy.requiresAcceptedSelectedReadItem"),
    requiresHashMetadata: requireTrue(obj.requiresHashMetadata, "ProofOwnedEvidenceAdmissionPolicy.requiresHashMetadata"),
    allowedAuthorities: requireAuthorities(obj.allowedAuthorities, "ProofOwnedEvidenceAdmissionPolicy.allowedAuthorities"),
    requiresAcceptedSourceEvidenceReturn: requireTrue(obj.requiresAcceptedSourceEvidenceReturn, "ProofOwnedEvidenceAdmissionPolicy.requiresAcceptedSourceEvidenceReturn"),
    requiresReadyCandidate: requireTrue(obj.requiresReadyCandidate, "ProofOwnedEvidenceAdmissionPolicy.requiresReadyCandidate"),
    requiresApprovedShadowBindingGate: requireTrue(obj.requiresApprovedShadowBindingGate, "ProofOwnedEvidenceAdmissionPolicy.requiresApprovedShadowBindingGate"),
    allowedShadowLedgerPreviewStatuses: requireShadowLedgerStatuses(obj.allowedShadowLedgerPreviewStatuses, "ProofOwnedEvidenceAdmissionPolicy.allowedShadowLedgerPreviewStatuses"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ProofOwnedEvidenceAdmissionPolicy.proofBoundary"),
    ...requireRuntimeBoundary(obj, "ProofOwnedEvidenceAdmissionPolicy")
  };
}

export function validateProofOwnedEvidenceAdmissionInput(data: unknown): ProofOwnedEvidenceAdmissionInput {
  const obj = requireObj(data, "ProofOwnedEvidenceAdmissionInput");
  rejectUnknown(obj, INPUT_KEYS, "ProofOwnedEvidenceAdmissionInput");
  return {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceAdmissionInput.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceAdmissionInput.version"),
    inputId: requireCompactId(obj.inputId, "ProofOwnedEvidenceAdmissionInput.inputId"),
    policy: validateProofOwnedEvidenceAdmissionPolicy(obj.policy),
    reconciliation: validatePostWorkReconciliationResult(obj.reconciliation),
    intake: validateAgentResultIntake(obj.intake),
    postWorkSelectedReadResult: obj.postWorkSelectedReadResult === null ? null : validateSelectedEvidenceReaderResultShape(obj.postWorkSelectedReadResult),
    candidateResult: validateProofOwnedEvidenceBindingCandidateResult(obj.candidateResult),
    approvalGateResult: validateProofOwnedBindingApprovalGateResult(obj.approvalGateResult),
    shadowLedgerPreviewResult: validateShadowLedgerBindingResult(obj.shadowLedgerPreviewResult),
    admissionSetId: requireCompactId(obj.admissionSetId, "ProofOwnedEvidenceAdmissionInput.admissionSetId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ProofOwnedEvidenceAdmissionInput.createdAt")
  };
}

export function validateAdmittedEvidencePointer(data: unknown): AdmittedEvidencePointer {
  const obj = requireObj(data, "AdmittedEvidencePointer");
  rejectUnknown(obj, ADMITTED_POINTER_KEYS, "AdmittedEvidencePointer");
  if (obj.admissionReason !== "accepted_observed_selected_read") throw new Error("AdmittedEvidencePointer.admissionReason must be accepted_observed_selected_read");
  const hashStrategy = requireStr(obj.hashStrategy, "AdmittedEvidencePointer.hashStrategy") as ProofOwnedEvidenceBindingCandidateHashStrategy;
  if (hashStrategy === "none") throw new Error("AdmittedEvidencePointer.hashStrategy must not be none");
  return {
    admittedEvidencePointerId: requireCompactId(obj.admittedEvidencePointerId, "AdmittedEvidencePointer.admittedEvidencePointerId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "AdmittedEvidencePointer.targetEvidenceId"),
    sourceSelectedReadItemId: requireCompactId(obj.sourceSelectedReadItemId, "AdmittedEvidencePointer.sourceSelectedReadItemId"),
    sourceEvidenceReturnId: requireCompactId(obj.sourceEvidenceReturnId, "AdmittedEvidencePointer.sourceEvidenceReturnId"),
    normalizedPath: requireSafePath(obj.normalizedPath, "AdmittedEvidencePointer.normalizedPath"),
    authority: requireEnum(obj.authority, ADMISSIBLE_AUTHORITIES, "AdmittedEvidencePointer.authority"),
    byteSize: requireNonNegativeInteger(obj.byteSize, "AdmittedEvidencePointer.byteSize"),
    hashStrategy,
    hashValue: requireStr(obj.hashValue, "AdmittedEvidencePointer.hashValue"),
    admissionReason: "accepted_observed_selected_read",
    runInputsProjection: requireRunInputsProjection(obj.runInputsProjection, "AdmittedEvidencePointer.runInputsProjection")
  };
}

export function validateRejectedEvidenceAdmissionItem(data: unknown): RejectedEvidenceAdmissionItem {
  const obj = requireObj(data, "RejectedEvidenceAdmissionItem");
  rejectUnknown(obj, REJECTED_ITEM_KEYS, "RejectedEvidenceAdmissionItem");
  return {
    rejectedAdmissionItemId: requireCompactId(obj.rejectedAdmissionItemId, "RejectedEvidenceAdmissionItem.rejectedAdmissionItemId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "RejectedEvidenceAdmissionItem.targetEvidenceId"),
    sourceSelectedReadItemId: requireCompactId(obj.sourceSelectedReadItemId, "RejectedEvidenceAdmissionItem.sourceSelectedReadItemId"),
    sourceEvidenceReturnId: requireCompactId(obj.sourceEvidenceReturnId, "RejectedEvidenceAdmissionItem.sourceEvidenceReturnId"),
    reasonCode: requireEnum(obj.reasonCode, REJECTED_ADMISSION_REASON_CODES, "RejectedEvidenceAdmissionItem.reasonCode") as RejectedEvidenceAdmissionReasonCode
  };
}

export function validateProofOwnedEvidenceAdmissionSet(data: unknown): ProofOwnedEvidenceAdmissionSet {
  const obj = requireObj(data, "ProofOwnedEvidenceAdmissionSet");
  rejectUnknown(obj, ADMISSION_SET_KEYS, "ProofOwnedEvidenceAdmissionSet");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("ProofOwnedEvidenceAdmissionSet must not carry raw content");
  const admittedEvidencePointers = Array.isArray(obj.admittedEvidencePointers)
    ? obj.admittedEvidencePointers.map(validateAdmittedEvidencePointer)
    : undefined;
  if (!admittedEvidencePointers) throw new Error("ProofOwnedEvidenceAdmissionSet.admittedEvidencePointers must be an array");
  const rejectedAdmissionItems = Array.isArray(obj.rejectedAdmissionItems)
    ? obj.rejectedAdmissionItems.map(validateRejectedEvidenceAdmissionItem)
    : undefined;
  if (!rejectedAdmissionItems) throw new Error("ProofOwnedEvidenceAdmissionSet.rejectedAdmissionItems must be an array");
  unique(admittedEvidencePointers.map((item) => item.admittedEvidencePointerId), "ProofOwnedEvidenceAdmissionSet.admittedEvidencePointers");
  unique(rejectedAdmissionItems.map((item) => item.rejectedAdmissionItemId), "ProofOwnedEvidenceAdmissionSet.rejectedAdmissionItems");
  const source = requireObj(obj.admissionReadySource, "ProofOwnedEvidenceAdmissionSet.admissionReadySource");
  return {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceAdmissionSet.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceAdmissionSet.version"),
    admissionSetId: requireCompactId(obj.admissionSetId, "ProofOwnedEvidenceAdmissionSet.admissionSetId"),
    reconciliationId: requireCompactId(obj.reconciliationId, "ProofOwnedEvidenceAdmissionSet.reconciliationId"),
    intakeId: requireCompactId(obj.intakeId, "ProofOwnedEvidenceAdmissionSet.intakeId"),
    packetId: requireCompactId(obj.packetId, "ProofOwnedEvidenceAdmissionSet.packetId"),
    agentResultId: requireCompactId(obj.agentResultId, "ProofOwnedEvidenceAdmissionSet.agentResultId"),
    admissionDecision: requireEnum<ProofOwnedEvidenceAdmissionDecision>(obj.admissionDecision, PROOF_OWNED_EVIDENCE_ADMISSION_DECISIONS, "ProofOwnedEvidenceAdmissionSet.admissionDecision"),
    admittedEvidencePointers,
    rejectedAdmissionItems,
    admissionReadySource: {
      reconciliationId: requireCompactId(source.reconciliationId, "ProofOwnedEvidenceAdmissionSet.admissionReadySource.reconciliationId"),
      proofAdmissionReady: typeof source.proofAdmissionReady === "boolean" ? source.proofAdmissionReady : (() => { throw new Error("ProofOwnedEvidenceAdmissionSet.admissionReadySource.proofAdmissionReady must be boolean"); })(),
      postWorkSelectedReadResultId: source.postWorkSelectedReadResultId === null ? null : requireCompactId(source.postWorkSelectedReadResultId, "ProofOwnedEvidenceAdmissionSet.admissionReadySource.postWorkSelectedReadResultId"),
      candidateResultId: requireCompactId(source.candidateResultId, "ProofOwnedEvidenceAdmissionSet.admissionReadySource.candidateResultId"),
      approvalGateResultId: requireCompactId(source.approvalGateResultId, "ProofOwnedEvidenceAdmissionSet.admissionReadySource.approvalGateResultId"),
      shadowLedgerPreviewResultId: requireCompactId(source.shadowLedgerPreviewResultId, "ProofOwnedEvidenceAdmissionSet.admissionReadySource.shadowLedgerPreviewResultId")
    },
    createdAt: requireIsoTimestamp(obj.createdAt, "ProofOwnedEvidenceAdmissionSet.createdAt"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ProofOwnedEvidenceAdmissionSet.proofBoundary"),
    ...requireRuntimeBoundary(obj, "ProofOwnedEvidenceAdmissionSet")
  };
}

export function validateProofOwnedEvidenceAdmissionAudit(data: unknown): ProofOwnedEvidenceAdmissionAudit {
  const obj = requireObj(data, "ProofOwnedEvidenceAdmissionAudit");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedEvidenceAdmissionAudit");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedEvidenceAdmissionAudit.auditVersion"),
    status: requireEnum<ProofOwnedEvidenceAdmissionAuditStatus>(obj.status, PROOF_OWNED_EVIDENCE_ADMISSION_AUDIT_STATUSES, "ProofOwnedEvidenceAdmissionAudit.status"),
    admissionSetId: requireCompactId(obj.admissionSetId, "ProofOwnedEvidenceAdmissionAudit.admissionSetId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceAdmissionAudit.policyId"),
    reconciliationId: requireCompactId(obj.reconciliationId, "ProofOwnedEvidenceAdmissionAudit.reconciliationId"),
    intakeId: requireCompactId(obj.intakeId, "ProofOwnedEvidenceAdmissionAudit.intakeId"),
    admittedEvidencePointerIds: requireCompactIdArray(obj.admittedEvidencePointerIds, "ProofOwnedEvidenceAdmissionAudit.admittedEvidencePointerIds"),
    rejectedAdmissionItemIds: requireCompactIdArray(obj.rejectedAdmissionItemIds, "ProofOwnedEvidenceAdmissionAudit.rejectedAdmissionItemIds"),
    invalidBoundaryFlagIds: unique(requireStringArray(obj.invalidBoundaryFlagIds, "ProofOwnedEvidenceAdmissionAudit.invalidBoundaryFlagIds"), "ProofOwnedEvidenceAdmissionAudit.invalidBoundaryFlagIds"),
    bucketMismatchIds: unique(requireStringArray(obj.bucketMismatchIds, "ProofOwnedEvidenceAdmissionAudit.bucketMismatchIds"), "ProofOwnedEvidenceAdmissionAudit.bucketMismatchIds"),
    rawContentCarrierIds: requireStringArray(obj.rawContentCarrierIds, "ProofOwnedEvidenceAdmissionAudit.rawContentCarrierIds"),
    notes: requireStringArray(obj.notes, "ProofOwnedEvidenceAdmissionAudit.notes"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ProofOwnedEvidenceAdmissionAudit.proofBoundary"),
    ...requireRuntimeBoundary(obj, "ProofOwnedEvidenceAdmissionAudit")
  };
}

export function findProofOwnedEvidenceAdmissionRawContentCarrierIds(data: unknown): string[] {
  return scanRawContentCarriers(data);
}
