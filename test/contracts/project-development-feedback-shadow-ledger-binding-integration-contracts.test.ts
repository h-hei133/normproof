import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateBlockedReason,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateStatus
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
  PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
  type ProofOwnedBindingDryRunAuditResult,
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunItem,
  type ProofOwnedBindingDryRunItemStatus,
  type ProofOwnedBindingDryRunResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
  auditProofOwnedBindingApprovalGate,
  buildProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateAuditResult,
  type ProofOwnedBindingApprovalGatePolicy,
  type ProofOwnedBindingApprovalGateResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
  PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
  auditProofOwnedShadowBinding,
  buildProofOwnedShadowBindingResult,
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingPolicy,
  type ProofOwnedShadowBindingResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  auditShadowLedgerBinding,
  buildShadowLedgerBindingResult,
  parseShadowLedgerBindingAuditResultText,
  parseShadowLedgerBindingItemText,
  parseShadowLedgerBindingPolicyText,
  parseShadowLedgerBindingResultText,
  parseShadowObligationProjectionText,
  validateShadowLedgerBindingAuditResult,
  validateShadowLedgerBindingItem,
  validateShadowLedgerBindingPolicy,
  validateShadowLedgerBindingResult,
  validateShadowObligationProjection,
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingPolicy,
  type ShadowLedgerBindingResult,
  type ShadowObligationProjection
} from "../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<ShadowLedgerBindingPolicy>;
type _ProjectionExport = HasExport<ShadowObligationProjection>;
type _ResultExport = HasExport<ShadowLedgerBindingResult>;
type _AuditExport = HasExport<ShadowLedgerBindingAuditResult>;

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.ts";

const RAW_CARRIER_KEYS = [
  [114, 97, 119, 67, 111, 110, 116, 101, 110, 116],
  [114, 97, 119, 84, 101, 120, 116],
  [114, 97, 119, 66, 111, 100, 121],
  [99, 111, 109, 109, 97, 110, 100, 79, 117, 116, 112, 117, 116],
  [100, 105, 102, 102, 67, 111, 110, 116, 101, 110, 116],
  [102, 105, 108, 101, 66, 111, 100, 121],
  [102, 105, 110, 97, 108, 65, 110, 115, 119, 101, 114],
  [101, 118, 105, 100, 101, 110, 99, 101, 67, 111, 110, 116, 101, 110, 116]
].map((codes) => String.fromCodePoint(...codes));

type Scenario = {
  candidate: ProofOwnedEvidenceBindingCandidateDescriptor;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  feedbackResult: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  dryRunResult: ProofOwnedBindingDryRunResult;
  dryRunAudit: ProofOwnedBindingDryRunAuditResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  approvalGateAudit: ProofOwnedBindingApprovalGateAuditResult;
  shadowBindingResult: ProofOwnedShadowBindingResult;
  shadowBindingAudit: ProofOwnedShadowBindingAuditResult;
};

function approvalPolicy(overrides: Partial<ProofOwnedBindingApprovalGatePolicy> = {}): ProofOwnedBindingApprovalGatePolicy {
  return {
    contract: "ProjectDevelopmentProofOwnedBindingApprovalGate",
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    policyId: "binding_approval_gate_policy_v088",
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

function shadowPolicy(overrides: Partial<ProofOwnedShadowBindingPolicy> = {}): ProofOwnedShadowBindingPolicy {
  return {
    contract: PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    policyId: "shadow_binding_record_policy_v089",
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

function ledgerPolicy(overrides: Partial<ShadowLedgerBindingPolicy> = {}): ShadowLedgerBindingPolicy {
  return {
    contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    policyId: "shadow_ledger_binding_policy_v090",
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

function projection(overrides: Partial<ShadowObligationProjection> = {}): ShadowObligationProjection {
  return {
    projectionId: "projection_git_status_after",
    obligationId: "obligation_git_status_after",
    targetEvidenceId: "git_status_after",
    requiredAuthority: "A0",
    requiredHashStrategy: "sha256",
    acceptsShadowBinding: true,
    ...overrides
  };
}

function candidate(overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}): ProofOwnedEvidenceBindingCandidateDescriptor {
  return {
    candidateId: "candidate_a",
    sourceHandoffItemId: "handoff_item_a",
    sourceInventoryItemId: "inventory_item_a",
    selectedReadItemId: "selected_item_a",
    selectedEvidenceRequestId: "selected_request_a",
    targetEvidenceId: "git_status_after",
    expectedAuthority: "A0",
    evidenceKind: "verification_status_file",
    pointerKind: "artifact_pointer",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "sha256_hash_a",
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

function candidateWithState(
  candidateStatus: ProofOwnedEvidenceBindingCandidateStatus,
  blockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason,
  overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}
): ProofOwnedEvidenceBindingCandidateDescriptor {
  return candidate({
    candidateId: `${candidateStatus}_candidate`,
    selectedReadItemId: `${candidateStatus}_selected_item`,
    selectedEvidenceRequestId: `${candidateStatus}_selected_request`,
    targetEvidenceId: `${candidateStatus}_target`,
    candidateStatus,
    blockedReason,
    selectedReadHashStrategy: candidateStatus === "ready_for_binding_review" ? "sha256" : "none",
    selectedReadHashValue: candidateStatus === "ready_for_binding_review" ? "sha256_hash_a" : "",
    ...overrides
  });
}

function resultStatus(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[]): ProofOwnedEvidenceBindingCandidateResult["status"] {
  if (candidates.some((entry) => entry.candidateStatus === "failed_metadata_check")) return "failed";
  if (candidates.some((entry) => entry.candidateStatus === "blocked_by_policy")) return "blocked";
  if (candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function candidateResult(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[] = [candidate()]): ProofOwnedEvidenceBindingCandidateResult {
  return {
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    resultId: "candidate_result_v085",
    policyId: "binding_candidate_policy_v085",
    handoffResultId: "handoff_result_v085",
    diffReadinessResultId: "diff_readiness_v080",
    commandReadinessResultId: "command_readiness_v081",
    ciReadinessResultId: "ci_readiness_v082",
    inventoryResultId: "inventory_result_v083",
    selectedReadResultId: "selected_result_v084",
    status: resultStatus(candidates),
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
  };
}

function feedback(overrides: Partial<ProofOwnedBindingDryRunFeedbackLoopResultShape> = {}): ProofOwnedBindingDryRunFeedbackLoopResultShape {
  return {
    contract: "ProjectDevelopmentMinimalActiveHostFeedbackLoop",
    version: "0.86",
    loopResultId: "loop_result_v086",
    loopRunId: "loop_run_v086",
    hostStepId: "host_step_v086",
    hostStepKind: "repair_step",
    status: "continue_allowed",
    nextAction: "continue",
    inventoryResultId: "inventory_result_v083",
    selectedReadResultId: "selected_result_v084",
    candidateResultId: "candidate_result_v085",
    candidateAuditStatus: "passed",
    repairItems: [],
    continueAllowed: true,
    finalizationAllowed: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function dryRunItem(
  entry: ProofOwnedEvidenceBindingCandidateDescriptor,
  feedbackResult: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  dryRunStatus: ProofOwnedBindingDryRunItemStatus = "accepted_for_dry_run",
  overrides: Partial<ProofOwnedBindingDryRunItem> = {}
): ProofOwnedBindingDryRunItem {
  const hashMetadataPresent = entry.selectedReadHashStrategy !== "none" && entry.selectedReadHashValue.length > 0;
  const sourceTargetLinksClean = entry.blockedReason !== "source_link_mismatch" && entry.blockedReason !== "target_evidence_id_mismatch";
  const feedbackAllowsDryRun = feedbackResult.status === "continue_allowed" && feedbackResult.continueAllowed;
  return {
    dryRunItemId: `${entry.candidateId}_dry_run`,
    candidateId: entry.candidateId,
    candidateResultId: "candidate_result_v085",
    feedbackLoopResultId: feedbackResult.loopResultId,
    sourceInventoryItemId: entry.sourceInventoryItemId,
    selectedReadItemId: entry.selectedReadItemId,
    selectedEvidenceRequestId: entry.selectedEvidenceRequestId,
    targetEvidenceId: entry.targetEvidenceId,
    expectedAuthority: entry.expectedAuthority,
    candidateStatus: entry.candidateStatus,
    candidateBlockedReason: entry.blockedReason,
    feedbackStatus: feedbackResult.status,
    selectedReadHashStrategy: entry.selectedReadHashStrategy,
    selectedReadHashValue: entry.selectedReadHashValue,
    dryRunStatus,
    explanationCodes: [
      entry.candidateStatus === "ready_for_binding_review" ? "candidate_ready" : "candidate_not_ready",
      feedbackAllowsDryRun ? "feedback_continue_allowed" : "feedback_not_continue_allowed",
      hashMetadataPresent ? "hash_metadata_present" : "hash_metadata_missing",
      entry.expectedAuthority === "A0" || entry.expectedAuthority === "A1" ? "authority_allowed" : "authority_not_allowed",
      sourceTargetLinksClean ? "source_target_links_clean" : entry.blockedReason === "source_link_mismatch" ? "source_link_mismatch" : "target_link_mismatch",
      "raw_content_absent"
    ],
    authorityAllowed: entry.expectedAuthority === "A0" || entry.expectedAuthority === "A1",
    hashMetadataPresent,
    sourceTargetLinksClean,
    feedbackAllowsDryRun,
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function dryRunResult(
  candidates: ProofOwnedEvidenceBindingCandidateDescriptor[] = [candidate()],
  feedbackResult: ProofOwnedBindingDryRunFeedbackLoopResultShape = feedback(),
  statuses: ProofOwnedBindingDryRunItemStatus[] = candidates.map(() => "accepted_for_dry_run")
): ProofOwnedBindingDryRunResult {
  const items = candidates.map((entry, index) => dryRunItem(entry, feedbackResult, statuses[index] ?? "accepted_for_dry_run"));
  const acceptedItemIds = items.filter((entry) => entry.dryRunStatus === "accepted_for_dry_run").map((entry) => entry.dryRunItemId);
  return {
    contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    resultId: "candidate_result_v085_binding_dry_run",
    policyId: "binding_dry_policy_v087",
    candidateResultId: "candidate_result_v085",
    candidateResultStatus: resultStatus(candidates),
    feedbackLoopResultId: feedbackResult.loopResultId,
    feedbackLoopStatus: feedbackResult.status,
    createdAt: CREATED_AT,
    status: acceptedItemIds.length === items.length ? "accepted" : acceptedItemIds.length === 0 ? "rejected" : "partial",
    items,
    acceptedItemIds,
    rejectedItemIds: items.filter((entry) => entry.dryRunStatus !== "accepted_for_dry_run").map((entry) => entry.dryRunItemId),
    checkedCandidateIds: items.map((entry) => entry.candidateId),
    targetEvidenceIds: items.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: items.map((entry) => entry.selectedReadItemId),
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function dryRunAudit(
  runResult: ProofOwnedBindingDryRunResult = dryRunResult(),
  overrides: Partial<ProofOwnedBindingDryRunAuditResult> = {}
): ProofOwnedBindingDryRunAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    status: "passed",
    resultId: runResult.resultId,
    policyId: runResult.policyId,
    checkedItemIds: runResult.items.map((entry) => entry.dryRunItemId),
    checkedCandidateIds: runResult.items.map((entry) => entry.candidateId),
    acceptedItemIds: runResult.acceptedItemIds,
    rejectedItemIds: runResult.rejectedItemIds,
    bucketMismatchIds: [],
    invalidAcceptedItemIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_dry_run_metadata_only"],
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

function scenario(
  currentCandidate: ProofOwnedEvidenceBindingCandidateDescriptor = candidate(),
  status: ProofOwnedBindingDryRunItemStatus = "accepted_for_dry_run",
  feedbackOverrides: Partial<ProofOwnedBindingDryRunFeedbackLoopResultShape> = {}
): Scenario {
  const feedbackResult = feedback(feedbackOverrides);
  const candidates = [currentCandidate];
  const currentCandidateResult = candidateResult(candidates);
  const currentDryRun = dryRunResult(candidates, feedbackResult, [status]);
  const currentDryRunAudit = dryRunAudit(currentDryRun);
  const approvalGateResult = buildProofOwnedBindingApprovalGateResult(
    approvalPolicy(),
    currentDryRun,
    currentDryRunAudit,
    currentCandidateResult,
    feedbackResult,
    CREATED_AT
  );
  const approvalGateAudit = auditProofOwnedBindingApprovalGate(
    approvalPolicy(),
    approvalGateResult,
    currentDryRun,
    currentDryRunAudit,
    currentCandidateResult,
    feedbackResult
  );
  const shadowBindingResult = buildProofOwnedShadowBindingResult(
    shadowPolicy(),
    approvalGateResult,
    approvalGateAudit,
    currentDryRun,
    currentCandidateResult,
    feedbackResult,
    CREATED_AT
  );
  const shadowBindingAudit = auditProofOwnedShadowBinding(
    shadowPolicy(),
    shadowBindingResult,
    approvalGateResult,
    approvalGateAudit,
    currentDryRun,
    currentCandidateResult,
    feedbackResult
  );
  return {
    candidate: currentCandidate,
    candidateResult: currentCandidateResult,
    feedbackResult,
    dryRunResult: currentDryRun,
    dryRunAudit: currentDryRunAudit,
    approvalGateResult,
    approvalGateAudit,
    shadowBindingResult,
    shadowBindingAudit
  };
}

function buildResult(
  currentScenario: Scenario = scenario(),
  projections: ShadowObligationProjection[] = [projection({ targetEvidenceId: currentScenario.candidate.targetEvidenceId })],
  shadowAudit: ProofOwnedShadowBindingAuditResult = currentScenario.shadowBindingAudit
): ShadowLedgerBindingResult {
  return buildShadowLedgerBindingResult(
    ledgerPolicy(),
    currentScenario.shadowBindingResult,
    shadowAudit,
    currentScenario.approvalGateResult,
    currentScenario.candidateResult,
    currentScenario.feedbackResult,
    projections,
    CREATED_AT
  );
}

function buildAudit(
  result: ShadowLedgerBindingResult,
  currentScenario: Scenario = scenario(),
  projections: ShadowObligationProjection[] = [projection({ targetEvidenceId: currentScenario.candidate.targetEvidenceId })],
  shadowAudit: ProofOwnedShadowBindingAuditResult = currentScenario.shadowBindingAudit
): ShadowLedgerBindingAuditResult {
  return auditShadowLedgerBinding(
    ledgerPolicy(),
    result,
    currentScenario.shadowBindingResult,
    shadowAudit,
    currentScenario.approvalGateResult,
    currentScenario.candidateResult,
    currentScenario.feedbackResult,
    projections
  );
}

describe("v0.90 - shadow ledger binding integration contracts", () => {
  it("exports the v0.90 contract surface from the module and central contracts", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION).toBe("0.90");
    expect(SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME).toBe("ProjectDevelopmentShadowLedgerBindingIntegration");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION).toBe("0.90");
    expect(centralContracts.SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME).toBe("ProjectDevelopmentShadowLedgerBindingIntegration");

    for (const exportName of [
      "validateShadowLedgerBindingPolicy",
      "validateShadowObligationProjection",
      "validateShadowLedgerBindingItem",
      "validateShadowLedgerBindingResult",
      "validateShadowLedgerBindingAuditResult",
      "parseShadowLedgerBindingPolicyText",
      "parseShadowObligationProjectionText",
      "parseShadowLedgerBindingItemText",
      "parseShadowLedgerBindingResultText",
      "parseShadowLedgerBindingAuditResultText",
      "buildShadowLedgerBindingResult",
      "auditShadowLedgerBinding"
    ] as const) {
      expect(centralContracts[exportName]).toBeDefined();
    }
  });

  it("builds would_satisfy for a ready shadow record with a matching projection", () => {
    const currentScenario = scenario();
    const result = buildResult(currentScenario);

    expect(result).toMatchObject({
      contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
      resultId: "candidate_result_v085_binding_dry_run_approval_gate_shadow_binding_shadow_ledger_binding",
      status: "ready",
      wouldSatisfyItemIds: ["candidate_a_shadow_binding_shadow_ledger_binding"],
      wouldNotSatisfyItemIds: [],
      blockedItemIds: [],
      rejectedItemIds: [],
      failedItemIds: [],
      wouldSatisfyObligationIds: ["obligation_git_status_after"],
      wouldRemainUnsatisfiedObligationIds: [],
      checkedShadowBindingRecordIds: ["candidate_a_shadow_binding"],
      checkedObligationProjectionIds: ["projection_git_status_after"],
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
    });
    expect(result.items[0]).toMatchObject({
      sourceShadowBindingRecordId: "candidate_a_shadow_binding",
      sourceApprovalDecisionItemId: "candidate_a_approval_gate",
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
      selectedReadHashIsProof: false,
      shadowBindingIsProofEvidence: false
    });
    expect(validateShadowLedgerBindingResult(result)).toEqual(result);
  });

  it.each([
    ["missing projection", scenario(), [], "projection_missing"],
    [
      "insufficient authority",
      scenario(candidate({ candidateId: "candidate_a1", expectedAuthority: "A1" satisfies ProofOwnedEvidenceBindingCandidateAuthority })),
      [projection({ requiredAuthority: "A0" })],
      "authority_insufficient"
    ],
    ["hash strategy mismatch", scenario(), [projection({ requiredHashStrategy: "none" })], "hash_strategy_mismatch"]
  ] as const)("builds would_not_satisfy for %s", (_label, currentScenario, projections, reasonCode) => {
    const result = buildResult(
      currentScenario,
      projections.map((entry) => ({ ...entry, targetEvidenceId: currentScenario.candidate.targetEvidenceId }))
    );

    expect(result.status).toBe("partial");
    expect(result.items[0].status).toBe("would_not_satisfy");
    expect(result.items[0].reasonCodes).toContain(reasonCode);
    expect(result.wouldNotSatisfyItemIds).toEqual([`${currentScenario.shadowBindingResult.records[0].shadowRecordId}_shadow_ledger_binding`]);
    expect(result.wouldSatisfyObligationIds).toEqual([]);
    expect(result.canWriteLedger).toBe(false);
    expect(result.canCloseObligations).toBe(false);
  });

  it("builds blocked, rejected, and failed buckets from shadow record status", () => {
    const blockedScenario = scenario(candidateWithState("blocked_by_policy", "policy_blocked", { candidateId: "candidate_blocked" }), "rejected_by_policy");
    const rejectedScenario = scenario(
      candidateWithState("waiting_for_evidence", "selected_read_missing", { candidateId: "candidate_waiting" }),
      "rejected_by_missing_evidence"
    );
    const failedScenario = scenario(
      candidateWithState("blocked_by_policy", "unsafe_metadata", { candidateId: "candidate_failed" }),
      "rejected_by_unsafe_metadata"
    );

    const blocked = buildResult(blockedScenario, [projection({ targetEvidenceId: blockedScenario.candidate.targetEvidenceId })]);
    const rejected = buildResult(rejectedScenario, [projection({ targetEvidenceId: rejectedScenario.candidate.targetEvidenceId })]);
    const failed = buildResult(failedScenario, [projection({ targetEvidenceId: failedScenario.candidate.targetEvidenceId })]);

    expect(blocked.status).toBe("blocked");
    expect(blocked.items[0]).toMatchObject({ status: "blocked", reasonCodes: expect.arrayContaining(["shadow_record_blocked"]) });
    expect(rejected.status).toBe("rejected");
    expect(rejected.items[0]).toMatchObject({ status: "rejected", reasonCodes: expect.arrayContaining(["shadow_record_waiting"]) });
    expect(failed.status).toBe("failed");
    expect(failed.items[0]).toMatchObject({ status: "failed", reasonCodes: expect.arrayContaining(["shadow_record_failed"]) });
  });

  it("builds failed when the source shadow binding audit failed", () => {
    const currentScenario = scenario();
    const failedShadowAudit: ProofOwnedShadowBindingAuditResult = {
      ...currentScenario.shadowBindingAudit,
      status: "failed",
      unsafeMetadataIds: ["shadow_binding_metadata"]
    };
    const result = buildResult(currentScenario, [projection()], failedShadowAudit);

    expect(result.status).toBe("failed");
    expect(result.items[0].status).toBe("failed");
    expect(result.items[0].reasonCodes).toContain("shadow_binding_audit_failed");
  });

  it("validates policy, projection, item, result, audit, and JSON parsers", () => {
    const currentScenario = scenario();
    const result = buildResult(currentScenario);
    const audit = buildAudit(result, currentScenario);

    expect(validateShadowLedgerBindingPolicy(ledgerPolicy())).toEqual(ledgerPolicy());
    expect(validateShadowObligationProjection(projection())).toEqual(projection());
    expect(validateShadowLedgerBindingItem(result.items[0])).toEqual(result.items[0]);
    expect(validateShadowLedgerBindingResult(result)).toEqual(result);
    expect(validateShadowLedgerBindingAuditResult(audit)).toEqual(audit);
    expect(parseShadowLedgerBindingPolicyText(JSON.stringify(ledgerPolicy()))).toEqual(ledgerPolicy());
    expect(parseShadowObligationProjectionText(JSON.stringify(projection()))).toEqual(projection());
    expect(parseShadowLedgerBindingItemText(JSON.stringify(result.items[0]))).toEqual(result.items[0]);
    expect(parseShadowLedgerBindingResultText(JSON.stringify(result))).toEqual(result);
    expect(parseShadowLedgerBindingAuditResultText(JSON.stringify(audit))).toEqual(audit);

    expect(() => validateShadowLedgerBindingPolicy({ ...ledgerPolicy(), canWriteLedger: true })).toThrow("canWriteLedger");
    expect(() => validateShadowLedgerBindingItem({ ...result.items[0], canCloseObligations: true })).toThrow("canCloseObligations");
    expect(() => validateShadowLedgerBindingResult({ ...result, unknownField: "x" })).toThrow("unknown field");
    expect(() => validateShadowLedgerBindingResult({ ...result, approvalGateResultStatus: "not_a_status" })).toThrow("approvalGateResultStatus");
    expect(() => validateShadowLedgerBindingResult({ ...result, wouldSatisfyObligationIds: ["other_obligation"] })).toThrow("wouldSatisfyObligationIds");
    expect(() => validateShadowObligationProjection({ ...projection(), [RAW_CARRIER_KEYS[0]]: "x" })).toThrow("raw content carrier");
  });

  it("audits buckets, duplicate ids, source mismatches, projection mismatches, unsafe flags, and raw carriers", () => {
    const currentScenario = scenario();
    const projections = [projection()];
    const result = buildResult(currentScenario, projections);
    const passed = buildAudit(result, currentScenario, projections);

    expect(passed).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
      status: "passed",
      resultId: result.resultId,
      checkedShadowBindingRecordIds: ["candidate_a_shadow_binding"],
      checkedObligationProjectionIds: ["projection_git_status_after"],
      wouldSatisfyItemIds: ["candidate_a_shadow_binding_shadow_ledger_binding"],
      bucketMismatchIds: [],
      duplicateItemIds: [],
      sourceMismatchItemIds: [],
      projectionMismatchItemIds: [],
      obligationMismatchItemIds: [],
      invalidBoundaryFlagIds: [],
      rawContentCarrierIds: [],
      unsafeMetadataIds: [],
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
    });

    const duplicate = auditShadowLedgerBinding(
      ledgerPolicy(),
      { ...result, items: [result.items[0], result.items[0]] },
      currentScenario.shadowBindingResult,
      currentScenario.shadowBindingAudit,
      currentScenario.approvalGateResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult,
      projections
    );
    expect(duplicate.status).toBe("failed");
    expect(duplicate.duplicateItemIds).toContain("candidate_a_shadow_binding_shadow_ledger_binding");

    const mismatched = auditShadowLedgerBinding(
      ledgerPolicy(),
      {
        ...result,
        checkedObligationProjectionIds: ["other_projection"],
        items: [{ ...result.items[0], targetEvidenceId: "other_target", obligationId: "other_obligation" }]
      },
      currentScenario.shadowBindingResult,
      currentScenario.shadowBindingAudit,
      currentScenario.approvalGateResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult,
      projections
    );
    expect(mismatched.status).toBe("failed");
    expect(mismatched.bucketMismatchIds).toContain("checked_obligation_projection_ids_mismatch");
    expect(mismatched.sourceMismatchItemIds).toContain("candidate_a_shadow_binding_shadow_ledger_binding");
    expect(mismatched.projectionMismatchItemIds).toContain("candidate_a_shadow_binding_shadow_ledger_binding");
    expect(mismatched.obligationMismatchItemIds).toContain("candidate_a_shadow_binding_shadow_ledger_binding");

    const obligationBucketMismatch = auditShadowLedgerBinding(
      ledgerPolicy(),
      {
        ...result,
        wouldSatisfyObligationIds: ["other_obligation"],
        wouldRemainUnsatisfiedObligationIds: ["obligation_git_status_after"]
      },
      currentScenario.shadowBindingResult,
      currentScenario.shadowBindingAudit,
      currentScenario.approvalGateResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult,
      projections
    );
    expect(obligationBucketMismatch.status).toBe("failed");
    expect(obligationBucketMismatch.bucketMismatchIds).toContain("would_satisfy_obligation_ids_mismatch");
    expect(obligationBucketMismatch.bucketMismatchIds).toContain("would_remain_unsatisfied_obligation_ids_mismatch");

    const unsafe = auditShadowLedgerBinding(
      ledgerPolicy(),
      { ...result, canBindToProof: true, items: [{ ...result.items[0], [RAW_CARRIER_KEYS[0]]: "x" }] },
      currentScenario.shadowBindingResult,
      currentScenario.shadowBindingAudit,
      currentScenario.approvalGateResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult,
      projections
    );
    expect(unsafe.status).toBe("failed");
    expect(unsafe.invalidBoundaryFlagIds).toContain("result_boundary_flags");
    expect(unsafe.rawContentCarrierIds).toContain("shadow_ledger_binding_metadata");
    expect(unsafe.unsafeMetadataIds).toContain("metadata_flags");
  });

  it("keeps selected-read hash metadata and shadow binding metadata outside proof evidence", () => {
    const result = buildResult();
    const item = result.items[0];

    expect(item.selectedReadHashIsProof).toBe(false);
    expect(item.shadowBindingIsProofEvidence).toBe(false);
    expect(result.selectedReadHashIsProof).toBe(false);
    expect(result.shadowBindingIsProofEvidence).toBe(false);
    expect(result.canBindToProof).toBe(false);
    expect(result.canWriteLedger).toBe(false);
    expect(result.canCloseObligations).toBe(false);
    expect(result.finalProofBinding).toBe(false);
  });

  it("does not contain runtime side-effect hooks or proof artifact writes", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");
    for (const forbidden of ["writeFile", "appendFile", "exec", "spawn", "verdict.json", "ledger.json", "context-bundle.json"]) {
      expect(source).not.toContain(forbidden);
    }
  });
});
