import {
  type ContinuousIntegrationStatusReadinessResult,
  validateContinuousIntegrationStatusReadinessResult
} from "../continuous-integration-status-pointer-policy-contracts/index.js";
import {
  type DeterministicDiffReadinessResult,
  validateDeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";
import {
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffResult,
  validateProofOwnedEvidencePointerHandoffResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem,
  validateReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  type VerificationCommandReadinessResult,
  validateVerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";
import {
  COMPACT_IDENTIFIER,
  DESCRIPTOR_KEYS,
  POLICY_KEYS,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  AUDIT_KEYS,
  FORBIDDEN_SENTINELS,
  ISO_TIMESTAMP_WITH_TZ,
  RAW_CONTENT_CARRIER_KEYS,
  READY_AUTHORITIES,
  RESULT_KEYS,
  SELECTED_ITEM_KEYS,
  SELECTED_RESULT_KEYS,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  VALID_AUDIT_STATUSES,
  VALID_AUTHORITIES,
  VALID_BLOCKED_REASONS,
  VALID_CANDIDATE_STATUSES,
  VALID_EVIDENCE_KINDS,
  VALID_HASH_STRATEGIES,
  VALID_POINTER_KINDS,
  VALID_RESULT_STATUSES,
  VALID_SELECTED_DENIED_REASONS,
  VALID_SELECTED_ITEM_KINDS,
  VALID_SELECTED_READ_STATUSES,
  VALID_SELECTED_RESULT_STATUSES
} from "./constants.js";
import type {
  ProofOwnedEvidenceBindingCandidateAuditResult,
  ProofOwnedEvidenceBindingCandidateAuditStatus,
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateBlockedReason,
  ProofOwnedEvidenceBindingCandidateDescriptor,
  ProofOwnedEvidenceBindingCandidateEvidenceKind,
  ProofOwnedEvidenceBindingCandidateHashStrategy,
  ProofOwnedEvidenceBindingCandidatePointerKind,
  ProofOwnedEvidenceBindingCandidatePolicy,
  ProofOwnedEvidenceBindingCandidateResult,
  ProofOwnedEvidenceBindingCandidateResultStatus,
  ProofOwnedEvidenceBindingCandidateStatus,
  SelectedEvidenceDeniedReason,
  SelectedEvidenceItemKind,
  SelectedEvidenceReaderItemShape,
  SelectedEvidenceReaderResultShape,
  SelectedEvidenceReadStatus
} from "./types.js";



export function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${label} must be object`);
  return value as Record<string, unknown>;
}

export function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be string`);
  return value;
}

export function requireCompactId(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${label} must be compact id`);
  return text;
}

export function requireCompactIdArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${label}[${index}]`));
}

export function requireContract(value: unknown, label: string): typeof PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME {
  if (value !== PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME) throw new Error(`${label} must be ${PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME}`);
  return value;
}

export function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION}`);
  }
  return value;
}

function requireSelectedContract(value: unknown, label: string): typeof SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME {
  if (value !== SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME) throw new Error(`${label} must be ${SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME}`);
  return value;
}

function requireSelectedVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION}`);
  }
  return value;
}

export function requireEnum<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  if (typeof value !== "string" || !allowed.has(value as T)) throw new Error(`${label} must be valid enum`);
  return value as T;
}

export function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

export function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be boolean`);
  return value;
}

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`${label} must be non-negative integer`);
  return value as number;
}

function requireIsoTimestamp(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${label} must be ISO timestamp`);
  return text;
}

function requireSafeNotes(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => {
    const note = requireStr(entry, `${label}[${index}]`);
    rejectSentinels(note, `${label}[${index}]`);
    if (messageClaimsForbiddenState(note)) throw new Error(`${label}[${index}] claims forbidden proof state`);
    return note;
  });
}

export function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label}.${key} is not allowed`);
  }
}

export function rejectDuplicateIds(ids: string[], label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${label} contains duplicate id ${id}`);
    seen.add(id);
  }
}

export function duplicateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

export function uniqueInOrder(ids: string[]): string[] {
  return [...new Set(ids)];
}

export function bucketMatches(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((entry) => rightSet.has(entry));
}

function rejectRawContentCarrierFields(value: unknown, label: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${label}[${index}]`));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${label}.${key} must not carry raw content`);
    rejectRawContentCarrierFields(nested, `${label}.${key}`);
  }
}

function rejectSentinels(value: unknown, label: string): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) throw new Error(`${label} contains raw sentinel`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${label}[${index}]`));
    return;
  }
  if (typeof value === "object" && value !== null) {
    Object.entries(value).forEach(([key, nested]) => rejectSentinels(nested, `${label}.${key}`));
  }
}

function messageClaimsForbiddenState(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("metadata is proof evidence") ||
    normalized.includes("hash is proof evidence") ||
    normalized.includes("obligations are closed") ||
    normalized.includes("ledger has been written") ||
    normalized.includes("completion is finalized")
  );
}

export function scanUnsafeClaims(values: unknown[], prefix: string): string[] {
  const unsafe: string[] = [];
  const visit = (value: unknown, label: string): void => {
    if (typeof value === "string") {
      if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel)) || messageClaimsForbiddenState(value)) unsafe.push(label);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, `${label}_${index}`));
      return;
    }
    if (typeof value === "object" && value !== null) {
      Object.entries(value).forEach(([key, nested]) => visit(nested, `${label}_${safeCompactId(key)}`));
    }
  };
  values.forEach((value, index) => visit(value, `${prefix}_${index}`));
  return uniqueInOrder(unsafe);
}

export function safeCompactId(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 96) || "unknown";
}

export function assertCompactEnvelope(value: unknown, label: string): void {
  rejectRawContentCarrierFields(value, label);
  rejectSentinels(value, label);
}

export function metadataFlagsUnchanged(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return obj.currentBehaviorUnchanged === true && obj.proofSurfaceBehaviorUnchanged === true && obj.noRuntimeProofBehavior === true;
}

function requireAllowedAuthorities(value: unknown, label: string): ProofOwnedEvidenceBindingCandidateAuthority[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${label} must be non-empty array`);
  const authorities = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(entry, VALID_AUTHORITIES, `${label}[${index}]`));
  if (authorities.some((entry) => !READY_AUTHORITIES.has(entry))) throw new Error(`${label} may only include A0 or A1`);
  rejectDuplicateIds(authorities, label);
  return authorities;
}

function requireAllowedEvidenceKinds(value: unknown, label: string): ProofOwnedEvidenceBindingCandidateEvidenceKind[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${label} must be non-empty array`);
  const kinds = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(entry, VALID_EVIDENCE_KINDS, `${label}[${index}]`));
  rejectDuplicateIds(kinds, label);
  return kinds;
}

function validateDescriptorLogic(descriptor: ProofOwnedEvidenceBindingCandidateDescriptor): void {
  if (descriptor.candidateStatus === "ready_for_binding_review") {
    if (descriptor.blockedReason !== "none") throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready candidate must use none blockedReason");
    if (!READY_AUTHORITIES.has(descriptor.expectedAuthority)) throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready authority must be A0 or A1");
    if (descriptor.selectedReadHashStrategy === "none" || descriptor.selectedReadHashValue === "") {
      throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready candidate requires selected read hash metadata");
    }
  } else if (descriptor.blockedReason === "none") {
    throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor non-ready candidate requires blockedReason");
  }
}

export function validateProofOwnedEvidenceBindingCandidatePolicy(data: unknown): ProofOwnedEvidenceBindingCandidatePolicy {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidatePolicy");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidatePolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedEvidenceBindingCandidatePolicy");
  const policy: ProofOwnedEvidenceBindingCandidatePolicy = {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceBindingCandidatePolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceBindingCandidatePolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidatePolicy.policyId"),
    allowedAuthorities: requireAllowedAuthorities(obj.allowedAuthorities, "ProofOwnedEvidenceBindingCandidatePolicy.allowedAuthorities"),
    allowedEvidenceKinds: requireAllowedEvidenceKinds(obj.allowedEvidenceKinds, "ProofOwnedEvidenceBindingCandidatePolicy.allowedEvidenceKinds"),
    requireAcceptedSelectedRead: requireTrue(obj.requireAcceptedSelectedRead, "ProofOwnedEvidenceBindingCandidatePolicy.requireAcceptedSelectedRead"),
    requireHashMetadata: requireTrue(obj.requireHashMetadata, "ProofOwnedEvidenceBindingCandidatePolicy.requireHashMetadata"),
    requireSourceInventoryMatch: requireTrue(obj.requireSourceInventoryMatch, "ProofOwnedEvidenceBindingCandidatePolicy.requireSourceInventoryMatch"),
    requireTargetEvidenceMatch: requireTrue(obj.requireTargetEvidenceMatch, "ProofOwnedEvidenceBindingCandidatePolicy.requireTargetEvidenceMatch"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidatePolicy.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidatePolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidatePolicy.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidatePolicy.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidatePolicy.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidatePolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidatePolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidatePolicy.noRuntimeProofBehavior")
  };
  return policy;
}

export function validateProofOwnedEvidenceBindingCandidateDescriptor(data: unknown): ProofOwnedEvidenceBindingCandidateDescriptor {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateDescriptor");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateDescriptor");
  rejectUnknown(obj, DESCRIPTOR_KEYS, "ProofOwnedEvidenceBindingCandidateDescriptor");
  const descriptor: ProofOwnedEvidenceBindingCandidateDescriptor = {
    candidateId: requireCompactId(obj.candidateId, "ProofOwnedEvidenceBindingCandidateDescriptor.candidateId"),
    sourceHandoffItemId: requireCompactId(obj.sourceHandoffItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.sourceHandoffItemId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.sourceInventoryItemId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadItemId"),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedEvidenceRequestId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedEvidenceBindingCandidateDescriptor.targetEvidenceId"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ProofOwnedEvidenceBindingCandidateDescriptor.expectedAuthority"),
    evidenceKind: requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(obj.evidenceKind, VALID_EVIDENCE_KINDS, "ProofOwnedEvidenceBindingCandidateDescriptor.evidenceKind"),
    pointerKind: requireEnum<ProofOwnedEvidenceBindingCandidatePointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "ProofOwnedEvidenceBindingCandidateDescriptor.pointerKind"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(
      obj.selectedReadHashStrategy,
      VALID_HASH_STRATEGIES,
      "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashStrategy"
    ),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashValue"),
    candidateStatus: requireEnum<ProofOwnedEvidenceBindingCandidateStatus>(obj.candidateStatus, VALID_CANDIDATE_STATUSES, "ProofOwnedEvidenceBindingCandidateDescriptor.candidateStatus"),
    blockedReason: requireEnum<ProofOwnedEvidenceBindingCandidateBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "ProofOwnedEvidenceBindingCandidateDescriptor.blockedReason"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidateDescriptor.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidateDescriptor.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidateDescriptor.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateDescriptor.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashIsProof")
  };
  validateDescriptorLogic(descriptor);
  return descriptor;
}

export function validateProofOwnedEvidenceBindingCandidateResult(data: unknown): ProofOwnedEvidenceBindingCandidateResult {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedEvidenceBindingCandidateResult");
  if (!Array.isArray(obj.candidates)) throw new Error("ProofOwnedEvidenceBindingCandidateResult.candidates must be array");
  const candidates = obj.candidates.map((entry, index) => {
    try {
      return validateProofOwnedEvidenceBindingCandidateDescriptor(entry);
    } catch (error) {
      throw new Error(`ProofOwnedEvidenceBindingCandidateResult.candidates[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(candidates.map((entry) => entry.candidateId), "ProofOwnedEvidenceBindingCandidateResult.candidates");
  const result: ProofOwnedEvidenceBindingCandidateResult = {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceBindingCandidateResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceBindingCandidateResult.version"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidateResult.policyId"),
    handoffResultId: requireCompactId(obj.handoffResultId, "ProofOwnedEvidenceBindingCandidateResult.handoffResultId"),
    diffReadinessResultId: requireCompactId(obj.diffReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.diffReadinessResultId"),
    commandReadinessResultId: requireCompactId(obj.commandReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.commandReadinessResultId"),
    ciReadinessResultId: requireCompactId(obj.ciReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.ciReadinessResultId"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "ProofOwnedEvidenceBindingCandidateResult.inventoryResultId"),
    selectedReadResultId: requireCompactId(obj.selectedReadResultId, "ProofOwnedEvidenceBindingCandidateResult.selectedReadResultId"),
    status: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedEvidenceBindingCandidateResult.status"),
    candidates,
    readyCandidateIds: requireCompactIdArray(obj.readyCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds"),
    waitingCandidateIds: requireCompactIdArray(obj.waitingCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds"),
    blockedCandidateIds: requireCompactIdArray(obj.blockedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds"),
    failedCandidateIds: requireCompactIdArray(obj.failedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds"),
    selectedReadItemIds: requireCompactIdArray(obj.selectedReadItemIds, "ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidateResult.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidateResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidateResult.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateResult.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyCandidateIds, ...result.waitingCandidateIds, ...result.blockedCandidateIds, ...result.failedCandidateIds], "ProofOwnedEvidenceBindingCandidateResult status ids");
  if (!bucketMatches(result.readyCandidateIds, candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds mismatch");
  }
  if (!bucketMatches(result.waitingCandidateIds, candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds mismatch");
  }
  if (!bucketMatches(result.blockedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds mismatch");
  }
  if (!bucketMatches(result.failedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds mismatch");
  }
  if (!bucketMatches(result.targetEvidenceIds, candidates.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.selectedReadItemIds, candidates.map((entry) => entry.selectedReadItemId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds mismatch");
  }
  return result;
}

export function validateProofOwnedEvidenceBindingCandidateAuditResult(data: unknown): ProofOwnedEvidenceBindingCandidateAuditResult {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedEvidenceBindingCandidateAuditResult");
  const audit: ProofOwnedEvidenceBindingCandidateAuditResult = {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedEvidenceBindingCandidateAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedEvidenceBindingCandidateAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedEvidenceBindingCandidateAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedEvidenceBindingCandidateAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidateAuditResult.policyId"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedCandidateIds"),
    checkedTargetEvidenceIds: requireCompactIdArray(obj.checkedTargetEvidenceIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedTargetEvidenceIds"),
    checkedSelectedReadItemIds: requireCompactIdArray(obj.checkedSelectedReadItemIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedSelectedReadItemIds"),
    duplicateCandidateIds: requireCompactIdArray(obj.duplicateCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.duplicateCandidateIds"),
    duplicateTargetEvidenceIds: requireCompactIdArray(obj.duplicateTargetEvidenceIds, "ProofOwnedEvidenceBindingCandidateAuditResult.duplicateTargetEvidenceIds"),
    sourceMismatchCandidateIds: requireCompactIdArray(obj.sourceMismatchCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.sourceMismatchCandidateIds"),
    targetMismatchCandidateIds: requireCompactIdArray(obj.targetMismatchCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.targetMismatchCandidateIds"),
    authorityBlockedCandidateIds: requireCompactIdArray(obj.authorityBlockedCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.authorityBlockedCandidateIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ProofOwnedEvidenceBindingCandidateAuditResult.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedEvidenceBindingCandidateAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ProofOwnedEvidenceBindingCandidateAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateAuditResult.noRuntimeProofBehavior")
  };
  return audit;
}

function validateSelectedEvidenceReaderItemShape(data: unknown, index: number): SelectedEvidenceReaderItemShape {
  const obj = requireObj(data, `SelectedEvidenceReaderItem[${index}]`);
  assertCompactEnvelope(obj, `SelectedEvidenceReaderItem[${index}]`);
  rejectUnknown(obj, SELECTED_ITEM_KEYS, `SelectedEvidenceReaderItem[${index}]`);
  const item: SelectedEvidenceReaderItemShape = {
    itemId: requireCompactId(obj.itemId, `SelectedEvidenceReaderItem[${index}].itemId`),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, `SelectedEvidenceReaderItem[${index}].selectedEvidenceRequestId`),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, `SelectedEvidenceReaderItem[${index}].sourceInventoryItemId`),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, `SelectedEvidenceReaderItem[${index}].targetEvidenceId`),
    requestedPath: requireStr(obj.requestedPath, `SelectedEvidenceReaderItem[${index}].requestedPath`),
    normalizedPath: requireStr(obj.normalizedPath, `SelectedEvidenceReaderItem[${index}].normalizedPath`),
    evidenceKind: requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(obj.evidenceKind, VALID_EVIDENCE_KINDS, `SelectedEvidenceReaderItem[${index}].evidenceKind`),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, `SelectedEvidenceReaderItem[${index}].expectedAuthority`),
    exists: requireBoolean(obj.exists, `SelectedEvidenceReaderItem[${index}].exists`),
    itemKind: requireEnum<SelectedEvidenceItemKind>(obj.itemKind, VALID_SELECTED_ITEM_KINDS, `SelectedEvidenceReaderItem[${index}].itemKind`),
    declaredSizeBytes: requireNonNegativeInteger(obj.declaredSizeBytes, `SelectedEvidenceReaderItem[${index}].declaredSizeBytes`),
    readStatus: requireEnum<SelectedEvidenceReadStatus>(obj.readStatus, VALID_SELECTED_READ_STATUSES, `SelectedEvidenceReaderItem[${index}].readStatus`),
    deniedReason: requireEnum<SelectedEvidenceDeniedReason>(obj.deniedReason, VALID_SELECTED_DENIED_REASONS, `SelectedEvidenceReaderItem[${index}].deniedReason`),
    contentHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.contentHashStrategy, VALID_HASH_STRATEGIES, `SelectedEvidenceReaderItem[${index}].contentHashStrategy`),
    contentHashValue: requireStr(obj.contentHashValue, `SelectedEvidenceReaderItem[${index}].contentHashValue`),
    metadataByteEstimate: requireNonNegativeInteger(obj.metadataByteEstimate, `SelectedEvidenceReaderItem[${index}].metadataByteEstimate`),
    rawContentReturned: requireFalse(obj.rawContentReturned, `SelectedEvidenceReaderItem[${index}].rawContentReturned`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `SelectedEvidenceReaderItem[${index}].rawContentAllowed`)
  };
  if (item.readStatus === "accepted" && item.deniedReason !== "none") throw new Error(`SelectedEvidenceReaderItem[${index}].accepted deniedReason must be none`);
  return item;
}

export function validateSelectedEvidenceReaderResultShape(data: unknown): SelectedEvidenceReaderResultShape {
  const obj = requireObj(data, "SelectedEvidenceReaderResult");
  assertCompactEnvelope(obj, "SelectedEvidenceReaderResult");
  rejectUnknown(obj, SELECTED_RESULT_KEYS, "SelectedEvidenceReaderResult");
  if (!Array.isArray(obj.items)) throw new Error("SelectedEvidenceReaderResult.items must be array");
  const items = obj.items.map((entry, index) => validateSelectedEvidenceReaderItemShape(entry, index));
  rejectDuplicateIds(items.map((entry) => entry.itemId), "SelectedEvidenceReaderResult.items");
  const result: SelectedEvidenceReaderResultShape = {
    contract: requireSelectedContract(obj.contract, "SelectedEvidenceReaderResult.contract"),
    version: requireSelectedVersion(obj.version, "SelectedEvidenceReaderResult.version"),
    resultId: requireCompactId(obj.resultId, "SelectedEvidenceReaderResult.resultId"),
    adapterRunId: requireCompactId(obj.adapterRunId, "SelectedEvidenceReaderResult.adapterRunId"),
    policyId: requireCompactId(obj.policyId, "SelectedEvidenceReaderResult.policyId"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "SelectedEvidenceReaderResult.inventoryResultId"),
    status: requireEnum<SelectedEvidenceReaderResultShape["status"]>(obj.status, VALID_SELECTED_RESULT_STATUSES, "SelectedEvidenceReaderResult.status"),
    items,
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "SelectedEvidenceReaderResult.acceptedItemIds"),
    deniedItemIds: requireCompactIdArray(obj.deniedItemIds, "SelectedEvidenceReaderResult.deniedItemIds"),
    missingItemIds: requireCompactIdArray(obj.missingItemIds, "SelectedEvidenceReaderResult.missingItemIds"),
    oversizedItemIds: requireCompactIdArray(obj.oversizedItemIds, "SelectedEvidenceReaderResult.oversizedItemIds"),
    hashMismatchItemIds: requireCompactIdArray(obj.hashMismatchItemIds, "SelectedEvidenceReaderResult.hashMismatchItemIds"),
    unsupportedKindItemIds: requireCompactIdArray(obj.unsupportedKindItemIds, "SelectedEvidenceReaderResult.unsupportedKindItemIds"),
    metadataByteEstimate: requireNonNegativeInteger(obj.metadataByteEstimate, "SelectedEvidenceReaderResult.metadataByteEstimate"),
    totalReadBytes: requireNonNegativeInteger(obj.totalReadBytes, "SelectedEvidenceReaderResult.totalReadBytes"),
    canBindToProof: requireFalse(obj.canBindToProof, "SelectedEvidenceReaderResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "SelectedEvidenceReaderResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "SelectedEvidenceReaderResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "SelectedEvidenceReaderResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "SelectedEvidenceReaderResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "SelectedEvidenceReaderResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.acceptedItemIds, ...result.deniedItemIds, ...result.missingItemIds, ...result.oversizedItemIds, ...result.hashMismatchItemIds, ...result.unsupportedKindItemIds], "SelectedEvidenceReaderResult status ids");
  return result;
}
