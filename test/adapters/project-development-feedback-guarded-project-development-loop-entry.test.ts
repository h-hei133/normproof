import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
  type ContinuousIntegrationStatusPointerDescriptor,
  type ContinuousIntegrationStatusReadinessResult
} from "../../src/contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.js";
import {
  DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
  type DeterministicDiffPointerDescriptor,
  type DeterministicDiffReadinessResult
} from "../../src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
  type GuardedLoopEntryPolicy
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
  PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
  type ProofOwnedBindingApprovalGatePolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
  PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
  type ProofOwnedBindingDryRunPolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidatePolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
  PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
  PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
  type ProofOwnedShadowBindingPolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  type ShadowLedgerBindingPolicy,
  type ShadowObligationProjection
} from "../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
  SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
  SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
  type SidecarShadowBindingArtifactPolicy
} from "../../src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
  VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandReadinessResult
} from "../../src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type SelectedEvidenceReaderAdapterPolicy,
  type SelectedEvidenceReaderRequest
} from "../../src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.js";
import {
  runGuardedProjectDevelopmentLoopEntry,
  type GuardedProjectDevelopmentLoopEntryInput
} from "../../src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.js";

const FIXTURE_ROOT = resolve("test/fixtures/project-development-feedback/minimal-active-host-feedback-loop");
const SOURCE_PATH = "src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts";
const SOURCE_DIR = "src/adapters/project-development-feedback/guarded-project-development-loop-entry";
const CREATED_AT = "2026-07-07T00:00:00.000Z";

async function sourceFiles(): Promise<string[]> {
  return (await readdir(SOURCE_DIR))
    .filter((file) => file.endsWith(".ts"))
    .map((file) => `${SOURCE_DIR}/${file}`)
    .sort();
}

async function sourceText(): Promise<string> {
  return (await Promise.all((await sourceFiles()).map((file) => readFile(file, "utf8")))).join("\n");
}

function sourceItemId(path: string): string {
  return `item_${path.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}_1`;
}

function inventoryPolicy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v092",
    workspaceRootId: "workspace_root_v092",
    allowedPathPatterns: ["**"],
    deniedPathPatterns: [],
    maxInventoryItems: 10,
    maxMetadataBytes: 20_000,
    pathContainmentRequired: true,
    followSymlinksAllowed: false,
    fileBodyReadingAllowed: false,
    proofArtifactWritingAllowed: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryRequest(requestedPaths: readonly string[]): ReadOnlyWorkspaceInventoryAdapterRequest {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    requestId: "inventory_request_v092",
    runId: "run_v092",
    sessionId: "session_v092",
    loopId: "loop_v092",
    policyId: "inventory_policy_v092",
    workspaceObservationRequestId: "workspace_request_v092",
    requestedPaths: [...requestedPaths],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function selectedEvidencePolicy(overrides: Partial<SelectedEvidenceReaderAdapterPolicy> = {}): SelectedEvidenceReaderAdapterPolicy {
  return {
    policyId: "selected_reader_policy_v092",
    allowedEvidenceKinds: ["source_file", "config_file", "verification_status_file", "changed_files_manifest", "artifact_pointer"],
    deniedEvidenceKinds: [],
    allowedPathPatterns: ["**"],
    deniedPathPatterns: [],
    maxSelectedEvidenceItems: 10,
    maxReadBytesPerItem: 256,
    maxTotalReadBytes: 512,
    requireInventoryAcceptedItem: true,
    requirePathContainment: true,
    directoryReadAllowed: false,
    bulkReadAllowed: false,
    rawContentReturnAllowed: false,
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function selectedRequest(sourceInventoryItemId: string, requestedPath: string, overrides: Partial<SelectedEvidenceReaderRequest> = {}): SelectedEvidenceReaderRequest {
  return {
    selectedEvidenceRequestId: `select_${sourceInventoryItemId.replace(/^item_/, "")}`,
    sourceInventoryItemId,
    targetEvidenceId: "git_status_after",
    requestedPath,
    evidenceKind: "verification_status_file",
    expectedAuthority: "A0",
    maxReadBytes: 256,
    expectedHashValue: "",
    createdAt: CREATED_AT,
    rawContentReturnAllowed: false,
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function bindingCandidatePolicy(overrides: Partial<ProofOwnedEvidenceBindingCandidatePolicy> = {}): ProofOwnedEvidenceBindingCandidatePolicy {
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    policyId: "binding_candidate_policy_v092",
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

function dryRunPolicy(overrides: Partial<ProofOwnedBindingDryRunPolicy> = {}): ProofOwnedBindingDryRunPolicy {
  return {
    contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    policyId: "binding_dry_policy_v092",
    allowedAuthorities: ["A0", "A1"],
    requireReadyCandidate: true,
    requireFeedbackContinueAllowed: true,
    requireHashMetadata: true,
    requireCleanSourceTargetLinks: true,
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function approvalGatePolicy(overrides: Partial<ProofOwnedBindingApprovalGatePolicy> = {}): ProofOwnedBindingApprovalGatePolicy {
  return {
    contract: PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    policyId: "binding_approval_gate_policy_v092",
    allowedAuthorities: ["A0", "A1"],
    requireAcceptedDryRun: true,
    requirePassedDryRunAudit: true,
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireHashMetadata: true,
    requireCleanSourceTargetLinks: true,
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function shadowBindingPolicy(overrides: Partial<ProofOwnedShadowBindingPolicy> = {}): ProofOwnedShadowBindingPolicy {
  return {
    contract: PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    policyId: "shadow_binding_record_policy_v092",
    requireApprovalGateAuditPassed: true,
    requireSourceLinks: true,
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function shadowLedgerPolicy(overrides: Partial<ShadowLedgerBindingPolicy> = {}): ShadowLedgerBindingPolicy {
  return {
    contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    policyId: "shadow_ledger_binding_policy_v092",
    requireShadowBindingAuditPassed: true,
    requireMatchingProjection: true,
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function sidecarArtifactPolicy(overrides: Partial<SidecarShadowBindingArtifactPolicy> = {}): SidecarShadowBindingArtifactPolicy {
  return {
    contract: SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    policyId: "sidecar_shadow_binding_artifact_policy_v092",
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    includeShadowBindingResult: true,
    includeShadowBindingAudit: true,
    includeShadowLedgerBindingResult: true,
    includeShadowLedgerBindingAudit: true,
    deterministicJson: true,
    artifactOnly: true,
    sidecarVisible: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function guardedPolicy(overrides: Partial<GuardedLoopEntryPolicy> = {}): GuardedLoopEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    policyId: "guarded_loop_entry_policy_v092",
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireAcceptedDryRun: true,
    requireApprovedApprovalGate: true,
    requireReadyShadowBinding: true,
    allowPartialShadowLedger: true,
    requireValidSidecarArtifact: true,
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function projection(): ShadowObligationProjection {
  return {
    projectionId: "projection_git_status_after",
    obligationId: "obligation_git_status_after",
    targetEvidenceId: "git_status_after",
    requiredAuthority: "A0",
    requiredHashStrategy: "sha256",
    acceptsShadowBinding: true
  };
}

function handoffItem(sourceInventoryItemId: string): ProofOwnedEvidencePointerHandoffItem {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  return {
    handoffItemId: `handoff_item_${suffix}`,
    sourceBridgeItemId: `bridge_item_${suffix}`,
    sourceProjectionItemId: `projection_item_${suffix}`,
    sourceInventoryItemId,
    sourceWorkspaceItemId: `workspace_${suffix}`,
    proposedEvidenceId: "git_status_after",
    targetEvidenceId: "git_status_after",
    expectedAuthority: "A0",
    pointerKind: "workspace_inventory_pointer",
    handoffStatus: "ready_for_proof_owner",
    blockedReason: "none",
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false
  };
}

function handoffResult(sourceInventoryItemId: string): ProofOwnedEvidencePointerHandoffResult {
  const items = [handoffItem(sourceInventoryItemId)];
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: "handoff_result_v092",
    handoffRequestId: "handoff_request_v092",
    status: "ready",
    items,
    readyItemIds: items.map((item) => item.handoffItemId),
    waitingItemIds: [],
    blockedItemIds: [],
    failedItemIds: [],
    targetEvidenceIds: items.map((item) => item.targetEvidenceId),
    sourceProjectionItemIds: items.map((item) => item.sourceProjectionItemId),
    sourceBridgeItemIds: items.map((item) => item.sourceBridgeItemId),
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function diffReadiness(sourceInventoryItemId: string): DeterministicDiffReadinessResult {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  const descriptors: DeterministicDiffPointerDescriptor[] = [
    {
      descriptorId: `diff_descriptor_${suffix}`,
      sourceHandoffItemId: `handoff_item_${suffix}`,
      targetEvidenceId: "git_status_after",
      changedFilesEvidenceId: `changed_files_${suffix}`,
      beforeStateEvidenceId: `before_${suffix}`,
      afterStateEvidenceId: `after_${suffix}`,
      pathId: sourceInventoryItemId,
      normalizedPath: "src/index.ts",
      pathStatus: "allowed",
      diffReadinessStatus: "ready_for_policy",
      blockedReason: "none",
      expectedAuthority: "A0",
      pointerKind: "diff_pointer",
      rawContentAllowed: false
    }
  ];
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: "diff_readiness_v092",
    policyId: "diff_policy_v092",
    handoffResultId: "handoff_result_v092",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.map((item) => item.descriptorId),
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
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
    noRuntimeProofBehavior: true
  };
}

function commandReadiness(sourceInventoryItemId: string): VerificationCommandReadinessResult {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  const descriptors: VerificationCommandObservationDescriptor[] = [
    {
      descriptorId: `command_descriptor_${suffix}`,
      sourceDiffDescriptorId: `diff_descriptor_${suffix}`,
      sourceHandoffItemId: `handoff_item_${suffix}`,
      declaredCommandId: `command_${suffix}`,
      commandTextEvidenceId: `command_text_${suffix}`,
      exitCodeEvidenceId: `exit_code_${suffix}`,
      statusEvidenceId: `status_${suffix}`,
      outputPointerId: `output_${suffix}`,
      commandClass: "test",
      commandObservationStatus: "declared",
      commandReadinessStatus: "ready_for_policy",
      blockedReason: "none",
      expectedAuthority: "A0",
      pointerKind: "verification_command_status",
      rawContentAllowed: false
    }
  ];
  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: "command_readiness_v092",
    policyId: "command_policy_v092",
    diffReadinessResultId: "diff_readiness_v092",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.map((item) => item.descriptorId),
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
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
    noRuntimeProofBehavior: true
  };
}

function continuousIntegrationReadiness(sourceInventoryItemId: string): ContinuousIntegrationStatusReadinessResult {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  const descriptors: ContinuousIntegrationStatusPointerDescriptor[] = [
    {
      descriptorId: `ci_descriptor_${suffix}`,
      sourceCommandDescriptorId: `command_descriptor_${suffix}`,
      sourceCommandReadinessResultId: "command_readiness_v092",
      providerId: `ci_provider_${suffix}`,
      ciRunId: `ci_run_${suffix}`,
      ciJobId: `ci_job_${suffix}`,
      checkName: `ci_check_${suffix}`,
      statusEvidenceId: `ci_status_${suffix}`,
      conclusionEvidenceId: `ci_conclusion_${suffix}`,
      commitShaEvidenceId: `ci_commit_${suffix}`,
      branchEvidenceId: `ci_branch_${suffix}`,
      logPointerId: `ci_log_${suffix}`,
      artifactPointerId: `ci_artifact_${suffix}`,
      ciStatusKind: "declared",
      ciReadinessStatus: "ready_for_policy",
      blockedReason: "none",
      expectedAuthority: "A0",
      pointerKind: "ci_status_pointer",
      rawContentAllowed: false
    }
  ];
  return {
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    readinessResultId: "ci_readiness_v092",
    policyId: "ci_policy_v092",
    commandReadinessResultId: "command_readiness_v092",
    status: "ready",
    descriptors,
    readyDescriptorIds: descriptors.map((item) => item.descriptorId),
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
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
    noRuntimeProofBehavior: true
  };
}

function inputForPath(
  hostStepKind: GuardedProjectDevelopmentLoopEntryInput["hostStepKind"],
  requestedPath: string,
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[],
  overrides: Partial<GuardedProjectDevelopmentLoopEntryInput> = {}
): GuardedProjectDevelopmentLoopEntryInput {
  const itemId = sourceItemId(requestedPath);
  return {
    loopRunId: "loop_run_v092",
    workspaceBasePath: FIXTURE_ROOT,
    hostStepId: "host_step_v092",
    hostStepKind,
    requestedPaths: [requestedPath],
    selectedEvidenceRequests,
    inventoryPolicy: inventoryPolicy(),
    inventoryRequest: inventoryRequest([requestedPath]),
    selectedEvidencePolicy: selectedEvidencePolicy(),
    bindingCandidatePolicy: bindingCandidatePolicy(),
    dryRunPolicy: dryRunPolicy(),
    approvalGatePolicy: approvalGatePolicy(),
    shadowBindingPolicy: shadowBindingPolicy(),
    shadowLedgerPolicy: shadowLedgerPolicy(),
    sidecarArtifactPolicy: sidecarArtifactPolicy(),
    guardedLoopEntryPolicy: guardedPolicy(),
    obligationProjections: [projection()],
    upstreamMetadata: {
      handoffResult: handoffResult(itemId),
      diffReadinessResult: diffReadiness(itemId),
      commandReadinessResult: commandReadiness(itemId),
      continuousIntegrationReadinessResult: continuousIntegrationReadiness(itemId)
    },
    artifactCreatedAt: CREATED_AT,
    loopCreatedAt: CREATED_AT,
    ...overrides
  };
}

describe("project-development guarded loop entry adapter", () => {
  it("returns guarded_continue with feedback and sidecar artifact output for a safe repair step", async () => {
    const itemId = sourceItemId("src/index.ts");
    const output = await runGuardedProjectDevelopmentLoopEntry(inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")]));

    expect(output.guardedLoopEntryResult.status).toBe("guarded_continue");
    expect(output.guardedLoopEntryResult.nextAction).toBe("continue");
    expect(output.guardedLoopEntryAudit.status).toBe("passed");
    expect(output.feedbackResult.status).toBe("continue_allowed");
    expect(output.shadowArtifactOutput?.artifactName).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME);
    expect(output.shadowArtifactOutput?.artifactCreatedAt).toBe(CREATED_AT);
    expect(output.shadowArtifactOutput?.artifact.artifactCreatedAt).toBe(CREATED_AT);
    expect(output.guardedLoopEntryResult.stageSummaries.map((entry) => entry.stageName)).toEqual([
      "inventory",
      "selected_evidence_read",
      "binding_candidate",
      "feedback",
      "dry_run",
      "approval_gate",
      "shadow_binding",
      "shadow_ledger_binding",
      "sidecar_shadow_artifact"
    ]);
  });

  it("returns guarded_repair for missing selected evidence", async () => {
    const output = await runGuardedProjectDevelopmentLoopEntry(inputForPath("work_step", "src/index.ts", []));

    expect(output.guardedLoopEntryResult.status).toBe("guarded_repair");
    expect(output.guardedLoopEntryResult.nextAction).toBe("repair");
    expect(output.feedbackResult.status).toBe("repair_required");
    expect(output.guardedLoopEntryResult.repairItems).toContainEqual(expect.objectContaining({ repairReason: "missing_selected_evidence" }));
  });

  it("returns guarded_blocked for a finalization attempt", async () => {
    const itemId = sourceItemId("src/index.ts");
    const output = await runGuardedProjectDevelopmentLoopEntry(inputForPath("finalization_attempt", "src/index.ts", [selectedRequest(itemId, "src/index.ts")]));

    expect(output.guardedLoopEntryResult.status).toBe("guarded_blocked");
    expect(output.guardedLoopEntryResult.nextAction).toBe("stop");
    expect(output.guardedLoopEntryResult.blockedReasons).toContainEqual(expect.objectContaining({ blockedReason: "finalization_attempt" }));
    expect(output.guardedLoopEntryResult.finalizationAllowed).toBe(false);
  });

  it("returns guarded_failed when sidecar artifact policy claims proof evidence", async () => {
    const itemId = sourceItemId("src/index.ts");
    const output = await runGuardedProjectDevelopmentLoopEntry(
      inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")], {
        sidecarArtifactPolicy: { ...sidecarArtifactPolicy(), proofEvidence: true } as unknown as SidecarShadowBindingArtifactPolicy
      })
    );

    expect(output.guardedLoopEntryResult.status).toBe("guarded_failed");
    expect(output.guardedLoopEntryResult.nextAction).toBe("stop");
    expect(output.guardedLoopEntryAudit.status).toBe("failed");
    expect(output.shadowArtifactOutput).toBeUndefined();
  });

  it("does not write proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, or expose a public command", async () => {
    const itemId = sourceItemId("src/index.ts");
    await runGuardedProjectDevelopmentLoopEntry(inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")]));
    const source = await sourceText();

    expect(existsSync(resolve(FIXTURE_ROOT, "verdict.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "ledger.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "context-bundle.json"))).toBe(false);
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toContain("package.json");
    expect(source).toContain("observeReadOnlyWorkspaceInventory");
    expect(source).toContain("observeSelectedEvidenceReads");
    expect(source).toContain("buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata");
    expect(source).not.toContain("runMinimalActiveHostFeedbackLoop(");
    expect(source).toContain("buildProjectDevelopmentSidecarShadowBindingArtifactOutput");
  });

  it("keeps adapter responsibilities split into focused internal files", async () => {
    await expect(sourceFiles()).resolves.toEqual([
      `${SOURCE_DIR}/blocked-reasons.ts`,
      `${SOURCE_DIR}/index.ts`,
      `${SOURCE_DIR}/input.ts`,
      `${SOURCE_DIR}/observed-metadata.ts`,
      `${SOURCE_DIR}/repairs.ts`,
      `${SOURCE_DIR}/result.ts`,
      `${SOURCE_DIR}/stages.ts`
    ]);
  });
});
