import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
  PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
  type ProofOwnedBindingDryRunAuditResult,
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunItem,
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
  type ProofOwnedShadowBindingPolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  validateShadowLedgerBindingAuditResult,
  validateShadowLedgerBindingResult,
  type ShadowLedgerBindingPolicy,
  type ShadowObligationProjection
} from "../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import { buildProjectDevelopmentShadowBinding } from "../../src/adapters/project-development-feedback/shadow-binding-builder/index.js";
import {
  buildProjectDevelopmentShadowLedgerBindingIntegration,
  type ProjectDevelopmentShadowLedgerBindingIntegrationInput,
  type ProjectDevelopmentShadowLedgerBindingIntegrationOutput
} from "../../src/adapters/project-development-feedback/shadow-ledger-binding-integration/index.js";

type HasExport<T> = T;
type _InputExport = HasExport<ProjectDevelopmentShadowLedgerBindingIntegrationInput>;
type _OutputExport = HasExport<ProjectDevelopmentShadowLedgerBindingIntegrationOutput>;

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/shadow-ledger-binding-integration/index.ts";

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
    status: "ready",
    candidates,
    readyCandidateIds: candidates.map((entry) => entry.candidateId),
    waitingCandidateIds: [],
    blockedCandidateIds: [],
    failedCandidateIds: [],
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
  overrides: Partial<ProofOwnedBindingDryRunItem> = {}
): ProofOwnedBindingDryRunItem {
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
    dryRunStatus: "accepted_for_dry_run",
    explanationCodes: [
      "candidate_ready",
      "feedback_continue_allowed",
      "hash_metadata_present",
      "authority_allowed",
      "source_target_links_clean",
      "raw_content_absent"
    ],
    authorityAllowed: true,
    hashMetadataPresent: true,
    sourceTargetLinksClean: true,
    feedbackAllowsDryRun: true,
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
  feedbackResult: ProofOwnedBindingDryRunFeedbackLoopResultShape = feedback()
): ProofOwnedBindingDryRunResult {
  const items = candidates.map((entry) => dryRunItem(entry, feedbackResult));
  return {
    contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    resultId: "candidate_result_v085_binding_dry_run",
    policyId: "binding_dry_policy_v087",
    candidateResultId: "candidate_result_v085",
    candidateResultStatus: "ready",
    feedbackLoopResultId: feedbackResult.loopResultId,
    feedbackLoopStatus: feedbackResult.status,
    createdAt: CREATED_AT,
    status: "accepted",
    items,
    acceptedItemIds: items.map((entry) => entry.dryRunItemId),
    rejectedItemIds: [],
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

function dryRunAudit(runResult: ProofOwnedBindingDryRunResult): ProofOwnedBindingDryRunAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    status: "passed",
    resultId: runResult.resultId,
    policyId: runResult.policyId,
    checkedItemIds: runResult.items.map((entry) => entry.dryRunItemId),
    checkedCandidateIds: runResult.items.map((entry) => entry.candidateId),
    acceptedItemIds: runResult.acceptedItemIds,
    rejectedItemIds: [],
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
    noRuntimeProofBehavior: true
  };
}

function input(): ProjectDevelopmentShadowLedgerBindingIntegrationInput {
  const currentCandidate = candidate();
  const currentCandidateResult = candidateResult([currentCandidate]);
  const currentFeedback = feedback();
  const currentDryRun = dryRunResult([currentCandidate], currentFeedback);
  const currentDryRunAudit = dryRunAudit(currentDryRun);
  const approvalGateResult: ProofOwnedBindingApprovalGateResult = buildProofOwnedBindingApprovalGateResult(
    approvalPolicy(),
    currentDryRun,
    currentDryRunAudit,
    currentCandidateResult,
    currentFeedback,
    CREATED_AT
  );
  const approvalGateAudit: ProofOwnedBindingApprovalGateAuditResult = auditProofOwnedBindingApprovalGate(
    approvalPolicy(),
    approvalGateResult,
    currentDryRun,
    currentDryRunAudit,
    currentCandidateResult,
    currentFeedback
  );
  const shadow = buildProjectDevelopmentShadowBinding({
    approvalGateResult,
    approvalGateAudit,
    dryRunResult: currentDryRun,
    candidateResult: currentCandidateResult,
    feedbackLoopResult: currentFeedback,
    policy: shadowPolicy(),
    createdAt: CREATED_AT
  });
  return {
    shadowBindingResult: shadow.shadowBindingResult,
    shadowBindingAudit: shadow.shadowBindingAudit,
    approvalGateResult,
    candidateResult: currentCandidateResult,
    feedbackLoopResult: currentFeedback,
    obligationProjections: [projection()],
    policy: ledgerPolicy(),
    createdAt: CREATED_AT
  };
}

describe("v0.90 - shadow ledger binding integration adapter", () => {
  it("returns validated shadow ledger binding result and audit from shadow binding metadata", () => {
    const output = buildProjectDevelopmentShadowLedgerBindingIntegration(input());

    expect(output.shadowLedgerBindingResult).toMatchObject({
      contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
      status: "ready",
      wouldSatisfyItemIds: ["candidate_a_shadow_binding_shadow_ledger_binding"],
      wouldSatisfyObligationIds: ["obligation_git_status_after"],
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
    expect(output.shadowLedgerBindingAudit).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
      status: "passed",
      checkedShadowBindingRecordIds: ["candidate_a_shadow_binding"],
      checkedObligationProjectionIds: ["projection_git_status_after"],
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shadowBindingIsProofEvidence: false
    });
    expect(validateShadowLedgerBindingResult(output.shadowLedgerBindingResult)).toEqual(output.shadowLedgerBindingResult);
    expect(validateShadowLedgerBindingAuditResult(output.shadowLedgerBindingAudit)).toEqual(output.shadowLedgerBindingAudit);
  });

  it("rejects invalid upstream metadata before returning output", () => {
    const invalid = input();
    expect(() =>
      buildProjectDevelopmentShadowLedgerBindingIntegration({
        ...invalid,
        shadowBindingResult: {
          ...invalid.shadowBindingResult,
          canWriteLedger: true
        }
      } as unknown as ProjectDevelopmentShadowLedgerBindingIntegrationInput)
    ).toThrow("canWriteLedger");
  });

  it("does not contain runtime side-effect hooks or proof artifact writes", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");
    for (const forbidden of ["writeFile", "appendFile", "exec", "spawn", "verdict.json", "ledger.json", "context-bundle.json"]) {
      expect(source).not.toContain(forbidden);
    }
  });
});
