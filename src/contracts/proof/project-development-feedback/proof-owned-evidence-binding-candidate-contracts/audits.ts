import {
  validateContinuousIntegrationStatusReadinessResult
} from "../continuous-integration-status-pointer-policy-contracts/index.js";
import {
  validateDeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";
import {
  type ProofOwnedEvidencePointerHandoffResult,
  validateProofOwnedEvidencePointerHandoffResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  type ReadOnlyWorkspaceInventoryAdapterResult,
  validateReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  validateVerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";
import {
  COMPACT_IDENTIFIER,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  RESULT_KEYS,
  VALID_BLOCKED_REASONS,
  VALID_CANDIDATE_STATUSES,
  VALID_EVIDENCE_KINDS,
  VALID_HASH_STRATEGIES,
  VALID_POINTER_KINDS,
  VALID_AUTHORITIES,
  VALID_RESULT_STATUSES
} from "./constants.js";
import type {
  ProofOwnedEvidenceBindingCandidateAuditResult,
  ProofOwnedEvidenceBindingCandidateAuditStatus,
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateBlockedReason,
  ProofOwnedEvidenceBindingCandidateDescriptor,
  ProofOwnedEvidenceBindingCandidateEvidenceKind,
  ProofOwnedEvidenceBindingCandidateHashStrategy,
  ProofOwnedEvidenceBindingCandidatePolicy,
  ProofOwnedEvidenceBindingCandidatePointerKind,
  ProofOwnedEvidenceBindingCandidateResultStatus,
  ProofOwnedEvidenceBindingCandidateStatus,
  SelectedEvidenceReaderResultShape,
  SoftCandidate
} from "./types.js";
import {
  assertCompactEnvelope,
  bucketMatches,
  duplicateIds,
  metadataFlagsUnchanged,
  rejectDuplicateIds,
  rejectUnknown,
  requireCompactId,
  requireCompactIdArray,
  requireContract,
  requireEnum,
  requireFalse,
  requireObj,
  requireTrue,
  requireVersion,
  safeCompactId,
  scanUnsafeClaims,
  uniqueInOrder,
  validateProofOwnedEvidenceBindingCandidateAuditResult,
  validateProofOwnedEvidenceBindingCandidateDescriptor,
  validateProofOwnedEvidenceBindingCandidatePolicy,
  validateSelectedEvidenceReaderResultShape
} from "./validators.js";

function softCandidate(data: unknown, index: number): SoftCandidate {
  try {
    return { ...validateProofOwnedEvidenceBindingCandidateDescriptor(data), shapeErrors: [] };
  } catch (error) {
    const obj = typeof data === "object" && data !== null ? data as Record<string, unknown> : {};
    const candidateId = typeof obj.candidateId === "string" && COMPACT_IDENTIFIER.test(obj.candidateId) ? obj.candidateId : `invalid_candidate_${index}`;
    return {
      candidateId,
      sourceHandoffItemId: typeof obj.sourceHandoffItemId === "string" && COMPACT_IDENTIFIER.test(obj.sourceHandoffItemId) ? obj.sourceHandoffItemId : `invalid_handoff_${index}`,
      sourceInventoryItemId: typeof obj.sourceInventoryItemId === "string" && COMPACT_IDENTIFIER.test(obj.sourceInventoryItemId) ? obj.sourceInventoryItemId : `invalid_inventory_${index}`,
      selectedReadItemId: typeof obj.selectedReadItemId === "string" && COMPACT_IDENTIFIER.test(obj.selectedReadItemId) ? obj.selectedReadItemId : `invalid_selected_read_${index}`,
      selectedEvidenceRequestId: typeof obj.selectedEvidenceRequestId === "string" && COMPACT_IDENTIFIER.test(obj.selectedEvidenceRequestId) ? obj.selectedEvidenceRequestId : `invalid_selected_request_${index}`,
      targetEvidenceId: typeof obj.targetEvidenceId === "string" && COMPACT_IDENTIFIER.test(obj.targetEvidenceId) ? obj.targetEvidenceId : `invalid_target_${index}`,
      expectedAuthority: typeof obj.expectedAuthority === "string" && (VALID_AUTHORITIES as Set<string>).has(obj.expectedAuthority) ? obj.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority : "A4",
      evidenceKind: typeof obj.evidenceKind === "string" && (VALID_EVIDENCE_KINDS as Set<string>).has(obj.evidenceKind) ? obj.evidenceKind as ProofOwnedEvidenceBindingCandidateEvidenceKind : "unknown",
      pointerKind: typeof obj.pointerKind === "string" && (VALID_POINTER_KINDS as Set<string>).has(obj.pointerKind) ? obj.pointerKind as ProofOwnedEvidenceBindingCandidatePointerKind : "workspace_inventory_pointer",
      selectedReadHashStrategy: typeof obj.selectedReadHashStrategy === "string" && (VALID_HASH_STRATEGIES as Set<string>).has(obj.selectedReadHashStrategy) ? obj.selectedReadHashStrategy as ProofOwnedEvidenceBindingCandidateHashStrategy : "none",
      selectedReadHashValue: typeof obj.selectedReadHashValue === "string" ? obj.selectedReadHashValue : "",
      candidateStatus: typeof obj.candidateStatus === "string" && (VALID_CANDIDATE_STATUSES as Set<string>).has(obj.candidateStatus) ? obj.candidateStatus as ProofOwnedEvidenceBindingCandidateStatus : "failed_metadata_check",
      blockedReason: typeof obj.blockedReason === "string" && (VALID_BLOCKED_REASONS as Set<string>).has(obj.blockedReason) ? obj.blockedReason as ProofOwnedEvidenceBindingCandidateBlockedReason : "unsafe_metadata",
      canBindNow: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shapeErrors: [error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 96) : "invalid_candidate_shape"]
    };
  }
}

function failedAuditFromUnknown(policyData: unknown, resultData: unknown, notes: string[]): ProofOwnedEvidenceBindingCandidateAuditResult {
  const policyId = typeof policyData === "object" && policyData !== null && typeof (policyData as Record<string, unknown>).policyId === "string"
    ? safeCompactId((policyData as Record<string, unknown>).policyId as string)
    : "unknown_policy";
  const resultId = typeof resultData === "object" && resultData !== null && typeof (resultData as Record<string, unknown>).resultId === "string"
    ? safeCompactId((resultData as Record<string, unknown>).resultId as string)
    : "unknown_result";
  return validateProofOwnedEvidenceBindingCandidateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    status: "failed",
    resultId,
    policyId,
    checkedCandidateIds: [],
    checkedTargetEvidenceIds: [],
    checkedSelectedReadItemIds: [],
    duplicateCandidateIds: [],
    duplicateTargetEvidenceIds: [],
    sourceMismatchCandidateIds: [],
    targetMismatchCandidateIds: [],
    authorityBlockedCandidateIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: ["contract_shape"],
    notes: uniqueInOrder(notes),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedEvidenceBindingCandidates(
  policyData: unknown,
  candidateResultData: unknown,
  handoffResultData: unknown,
  diffReadinessData: unknown,
  commandReadinessData: unknown,
  ciReadinessData: unknown,
  inventoryResultData: unknown,
  selectedReadResultData: unknown
): ProofOwnedEvidenceBindingCandidateAuditResult {
  let policy: ProofOwnedEvidenceBindingCandidatePolicy;
  let resultShape: Record<string, unknown>;
  let handoff: ProofOwnedEvidencePointerHandoffResult;
  let inventory: ReadOnlyWorkspaceInventoryAdapterResult;
  let selected: SelectedEvidenceReaderResultShape;
  try {
    policy = validateProofOwnedEvidenceBindingCandidatePolicy(policyData);
    validateDeterministicDiffReadinessResult(diffReadinessData);
    validateVerificationCommandReadinessResult(commandReadinessData);
    validateContinuousIntegrationStatusReadinessResult(ciReadinessData);
    handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
    inventory = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
    selected = validateSelectedEvidenceReaderResultShape(selectedReadResultData);
    resultShape = requireObj(candidateResultData, "ProofOwnedEvidenceBindingCandidateResult");
    assertCompactEnvelope(resultShape, "ProofOwnedEvidenceBindingCandidateResult");
    rejectUnknown(resultShape, RESULT_KEYS, "ProofOwnedEvidenceBindingCandidateResult");
    requireContract(resultShape.contract, "ProofOwnedEvidenceBindingCandidateResult.contract");
    requireVersion(resultShape.version, "ProofOwnedEvidenceBindingCandidateResult.version");
    requireCompactId(resultShape.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId");
    requireCompactId(resultShape.policyId, "ProofOwnedEvidenceBindingCandidateResult.policyId");
    requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(resultShape.status, VALID_RESULT_STATUSES, "ProofOwnedEvidenceBindingCandidateResult.status");
    requireFalse(resultShape.canBindNow, "ProofOwnedEvidenceBindingCandidateResult.canBindNow");
    requireFalse(resultShape.canWriteLedger, "ProofOwnedEvidenceBindingCandidateResult.canWriteLedger");
    requireFalse(resultShape.canCloseObligations, "ProofOwnedEvidenceBindingCandidateResult.canCloseObligations");
    requireFalse(resultShape.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateResult.rawContentAllowed");
    requireFalse(resultShape.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateResult.selectedReadHashIsProof");
    requireTrue(resultShape.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.currentBehaviorUnchanged");
    requireTrue(resultShape.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.proofSurfaceBehaviorUnchanged");
    requireTrue(resultShape.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateResult.noRuntimeProofBehavior");
    if (!Array.isArray(resultShape.candidates)) throw new Error("ProofOwnedEvidenceBindingCandidateResult.candidates must be array");
  } catch (error) {
    return failedAuditFromUnknown(policyData, candidateResultData, [
      "contract_shape_invalid",
      error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 120) : "unknown_error"
    ]);
  }

  const rawCandidates = resultShape.candidates as unknown[];
  const candidates = rawCandidates.map((entry, index) => softCandidate(entry, index));
  const candidateIds = candidates.map((entry) => entry.candidateId);
  const targetEvidenceIds = candidates.map((entry) => entry.targetEvidenceId);
  const selectedReadItemIds = candidates.map((entry) => entry.selectedReadItemId);
  const duplicateCandidateIds = duplicateIds(candidateIds);
  const duplicateTargetEvidenceIds = duplicateIds(targetEvidenceIds);
  const handoffById = new Map(handoff.items.map((entry) => [entry.handoffItemId, entry]));
  const inventoryById = new Map(inventory.items.map((entry) => [entry.itemId, entry]));
  const selectedById = new Map(selected.items.map((entry) => [entry.itemId, entry]));
  const sourceMismatchCandidateIds = candidates
    .filter((entry) => {
      if (entry.candidateStatus === "waiting_for_evidence") return false;
      const handoffItem = handoffById.get(entry.sourceHandoffItemId);
      const inventoryItem = inventoryById.get(entry.sourceInventoryItemId);
      const selectedItem = selectedById.get(entry.selectedReadItemId);
      return !handoffItem || !inventoryItem || !selectedItem || handoffItem.sourceInventoryItemId !== entry.sourceInventoryItemId || selectedItem.sourceInventoryItemId !== entry.sourceInventoryItemId;
    })
    .map((entry) => entry.candidateId);
  const targetMismatchCandidateIds = candidates
    .filter((entry) => {
      const handoffItem = handoffById.get(entry.sourceHandoffItemId);
      const selectedItem = selectedById.get(entry.selectedReadItemId);
      return (handoffItem && handoffItem.targetEvidenceId !== entry.targetEvidenceId) || (selectedItem && selectedItem.targetEvidenceId !== entry.targetEvidenceId);
    })
    .map((entry) => entry.candidateId);
  const authorityBlockedCandidateIds = candidates
    .filter((entry) => entry.candidateStatus === "ready_for_binding_review" && !policy.allowedAuthorities.includes(entry.expectedAuthority))
    .map((entry) => entry.candidateId);
  const invalidBoundaryFlagIds = [
    ...(resultShape.canBindNow !== false || resultShape.canWriteLedger !== false || resultShape.canCloseObligations !== false || resultShape.rawContentAllowed !== false || resultShape.selectedReadHashIsProof !== false ? ["result_boundary_flags"] : []),
    ...candidates.filter((entry) => entry.canBindNow !== false || entry.canWriteLedger !== false || entry.canCloseObligations !== false || entry.rawContentAllowed !== false || entry.selectedReadHashIsProof !== false).map((entry) => entry.candidateId)
  ];
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, candidateResultData, handoffResultData, diffReadinessData, commandReadinessData, ciReadinessData, inventoryResultData, selectedReadResultData], "binding_candidate_metadata"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(candidateResultData) || !metadataFlagsUnchanged(handoffResultData) || !metadataFlagsUnchanged(diffReadinessData) || !metadataFlagsUnchanged(commandReadinessData) || !metadataFlagsUnchanged(ciReadinessData) || !metadataFlagsUnchanged(inventoryResultData) || !metadataFlagsUnchanged(selectedReadResultData) ? ["metadata_flags"] : []),
    ...candidates.filter((entry) => entry.shapeErrors.length > 0).map((entry) => entry.candidateId)
  ]);
  const notes: string[] = [];
  try {
    const readyCandidateIds = requireCompactIdArray(resultShape.readyCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds");
    const waitingCandidateIds = requireCompactIdArray(resultShape.waitingCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds");
    const blockedCandidateIds = requireCompactIdArray(resultShape.blockedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds");
    const failedCandidateIds = requireCompactIdArray(resultShape.failedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds");
    const resultTargetEvidenceIds = requireCompactIdArray(resultShape.targetEvidenceIds, "ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds");
    const resultSelectedReadItemIds = requireCompactIdArray(resultShape.selectedReadItemIds, "ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds");
    rejectDuplicateIds([...readyCandidateIds, ...waitingCandidateIds, ...blockedCandidateIds, ...failedCandidateIds], "ProofOwnedEvidenceBindingCandidateResult status ids");
    if (!bucketMatches(readyCandidateIds, candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId))) notes.push("ready_candidate_ids_mismatch");
    if (!bucketMatches(waitingCandidateIds, candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId))) notes.push("waiting_candidate_ids_mismatch");
    if (!bucketMatches(blockedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId))) notes.push("blocked_candidate_ids_mismatch");
    if (!bucketMatches(failedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId))) notes.push("failed_candidate_ids_mismatch");
    if (!bucketMatches(resultTargetEvidenceIds, targetEvidenceIds)) notes.push("target_evidence_ids_mismatch");
    if (!bucketMatches(resultSelectedReadItemIds, selectedReadItemIds)) notes.push("selected_read_item_ids_mismatch");
  } catch {
    notes.push("candidate_result_bucket_invalid");
  }
  const failed =
    duplicateCandidateIds.length > 0 ||
    duplicateTargetEvidenceIds.length > 0 ||
    sourceMismatchCandidateIds.length > 0 ||
    targetMismatchCandidateIds.length > 0 ||
    authorityBlockedCandidateIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  const blocked = !failed && candidates.some((entry) => entry.candidateStatus === "blocked_by_policy");
  const partial = !failed && !blocked && candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence");
  const status: ProofOwnedEvidenceBindingCandidateAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";
  return validateProofOwnedEvidenceBindingCandidateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    status,
    resultId: requireCompactId(resultShape.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId"),
    policyId: policy.policyId,
    checkedCandidateIds: uniqueInOrder(candidateIds),
    checkedTargetEvidenceIds: uniqueInOrder(targetEvidenceIds),
    checkedSelectedReadItemIds: uniqueInOrder(selectedReadItemIds),
    duplicateCandidateIds: uniqueInOrder(duplicateCandidateIds),
    duplicateTargetEvidenceIds: uniqueInOrder(duplicateTargetEvidenceIds),
    sourceMismatchCandidateIds: uniqueInOrder(sourceMismatchCandidateIds),
    targetMismatchCandidateIds: uniqueInOrder(targetMismatchCandidateIds),
    authorityBlockedCandidateIds: uniqueInOrder(authorityBlockedCandidateIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes) : ["compact_candidate_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
