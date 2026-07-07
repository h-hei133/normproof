import { createHash } from "node:crypto";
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
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
  VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
  type VerificationCommandObservationDescriptor,
  type VerificationCommandReadinessResult
} from "../../src/contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type SelectedEvidenceAuthority,
  type SelectedEvidenceReaderAdapterPolicy,
  type SelectedEvidenceReaderRequest
} from "../../src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION,
  runMinimalActiveHostFeedbackLoop,
  type MinimalActiveHostFeedbackLoopInput
} from "../../src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.js";

const FIXTURE_ROOT = resolve("test/fixtures/project-development-feedback/minimal-active-host-feedback-loop");
const SOURCE_PATH = "src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts";
const SOURCE_DIR = "src/adapters/project-development-feedback/minimal-active-host-feedback-loop";
const THIS_TEST_PATH = "test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";
const CREATED_AT = "2026-07-06T00:00:00.000Z";

async function sourceFiles(): Promise<string[]> {
  return (await readdir(SOURCE_DIR))
    .filter((file) => file.endsWith(".ts"))
    .map((file) => `${SOURCE_DIR}/${file}`)
    .sort();
}

async function sourceText(): Promise<string> {
  return (await Promise.all((await sourceFiles()).map((file) => readFile(file, "utf8")))).join("\n");
}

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
  [101, 118, 105, 100, 101, 110, 99, 101, 67, 111, 110, 116, 101, 110, 116],
  [115, 110, 105, 112, 112, 101, 116],
  [115, 110, 105, 112, 112, 101, 116, 115]
].map((codes) => textFromCodes(...codes));

function inventoryPolicy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v086",
    workspaceRootId: "workspace_root_v086",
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
    requestId: "inventory_request_v086",
    runId: "run_v086",
    sessionId: "session_v086",
    loopId: "loop_v086",
    policyId: "inventory_policy_v086",
    workspaceObservationRequestId: "workspace_request_v086",
    requestedPaths: [...requestedPaths],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function readerPolicy(overrides: Partial<SelectedEvidenceReaderAdapterPolicy> = {}): SelectedEvidenceReaderAdapterPolicy {
  return {
    policyId: "selected_reader_policy_v086",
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

function selectedRequest(
  sourceInventoryItemId: string,
  requestedPath: string,
  overrides: Partial<SelectedEvidenceReaderRequest> = {}
): SelectedEvidenceReaderRequest {
  return {
    selectedEvidenceRequestId: `select_${sourceInventoryItemId.replace(/^item_/, "")}`,
    sourceInventoryItemId,
    targetEvidenceId: `evidence_${sourceInventoryItemId.replace(/^item_/, "")}`,
    requestedPath,
    evidenceKind: "source_file",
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

function bindingPolicy(overrides: Partial<ProofOwnedEvidenceBindingCandidatePolicy> = {}): ProofOwnedEvidenceBindingCandidatePolicy {
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    policyId: "binding_candidate_policy_v086",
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

function handoffItem(sourceInventoryItemId: string, overrides: Partial<ProofOwnedEvidencePointerHandoffItem> = {}): ProofOwnedEvidencePointerHandoffItem {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  return {
    handoffItemId: `handoff_item_${suffix}`,
    sourceBridgeItemId: `bridge_item_${suffix}`,
    sourceProjectionItemId: `projection_item_${suffix}`,
    sourceInventoryItemId,
    sourceWorkspaceItemId: `workspace_${suffix}`,
    proposedEvidenceId: `evidence_${suffix}`,
    targetEvidenceId: `evidence_${suffix}`,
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

function handoffResult(sourceInventoryItemId: string): ProofOwnedEvidencePointerHandoffResult {
  const items = [handoffItem(sourceInventoryItemId)];
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: "handoff_result_v086",
    handoffRequestId: "handoff_request_v086",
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

function diffDescriptor(sourceInventoryItemId: string): DeterministicDiffPointerDescriptor {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  return {
    descriptorId: `diff_descriptor_${suffix}`,
    sourceHandoffItemId: `handoff_item_${suffix}`,
    targetEvidenceId: `evidence_${suffix}`,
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
  };
}

function diffReadiness(sourceInventoryItemId: string): DeterministicDiffReadinessResult {
  const descriptors = [diffDescriptor(sourceInventoryItemId)];
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: "diff_readiness_v086",
    policyId: "diff_policy_v086",
    handoffResultId: "handoff_result_v086",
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

function commandDescriptor(sourceInventoryItemId: string): VerificationCommandObservationDescriptor {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  return {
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
  };
}

function commandReadiness(sourceInventoryItemId: string): VerificationCommandReadinessResult {
  const descriptors = [commandDescriptor(sourceInventoryItemId)];
  return {
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: "command_readiness_v086",
    policyId: "command_policy_v086",
    diffReadinessResultId: "diff_readiness_v086",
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

function ciDescriptor(sourceInventoryItemId: string): ContinuousIntegrationStatusPointerDescriptor {
  const suffix = sourceInventoryItemId.replace(/^item_/, "");
  return {
    descriptorId: `ci_descriptor_${suffix}`,
    sourceCommandDescriptorId: `command_descriptor_${suffix}`,
    sourceCommandReadinessResultId: "command_readiness_v086",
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
  };
}

function ciReadiness(sourceInventoryItemId: string): ContinuousIntegrationStatusReadinessResult {
  const descriptors = [ciDescriptor(sourceInventoryItemId)];
  return {
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    readinessResultId: "ci_readiness_v086",
    policyId: "ci_policy_v086",
    commandReadinessResultId: "command_readiness_v086",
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

function sourceItemId(path: string): string {
  return `item_${path.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}_1`;
}

function inputForPath(
  hostStepKind: MinimalActiveHostFeedbackLoopInput["hostStepKind"],
  requestedPath: string,
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[],
  overrides: Partial<MinimalActiveHostFeedbackLoopInput> = {}
): MinimalActiveHostFeedbackLoopInput {
  const itemId = sourceItemId(requestedPath);
  return {
    loopRunId: "loop_run_v086",
    workspaceBasePath: FIXTURE_ROOT,
    hostStepId: "host_step_v086",
    hostStepKind,
    requestedPaths: [requestedPath],
    selectedEvidenceRequests,
    inventoryPolicy: inventoryPolicy(),
    inventoryRequest: inventoryRequest([requestedPath]),
    selectedEvidencePolicy: readerPolicy(),
    bindingCandidatePolicy: bindingPolicy(),
    upstreamMetadata: {
      handoffResult: handoffResult(itemId),
      diffReadinessResult: diffReadiness(itemId),
      commandReadinessResult: commandReadiness(itemId),
      continuousIntegrationReadinessResult: ciReadiness(itemId)
    },
    createdAt: CREATED_AT,
    ...overrides
  };
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const escaped = capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\|\\s*${escaped}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

describe("v0.86 - minimal active host feedback loop adapter", () => {
  it("returns repair_required for a work step missing selected evidence", async () => {
    const result = await runMinimalActiveHostFeedbackLoop(inputForPath("work_step", "src/index.ts", []));

    expect(result).toMatchObject({
      version: PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION,
      status: "repair_required",
      nextAction: "repair",
      continueAllowed: false,
      finalizationAllowed: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false,
      candidateAuditStatus: "partial",
      repairItems: [expect.objectContaining({ reason: "missing_selected_evidence" })]
    });
  });

  it("returns continue_allowed for a repair step after selected evidence is available", async () => {
    const itemId = sourceItemId("src/index.ts");
    const result = await runMinimalActiveHostFeedbackLoop(
      inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")])
    );

    expect(result).toMatchObject({
      status: "continue_allowed",
      nextAction: "continue",
      continueAllowed: true,
      finalizationAllowed: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false,
      repairItems: []
    });
    expect(result.inventoryResultId).toBe("loop_run_v086_inventory_result");
    expect(result.selectedReadResultId).toBe("loop_run_v086_selected_result");
    expect(result.candidateResultId).toBe("handoff_result_v086_binding_candidates");
  });

  it("blocks finalization while selected evidence remains missing", async () => {
    const result = await runMinimalActiveHostFeedbackLoop(inputForPath("finalization_attempt", "src/index.ts", []));

    expect(result).toMatchObject({
      status: "blocked",
      nextAction: "stop",
      continueAllowed: false,
      finalizationAllowed: false,
      repairItems: [expect.objectContaining({ reason: "missing_selected_evidence" })]
    });
  });

  it("returns failed for hash mismatch", async () => {
    const itemId = sourceItemId("src/index.ts");
    const result = await runMinimalActiveHostFeedbackLoop(
      inputForPath("work_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts", { expectedHashValue: "0" })])
    );

    expect(result).toMatchObject({
      status: "failed",
      nextAction: "stop",
      continueAllowed: false,
      repairItems: [expect.objectContaining({ reason: "hash_mismatch" })]
    });
  });

  it("returns blocked for denied selected evidence", async () => {
    const itemId = sourceItemId("private/secret.txt");
    const result = await runMinimalActiveHostFeedbackLoop(
      inputForPath("work_step", "private/secret.txt", [selectedRequest(itemId, "private/secret.txt")], {
        selectedEvidencePolicy: readerPolicy({ deniedPathPatterns: ["private/**"] })
      })
    );

    expect(result).toMatchObject({
      status: "blocked",
      nextAction: "stop",
      continueAllowed: false,
      repairItems: [expect.objectContaining({ reason: "denied_selected_evidence" })]
    });
  });

  it("returns blocked for A2 through A4 selected evidence authority", async () => {
    for (const authority of ["A2", "A3", "A4"] as const satisfies SelectedEvidenceAuthority[]) {
      const itemId = sourceItemId("src/index.ts");
      const result = await runMinimalActiveHostFeedbackLoop(
        inputForPath("work_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts", { expectedAuthority: authority })])
      );

      expect(result).toMatchObject({
        status: "blocked",
        nextAction: "stop",
        repairItems: [expect.objectContaining({ reason: "authority_not_allowed" })]
      });
    }
  });

  it("does not return raw fixture content or snippet fields", async () => {
    const itemId = sourceItemId("src/index.ts");
    const result = await runMinimalActiveHostFeedbackLoop(
      inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")])
    );
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain("fixtureValue");
    expect(serialized).not.toContain(hashText("export const fixtureValue = 86;\n"));
    for (const key of RAW_CARRIER_KEYS) {
      expect(serialized).not.toContain(`"${key}":`);
    }
  });

  it("does not write proof artifacts", async () => {
    const itemId = sourceItemId("src/index.ts");
    await runMinimalActiveHostFeedbackLoop(inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")]));

    expect(existsSync(resolve(FIXTURE_ROOT, "verdict.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "ledger.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "context-bundle.json"))).toBe(false);
  });

  it("uses the v0.83, v0.84, and v0.85 surfaces directly", async () => {
    const itemId = sourceItemId("src/index.ts");
    const result = await runMinimalActiveHostFeedbackLoop(
      inputForPath("repair_step", "src/index.ts", [selectedRequest(itemId, "src/index.ts")])
    );
    const source = await sourceText();

    expect(source).toContain("observeReadOnlyWorkspaceInventory");
    expect(source).toContain("observeSelectedEvidenceReads");
    expect(source).toContain("buildProofOwnedEvidenceBindingCandidateResult");
    expect(source).toContain("auditProofOwnedEvidenceBindingCandidates");
    expect(result.inventoryResultId).toBe("loop_run_v086_inventory_result");
    expect(result.selectedReadResultId).toBe("loop_run_v086_selected_result");
    expect(result.candidateResultId).toBe("handoff_result_v086_binding_candidates");
    expect(result.candidateAuditStatus).toBe("passed");
  });

  it("documents v0.86 while preserving proof-runtime gaps and stable benchmark totals", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "minimal active host feedback loop", "implemented");
    for (const capability of ["production active runtime loop", "proof-owned evidence binding", "real command execution adapter", "real diff validation adapter", "real Continuous Integration invocation"]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    for (const doc of [systemMap, capabilityMap, readme, structure]) {
      expect(doc).toContain("v0.86");
      expect(doc).toContain("minimal active host feedback loop");
      expect(doc).toContain("proof-owned binding dry run");
      expect(doc).toContain("not proof evidence");
    }
    expect(systemMap).toContain("ProjectDevelopmentMinimalActiveHostFeedbackLoop");
    expect(systemMap).toContain("finalizationAllowed`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, and `rawContentAllowed` stay false");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });
  });

  it("keeps new files free of blocked wording and raw carrier fields", async () => {
    for (const file of [THIS_TEST_PATH, ...(await sourceFiles())]) {
      const content = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_TEXT) {
        expect(content).not.toContain(forbidden);
      }
      for (const key of RAW_CARRIER_KEYS) {
        expect(content).not.toContain(`"${key}":`);
      }
    }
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
