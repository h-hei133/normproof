import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  auditProofOwnedEvidenceBindingCandidates,
  buildProofOwnedEvidenceBindingCandidateResult,
  parseProofOwnedEvidenceBindingCandidateAuditResultText,
  parseProofOwnedEvidenceBindingCandidateDescriptorText,
  parseProofOwnedEvidenceBindingCandidatePolicyText,
  parseProofOwnedEvidenceBindingCandidateResultText,
  validateProofOwnedEvidenceBindingCandidateAuditResult,
  validateProofOwnedEvidenceBindingCandidateDescriptor,
  validateProofOwnedEvidenceBindingCandidatePolicy,
  validateProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateAuditResult,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidatePolicy,
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
  type DeterministicDiffPointerDescriptor,
  type DeterministicDiffReadinessResult
} from "../../src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
  VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandReadinessResult
} from "../../src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";
import {
  CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
  type ContinuousIntegrationStatusPointerDescriptor,
  type ContinuousIntegrationStatusReadinessResult
} from "../../src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type SelectedEvidenceReaderItem,
  type SelectedEvidenceReaderResult
} from "../../src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<ProofOwnedEvidenceBindingCandidatePolicy>;
type _DescriptorExport = HasExport<ProofOwnedEvidenceBindingCandidateDescriptor>;
type _ResultExport = HasExport<ProofOwnedEvidenceBindingCandidateResult>;
type _AuditExport = HasExport<ProofOwnedEvidenceBindingCandidateAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts";
const CREATED_AT = "2026-07-06T00:00:00.000Z";

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_TEXT = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121],
  [114, 101, 97, 108, 32, 104, 111, 115, 116, 32, 114, 101, 115, 117, 109, 101, 32, 112, 114, 111, 116, 111, 99, 111, 108],
  [114, 117, 110, 116, 105, 109, 101, 32, 118, 101, 114, 105, 102, 105, 101, 114, 32, 102, 111, 114, 32, 99, 111, 110, 116, 114, 111, 108, 108, 101, 100, 32, 115, 99, 97, 102, 102, 111, 108, 100]
].map((codes) => textFromCodes(...codes));

const RAW_CARRIER_KEYS = [
  [114, 97, 119, 67, 111, 110, 116, 101, 110, 116],
  [114, 97, 119, 84, 101, 120, 116],
  [114, 97, 119, 66, 111, 100, 121],
  [99, 111, 109, 109, 97, 110, 100, 79, 117, 116, 112, 117, 116],
  [100, 105, 102, 102, 67, 111, 110, 116, 101, 110, 116],
  [102, 105, 108, 101, 66, 111, 100, 121],
  [102, 105, 110, 97, 108, 65, 110, 115, 119, 101, 114],
  [101, 118, 105, 100, 101, 110, 99, 101, 67, 111, 110, 116, 101, 110, 116]
].map((codes) => textFromCodes(...codes));

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

function policy(overrides: Partial<ProofOwnedEvidenceBindingCandidatePolicy> = {}): ProofOwnedEvidenceBindingCandidatePolicy {
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    policyId: "binding_candidate_policy_v085",
    allowedAuthorities: ["A0", "A1"],
    allowedEvidenceKinds: ["source_file", "config_file", "verification_status_file", "changed_files_manifest", "artifact_pointer"],
    requireAcceptedSelectedRead: true,
    requireHashMetadata: true,
    requireSourceInventoryMatch: true,
    requireTargetEvidenceMatch: true,
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function handoffItem(overrides: Partial<ProofOwnedEvidencePointerHandoffItem> = {}): ProofOwnedEvidencePointerHandoffItem {
  return {
    handoffItemId: "handoff_item_src_index",
    sourceBridgeItemId: "bridge_item_src_index",
    sourceProjectionItemId: "projection_item_src_index",
    sourceInventoryItemId: "src_index",
    sourceWorkspaceItemId: "workspace_src_index",
    proposedEvidenceId: "evidence_src_index",
    targetEvidenceId: "evidence_src_index",
    expectedAuthority: "A0",
    pointerKind: "workspace_inventory_pointer",
    handoffStatus: "ready_for_proof_owner",
    blockedReason: "none",
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function handoffResult(overrides: Partial<ProofOwnedEvidencePointerHandoffResult> = {}): ProofOwnedEvidencePointerHandoffResult {
  const items = overrides.items ?? [handoffItem()];
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: "handoff_result_v079",
    handoffRequestId: "handoff_request_v079",
    status: "ready",
    items,
    readyItemIds: items.filter((item) => item.handoffStatus === "ready_for_proof_owner").map((item) => item.handoffItemId),
    waitingItemIds: items.filter((item) => item.handoffStatus === "waiting_for_adapter").map((item) => item.handoffItemId),
    blockedItemIds: items.filter((item) => item.handoffStatus === "blocked_by_policy" || item.handoffStatus === "blocked_by_authority").map((item) => item.handoffItemId),
    failedItemIds: items.filter((item) => item.handoffStatus === "failed_metadata_check").map((item) => item.handoffItemId),
    targetEvidenceIds: items.map((item) => item.targetEvidenceId),
    sourceProjectionItemIds: items.map((item) => item.sourceProjectionItemId),
    sourceBridgeItemIds: items.map((item) => item.sourceBridgeItemId),
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryItem(overrides: Partial<ReadOnlyWorkspaceInventoryItem> = {}): ReadOnlyWorkspaceInventoryItem {
  return {
    itemId: "src_index",
    requestedPath: "src/index.ts",
    normalizedPath: "src/index.ts",
    itemKind: "file",
    exists: true,
    declaredSizeBytes: 64,
    hashStrategy: "declared_sha256",
    hashValue: "abc123",
    status: "accepted",
    deniedReason: "none",
    rawContentAllowed: false,
    ...overrides
  };
}

function inventoryResult(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterResult> = {}): ReadOnlyWorkspaceInventoryAdapterResult {
  const items = overrides.items ?? [inventoryItem()];
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_v083",
    requestId: "inventory_request_v083",
    policyId: "inventory_policy_v083",
    status: "passed",
    items,
    acceptedItemIds: items.filter((item) => item.status === "accepted").map((item) => item.itemId),
    deniedItemIds: items.filter((item) => item.status === "denied").map((item) => item.itemId),
    missingItemIds: items.filter((item) => item.status === "missing").map((item) => item.itemId),
    oversizedItemIds: items.filter((item) => item.status === "oversized").map((item) => item.itemId),
    unknownItemIds: items.filter((item) => item.status === "unknown").map((item) => item.itemId),
    metadataByteEstimate: 256,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function selectedItem(overrides: Partial<SelectedEvidenceReaderItem> = {}): SelectedEvidenceReaderItem {
  return {
    itemId: "item_select_src_index",
    selectedEvidenceRequestId: "select_src_index",
    sourceInventoryItemId: "src_index",
    targetEvidenceId: "evidence_src_index",
    requestedPath: "src/index.ts",
    normalizedPath: "src/index.ts",
    evidenceKind: "source_file",
    expectedAuthority: "A0",
    exists: true,
    itemKind: "file",
    declaredSizeBytes: 64,
    readStatus: "accepted",
    deniedReason: "none",
    contentHashStrategy: "sha256",
    contentHashValue: "0123456789abcdef",
    metadataByteEstimate: 128,
    rawContentReturned: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function selectedReadResult(overrides: Partial<SelectedEvidenceReaderResult> = {}): SelectedEvidenceReaderResult {
  const items = overrides.items ?? [selectedItem()];
  return {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: "selected_read_result_v084",
    adapterRunId: "selected_reader_run_v084",
    policyId: "selected_reader_policy_v084",
    inventoryResultId: "inventory_result_v083",
    status: "passed",
    items,
    acceptedItemIds: items.filter((item) => item.readStatus === "accepted").map((item) => item.itemId),
    deniedItemIds: items.filter((item) => item.readStatus === "denied").map((item) => item.itemId),
    missingItemIds: items.filter((item) => item.readStatus === "missing").map((item) => item.itemId),
    oversizedItemIds: items.filter((item) => item.readStatus === "oversized").map((item) => item.itemId),
    hashMismatchItemIds: items.filter((item) => item.readStatus === "hash_mismatch").map((item) => item.itemId),
    unsupportedKindItemIds: items.filter((item) => item.readStatus === "unsupported_kind").map((item) => item.itemId),
    metadataByteEstimate: 512,
    totalReadBytes: items.filter((item) => item.readStatus === "accepted").reduce((total, item) => total + item.declaredSizeBytes, 0),
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function diffDescriptor(overrides: Partial<DeterministicDiffPointerDescriptor> = {}): DeterministicDiffPointerDescriptor {
  return {
    descriptorId: "diff_descriptor_src_index",
    sourceHandoffItemId: "handoff_item_src_index",
    targetEvidenceId: "evidence_src_index",
    changedFilesEvidenceId: "changed_files_src_index",
    beforeStateEvidenceId: "before_src_index",
    afterStateEvidenceId: "after_src_index",
    pathId: "src_index",
    normalizedPath: "src/index.ts",
    pathStatus: "allowed",
    diffReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "diff_pointer",
    rawContentAllowed: false,
    ...overrides
  };
}

function diffReadiness(overrides: Partial<DeterministicDiffReadinessResult> = {}): DeterministicDiffReadinessResult {
  const descriptors = overrides.descriptors ?? [diffDescriptor()];
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: "diff_readiness_v080",
    policyId: "diff_policy_v080",
    handoffResultId: "handoff_result_v079",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.filter((item) => item.diffReadinessStatus === "ready_for_policy").map((item) => item.descriptorId),
    waitingDescriptorIds: descriptors.filter((item) => item.diffReadinessStatus === "waiting_for_state").map((item) => item.descriptorId),
    blockedDescriptorIds: descriptors.filter((item) => item.diffReadinessStatus === "blocked_by_policy").map((item) => item.descriptorId),
    failedDescriptorIds: descriptors.filter((item) => item.diffReadinessStatus === "failed_metadata_check").map((item) => item.descriptorId),
    targetEvidenceIds: descriptors.map((item) => item.targetEvidenceId),
    changedFilesEvidenceIds: descriptors.map((item) => item.changedFilesEvidenceId),
    beforeStateEvidenceIds: descriptors.map((item) => item.beforeStateEvidenceId),
    afterStateEvidenceIds: descriptors.map((item) => item.afterStateEvidenceId),
    canValidateRealDiff: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function commandDescriptor(overrides: Partial<VerificationCommandObservationDescriptor> = {}): VerificationCommandObservationDescriptor {
  return {
    descriptorId: "command_descriptor_src_index",
    sourceDiffDescriptorId: "diff_descriptor_src_index",
    sourceHandoffItemId: "handoff_item_src_index",
    declaredCommandId: "command_src_index",
    commandTextEvidenceId: "command_text_src_index",
    exitCodeEvidenceId: "exit_code_src_index",
    statusEvidenceId: "status_src_index",
    outputPointerId: "output_src_index",
    commandClass: "test",
    commandObservationStatus: "declared",
    commandReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "verification_command_status",
    rawContentAllowed: false,
    ...overrides
  };
}

function commandReadiness(overrides: Partial<VerificationCommandReadinessResult> = {}): VerificationCommandReadinessResult {
  const descriptors = overrides.descriptors ?? [commandDescriptor()];
  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: "command_readiness_v081",
    policyId: "command_policy_v081",
    diffReadinessResultId: "diff_readiness_v080",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.filter((item) => item.commandReadinessStatus === "ready_for_policy").map((item) => item.descriptorId),
    waitingDescriptorIds: descriptors.filter((item) => item.commandReadinessStatus === "waiting_for_evidence").map((item) => item.descriptorId),
    blockedDescriptorIds: descriptors.filter((item) => item.commandReadinessStatus === "blocked_by_policy").map((item) => item.descriptorId),
    failedDescriptorIds: descriptors.filter((item) => item.commandReadinessStatus === "failed_metadata_check").map((item) => item.descriptorId),
    declaredCommandIds: descriptors.map((item) => item.declaredCommandId),
    commandTextEvidenceIds: descriptors.map((item) => item.commandTextEvidenceId),
    exitCodeEvidenceIds: descriptors.map((item) => item.exitCodeEvidenceId),
    statusEvidenceIds: descriptors.map((item) => item.statusEvidenceId),
    outputPointerIds: descriptors.map((item) => item.outputPointerId),
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function ciDescriptor(overrides: Partial<ContinuousIntegrationStatusPointerDescriptor> = {}): ContinuousIntegrationStatusPointerDescriptor {
  return {
    descriptorId: "ci_descriptor_src_index",
    sourceCommandDescriptorId: "command_descriptor_src_index",
    sourceCommandReadinessResultId: "command_readiness_v081",
    providerId: "ci_provider_src_index",
    ciRunId: "ci_run_src_index",
    ciJobId: "ci_job_src_index",
    checkName: "ci_check_src_index",
    statusEvidenceId: "ci_status_src_index",
    conclusionEvidenceId: "ci_conclusion_src_index",
    commitShaEvidenceId: "ci_commit_src_index",
    branchEvidenceId: "ci_branch_src_index",
    logPointerId: "ci_log_src_index",
    artifactPointerId: "ci_artifact_src_index",
    ciStatusKind: "declared",
    ciReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "ci_status_pointer",
    rawContentAllowed: false,
    ...overrides
  };
}

function ciReadiness(overrides: Partial<ContinuousIntegrationStatusReadinessResult> = {}): ContinuousIntegrationStatusReadinessResult {
  const descriptors = overrides.descriptors ?? [ciDescriptor()];
  return {
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    readinessResultId: "ci_readiness_v082",
    policyId: "ci_policy_v082",
    commandReadinessResultId: "command_readiness_v081",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.filter((item) => item.ciReadinessStatus === "ready_for_policy").map((item) => item.descriptorId),
    waitingDescriptorIds: descriptors.filter((item) => item.ciReadinessStatus === "waiting_for_evidence").map((item) => item.descriptorId),
    blockedDescriptorIds: descriptors.filter((item) => item.ciReadinessStatus === "blocked_by_policy").map((item) => item.descriptorId),
    failedDescriptorIds: descriptors.filter((item) => item.ciReadinessStatus === "failed_metadata_check").map((item) => item.descriptorId),
    providerIds: descriptors.map((item) => item.providerId),
    ciRunIds: descriptors.map((item) => item.ciRunId),
    ciJobIds: descriptors.map((item) => item.ciJobId),
    checkNames: descriptors.map((item) => item.checkName),
    statusEvidenceIds: descriptors.map((item) => item.statusEvidenceId),
    conclusionEvidenceIds: descriptors.map((item) => item.conclusionEvidenceId),
    commitShaEvidenceIds: descriptors.map((item) => item.commitShaEvidenceId),
    branchEvidenceIds: descriptors.map((item) => item.branchEvidenceId),
    logPointerIds: descriptors.map((item) => item.logPointerId),
    artifactPointerIds: descriptors.map((item) => item.artifactPointerId),
    canInvokeContinuousIntegration: false,
    canReadContinuousIntegrationLog: false,
    canValidateContinuousIntegrationOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function descriptor(overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}): ProofOwnedEvidenceBindingCandidateDescriptor {
  return {
    candidateId: "binding_candidate_handoff_item_src_index",
    sourceHandoffItemId: "handoff_item_src_index",
    sourceInventoryItemId: "src_index",
    selectedReadItemId: "item_select_src_index",
    selectedEvidenceRequestId: "select_src_index",
    targetEvidenceId: "evidence_src_index",
    expectedAuthority: "A0",
    evidenceKind: "source_file",
    pointerKind: "workspace_inventory_pointer",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "0123456789abcdef",
    candidateStatus: "ready_for_binding_review",
    blockedReason: "none",
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    ...overrides
  };
}

function result(overrides: Partial<ProofOwnedEvidenceBindingCandidateResult> = {}): ProofOwnedEvidenceBindingCandidateResult {
  const candidates = overrides.candidates ?? [descriptor()];
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    resultId: "binding_candidate_result_v085",
    policyId: "binding_candidate_policy_v085",
    handoffResultId: "handoff_result_v079",
    diffReadinessResultId: "diff_readiness_v080",
    commandReadinessResultId: "command_readiness_v081",
    ciReadinessResultId: "ci_readiness_v082",
    inventoryResultId: "inventory_result_v083",
    selectedReadResultId: "selected_read_result_v084",
    status: "ready",
    candidates,
    readyCandidateIds: candidates.filter((item) => item.candidateStatus === "ready_for_binding_review").map((item) => item.candidateId),
    waitingCandidateIds: candidates.filter((item) => item.candidateStatus === "waiting_for_evidence").map((item) => item.candidateId),
    blockedCandidateIds: candidates.filter((item) => item.candidateStatus === "blocked_by_policy").map((item) => item.candidateId),
    failedCandidateIds: candidates.filter((item) => item.candidateStatus === "failed_metadata_check").map((item) => item.candidateId),
    targetEvidenceIds: candidates.map((item) => item.targetEvidenceId),
    selectedReadItemIds: candidates.map((item) => item.selectedReadItemId),
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function auditResult(overrides: Partial<ProofOwnedEvidenceBindingCandidateAuditResult> = {}): ProofOwnedEvidenceBindingCandidateAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    status: "passed",
    resultId: "binding_candidate_result_v085",
    policyId: "binding_candidate_policy_v085",
    checkedCandidateIds: ["binding_candidate_handoff_item_src_index"],
    checkedTargetEvidenceIds: ["evidence_src_index"],
    checkedSelectedReadItemIds: ["item_select_src_index"],
    duplicateCandidateIds: [],
    duplicateTargetEvidenceIds: [],
    sourceMismatchCandidateIds: [],
    targetMismatchCandidateIds: [],
    authorityBlockedCandidateIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_candidate_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function build(overrides: {
  policy?: Partial<ProofOwnedEvidenceBindingCandidatePolicy>;
  handoff?: Partial<ProofOwnedEvidencePointerHandoffResult>;
  diff?: Partial<DeterministicDiffReadinessResult>;
  command?: Partial<VerificationCommandReadinessResult>;
  ci?: Partial<ContinuousIntegrationStatusReadinessResult>;
  inventory?: Partial<ReadOnlyWorkspaceInventoryAdapterResult>;
  selected?: Partial<SelectedEvidenceReaderResult>;
} = {}) {
  return buildProofOwnedEvidenceBindingCandidateResult(
    policy(overrides.policy),
    handoffResult(overrides.handoff),
    diffReadiness(overrides.diff),
    commandReadiness(overrides.command),
    ciReadiness(overrides.ci),
    inventoryResult(overrides.inventory),
    selectedReadResult(overrides.selected)
  );
}

describe("v0.85 - project development feedback proof-owned evidence binding candidate contracts", () => {
  it("exports the v0.85 version and central candidate surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION).toBe("0.85");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION
    );
    expect(centralContracts.validateProofOwnedEvidenceBindingCandidatePolicy).toBe(validateProofOwnedEvidenceBindingCandidatePolicy);
    expect(centralContracts.validateProofOwnedEvidenceBindingCandidateDescriptor).toBe(validateProofOwnedEvidenceBindingCandidateDescriptor);
    expect(centralContracts.validateProofOwnedEvidenceBindingCandidateResult).toBe(validateProofOwnedEvidenceBindingCandidateResult);
    expect(centralContracts.validateProofOwnedEvidenceBindingCandidateAuditResult).toBe(validateProofOwnedEvidenceBindingCandidateAuditResult);
    expect(centralContracts.buildProofOwnedEvidenceBindingCandidateResult).toBe(buildProofOwnedEvidenceBindingCandidateResult);
    expect(centralContracts.auditProofOwnedEvidenceBindingCandidates).toBe(auditProofOwnedEvidenceBindingCandidates);
  });

  it("validates policy, descriptor, result, audit, and JSON parsers", () => {
    expect(validateProofOwnedEvidenceBindingCandidatePolicy(policy()).policyId).toBe("binding_candidate_policy_v085");
    expect(validateProofOwnedEvidenceBindingCandidateDescriptor(descriptor()).candidateId).toBe("binding_candidate_handoff_item_src_index");
    expect(validateProofOwnedEvidenceBindingCandidateResult(result()).resultId).toBe("binding_candidate_result_v085");
    expect(validateProofOwnedEvidenceBindingCandidateAuditResult(auditResult()).status).toBe("passed");
    expect(parseProofOwnedEvidenceBindingCandidatePolicyText(JSON.stringify(policy())).policyId).toBe("binding_candidate_policy_v085");
    expect(parseProofOwnedEvidenceBindingCandidateDescriptorText(JSON.stringify(descriptor())).candidateId).toBe("binding_candidate_handoff_item_src_index");
    expect(parseProofOwnedEvidenceBindingCandidateResultText(JSON.stringify(result())).resultId).toBe("binding_candidate_result_v085");
    expect(parseProofOwnedEvidenceBindingCandidateAuditResultText(JSON.stringify(auditResult())).status).toBe("passed");
  });

  it.each([
    { name: "unknown fields", validate: () => validateProofOwnedEvidenceBindingCandidatePolicy({ ...policy(), extra: true }) },
    { name: "invalid compact id", validate: () => validateProofOwnedEvidenceBindingCandidatePolicy({ ...policy(), policyId: "Bad Id" }) },
    { name: "empty allowed authorities", validate: () => validateProofOwnedEvidenceBindingCandidatePolicy({ ...policy(), allowedAuthorities: [] }) },
    { name: "A2 policy authority", validate: () => validateProofOwnedEvidenceBindingCandidatePolicy({ ...policy(), allowedAuthorities: ["A0", "A2"] }) },
    { name: "ready with A2", validate: () => validateProofOwnedEvidenceBindingCandidateDescriptor({ ...descriptor(), expectedAuthority: "A2" }) },
    { name: "ready without hash", validate: () => validateProofOwnedEvidenceBindingCandidateDescriptor({ ...descriptor(), selectedReadHashStrategy: "none", selectedReadHashValue: "" }) },
    { name: "ready with blocked reason", validate: () => validateProofOwnedEvidenceBindingCandidateDescriptor({ ...descriptor(), blockedReason: "selected_read_missing" }) },
    { name: "waiting with none reason", validate: () => validateProofOwnedEvidenceBindingCandidateDescriptor({ ...descriptor(), candidateStatus: "waiting_for_evidence", blockedReason: "none" }) },
    { name: "canBindNow true", validate: () => validateProofOwnedEvidenceBindingCandidateResult({ ...result(), canBindNow: true }) },
    { name: "canWriteLedger true", validate: () => validateProofOwnedEvidenceBindingCandidateResult({ ...result(), canWriteLedger: true }) },
    { name: "canCloseObligations true", validate: () => validateProofOwnedEvidenceBindingCandidateResult({ ...result(), canCloseObligations: true }) },
    { name: "rawContentAllowed true", validate: () => validateProofOwnedEvidenceBindingCandidateDescriptor({ ...descriptor(), rawContentAllowed: true }) },
    { name: "selected read hash proof claim", validate: () => validateProofOwnedEvidenceBindingCandidateResult({ ...result(), selectedReadHashIsProof: true }) },
    { name: "duplicate candidate ids", validate: () => validateProofOwnedEvidenceBindingCandidateResult(result({ candidates: [descriptor(), descriptor()] })) },
    { name: "raw carrier field", validate: () => validateProofOwnedEvidenceBindingCandidatePolicy({ ...policy(), rawText: "x" }) },
    { name: "proof evidence claim", validate: () => validateProofOwnedEvidenceBindingCandidateAuditResult(auditResult({ notes: ["metadata is proof evidence"] })) },
    { name: "obligation closure claim", validate: () => validateProofOwnedEvidenceBindingCandidateAuditResult(auditResult({ notes: ["obligations are closed"] })) }
  ])("rejects invalid candidate metadata: $name", ({ validate }) => {
    expect(validate).toThrow();
  });

  it("builds ready, waiting, blocked, and failed candidate results from v0.79 through v0.84 metadata", () => {
    expect(build()).toMatchObject({
      status: "ready",
      readyCandidateIds: ["binding_candidate_handoff_item_src_index"],
      canBindNow: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      candidates: [
        expect.objectContaining({
          candidateStatus: "ready_for_binding_review",
          selectedReadHashStrategy: "sha256",
          selectedReadHashValue: "0123456789abcdef",
          selectedReadHashIsProof: false
        })
      ]
    });

    expect(
      build({
        selected: { status: "blocked", items: [selectedItem({ readStatus: "missing", exists: false, contentHashStrategy: "none", contentHashValue: "" })] }
      })
    ).toMatchObject({
      status: "partial",
      waitingCandidateIds: ["binding_candidate_handoff_item_src_index"],
      candidates: [expect.objectContaining({ candidateStatus: "waiting_for_evidence", blockedReason: "selected_read_missing" })]
    });

    expect(
      build({
        selected: { status: "blocked", items: [selectedItem({ readStatus: "denied", deniedReason: "denied_pattern", contentHashStrategy: "none", contentHashValue: "" })] }
      })
    ).toMatchObject({
      status: "blocked",
      blockedCandidateIds: ["binding_candidate_handoff_item_src_index"],
      candidates: [expect.objectContaining({ candidateStatus: "blocked_by_policy", blockedReason: "selected_read_denied" })]
    });

    expect(
      build({
        selected: { status: "partial", items: [selectedItem({ readStatus: "hash_mismatch", deniedReason: "hash_mismatch", contentHashStrategy: "none", contentHashValue: "" })] }
      })
    ).toMatchObject({
      status: "failed",
      failedCandidateIds: ["binding_candidate_handoff_item_src_index"],
      candidates: [expect.objectContaining({ candidateStatus: "failed_metadata_check", blockedReason: "hash_mismatch" })]
    });
  });

  it("keeps A2 through A4 authority out of ready candidates", () => {
    for (const authority of ["A2", "A3", "A4"] as const) {
      expect(
        build({
          selected: { items: [selectedItem({ expectedAuthority: authority })] }
        })
      ).toMatchObject({
        status: "blocked",
        blockedCandidateIds: ["binding_candidate_handoff_item_src_index"],
        candidates: [expect.objectContaining({ candidateStatus: "blocked_by_policy", blockedReason: "authority_not_allowed" })]
      });
    }
  });

  it("waits on upstream waiting and fails source, target, duplicate, raw, and unsafe flag metadata", () => {
    expect(
      build({
        diff: {
          status: "partial",
          descriptors: [diffDescriptor({ diffReadinessStatus: "waiting_for_state", blockedReason: "missing_changed_files_evidence" })]
        }
      })
    ).toMatchObject({
      status: "partial",
      candidates: [expect.objectContaining({ candidateStatus: "waiting_for_evidence", blockedReason: "upstream_waiting" })]
    });

    expect(
      build({
        selected: { items: [selectedItem({ sourceInventoryItemId: "other_inventory_item" })] }
      })
    ).toMatchObject({
      status: "failed",
      candidates: [expect.objectContaining({ candidateStatus: "failed_metadata_check", blockedReason: "source_link_mismatch" })]
    });

    expect(
      build({
        selected: { items: [selectedItem({ targetEvidenceId: "other_evidence_id" })] }
      })
    ).toMatchObject({
      status: "failed",
      candidates: [expect.objectContaining({ candidateStatus: "failed_metadata_check", blockedReason: "target_evidence_id_mismatch" })]
    });

    expect(
      build({
        handoff: {
          items: [
            handoffItem(),
            handoffItem({
              handoffItemId: "handoff_item_src_copy",
              sourceBridgeItemId: "bridge_item_src_copy",
              sourceProjectionItemId: "projection_item_src_copy"
            })
          ]
        },
        selected: {
          items: [
            selectedItem(),
            selectedItem({
              itemId: "item_select_src_copy",
              selectedEvidenceRequestId: "select_src_copy"
            })
          ]
        }
      })
    ).toMatchObject({
      status: "failed",
      failedCandidateIds: ["binding_candidate_handoff_item_src_index", "binding_candidate_handoff_item_src_copy"]
    });

    expect(() =>
      build({
        selected: { items: [{ ...selectedItem(), rawContentReturned: true } as unknown as SelectedEvidenceReaderItem] }
      })
    ).toThrow("rawContentReturned");

    expect(() => build({ policy: { canBindNow: true as false } })).toThrow("canBindNow");
  });

  it("audits passed, partial, blocked, and failed candidate metadata", () => {
    const ready = build();
    expect(
      auditProofOwnedEvidenceBindingCandidates(
        policy(),
        ready,
        handoffResult(),
        diffReadiness(),
        commandReadiness(),
        ciReadiness(),
        inventoryResult(),
        selectedReadResult()
      )
    ).toMatchObject({
      status: "passed",
      checkedCandidateIds: ["binding_candidate_handoff_item_src_index"],
      checkedTargetEvidenceIds: ["evidence_src_index"],
      checkedSelectedReadItemIds: ["item_select_src_index"]
    });

    const waiting = result({
      status: "partial",
      candidates: [descriptor({ candidateStatus: "waiting_for_evidence", blockedReason: "selected_read_missing", selectedReadItemId: "missing_selected_read_item" })],
      readyCandidateIds: [],
      waitingCandidateIds: ["binding_candidate_handoff_item_src_index"],
      selectedReadItemIds: ["missing_selected_read_item"]
    });
    expect(
      auditProofOwnedEvidenceBindingCandidates(
        policy(),
        waiting,
        handoffResult(),
        diffReadiness(),
        commandReadiness(),
        ciReadiness(),
        inventoryResult(),
        selectedReadResult({ items: [] })
      )
    ).toMatchObject({ status: "partial" });

    const blocked = result({
      status: "blocked",
      candidates: [descriptor({ candidateStatus: "blocked_by_policy", blockedReason: "selected_read_denied" })],
      readyCandidateIds: [],
      blockedCandidateIds: ["binding_candidate_handoff_item_src_index"]
    });
    expect(
      auditProofOwnedEvidenceBindingCandidates(
        policy(),
        blocked,
        handoffResult(),
        diffReadiness(),
        commandReadiness(),
        ciReadiness(),
        inventoryResult(),
        selectedReadResult({ status: "blocked", items: [selectedItem({ readStatus: "denied", deniedReason: "denied_pattern", contentHashStrategy: "none", contentHashValue: "" })] })
      )
    ).toMatchObject({ status: "blocked" });

    const failed = result({
      status: "failed",
      candidates: [descriptor({ selectedReadItemId: "item_select_other", candidateStatus: "failed_metadata_check", blockedReason: "source_link_mismatch" })],
      readyCandidateIds: [],
      failedCandidateIds: ["binding_candidate_handoff_item_src_index"],
      selectedReadItemIds: ["item_select_other"]
    });
    expect(
      auditProofOwnedEvidenceBindingCandidates(
        policy(),
        failed,
        handoffResult(),
        diffReadiness(),
        commandReadiness(),
        ciReadiness(),
        inventoryResult(),
        selectedReadResult()
      )
    ).toMatchObject({
      status: "failed",
      sourceMismatchCandidateIds: ["binding_candidate_handoff_item_src_index"]
    });
  });

  it("documents v0.85 capability while preserving proof-runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "proof-owned evidence binding candidate rule", "implemented");
    for (const capability of [
      "proof-owned evidence binding",
      "production active runtime loop",
      "real command execution adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    for (const doc of [systemMap, capabilityMap, readme, structure]) {
      expect(doc).toContain("v0.85");
      expect(doc).toContain("proof-owned evidence binding candidate rule");
      expect(doc).toContain("selected-read metadata");
      expect(doc).toContain("not proof evidence");
    }
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule");
    expect(systemMap).toContain("canBindNow`, `canWriteLedger`, `canCloseObligations`, `rawContentAllowed`, and `selectedReadHashIsProof` remain false");
    expect(systemMap).toContain("minimal active host feedback loop");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);
  });

  it("keeps new files free of blocked text and raw carrier fields", async () => {
    const files = [THIS_TEST_PATH, SOURCE_PATH];

    for (const file of files) {
      const content = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_TEXT) {
        expect(content).not.toContain(forbidden);
      }
      for (const key of RAW_CARRIER_KEYS) {
        expect(content).not.toContain(`"${key}":`);
      }
    }
  });
});
