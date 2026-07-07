import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
  PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingRecord,
  type ProofOwnedShadowBindingResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingItem,
  type ShadowLedgerBindingResult
} from "../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
  SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
  SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
  type SidecarShadowBindingArtifactPolicy
} from "../../src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";
import {
  buildProjectDevelopmentSidecarShadowBindingArtifactOutput
} from "../../src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.ts";

function policy(overrides: Partial<SidecarShadowBindingArtifactPolicy> = {}): SidecarShadowBindingArtifactPolicy {
  return {
    contract: SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    policyId: "sidecar_shadow_binding_artifact_policy_v091",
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

function shadowRecord(): ProofOwnedShadowBindingRecord {
  return {
    shadowRecordId: "shadow_record_a",
    sourceApprovalDecisionItemId: "approval_item_a",
    sourceApprovalDecision: "approved_for_shadow_binding",
    sourceCandidateId: "candidate_a",
    sourceDryRunItemId: "dry_run_item_a",
    approvalGateResultId: "approval_result_a",
    dryRunResultId: "dry_run_result_a",
    candidateResultId: "candidate_result_a",
    feedbackLoopResultId: "feedback_loop_result_a",
    targetEvidenceId: "git_status_after",
    selectedReadItemId: "selected_item_a",
    selectedEvidenceRequestId: "selected_request_a",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "sha256_hash_a",
    expectedAuthority: "A0",
    sourceApprovalGateResultStatus: "approved",
    sourceApprovalGateAuditStatus: "passed",
    sourceDryRunStatus: "accepted_for_dry_run",
    sourceCandidateStatus: "ready_for_binding_review",
    sourceFeedbackStatus: "continue_allowed",
    status: "shadow_record_ready",
    bindingMode: "shadow",
    proofRole: "candidate_shadow",
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false
  };
}

function shadowBindingResult(): ProofOwnedShadowBindingResult {
  const record = shadowRecord();
  return {
    contract: PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    resultId: "shadow_binding_result_a",
    policyId: "shadow_binding_record_policy_v089",
    approvalGateResultId: "approval_result_a",
    approvalGateResultStatus: "approved",
    approvalGateAuditStatus: "passed",
    dryRunResultId: "dry_run_result_a",
    dryRunResultStatus: "accepted",
    candidateResultId: "candidate_result_a",
    candidateResultStatus: "ready",
    feedbackLoopResultId: "feedback_loop_result_a",
    feedbackLoopStatus: "continue_allowed",
    createdAt: CREATED_AT,
    status: "ready",
    records: [record],
    readyRecordIds: [record.shadowRecordId],
    waitingRecordIds: [],
    blockedRecordIds: [],
    failedRecordIds: [],
    checkedApprovalDecisionItemIds: [record.sourceApprovalDecisionItemId],
    checkedCandidateIds: [record.sourceCandidateId],
    checkedDryRunItemIds: [record.sourceDryRunItemId],
    targetEvidenceIds: [record.targetEvidenceId],
    selectedReadItemIds: [record.selectedReadItemId],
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
    noRuntimeProofBehavior: true
  };
}

function shadowBindingAudit(): ProofOwnedShadowBindingAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    status: "passed",
    resultId: "shadow_binding_result_a",
    policyId: "shadow_binding_record_policy_v089",
    checkedShadowRecordIds: ["shadow_record_a"],
    checkedApprovalDecisionItemIds: ["approval_item_a"],
    checkedCandidateIds: ["candidate_a"],
    checkedDryRunItemIds: ["dry_run_item_a"],
    readyRecordIds: ["shadow_record_a"],
    waitingRecordIds: [],
    blockedRecordIds: [],
    failedRecordIds: [],
    bucketMismatchIds: [],
    duplicateShadowRecordIds: [],
    sourceMismatchRecordIds: [],
    invalidReadyRecordIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_shadow_binding_metadata_only"],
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
    noRuntimeProofBehavior: true
  };
}

function ledgerItem(): ShadowLedgerBindingItem {
  return {
    shadowLedgerBindingItemId: "shadow_ledger_item_a",
    sourceShadowBindingRecordId: "shadow_record_a",
    sourceApprovalDecisionItemId: "approval_item_a",
    sourceCandidateId: "candidate_a",
    targetEvidenceId: "git_status_after",
    selectedReadItemId: "selected_item_a",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "sha256_hash_a",
    expectedAuthority: "A0",
    obligationId: "obligation_git_status_after",
    projectionId: "projection_git_status_after",
    status: "would_satisfy",
    reasonCodes: ["ready_shadow_record", "matching_projection", "authority_sufficient", "hash_metadata_present", "shadow_preview_only"],
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false
  };
}

function shadowLedgerBindingResult(): ShadowLedgerBindingResult {
  const item = ledgerItem();
  return {
    contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    resultId: "shadow_ledger_binding_result_a",
    policyId: "shadow_ledger_binding_policy_v090",
    shadowBindingResultId: "shadow_binding_result_a",
    shadowBindingAuditStatus: "passed",
    approvalGateResultId: "approval_result_a",
    approvalGateResultStatus: "approved",
    candidateResultId: "candidate_result_a",
    candidateResultStatus: "ready",
    feedbackLoopResultId: "feedback_loop_result_a",
    feedbackLoopStatus: "continue_allowed",
    createdAt: CREATED_AT,
    status: "ready",
    items: [item],
    wouldSatisfyItemIds: [item.shadowLedgerBindingItemId],
    wouldNotSatisfyItemIds: [],
    blockedItemIds: [],
    rejectedItemIds: [],
    failedItemIds: [],
    wouldSatisfyObligationIds: [item.obligationId],
    wouldRemainUnsatisfiedObligationIds: [],
    checkedShadowBindingRecordIds: [item.sourceShadowBindingRecordId],
    checkedObligationProjectionIds: [item.projectionId],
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
    noRuntimeProofBehavior: true
  };
}

function shadowLedgerBindingAudit(): ShadowLedgerBindingAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    status: "passed",
    resultId: "shadow_ledger_binding_result_a",
    policyId: "shadow_ledger_binding_policy_v090",
    checkedShadowBindingRecordIds: ["shadow_record_a"],
    checkedObligationProjectionIds: ["projection_git_status_after"],
    wouldSatisfyItemIds: ["shadow_ledger_item_a"],
    wouldNotSatisfyItemIds: [],
    blockedItemIds: [],
    rejectedItemIds: [],
    failedItemIds: [],
    bucketMismatchIds: [],
    duplicateItemIds: [],
    sourceMismatchItemIds: [],
    projectionMismatchItemIds: [],
    obligationMismatchItemIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_shadow_ledger_binding_metadata_only"],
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
    noRuntimeProofBehavior: true
  };
}

describe("project-development sidecar shadow binding artifact output adapter", () => {
  it("returns a validated artifact object, audit, fixed artifact name, and deterministic JSON text", () => {
    const output = buildProjectDevelopmentSidecarShadowBindingArtifactOutput({
      policy: policy(),
      shadowBindingResult: shadowBindingResult(),
      shadowBindingAudit: shadowBindingAudit(),
      shadowLedgerBindingResult: shadowLedgerBindingResult(),
      shadowLedgerBindingAudit: shadowLedgerBindingAudit(),
      artifactCreatedAt: CREATED_AT
    });

    expect(output.artifactName).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME);
    expect(output.artifactCreatedAt).toBe(CREATED_AT);
    expect(output.artifact.artifactCreatedAt).toBe(CREATED_AT);
    expect(output.artifact.contract).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME);
    expect(output.artifact.summary.previewItemBuckets.wouldSatisfyItemIds).toEqual(["shadow_ledger_item_a"]);
    expect(output.artifactAudit.status).toBe("passed");
    expect(JSON.parse(output.artifactText)).toEqual(output.artifact);
    expect(output.artifactText).toBe(`${JSON.stringify(output.artifact, null, 2)}\n`);
  });

  it("rejects invalid upstream metadata before emitting artifact text", () => {
    expect(() =>
      buildProjectDevelopmentSidecarShadowBindingArtifactOutput({
        policy: policy(),
        shadowBindingResult: { ...shadowBindingResult(), readyRecordIds: [] },
        shadowBindingAudit: shadowBindingAudit(),
        shadowLedgerBindingResult: shadowLedgerBindingResult(),
        shadowLedgerBindingAudit: shadowLedgerBindingAudit(),
        artifactCreatedAt: CREATED_AT
      })
    ).toThrow(/readyRecordIds mismatch/);
  });

  it("does not perform file writes, command execution, public command registration, or proof artifact writes", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toContain("verdict.json");
    expect(source).not.toContain("ledger.json");
    expect(source).not.toContain("context-bundle.json");
    expect(source).not.toContain("package.json");
  });
});
