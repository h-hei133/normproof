import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
  auditDeterministicDiffEvidencePolicy,
  buildDeterministicDiffReadiness,
  parseDeterministicDiffEvidencePolicyText,
  parseDeterministicDiffPointerDescriptorText,
  parseDeterministicDiffPolicyAuditResultText,
  parseDeterministicDiffReadinessResultText,
  validateDeterministicDiffEvidencePolicy,
  validateDeterministicDiffPointerDescriptor,
  validateDeterministicDiffPolicyAuditResult,
  validateDeterministicDiffReadinessResult,
  type DeterministicDiffEvidencePolicy,
  type DeterministicDiffPointerDescriptor,
  type DeterministicDiffPolicyAuditResult,
  type DeterministicDiffReadinessResult
} from "../../src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import {
  PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
  type ProofOwnedEvidencePointerHandoffAuditResult,
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffResult,
  type ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<DeterministicDiffEvidencePolicy>;
type _DescriptorExport = HasExport<DeterministicDiffPointerDescriptor>;
type _ReadinessExport = HasExport<DeterministicDiffReadinessResult>;
type _AuditExport = HasExport<DeterministicDiffPolicyAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.ts";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-deterministic-diff-evidence-policy-contracts.test.ts";

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

function policy(overrides: Partial<DeterministicDiffEvidencePolicy> = {}): DeterministicDiffEvidencePolicy {
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    policyId: "diff_policy_v080",
    runId: "run_v080",
    sessionId: "session_v080",
    loopId: "loop_v080",
    handoffResultId: "handoff_result_v079",
    allowedPathPatterns: ["src_index"],
    deniedPathPatterns: [],
    requiredChangedFilesEvidenceId: "changed_files_evidence",
    requiredBeforeStateEvidenceId: "before_state_evidence",
    requiredAfterStateEvidenceId: "after_state_evidence",
    maxChangedPathCount: 20,
    rawDiffBodyAllowed: false,
    hostSummaryAllowedAsProof: false,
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

function handoffItem(overrides: Partial<ProofOwnedEvidencePointerHandoffItem> = {}): ProofOwnedEvidencePointerHandoffItem {
  return {
    handoffItemId: "handoff_item_bridge_item_src_index",
    sourceBridgeItemId: "bridge_item_src_index",
    sourceProjectionItemId: "projection_item_src_index",
    sourceInventoryItemId: "src_index",
    sourceWorkspaceItemId: "workspace_src_index",
    proposedEvidenceId: "evidence_src_index",
    targetEvidenceId: "evidence_src_index",
    expectedAuthority: "A0",
    pointerKind: "diff_pointer",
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
  return {
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: "handoff_result_v079",
    handoffRequestId: "handoff_request_v079",
    status: "ready",
    items: [handoffItem()],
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

function handoffAudit(overrides: Partial<ProofOwnedEvidencePointerHandoffAuditResult> = {}): ProofOwnedEvidencePointerHandoffAuditResult {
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

function upstreamAudit(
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

function descriptor(overrides: Partial<DeterministicDiffPointerDescriptor> = {}): DeterministicDiffPointerDescriptor {
  return {
    descriptorId: "diff_descriptor_handoff_item_bridge_item_src_index",
    sourceHandoffItemId: "handoff_item_bridge_item_src_index",
    targetEvidenceId: "evidence_src_index",
    changedFilesEvidenceId: "changed_files_evidence",
    beforeStateEvidenceId: "before_state_evidence",
    afterStateEvidenceId: "after_state_evidence",
    pathId: "src_index",
    normalizedPath: "src_index",
    pathStatus: "allowed",
    diffReadinessStatus: "ready_for_policy",
    blockedReason: "none",
    expectedAuthority: "A0",
    pointerKind: "diff_pointer",
    rawContentAllowed: false,
    ...overrides
  };
}

function readiness(overrides: Partial<DeterministicDiffReadinessResult> = {}): DeterministicDiffReadinessResult {
  return {
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: "diff_policy_v080_readiness",
    policyId: "diff_policy_v080",
    handoffResultId: "handoff_result_v079",
    status: "ready",
    descriptors: [descriptor()],
    readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
    waitingDescriptorIds: [],
    blockedDescriptorIds: [],
    failedDescriptorIds: [],
    targetEvidenceIds: ["evidence_src_index"],
    changedFilesEvidenceIds: ["changed_files_evidence"],
    beforeStateEvidenceIds: ["before_state_evidence"],
    afterStateEvidenceIds: ["after_state_evidence"],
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

function policyAudit(overrides: Partial<DeterministicDiffPolicyAuditResult> = {}): DeterministicDiffPolicyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    status: "passed",
    readinessResultId: "diff_policy_v080_readiness",
    policyId: "diff_policy_v080",
    checkedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
    checkedTargetEvidenceIds: ["evidence_src_index"],
    missingChangedFilesEvidenceIds: [],
    missingBeforeStateIds: [],
    missingAfterStateIds: [],
    deniedPathIds: [],
    unknownPathIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateTargetEvidenceIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: [],
    notes: ["diff_policy_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.80 - project development feedback deterministic diff evidence policy contracts", () => {
  it("exports the v0.80 version and central policy surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION).toBe("0.80");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION
    );
    expect(centralContracts.validateDeterministicDiffEvidencePolicy).toBe(validateDeterministicDiffEvidencePolicy);
    expect(centralContracts.validateDeterministicDiffPointerDescriptor).toBe(validateDeterministicDiffPointerDescriptor);
    expect(centralContracts.validateDeterministicDiffReadinessResult).toBe(validateDeterministicDiffReadinessResult);
    expect(centralContracts.validateDeterministicDiffPolicyAuditResult).toBe(validateDeterministicDiffPolicyAuditResult);
    expect(centralContracts.buildDeterministicDiffReadiness).toBe(buildDeterministicDiffReadiness);
    expect(centralContracts.auditDeterministicDiffEvidencePolicy).toBe(auditDeterministicDiffEvidencePolicy);
  });

  it("validates diff policy, descriptor, result, audit, and JSON parsers", () => {
    expect(validateDeterministicDiffEvidencePolicy(policy()).policyId).toBe("diff_policy_v080");
    expect(validateDeterministicDiffPointerDescriptor(descriptor()).descriptorId).toBe("diff_descriptor_handoff_item_bridge_item_src_index");
    expect(validateDeterministicDiffReadinessResult(readiness()).readinessResultId).toBe("diff_policy_v080_readiness");
    expect(validateDeterministicDiffPolicyAuditResult(policyAudit()).status).toBe("passed");
    expect(parseDeterministicDiffEvidencePolicyText(JSON.stringify(policy())).policyId).toBe("diff_policy_v080");
    expect(parseDeterministicDiffPointerDescriptorText(JSON.stringify(descriptor())).descriptorId).toBe("diff_descriptor_handoff_item_bridge_item_src_index");
    expect(parseDeterministicDiffReadinessResultText(JSON.stringify(readiness())).status).toBe("ready");
    expect(parseDeterministicDiffPolicyAuditResultText(JSON.stringify(policyAudit())).status).toBe("passed");
  });

  it.each([
    { name: "unknown fields", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), extra: true }) },
    { name: "duplicate descriptor ids", validate: () => validateDeterministicDiffReadinessResult(readiness({ descriptors: [descriptor(), descriptor()], readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index", "diff_descriptor_handoff_item_bridge_item_src_index"] })) },
    { name: "invalid compact ids", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), policyId: "Invalid Id" }) },
    { name: "invalid status", validate: () => validateDeterministicDiffReadinessResult({ ...readiness(), status: "done" }) },
    { name: "invalid pathStatus", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), pathStatus: "maybe" }) },
    { name: "invalid pointerKind", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), pointerKind: "command_pointer" }) },
    { name: "invalid expectedAuthority", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), expectedAuthority: "A5" }) },
    { name: "invalid blockedReason", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), blockedReason: "blocked" }) },
    { name: "rawDiffBodyAllowed true", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), rawDiffBodyAllowed: true }) },
    { name: "hostSummaryAllowedAsProof true", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), hostSummaryAllowedAsProof: true }) },
    { name: "proofOwnerRequired false", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), proofOwnerRequired: false }) },
    { name: "ledgerWriteAllowed true", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), ledgerWriteAllowed: true }) },
    { name: "obligationClosureAllowed true", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), obligationClosureAllowed: true }) },
    { name: "rawContentAllowed true", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), rawContentAllowed: true }) },
    { name: "canValidateRealDiff true", validate: () => validateDeterministicDiffReadinessResult({ ...readiness(), canValidateRealDiff: true }) },
    { name: "canBindToProof true", validate: () => validateDeterministicDiffReadinessResult({ ...readiness(), canBindToProof: true }) },
    { name: "canWriteLedger true", validate: () => validateDeterministicDiffReadinessResult({ ...readiness(), canWriteLedger: true }) },
    { name: "canCloseObligations true", validate: () => validateDeterministicDiffReadinessResult({ ...readiness(), canCloseObligations: true }) },
    { name: "false behavior flag", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), currentBehaviorUnchanged: false }) },
    { name: "false runtime flag", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), noRuntimeProofBehavior: false }) },
    { name: "raw carrier field", validate: () => validateDeterministicDiffEvidencePolicy({ ...policy(), rawDiff: "diff --git" }) },
    { name: "raw sentinel", validate: () => validateDeterministicDiffPolicyAuditResult(policyAudit({ notes: ["RAW_DIFF_SENTINEL"] })) },
    { name: "proof evidence claim", validate: () => validateDeterministicDiffPolicyAuditResult(policyAudit({ notes: ["metadata is proof evidence"] })) },
    { name: "obligation closure claim", validate: () => validateDeterministicDiffPolicyAuditResult(policyAudit({ notes: ["obligations are closed"] })) },
    { name: "real task completion claim", validate: () => validateDeterministicDiffPolicyAuditResult(policyAudit({ notes: ["real task completion"] })) },
    { name: "ready descriptor with blockedReason", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), blockedReason: "missing_before_state" }) },
    { name: "ready descriptor with A2", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), expectedAuthority: "A2" }) },
    { name: "ready descriptor with A3", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), expectedAuthority: "A3" }) },
    { name: "ready descriptor with A4", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), expectedAuthority: "A4" }) },
    { name: "ready descriptor with non-diff pointer", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), pointerKind: "artifact_pointer" }) },
    {
      name: "denied path with none reason",
      validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor({ pathStatus: "denied", diffReadinessStatus: "blocked_by_policy", blockedReason: "none" }) })
    },
    { name: "parent traversal path", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), normalizedPath: "../src/index.ts" }) },
    { name: "absolute path", validate: () => validateDeterministicDiffPointerDescriptor({ ...descriptor(), normalizedPath: "/src/index.ts" }) }
  ])("rejects invalid diff metadata: $name", ({ validate }) => {
    expect(validate).toThrow();
  });

  it("builds ready, partial, blocked, and failed diff readiness metadata", () => {
    expect(buildDeterministicDiffReadiness(policy(), handoffResult(), handoffAudit(), upstreamAudit())).toMatchObject({
      status: "ready",
      readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
      canValidateRealDiff: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false
    });

    expect(buildDeterministicDiffReadiness(policy({ requiredBeforeStateEvidenceId: "missing_before_state" }), handoffResult(), handoffAudit(), upstreamAudit())).toMatchObject({
      status: "partial",
      waitingDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ diffReadinessStatus: "waiting_for_state", blockedReason: "missing_before_state" })]
    });

    expect(buildDeterministicDiffReadiness(policy({ requiredAfterStateEvidenceId: "missing_after_state" }), handoffResult(), handoffAudit(), upstreamAudit())).toMatchObject({
      status: "partial",
      waitingDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ diffReadinessStatus: "waiting_for_state", blockedReason: "missing_after_state" })]
    });

    expect(buildDeterministicDiffReadiness(policy({ deniedPathPatterns: ["src_index"] }), handoffResult(), handoffAudit(), upstreamAudit())).toMatchObject({
      status: "blocked",
      blockedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
      descriptors: [expect.objectContaining({ diffReadinessStatus: "blocked_by_policy", blockedReason: "path_denied" })]
    });

    expect(
      buildDeterministicDiffReadiness(
        policy(),
        handoffResult({
          status: "blocked",
          items: [handoffItem({ handoffStatus: "blocked_by_authority", blockedReason: "authority_mismatch", expectedAuthority: "A3" })],
          readyItemIds: [],
          blockedItemIds: ["handoff_item_bridge_item_src_index"]
        }),
        handoffAudit({ status: "blocked" }),
        upstreamAudit({ status: "blocked" })
      )
    ).toMatchObject({
      status: "blocked",
      descriptors: [expect.objectContaining({ blockedReason: "authority_mismatch" })]
    });

    expect(
      buildDeterministicDiffReadiness(policy(), handoffResult({ items: [handoffItem({ pointerKind: "workspace_inventory_pointer" })] }), handoffAudit(), upstreamAudit())
    ).toMatchObject({
      status: "blocked",
      descriptors: [expect.objectContaining({ blockedReason: "unsupported_pointer_kind" })]
    });

    expect(
      buildDeterministicDiffReadiness(
        policy(),
        handoffResult({
          status: "ready",
          items: [
            handoffItem(),
            handoffItem({
              handoffItemId: "handoff_item_bridge_item_src_index_copy",
              sourceBridgeItemId: "bridge_item_src_index_copy",
              sourceProjectionItemId: "projection_item_src_index_copy"
            })
          ],
          readyItemIds: ["handoff_item_bridge_item_src_index", "handoff_item_bridge_item_src_index_copy"],
          targetEvidenceIds: ["evidence_src_index", "evidence_src_index"],
          sourceProjectionItemIds: ["projection_item_src_index", "projection_item_src_index_copy"],
          sourceBridgeItemIds: ["bridge_item_src_index", "bridge_item_src_index_copy"]
        }),
        handoffAudit(),
        upstreamAudit()
      )
    ).toMatchObject({
      status: "failed",
      failedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index", "diff_descriptor_handoff_item_bridge_item_src_index_copy"]
    });

    expect(buildDeterministicDiffReadiness(policy(), handoffResult(), handoffAudit(), upstreamAudit({ status: "failed", unsafeMetadataIds: ["metadata_flags"] }))).toMatchObject({
      status: "failed",
      failedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"]
    });
  });

  it("audits passed, partial, blocked, duplicate, missing-state, and unsafe diff policy metadata", () => {
    const ready = buildDeterministicDiffReadiness(policy(), handoffResult(), handoffAudit(), upstreamAudit());
    expect(auditDeterministicDiffEvidencePolicy(policy(), ready, handoffResult())).toMatchObject({
      status: "passed",
      checkedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
      checkedTargetEvidenceIds: ["evidence_src_index"]
    });

    expect(
      auditDeterministicDiffEvidencePolicy(
        policy({ requiredBeforeStateEvidenceId: "missing_before_state" }),
        buildDeterministicDiffReadiness(policy({ requiredBeforeStateEvidenceId: "missing_before_state" }), handoffResult(), handoffAudit(), upstreamAudit()),
        handoffResult()
      )
    ).toMatchObject({ status: "partial" });

    expect(auditDeterministicDiffEvidencePolicy(policy({ deniedPathPatterns: ["src_index"] }), buildDeterministicDiffReadiness(policy({ deniedPathPatterns: ["src_index"] }), handoffResult(), handoffAudit(), upstreamAudit()), handoffResult())).toMatchObject({
      status: "blocked",
      deniedPathIds: ["src_index"]
    });

    expect(
      auditDeterministicDiffEvidencePolicy(
        policy(),
        readiness({
          status: "failed",
          descriptors: [
            descriptor(),
            descriptor({
              descriptorId: "diff_descriptor_handoff_item_bridge_item_src_index_copy",
              sourceHandoffItemId: "handoff_item_bridge_item_src_index_copy",
              targetEvidenceId: "evidence_src_index",
              diffReadinessStatus: "failed_metadata_check",
              blockedReason: "duplicate_target_evidence_id"
            })
          ],
          readyDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index"],
          failedDescriptorIds: ["diff_descriptor_handoff_item_bridge_item_src_index_copy"],
          targetEvidenceIds: ["evidence_src_index", "evidence_src_index"]
        }),
        handoffResult({
          items: [
            handoffItem(),
            handoffItem({
              handoffItemId: "handoff_item_bridge_item_src_index_copy",
              sourceBridgeItemId: "bridge_item_src_index_copy",
              sourceProjectionItemId: "projection_item_src_index_copy"
            })
          ],
          readyItemIds: ["handoff_item_bridge_item_src_index", "handoff_item_bridge_item_src_index_copy"],
          targetEvidenceIds: ["evidence_src_index", "evidence_src_index"],
          sourceProjectionItemIds: ["projection_item_src_index", "projection_item_src_index_copy"],
          sourceBridgeItemIds: ["bridge_item_src_index", "bridge_item_src_index_copy"]
        })
      )
    ).toMatchObject({
      status: "failed",
      duplicateTargetEvidenceIds: ["evidence_src_index"]
    });

    expect(
      auditDeterministicDiffEvidencePolicy(
        policy(),
        readiness({
          descriptors: [descriptor({ beforeStateEvidenceId: "missing_before_state" })],
          beforeStateEvidenceIds: ["missing_before_state"]
        }),
        handoffResult()
      )
    ).toMatchObject({
      status: "failed",
      missingBeforeStateIds: ["missing_before_state"]
    });

    expect(auditDeterministicDiffEvidencePolicy(policy(), { ...ready, canValidateRealDiff: true }, handoffResult())).toMatchObject({
      status: "failed",
      invalidBoundaryFlagIds: ["contract_shape"]
    });
  });

  it("documents v0.80 diff policy status while preserving not-implemented runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");

    expectCapabilityStatus(capabilityMap, "proof-owned evidence pointer handoff upstream consistency audit", "implemented");
    expectCapabilityStatus(capabilityMap, "deterministic diff evidence policy contract", "implemented");
    expectCapabilityStatus(capabilityMap, "deterministic diff evidence readiness builder", "implemented");
    expectCapabilityStatus(capabilityMap, "deterministic diff evidence policy audit", "implemented");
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

    expect(systemMap).toContain("v0.72-v0.84");
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedEvidencePointerHandoffUpstreamConsistencyAudit");
    expect(systemMap).toContain("ProjectDevelopmentDeterministicDiffEvidencePolicyContract");
    expect(systemMap).toContain("ProjectDevelopmentDeterministicDiffEvidenceReadinessBuilder");
    expect(systemMap).toContain("ProjectDevelopmentDeterministicDiffEvidencePolicyAudit");
    expect(systemMap).toContain("verification command observation policy contract");
    expect(systemMap).toContain("metadata cannot validate real diff");
    expect(systemMap).toContain("metadata cannot write ledger");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("real diff validation is implemented");
    expect(systemMap).not.toContain("proof evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");
    expect(systemMap).not.toContain("real file scanning is implemented");
    expect(systemMap).not.toContain("file body reading is implemented");

    const source = await readFile(SOURCE_PATH, "utf8");
    const testSource = await readFile(THIS_TEST_PATH, "utf8");
    for (const fileText of [source, testSource]) {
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
