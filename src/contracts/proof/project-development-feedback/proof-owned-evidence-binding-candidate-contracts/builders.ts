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
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  type VerificationCommandReadinessResult,
  validateVerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME
} from "./constants.js";
import type {
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateBlockedReason,
  ProofOwnedEvidenceBindingCandidateDescriptor,
  ProofOwnedEvidenceBindingCandidateEvidenceKind,
  ProofOwnedEvidenceBindingCandidateHashStrategy,
  ProofOwnedEvidenceBindingCandidatePolicy,
  ProofOwnedEvidenceBindingCandidateResult,
  ProofOwnedEvidenceBindingCandidateResultStatus,
  ProofOwnedEvidenceBindingCandidateStatus,
  SelectedEvidenceReaderItemShape,
  SelectedEvidenceReaderResultShape
} from "./types.js";
import {
  duplicateIds,
  validateProofOwnedEvidenceBindingCandidateDescriptor,
  validateProofOwnedEvidenceBindingCandidatePolicy,
  validateProofOwnedEvidenceBindingCandidateResult,
  validateSelectedEvidenceReaderResultShape
} from "./validators.js";

function deriveResultStatus(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[]): ProofOwnedEvidenceBindingCandidateResultStatus {
  if (candidates.some((entry) => entry.candidateStatus === "failed_metadata_check")) return "failed";
  if (candidates.some((entry) => entry.candidateStatus === "blocked_by_policy")) return "blocked";
  if (candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function upstreamState(
  handoff: ProofOwnedEvidencePointerHandoffResult,
  diff: DeterministicDiffReadinessResult,
  command: VerificationCommandReadinessResult,
  ci: ContinuousIntegrationStatusReadinessResult
): ProofOwnedEvidenceBindingCandidateBlockedReason | undefined {
  if (handoff.status === "failed" || diff.status === "failed" || command.status === "failed" || ci.status === "failed") return "upstream_failed";
  if (handoff.status === "blocked" || diff.status === "blocked" || command.status === "blocked" || ci.status === "blocked") return "upstream_blocked";
  if (handoff.status === "partial" || diff.status === "partial" || command.status === "partial" || ci.status === "partial") return "upstream_waiting";
  return undefined;
}

function statusForReason(reason: ProofOwnedEvidenceBindingCandidateBlockedReason): ProofOwnedEvidenceBindingCandidateStatus {
  if (reason === "none") return "ready_for_binding_review";
  if (reason === "selected_read_absent" || reason === "selected_read_missing" || reason === "selected_read_oversized" || reason === "upstream_waiting" || reason === "hash_metadata_missing") {
    return "waiting_for_evidence";
  }
  if (reason === "selected_read_denied" || reason === "selected_read_kind_blocked" || reason === "inventory_item_not_accepted" || reason === "authority_not_allowed" || reason === "policy_blocked" || reason === "source_handoff_not_ready" || reason === "upstream_blocked") {
    return "blocked_by_policy";
  }
  return "failed_metadata_check";
}

function selectedReadReason(item: SelectedEvidenceReaderItemShape): ProofOwnedEvidenceBindingCandidateBlockedReason {
  if (item.readStatus === "accepted") return "none";
  if (item.readStatus === "missing") return "selected_read_missing";
  if (item.readStatus === "oversized") return "selected_read_oversized";
  if (item.readStatus === "denied") return "selected_read_denied";
  if (item.readStatus === "unsupported_kind") return "selected_read_kind_blocked";
  if (item.readStatus === "hash_mismatch") return "hash_mismatch";
  return "selected_read_failed";
}

function buildCandidate(
  policy: ProofOwnedEvidenceBindingCandidatePolicy,
  handoff: ProofOwnedEvidencePointerHandoffResult,
  diff: DeterministicDiffReadinessResult,
  command: VerificationCommandReadinessResult,
  ci: ContinuousIntegrationStatusReadinessResult,
  inventory: ReadOnlyWorkspaceInventoryAdapterResult,
  selected: SelectedEvidenceReaderResultShape,
  handoffItem: ProofOwnedEvidencePointerHandoffItem,
  duplicateTargetIds: Set<string>
): ProofOwnedEvidenceBindingCandidateDescriptor {
  const selectedBySource = selected.items.find((entry) => entry.sourceInventoryItemId === handoffItem.sourceInventoryItemId);
  const selectedByTarget = selected.items.find((entry) => entry.targetEvidenceId === handoffItem.targetEvidenceId);
  const selectedItem = selectedBySource ?? selectedByTarget;
  const inventoryItem = inventory.items.find((entry) => entry.itemId === handoffItem.sourceInventoryItemId);
  let reason: ProofOwnedEvidenceBindingCandidateBlockedReason = "none";
  const upstream = upstreamState(handoff, diff, command, ci);
  if (upstream) {
    reason = upstream;
  } else if (handoffItem.handoffStatus !== "ready_for_proof_owner") {
    reason = handoffItem.handoffStatus === "waiting_for_adapter" ? "upstream_waiting" : handoffItem.handoffStatus === "failed_metadata_check" ? "upstream_failed" : "source_handoff_not_ready";
  } else if (!inventoryItem || inventoryItem.status !== "accepted") {
    reason = "inventory_item_not_accepted";
  } else if (!selectedItem) {
    reason = "selected_read_absent";
  } else if (selected.inventoryResultId !== inventory.resultId || selectedItem.sourceInventoryItemId !== handoffItem.sourceInventoryItemId) {
    reason = "source_link_mismatch";
  } else if (selectedItem.targetEvidenceId !== handoffItem.targetEvidenceId) {
    reason = "target_evidence_id_mismatch";
  } else if (!policy.allowedAuthorities.includes(handoffItem.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority) || !policy.allowedAuthorities.includes(selectedItem.expectedAuthority)) {
    reason = "authority_not_allowed";
  } else if (!policy.allowedEvidenceKinds.includes(selectedItem.evidenceKind) || selectedItem.evidenceKind === "unknown") {
    reason = "selected_read_kind_blocked";
  } else {
    reason = selectedReadReason(selectedItem);
    if (reason === "none" && (selectedItem.contentHashStrategy === "none" || selectedItem.contentHashValue === "")) reason = "hash_metadata_missing";
  }
  if (reason === "none" && duplicateTargetIds.has(handoffItem.targetEvidenceId)) reason = "duplicate_target_evidence_id";
  const candidateStatus = statusForReason(reason);
  const selectedReadItemId = selectedItem?.itemId ?? `missing_selected_read_${handoffItem.sourceInventoryItemId}`;
  const selectedEvidenceRequestId = selectedItem?.selectedEvidenceRequestId ?? `missing_selected_request_${handoffItem.sourceInventoryItemId}`;
  return validateProofOwnedEvidenceBindingCandidateDescriptor({
    candidateId: `binding_candidate_${handoffItem.handoffItemId}`,
    sourceHandoffItemId: handoffItem.handoffItemId,
    sourceInventoryItemId: handoffItem.sourceInventoryItemId,
    selectedReadItemId,
    selectedEvidenceRequestId,
    targetEvidenceId: handoffItem.targetEvidenceId,
    expectedAuthority: selectedItem?.expectedAuthority ?? (handoffItem.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority),
    evidenceKind: selectedItem?.evidenceKind ?? "unknown",
    pointerKind: handoffItem.pointerKind,
    selectedReadHashStrategy: selectedItem?.contentHashStrategy ?? "none",
    selectedReadHashValue: selectedItem?.contentHashValue ?? "",
    candidateStatus,
    blockedReason: reason,
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false
  });
}

export function buildProofOwnedEvidenceBindingCandidateResult(
  policyData: unknown,
  handoffResultData: unknown,
  diffReadinessData: unknown,
  commandReadinessData: unknown,
  ciReadinessData: unknown,
  inventoryResultData: unknown,
  selectedReadResultData: unknown
): ProofOwnedEvidenceBindingCandidateResult {
  const policy = validateProofOwnedEvidenceBindingCandidatePolicy(policyData);
  const handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
  const diff = validateDeterministicDiffReadinessResult(diffReadinessData);
  const command = validateVerificationCommandReadinessResult(commandReadinessData);
  const ci = validateContinuousIntegrationStatusReadinessResult(ciReadinessData);
  const inventory = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
  const selected = validateSelectedEvidenceReaderResultShape(selectedReadResultData);
  const duplicateTargets = new Set(duplicateIds(handoff.items.map((entry) => entry.targetEvidenceId)));
  const candidates = handoff.items.map((handoffItem) => buildCandidate(policy, handoff, diff, command, ci, inventory, selected, handoffItem, duplicateTargets));
  const status = deriveResultStatus(candidates);
  return validateProofOwnedEvidenceBindingCandidateResult({
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    resultId: `${handoff.handoffResultId}_binding_candidates`,
    policyId: policy.policyId,
    handoffResultId: handoff.handoffResultId,
    diffReadinessResultId: diff.readinessResultId,
    commandReadinessResultId: command.readinessResultId,
    ciReadinessResultId: ci.readinessResultId,
    inventoryResultId: inventory.resultId,
    selectedReadResultId: selected.resultId,
    status,
    candidates,
    readyCandidateIds: candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId),
    waitingCandidateIds: candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId),
    blockedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId),
    failedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId),
    targetEvidenceIds: candidates.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: candidates.map((entry) => entry.selectedReadItemId),
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
