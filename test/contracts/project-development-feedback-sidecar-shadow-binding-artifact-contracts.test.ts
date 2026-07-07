import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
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
  auditSidecarShadowBindingArtifact,
  buildSidecarShadowBindingArtifact,
  parseSidecarShadowBindingArtifactAuditResultText,
  parseSidecarShadowBindingArtifactPolicyText,
  parseSidecarShadowBindingArtifactSummaryText,
  parseSidecarShadowBindingArtifactText,
  sidecarShadowBindingArtifact,
  sidecarShadowBindingArtifactAudit,
  sidecarShadowBindingArtifactPolicy,
  sidecarShadowBindingArtifactSummary,
  stringifySidecarShadowBindingArtifact,
  validateSidecarShadowBindingArtifact,
  validateSidecarShadowBindingArtifactAuditResult,
  validateSidecarShadowBindingArtifactPolicy,
  validateSidecarShadowBindingArtifactSummary,
  type SidecarShadowBindingArtifact,
  type SidecarShadowBindingArtifactAuditResult,
  type SidecarShadowBindingArtifactPolicy,
  type SidecarShadowBindingArtifactSummary
} from "../../src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<SidecarShadowBindingArtifactPolicy>;
type _SummaryExport = HasExport<SidecarShadowBindingArtifactSummary>;
type _ArtifactExport = HasExport<SidecarShadowBindingArtifact>;
type _AuditExport = HasExport<SidecarShadowBindingArtifactAuditResult>;

const CREATED_AT = "2026-07-07T00:00:00.000Z";

const RAW_CARRIER_KEYS = [
  [114, 97, 119, 67, 111, 110, 116, 101, 110, 116],
  [114, 97, 119, 84, 101, 120, 116],
  [99, 111, 109, 109, 97, 110, 100, 79, 117, 116, 112, 117, 116]
].map((codes) => String.fromCodePoint(...codes));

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

function shadowRecord(overrides: Partial<ProofOwnedShadowBindingRecord> = {}): ProofOwnedShadowBindingRecord {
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
    selectedReadHashIsProof: false,
    ...overrides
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

function ledgerItem(overrides: Partial<ShadowLedgerBindingItem> = {}): ShadowLedgerBindingItem {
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
    shadowBindingIsProofEvidence: false,
    ...overrides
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

function buildArtifact(): SidecarShadowBindingArtifact {
  return buildSidecarShadowBindingArtifact(
    policy(),
    shadowBindingResult(),
    shadowBindingAudit(),
    shadowLedgerBindingResult(),
    shadowLedgerBindingAudit(),
    CREATED_AT
  );
}

describe("v0.91 - sidecar shadow binding artifact contracts", () => {
  it("exports the v0.91 contract surface from the module and central contracts", () => {
    expect(sidecarShadowBindingArtifactPolicy).toBe("sidecarShadowBindingArtifactPolicy");
    expect(sidecarShadowBindingArtifact).toBe("sidecarShadowBindingArtifact");
    expect(sidecarShadowBindingArtifactSummary).toBe("sidecarShadowBindingArtifactSummary");
    expect(sidecarShadowBindingArtifactAudit).toBe("sidecarShadowBindingArtifactAudit");
    expect(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME).toBe("project-development-binding-shadow.json");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION).toBe("0.91");
    expect(centralContracts.SIDECAR_SHADOW_BINDING_ARTIFACT_NAME).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME);
    expect(centralContracts.buildSidecarShadowBindingArtifact).toBe(buildSidecarShadowBindingArtifact);
  });

  it("builds a sidecar-visible artifact with consistent embedded summary buckets", () => {
    const artifact = buildArtifact();
    expect(artifact.contract).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME);
    expect(artifact.artifactName).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME);
    expect(artifact.artifactCreatedAt).toBe(CREATED_AT);
    expect(artifact.summary.shadowRecordBuckets.readyRecordIds).toEqual(["shadow_record_a"]);
    expect(artifact.summary.previewItemBuckets.wouldSatisfyItemIds).toEqual(["shadow_ledger_item_a"]);
    expect(artifact.summary.wouldSatisfyObligationIds).toEqual(["obligation_git_status_after"]);
    expect(artifact.summary.wouldRemainUnsatisfiedObligationIds).toEqual([]);
    expect(artifact.safety.artifactOnly).toBe(true);
    expect(artifact.safety.sidecarVisible).toBe(true);
    expect(artifact.safety.proofEvidence).toBe(false);
    expect(artifact.safety.canBindToProof).toBe(false);
    expect(artifact.safety.canWriteLedger).toBe(false);
    expect(artifact.safety.canCloseObligations).toBe(false);
    expect(artifact.safety.finalProofBinding).toBe(false);
    expect(artifact.safety.rawContentIncluded).toBe(false);
    expect(artifact.safety.rawContentAllowed).toBe(false);
    expect(artifact.safety.selectedReadHashIsProof).toBe(false);
    expect(artifact.safety.shadowBindingIsProofEvidence).toBe(false);
  });

  it("validates policy, summary, artifact, audit, parsers, and deterministic JSON text", () => {
    const artifact = buildArtifact();
    const audit = auditSidecarShadowBindingArtifact(policy(), artifact);
    const text = stringifySidecarShadowBindingArtifact(artifact);

    expect(validateSidecarShadowBindingArtifactPolicy(policy()).artifactOnly).toBe(true);
    expect(validateSidecarShadowBindingArtifactSummary(artifact.summary).previewItemBuckets.wouldSatisfyItemIds).toEqual(["shadow_ledger_item_a"]);
    expect(validateSidecarShadowBindingArtifact(artifact).artifactCreatedAt).toBe(CREATED_AT);
    expect(validateSidecarShadowBindingArtifactAuditResult(audit).status).toBe("passed");
    expect(parseSidecarShadowBindingArtifactPolicyText(JSON.stringify(policy())).policyId).toBe("sidecar_shadow_binding_artifact_policy_v091");
    expect(parseSidecarShadowBindingArtifactSummaryText(JSON.stringify(artifact.summary)).wouldSatisfyObligationIds).toEqual(["obligation_git_status_after"]);
    expect(parseSidecarShadowBindingArtifactText(text).artifactName).toBe(SIDECAR_SHADOW_BINDING_ARTIFACT_NAME);
    expect(parseSidecarShadowBindingArtifactAuditResultText(JSON.stringify(audit)).status).toBe("passed");
    expect(text).toBe(stringifySidecarShadowBindingArtifact(parseSidecarShadowBindingArtifactText(text)));
  });

  it("rejects artifact summaries and safety flags that drift from embedded results", () => {
    const artifact = buildArtifact();
    const driftedSummary = {
      ...artifact,
      summary: {
        ...artifact.summary,
        wouldSatisfyObligationIds: ["other_obligation"]
      }
    };
    const unsafe = {
      ...artifact,
      safety: {
        ...artifact.safety,
        proofEvidence: true
      }
    };
    const invalidTimestamp = {
      ...artifact,
      artifactCreatedAt: "not_an_iso_timestamp"
    };

    expect(() => validateSidecarShadowBindingArtifact(driftedSummary)).toThrow(/wouldSatisfyObligationIds mismatch/);
    expect(() => validateSidecarShadowBindingArtifact(unsafe)).toThrow(/proofEvidence/);
    expect(() => validateSidecarShadowBindingArtifact(invalidTimestamp)).toThrow(/artifactCreatedAt/);
  });

  it("audits summary drift, raw carriers, and proof-boundary flag violations", () => {
    const artifact = buildArtifact();
    const rawCarrierKey = RAW_CARRIER_KEYS[0];
    const drifted = {
      ...artifact,
      summary: {
        ...artifact.summary,
        previewItemBuckets: {
          ...artifact.summary.previewItemBuckets,
          wouldSatisfyItemIds: []
        }
      },
      [rawCarrierKey]: "not_allowed",
      artifactOnly: false
    };
    const audit = auditSidecarShadowBindingArtifact(policy(), drifted);

    expect(audit.status).toBe("failed");
    expect(audit.summaryMismatchIds).toContain("would_satisfy_item_ids_mismatch");
    expect(audit.rawContentCarrierIds).toEqual(["sidecar_shadow_binding_artifact_metadata"]);
    expect(audit.invalidBoundaryFlagIds).toContain("artifact_boundary_flags");
  });
});
