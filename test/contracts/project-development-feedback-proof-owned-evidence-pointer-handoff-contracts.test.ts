import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION,
  auditProofOwnedEvidencePointerHandoffUpstreamConsistency,
  auditProofOwnedEvidencePointerHandoff,
  buildProofOwnedEvidencePointerHandoff,
  parseProofOwnedEvidencePointerHandoffAuditResultText,
  parseProofOwnedEvidencePointerHandoffItemText,
  parseProofOwnedEvidencePointerHandoffRequestText,
  parseProofOwnedEvidencePointerHandoffResultText,
  parseProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResultText,
  validateProofOwnedEvidencePointerHandoffAuditResult,
  validateProofOwnedEvidencePointerHandoffItem,
  validateProofOwnedEvidencePointerHandoffRequest,
  validateProofOwnedEvidencePointerHandoffResult,
  validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult,
  type ProofOwnedEvidencePointerHandoffAuditResult,
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffRequest,
  type ProofOwnedEvidencePointerHandoffResult,
  type ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
  type ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  type ProjectDevelopmentEvidenceAdapterBridgeItem,
  type ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../../src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-metadata-verifier-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  type ReadOnlyWorkspaceInventorySafetyAuditResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  type ReadOnlyWorkspaceInventoryAdapterHarnessResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.js";

type HasExport<T> = T;
type _RequestExport = HasExport<ProofOwnedEvidencePointerHandoffRequest>;
type _ItemExport = HasExport<ProofOwnedEvidencePointerHandoffItem>;
type _ResultExport = HasExport<ProofOwnedEvidencePointerHandoffResult>;
type _AuditExport = HasExport<ProofOwnedEvidencePointerHandoffAuditResult>;
type _UpstreamAuditExport = HasExport<ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-proof-owned-evidence-pointer-handoff-contracts.test.ts";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.ts";

async function readJson(path: string) {
  return JSON.parse(await readFile(path, "utf8"));
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

function request(overrides: Partial<ProofOwnedEvidencePointerHandoffRequest> = {}): ProofOwnedEvidencePointerHandoffRequest {
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffRequestId: "handoff_request_v079",
    runId: "run_v079",
    sessionId: "session_v079",
    loopId: "loop_v079",
    inventoryHarnessResultId: "inventory_harness_result_v078",
    inventoryHarnessStatus: "ready",
    inventorySafetyAuditStatus: "passed",
    bridgePlanId: "bridge_plan_v075",
    bridgeAuditStatus: "passed",
    pointerDescriptorAuditStatus: "passed",
    metadataVerifierResultId: "metadata_verifier_result_v076",
    metadataVerifierStatus: "verified",
    workspaceDryRunResultId: "workspace_dry_run_v074",
    createdAt: "2026-07-06T00:00:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function item(overrides: Partial<ProofOwnedEvidencePointerHandoffItem> = {}): ProofOwnedEvidencePointerHandoffItem {
  return {
    handoffItemId: "handoff_item_bridge_item_src_index",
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

function result(overrides: Partial<ProofOwnedEvidencePointerHandoffResult> = {}): ProofOwnedEvidencePointerHandoffResult {
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: "handoff_result_v079",
    handoffRequestId: "handoff_request_v079",
    status: "ready",
    items: [item()],
    readyItemIds: ["handoff_item_bridge_item_src_index"],
    waitingItemIds: [],
    blockedItemIds: [],
    failedItemIds: [],
    targetEvidenceIds: ["evidence_src_index"],
    sourceProjectionItemIds: ["projection_item_src_index"],
    sourceBridgeItemIds: ["bridge_item_src_index"],
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function auditResult(overrides: Partial<ProofOwnedEvidencePointerHandoffAuditResult> = {}): ProofOwnedEvidencePointerHandoffAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    status: "passed",
    handoffResultId: "handoff_result_v079",
    handoffRequestId: "handoff_request_v079",
    checkedHandoffItemIds: ["handoff_item_bridge_item_src_index"],
    checkedTargetEvidenceIds: ["evidence_src_index"],
    duplicateTargetEvidenceIds: [],
    unlinkedProjectionItemIds: [],
    unlinkedBridgeItemIds: [],
    authorityMismatchItemIds: [],
    invalidProofOwnerItemIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_handoff_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function upstreamAuditResult(
  overrides: Partial<ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult> = {}
): ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION,
    status: "passed",
    handoffRequestId: "handoff_request_v079",
    handoffResultId: "handoff_result_v079",
    inventoryHarnessResultId: "inventory_harness_result_v078",
    bridgePlanId: "bridge_plan_v075",
    checkedHandoffItemIds: ["handoff_item_bridge_item_src_index"],
    checkedProjectionItemIds: ["projection_item_src_index"],
    checkedBridgeItemIds: ["bridge_item_src_index"],
    requestMismatchIds: [],
    statusMismatchIds: [],
    unlinkedProjectionItemIds: [],
    unlinkedBridgeItemIds: [],
    unsafeBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["upstream_metadata_consistent"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function projection(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessResult["projectionItems"][number]> = {}) {
  return {
    projectionItemId: "projection_item_src_index",
    sourceInventoryItemId: "src_index",
    sourceRequestedPath: "src/index.ts",
    sourceNormalizedPath: "src/index.ts",
    workspaceInventoryItemId: "workspace_src_index",
    workspaceObservationStatus: "accepted" as const,
    workspaceDeniedReason: "none" as const,
    bridgeReadinessHint: "ready_candidate" as const,
    pointerDescriptorTargetHint: "workspace_inventory_item" as const,
    rawContentAllowed: false as const,
    ...overrides
  };
}

function harnessResult(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessResult> = {}): ReadOnlyWorkspaceInventoryAdapterHarnessResult {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    harnessResultId: "inventory_harness_result_v078",
    harnessInputId: "inventory_harness_input_v078",
    status: "ready",
    projectionItems: [projection()],
    workspacePolicyId: "workspace_policy_v074",
    workspaceRequestId: "workspace_request_v074",
    workspaceDryRunResultId: "workspace_dry_run_v074",
    bridgePlanId: "bridge_plan_v075",
    pointerDescriptorAuditStatus: "passed",
    metadataVerifierStatus: "verified",
    projectedWorkspaceItemIds: ["workspace_src_index"],
    readyCandidateItemIds: ["projection_item_src_index"],
    waitingCandidateItemIds: [],
    blockedCandidateItemIds: [],
    failedCandidateItemIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function harnessAudit(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult> = {}): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    status: "passed",
    harnessResultId: "inventory_harness_result_v078",
    harnessInputId: "inventory_harness_input_v078",
    checkedProjectionItemIds: ["projection_item_src_index"],
    checkedWorkspaceItemIds: ["workspace_src_index"],
    missingProjectionItemIds: [],
    unlinkedInventoryItemIds: [],
    workspaceStatusMismatchIds: [],
    bridgeReadinessMismatchIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_harness_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function safetyAudit(overrides: Partial<ReadOnlyWorkspaceInventorySafetyAuditResult> = {}): ReadOnlyWorkspaceInventorySafetyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    status: "passed",
    resultId: "inventory_result_v077",
    requestId: "inventory_request_v077",
    policyId: "inventory_policy_v077",
    checkedItemIds: ["src_index"],
    acceptedItemIds: ["src_index"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    policyViolationItemIds: [],
    pathEscapeItemIds: [],
    absolutePathItemIds: [],
    symlinkItemIds: [],
    overLimitItemIds: [],
    notes: ["compact_inventory_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeItem(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeItem> = {}): ProjectDevelopmentEvidenceAdapterBridgeItem {
  return {
    bridgeItemId: "bridge_item_src_index",
    sourceObservationId: "observation_src_index",
    sourceInventoryItemId: "src_index",
    proposedEvidenceId: "evidence_src_index",
    evidencePointerKind: "workspace_inventory_pointer",
    expectedAuthority: "A0",
    readinessStatus: "ready",
    blockedReason: "none",
    proofBindingPolicy: "future_sidecar_evidence_required",
    note: "compact_bridge_metadata_only",
    rawContentAllowed: false,
    ...overrides
  };
}

function bridgePlan(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePlanResult> = {}): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  return {
    contract: PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
    bridgePlanId: "bridge_plan_v075",
    bridgeInputId: "bridge_input_v075",
    status: "ready",
    items: [bridgeItem()],
    readyEvidenceIds: ["evidence_src_index"],
    waitingEvidenceIds: [],
    blockedEvidenceIds: [],
    failedEvidenceIds: [],
    sourceObservationIds: ["observation_src_index"],
    sourceInventoryItemIds: ["src_index"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeAudit(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeAuditResult> = {}): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
    status: "passed",
    bridgePlanId: "bridge_plan_v075",
    checkedBridgeItemIds: ["bridge_item_src_index"],
    checkedEvidenceIds: ["evidence_src_index"],
    duplicateEvidenceIds: [],
    unlinkedObservationIds: [],
    unacceptedInventoryItemIds: [],
    authorityMismatchItemIds: [],
    invalidProofBindingItemIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function pointerDescriptorAudit(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult> = {}
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
    status: "passed",
    checkedDescriptorIds: ["descriptor_bridge_item_src_index"],
    missingDescriptorBridgeItemIds: [],
    mismatchedPointerKindIds: [],
    invalidPointerRoleIds: [],
    unlinkedTargetIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function metadataVerifier(
  overrides: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierResult> = {}
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
    verifierResultId: "metadata_verifier_result_v076",
    verifierInputId: "metadata_verifier_input_v076",
    status: "verified",
    verifiedLinkIds: ["projection_item_src_index", "bridge_item_src_index"],
    missingLinkIds: [],
    inconsistentLinkIds: [],
    unsafeMetadataIds: [],
    issues: [],
    finalCanFinalize: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function build(overrides: {
  request?: Partial<ProofOwnedEvidencePointerHandoffRequest>;
  harness?: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessResult>;
  harnessAudit?: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult>;
  safetyAudit?: Partial<ReadOnlyWorkspaceInventorySafetyAuditResult>;
  bridgePlan?: Partial<ProjectDevelopmentEvidenceAdapterBridgePlanResult>;
  bridgeAudit?: Partial<ProjectDevelopmentEvidenceAdapterBridgeAuditResult>;
  pointerAudit?: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult>;
  verifier?: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierResult>;
} = {}) {
  return buildProofOwnedEvidencePointerHandoff(
    request(overrides.request),
    harnessResult(overrides.harness),
    harnessAudit(overrides.harnessAudit),
    safetyAudit(overrides.safetyAudit),
    bridgePlan(overrides.bridgePlan),
    bridgeAudit(overrides.bridgeAudit),
    pointerDescriptorAudit(overrides.pointerAudit),
    metadataVerifier(overrides.verifier)
  );
}

describe("v0.79 - project development feedback proof-owned evidence pointer handoff contracts", () => {
  it("exports the v0.79 version and central handoff surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION).toBe("0.79");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION
    );
    expect(centralContracts.validateProofOwnedEvidencePointerHandoffRequest).toBe(validateProofOwnedEvidencePointerHandoffRequest);
    expect(centralContracts.validateProofOwnedEvidencePointerHandoffItem).toBe(validateProofOwnedEvidencePointerHandoffItem);
    expect(centralContracts.validateProofOwnedEvidencePointerHandoffResult).toBe(validateProofOwnedEvidencePointerHandoffResult);
    expect(centralContracts.validateProofOwnedEvidencePointerHandoffAuditResult).toBe(validateProofOwnedEvidencePointerHandoffAuditResult);
    expect(centralContracts.validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult).toBe(
      validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult
    );
    expect(centralContracts.buildProofOwnedEvidencePointerHandoff).toBe(buildProofOwnedEvidencePointerHandoff);
    expect(centralContracts.auditProofOwnedEvidencePointerHandoff).toBe(auditProofOwnedEvidencePointerHandoff);
    expect(centralContracts.auditProofOwnedEvidencePointerHandoffUpstreamConsistency).toBe(auditProofOwnedEvidencePointerHandoffUpstreamConsistency);
  });

  it("validates handoff request, item, result, audit, and JSON parsers", () => {
    expect(validateProofOwnedEvidencePointerHandoffRequest(request()).handoffRequestId).toBe("handoff_request_v079");
    expect(validateProofOwnedEvidencePointerHandoffItem(item()).handoffItemId).toBe("handoff_item_bridge_item_src_index");
    expect(validateProofOwnedEvidencePointerHandoffResult(result()).handoffResultId).toBe("handoff_result_v079");
    expect(validateProofOwnedEvidencePointerHandoffAuditResult(auditResult()).status).toBe("passed");
    expect(parseProofOwnedEvidencePointerHandoffRequestText(JSON.stringify(request())).handoffRequestId).toBe("handoff_request_v079");
    expect(parseProofOwnedEvidencePointerHandoffItemText(JSON.stringify(item())).handoffItemId).toBe("handoff_item_bridge_item_src_index");
    expect(parseProofOwnedEvidencePointerHandoffResultText(JSON.stringify(result())).handoffResultId).toBe("handoff_result_v079");
    expect(parseProofOwnedEvidencePointerHandoffAuditResultText(JSON.stringify(auditResult())).status).toBe("passed");
    expect(validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult(upstreamAuditResult()).status).toBe("passed");
    expect(parseProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResultText(JSON.stringify(upstreamAuditResult())).status).toBe("passed");
  });

  it.each([
    { name: "unknown fields", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), extra: true }) },
    { name: "duplicate item ids", validate: () => validateProofOwnedEvidencePointerHandoffResult(result({ items: [item(), item()], readyItemIds: ["handoff_item_bridge_item_src_index", "handoff_item_bridge_item_src_index"] })) },
    { name: "invalid compact ids", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), handoffRequestId: "Invalid Id" }) },
    { name: "invalid result status", validate: () => validateProofOwnedEvidencePointerHandoffResult({ ...result(), status: "done" }) },
    { name: "invalid pointer kind", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), pointerKind: "file_pointer" }) },
    { name: "invalid expected authority", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), expectedAuthority: "A5" }) },
    { name: "invalid blocked reason", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), blockedReason: "blocked" }) },
    { name: "proofOwnerRequired false", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), proofOwnerRequired: false }) },
    { name: "ledgerWriteAllowed true", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), ledgerWriteAllowed: true }) },
    { name: "obligationClosureAllowed true", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), obligationClosureAllowed: true }) },
    { name: "rawContentAllowed true", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), rawContentAllowed: true }) },
    { name: "canBindToProof true", validate: () => validateProofOwnedEvidencePointerHandoffResult({ ...result(), canBindToProof: true }) },
    { name: "canWriteLedger true", validate: () => validateProofOwnedEvidencePointerHandoffResult({ ...result(), canWriteLedger: true }) },
    { name: "canCloseObligations true", validate: () => validateProofOwnedEvidencePointerHandoffResult({ ...result(), canCloseObligations: true }) },
    { name: "false current behavior flag", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), currentBehaviorUnchanged: false }) },
    { name: "false proof behavior flag", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), proofSurfaceBehaviorUnchanged: false }) },
    { name: "false runtime behavior flag", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), noRuntimeProofBehavior: false }) },
    { name: "raw carrier field", validate: () => validateProofOwnedEvidencePointerHandoffRequest({ ...request(), rawText: "x" }) },
    { name: "raw sentinel", validate: () => validateProofOwnedEvidencePointerHandoffAuditResult(auditResult({ notes: ["RAW_COMMAND_OUTPUT_SENTINEL"] })) },
    { name: "proof evidence claim", validate: () => validateProofOwnedEvidencePointerHandoffAuditResult(auditResult({ notes: ["metadata is proof evidence"] })) },
    { name: "obligation closure claim", validate: () => validateProofOwnedEvidencePointerHandoffAuditResult(auditResult({ notes: ["obligations are closed"] })) },
    { name: "real task completion claim", validate: () => validateProofOwnedEvidencePointerHandoffAuditResult(auditResult({ notes: ["real task completion"] })) },
    { name: "ready with blocked reason", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), blockedReason: "harness_not_ready" }) },
    { name: "ready with A2", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), expectedAuthority: "A2" }) },
    { name: "ready with A3", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), expectedAuthority: "A3" }) },
    { name: "ready with A4", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item(), expectedAuthority: "A4" }) },
    { name: "waiting with none reason", validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item({ handoffStatus: "waiting_for_adapter", blockedReason: "none" }) }) },
    {
      name: "blocked authority with non-authority reason",
      validate: () => validateProofOwnedEvidencePointerHandoffItem({ ...item({ handoffStatus: "blocked_by_authority", blockedReason: "harness_not_ready" }) })
    }
  ])("rejects invalid handoff metadata: $name", ({ validate }) => {
    expect(validate).toThrow();
  });

  it("builds ready, partial, blocked, authority-blocked, and failed handoff results", () => {
    expect(build()).toMatchObject({
      status: "ready",
      readyItemIds: ["handoff_item_bridge_item_src_index"],
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false
    });

    expect(
      build({
        request: { inventoryHarnessStatus: "partial" },
        harness: {
          status: "partial",
          projectionItems: [projection({ bridgeReadinessHint: "waiting_candidate", pointerDescriptorTargetHint: "not_applicable", workspaceObservationStatus: "missing" })],
          readyCandidateItemIds: [],
          waitingCandidateItemIds: ["projection_item_src_index"]
        },
        harnessAudit: { status: "partial" }
      })
    ).toMatchObject({
      status: "partial",
      waitingItemIds: ["handoff_item_bridge_item_src_index"],
      items: [expect.objectContaining({ handoffStatus: "waiting_for_adapter", blockedReason: "projection_not_ready" })]
    });

    expect(build({ request: { inventoryHarnessStatus: "blocked" }, harness: { status: "blocked" }, harnessAudit: { status: "blocked" } })).toMatchObject({
      status: "blocked",
      blockedItemIds: ["handoff_item_bridge_item_src_index"],
      items: [expect.objectContaining({ handoffStatus: "blocked_by_policy", blockedReason: "harness_not_ready" })]
    });

    expect(build({ bridgePlan: { items: [bridgeItem({ expectedAuthority: "A3" })] } })).toMatchObject({
      status: "blocked",
      blockedItemIds: ["handoff_item_bridge_item_src_index"],
      items: [expect.objectContaining({ handoffStatus: "blocked_by_authority", blockedReason: "authority_mismatch" })]
    });

    expect(build({ request: { metadataVerifierStatus: "failed" }, verifier: { status: "failed" } })).toMatchObject({
      status: "failed",
      failedItemIds: ["handoff_item_bridge_item_src_index"],
      items: [expect.objectContaining({ handoffStatus: "failed_metadata_check", blockedReason: "metadata_verifier_not_verified" })]
    });

    expect(
      build({
        bridgePlan: {
          items: [
            bridgeItem(),
            bridgeItem({ bridgeItemId: "bridge_item_src_index_copy", proposedEvidenceId: "evidence_src_index" })
          ],
          readyEvidenceIds: ["evidence_src_index", "evidence_src_index"],
          sourceInventoryItemIds: ["src_index", "src_index"]
        }
      })
    ).toMatchObject({
      status: "failed",
      failedItemIds: ["handoff_item_bridge_item_src_index", "handoff_item_bridge_item_src_index_copy"]
    });
  });

  it("audits passed, partial, blocked, duplicate, unlinked, authority, and unsafe handoff metadata", () => {
    const ready = build();
    expect(auditProofOwnedEvidencePointerHandoff(request(), ready, harnessResult(), bridgePlan())).toMatchObject({
      status: "passed",
      checkedHandoffItemIds: ["handoff_item_bridge_item_src_index"],
      checkedTargetEvidenceIds: ["evidence_src_index"]
    });

    const partial = result({
      status: "partial",
      items: [item({ handoffStatus: "waiting_for_adapter", blockedReason: "projection_not_ready" })],
      readyItemIds: [],
      waitingItemIds: ["handoff_item_bridge_item_src_index"]
    });
    expect(auditProofOwnedEvidencePointerHandoff(request(), partial, harnessResult(), bridgePlan())).toMatchObject({ status: "partial" });

    const blocked = result({
      status: "blocked",
      items: [item({ handoffStatus: "blocked_by_policy", blockedReason: "harness_not_ready" })],
      readyItemIds: [],
      blockedItemIds: ["handoff_item_bridge_item_src_index"]
    });
    expect(auditProofOwnedEvidencePointerHandoff(request(), blocked, harnessResult(), bridgePlan())).toMatchObject({ status: "blocked" });

    expect(
      auditProofOwnedEvidencePointerHandoff(
        request(),
        result({
          status: "failed",
          items: [
            item(),
            item({ handoffItemId: "handoff_item_bridge_item_src_index_copy", sourceBridgeItemId: "bridge_item_src_index_copy" })
          ],
          readyItemIds: ["handoff_item_bridge_item_src_index"],
          failedItemIds: ["handoff_item_bridge_item_src_index_copy"],
          targetEvidenceIds: ["evidence_src_index", "evidence_src_index"],
          sourceBridgeItemIds: ["bridge_item_src_index", "bridge_item_src_index_copy"]
        }),
        harnessResult(),
        bridgePlan()
      )
    ).toMatchObject({
      status: "failed",
      duplicateTargetEvidenceIds: ["evidence_src_index"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoff(
        request(),
        result({
          items: [item({ sourceProjectionItemId: "projection_item_missing" })],
          sourceProjectionItemIds: ["projection_item_missing"]
        }),
        harnessResult(),
        bridgePlan()
      )
    ).toMatchObject({
      status: "failed",
      unlinkedProjectionItemIds: ["projection_item_missing"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoff(
        request(),
        result({
          items: [item({ sourceBridgeItemId: "bridge_item_missing" })],
          sourceBridgeItemIds: ["bridge_item_missing"]
        }),
        harnessResult(),
        bridgePlan()
      )
    ).toMatchObject({
      status: "failed",
      unlinkedBridgeItemIds: ["bridge_item_missing"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoff(
        request(),
        result({
          status: "blocked",
          items: [item({ handoffStatus: "blocked_by_authority", blockedReason: "authority_mismatch", expectedAuthority: "A2" })],
          readyItemIds: [],
          blockedItemIds: ["handoff_item_bridge_item_src_index"]
        }),
        harnessResult(),
        bridgePlan()
      )
    ).toMatchObject({
      status: "failed",
      authorityMismatchItemIds: ["handoff_item_bridge_item_src_index"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoff(
        request(),
        {
          ...ready,
          items: [{ ...ready.items[0], ledgerWriteAllowed: true }]
        },
        harnessResult(),
        bridgePlan()
      )
    ).toMatchObject({
      status: "failed",
      invalidProofOwnerItemIds: ["handoff_item_bridge_item_src_index"]
    });
  });

  it("audits handoff upstream consistency across v0.78 through v0.76 metadata", () => {
    const ready = build({ bridgePlan: { items: [bridgeItem({ evidencePointerKind: "diff_pointer" })] } });
    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request(),
        ready,
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan({ items: [bridgeItem({ evidencePointerKind: "diff_pointer" })] }),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "passed",
      checkedHandoffItemIds: ["handoff_item_bridge_item_src_index"],
      checkedProjectionItemIds: ["projection_item_src_index"],
      checkedBridgeItemIds: ["bridge_item_src_index"]
    });

    const waiting = result({
      status: "partial",
      items: [item({ handoffStatus: "waiting_for_adapter", blockedReason: "projection_not_ready" })],
      readyItemIds: [],
      waitingItemIds: ["handoff_item_bridge_item_src_index"]
    });
    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request({ inventoryHarnessStatus: "partial" }),
        waiting,
        harnessResult({ status: "partial" }),
        harnessAudit({ status: "partial" }),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({ status: "partial" });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request({ inventoryHarnessStatus: "blocked" }),
        result({
          status: "blocked",
          items: [item({ handoffStatus: "blocked_by_policy", blockedReason: "harness_not_ready" })],
          readyItemIds: [],
          blockedItemIds: ["handoff_item_bridge_item_src_index"]
        }),
        harnessResult({ status: "blocked" }),
        harnessAudit({ status: "blocked" }),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({ status: "blocked" });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request({ inventoryHarnessResultId: "other_harness_result" }),
        ready,
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "failed",
      requestMismatchIds: ["inventory_harness_result_id"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request({ inventoryHarnessStatus: "partial" }),
        ready,
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "failed",
      statusMismatchIds: ["inventory_harness_status"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request(),
        result({
          items: [item({ sourceProjectionItemId: "projection_item_missing" })],
          sourceProjectionItemIds: ["projection_item_missing"]
        }),
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "failed",
      unlinkedProjectionItemIds: ["projection_item_missing"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request(),
        result({
          items: [item({ sourceBridgeItemId: "bridge_item_missing" })],
          sourceBridgeItemIds: ["bridge_item_missing"]
        }),
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "failed",
      unlinkedBridgeItemIds: ["bridge_item_missing"]
    });

    expect(
      auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
        request(),
        { ...ready, items: [{ ...ready.items[0], rawContentAllowed: true }] },
        harnessResult(),
        harnessAudit(),
        safetyAudit(),
        bridgePlan(),
        bridgeAudit(),
        pointerDescriptorAudit(),
        metadataVerifier()
      )
    ).toMatchObject({
      status: "failed",
      unsafeBoundaryFlagIds: ["contract_shape"]
    });
  });

  it("documents v0.79 handoff status while preserving not-implemented runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "proof-owned evidence pointer handoff contract", "implemented");
    expectCapabilityStatus(capabilityMap, "proof-owned evidence pointer handoff builder", "implemented");
    expectCapabilityStatus(capabilityMap, "proof-owned evidence pointer handoff audit", "implemented");
    expectCapabilityStatus(capabilityMap, "proof-owned evidence pointer handoff upstream consistency audit", "implemented");
    for (const capability of [
      "production active runtime loop",
      "real command execution adapter",
      "real file scanning adapter",
      "real file reading adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence",
      "controlled scaffold metadata as proof evidence",
      "metadata verifier output as proof evidence",
      "metadata verifier completion finalization"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.72-v0.85");
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedEvidencePointerHandoffContract");
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedEvidencePointerHandoffBuilder");
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedEvidencePointerHandoffAudit");
    expect(systemMap).toContain("deterministic diff evidence policy contract");
    expect(systemMap).toContain("metadata cannot write ledger");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("proof evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");
    expect(systemMap).not.toContain("real file scanning is implemented");
    expect(systemMap).not.toContain("file body reading is implemented");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);

    const testSource = await readFile(THIS_TEST_PATH, "utf8");
    const source = await readFile(SOURCE_PATH, "utf8");
    for (const fileText of [testSource, source]) {
      for (const forbidden of [
        [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
        [114, 111, 117, 116, 101],
        [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
      ].map((codePoints) => String.fromCodePoint(...codePoints))) {
        expect(fileText.includes(forbidden)).toBe(false);
      }
    }
  });
});
