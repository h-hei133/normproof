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
  parseProofOwnedShadowBindingAuditResultText,
  parseProofOwnedShadowBindingPolicyText,
  parseProofOwnedShadowBindingRecordText,
  parseProofOwnedShadowBindingResultText,
  validateProofOwnedShadowBindingAuditResult,
  validateProofOwnedShadowBindingPolicy,
  validateProofOwnedShadowBindingRecord,
  validateProofOwnedShadowBindingResult,
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingPolicy,
  type ProofOwnedShadowBindingRecord,
  type ProofOwnedShadowBindingResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";

type HasExport<T> = T;
type _PolicyExport = HasExport<ProofOwnedShadowBindingPolicy>;
type _RecordExport = HasExport<ProofOwnedShadowBindingRecord>;
type _ResultExport = HasExport<ProofOwnedShadowBindingResult>;
type _AuditExport = HasExport<ProofOwnedShadowBindingAuditResult>;

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const README_PATH = "README.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts";
const SOURCE_PATH = "src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.ts";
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

type Scenario = {
  candidate: ProofOwnedEvidenceBindingCandidateDescriptor;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  feedbackResult: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  dryRunResult: ProofOwnedBindingDryRunResult;
  dryRunAudit: ProofOwnedBindingDryRunAuditResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  approvalGateAudit: ProofOwnedBindingApprovalGateAuditResult;
};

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
  auditOverrides: Partial<ProofOwnedBindingDryRunAuditResult> = {}
): Scenario {
  const feedbackResult = feedback();
  const candidates = [currentCandidate];
  const currentCandidateResult = candidateResult(candidates);
  const currentDryRun = dryRunResult(candidates, feedbackResult, [status]);
  const currentDryRunAudit = dryRunAudit(currentDryRun, auditOverrides);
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
  return {
    candidate: currentCandidate,
    candidateResult: currentCandidateResult,
    feedbackResult,
    dryRunResult: currentDryRun,
    dryRunAudit: currentDryRunAudit,
    approvalGateResult,
    approvalGateAudit
  };
}

function shadowResult(currentScenario: Scenario = scenario()): ProofOwnedShadowBindingResult {
  return buildProofOwnedShadowBindingResult(
    shadowPolicy(),
    currentScenario.approvalGateResult,
    currentScenario.approvalGateAudit,
    currentScenario.dryRunResult,
    currentScenario.candidateResult,
    currentScenario.feedbackResult,
    CREATED_AT
  );
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

describe("v0.89 - proof-owned shadow binding record contracts", () => {
  it("exports the v0.89 contract surface from the module and central contracts", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION).toBe("0.89");
    expect(PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME).toBe("ProjectDevelopmentProofOwnedShadowBindingRecord");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION).toBe("0.89");
    expect(centralContracts.PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME).toBe("ProjectDevelopmentProofOwnedShadowBindingRecord");

    for (const exportName of [
      "validateProofOwnedShadowBindingPolicy",
      "validateProofOwnedShadowBindingRecord",
      "validateProofOwnedShadowBindingResult",
      "validateProofOwnedShadowBindingAuditResult",
      "parseProofOwnedShadowBindingPolicyText",
      "parseProofOwnedShadowBindingRecordText",
      "parseProofOwnedShadowBindingResultText",
      "parseProofOwnedShadowBindingAuditResultText",
      "buildProofOwnedShadowBindingResult",
      "auditProofOwnedShadowBinding"
    ] as const) {
      expect(centralContracts[exportName]).toBeDefined();
    }
  });

  it.each([
    ["approved_for_shadow_binding", scenario(), "shadow_record_ready"],
    [
      "requires_human_review",
      scenario(candidateWithState("blocked_by_policy", "authority_not_allowed", {
        candidateId: "candidate_human_review",
        expectedAuthority: "A2" satisfies ProofOwnedEvidenceBindingCandidateAuthority
      }), "rejected_by_authority"),
      "shadow_record_waiting"
    ],
    [
      "requires_stronger_evidence",
      scenario(candidateWithState("waiting_for_evidence", "selected_read_missing", { candidateId: "candidate_stronger_evidence" }), "rejected_by_missing_evidence"),
      "shadow_record_waiting"
    ],
    [
      "rejected_for_binding",
      scenario(candidateWithState("blocked_by_policy", "policy_blocked", { candidateId: "candidate_rejected" }), "rejected_by_policy"),
      "shadow_record_blocked"
    ],
    [
      "approval_failed",
      scenario(candidateWithState("blocked_by_policy", "unsafe_metadata", { candidateId: "candidate_failed" }), "rejected_by_unsafe_metadata"),
      "shadow_record_failed"
    ]
  ] as const)("maps %s to %s", (_decision, currentScenario, expectedStatus) => {
    const result = shadowResult(currentScenario);
    const record = result.records[0];

    expect(record.sourceApprovalDecision).toBe(_decision);
    expect(record.status).toBe(expectedStatus);
    expect(record).toMatchObject({
      sourceApprovalDecisionItemId: currentScenario.approvalGateResult.items[0].decisionItemId,
      sourceCandidateId: currentScenario.candidate.candidateId,
      sourceDryRunItemId: currentScenario.dryRunResult.items[0].dryRunItemId,
      targetEvidenceId: currentScenario.candidate.targetEvidenceId,
      selectedReadItemId: currentScenario.candidate.selectedReadItemId,
      selectedEvidenceRequestId: currentScenario.candidate.selectedEvidenceRequestId,
      selectedReadHashStrategy: currentScenario.candidate.selectedReadHashStrategy,
      selectedReadHashValue: currentScenario.candidate.selectedReadHashValue,
      expectedAuthority: currentScenario.candidate.expectedAuthority,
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
    });
  });

  it("builds a validated shadow-only result with no proof-surface authority", () => {
    const currentScenario = scenario();
    const result = shadowResult(currentScenario);

    expect(result).toMatchObject({
      contract: PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
      resultId: "candidate_result_v085_binding_dry_run_approval_gate_shadow_binding",
      policyId: "shadow_binding_record_policy_v089",
      approvalGateResultId: currentScenario.approvalGateResult.resultId,
      approvalGateAuditStatus: "passed",
      dryRunResultId: currentScenario.dryRunResult.resultId,
      candidateResultId: currentScenario.candidateResult.resultId,
      feedbackLoopResultId: currentScenario.feedbackResult.loopResultId,
      status: "ready",
      readyRecordIds: ["candidate_a_shadow_binding"],
      shadowOnly: true,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false
    });
    expect(validateProofOwnedShadowBindingResult(result)).toEqual(result);
  });

  it("validates policy, record, result, audit, and JSON parsers", () => {
    const currentScenario = scenario();
    const result = shadowResult(currentScenario);
    const audit = auditProofOwnedShadowBinding(
      shadowPolicy(),
      result,
      currentScenario.approvalGateResult,
      currentScenario.approvalGateAudit,
      currentScenario.dryRunResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult
    );

    expect(validateProofOwnedShadowBindingPolicy(shadowPolicy())).toEqual(shadowPolicy());
    expect(validateProofOwnedShadowBindingRecord(result.records[0])).toEqual(result.records[0]);
    expect(validateProofOwnedShadowBindingResult(result)).toEqual(result);
    expect(validateProofOwnedShadowBindingAuditResult(audit)).toEqual(audit);
    expect(parseProofOwnedShadowBindingPolicyText(JSON.stringify(shadowPolicy()))).toEqual(shadowPolicy());
    expect(parseProofOwnedShadowBindingRecordText(JSON.stringify(result.records[0]))).toEqual(result.records[0]);
    expect(parseProofOwnedShadowBindingResultText(JSON.stringify(result))).toEqual(result);
    expect(parseProofOwnedShadowBindingAuditResultText(JSON.stringify(audit))).toEqual(audit);

    expect(() => validateProofOwnedShadowBindingPolicy({ ...shadowPolicy(), canWriteLedger: true })).toThrow("canWriteLedger");
    expect(() => validateProofOwnedShadowBindingResult({ ...result, unknownField: "x" })).toThrow("unknown field");
    expect(() =>
      validateProofOwnedShadowBindingRecord({
        ...result.records[0],
        [RAW_CARRIER_KEYS[0]]: "x"
      })
    ).toThrow("raw content carrier");
  });

  it("audits source links, buckets, duplicate records, unsafe flags, and raw carriers", () => {
    const currentScenario = scenario();
    const result = shadowResult(currentScenario);
    const passed = auditProofOwnedShadowBinding(
      shadowPolicy(),
      result,
      currentScenario.approvalGateResult,
      currentScenario.approvalGateAudit,
      currentScenario.dryRunResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult
    );

    expect(passed).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
      status: "passed",
      resultId: result.resultId,
      checkedShadowRecordIds: ["candidate_a_shadow_binding"],
      checkedApprovalDecisionItemIds: ["candidate_a_approval_gate"],
      checkedCandidateIds: ["candidate_a"],
      checkedDryRunItemIds: ["candidate_a_dry_run"],
      readyRecordIds: ["candidate_a_shadow_binding"],
      bucketMismatchIds: [],
      duplicateShadowRecordIds: [],
      sourceMismatchRecordIds: [],
      invalidReadyRecordIds: [],
      invalidBoundaryFlagIds: [],
      rawContentCarrierIds: [],
      unsafeMetadataIds: [],
      shadowOnly: true,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false
    });

    const mismatched = {
      ...result,
      readyRecordIds: [],
      records: [
        {
          ...result.records[0],
          sourceCandidateId: "other_candidate"
        }
      ]
    };
    const failed = auditProofOwnedShadowBinding(
      shadowPolicy(),
      mismatched,
      currentScenario.approvalGateResult,
      currentScenario.approvalGateAudit,
      currentScenario.dryRunResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult
    );
    expect(failed.status).toBe("failed");
    expect(failed.bucketMismatchIds).toContain("ready_record_ids_mismatch");
    expect(failed.sourceMismatchRecordIds).toContain("candidate_a_shadow_binding");
    expect(failed.unsafeMetadataIds.length).toBeGreaterThan(0);

    const duplicate = auditProofOwnedShadowBinding(
      shadowPolicy(),
      {
        ...result,
        records: [result.records[0], result.records[0]]
      },
      currentScenario.approvalGateResult,
      currentScenario.approvalGateAudit,
      currentScenario.dryRunResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult
    );
    expect(duplicate.status).toBe("failed");
    expect(duplicate.duplicateShadowRecordIds).toContain("candidate_a_shadow_binding");

    const carrierFailed = auditProofOwnedShadowBinding(
      shadowPolicy(),
      {
        ...result,
        records: [{ ...result.records[0], [RAW_CARRIER_KEYS[0]]: "x" }]
      },
      currentScenario.approvalGateResult,
      currentScenario.approvalGateAudit,
      currentScenario.dryRunResult,
      currentScenario.candidateResult,
      currentScenario.feedbackResult
    );
    expect(carrierFailed.status).toBe("failed");
    expect(carrierFailed.rawContentCarrierIds).toContain("shadow_binding_metadata");
  });

  it("documents v0.89 while preserving proof-runtime gaps and stable benchmark totals", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "proof-owned shadow binding record", "implemented");
    expectCapabilityStatus(capabilityMap, "shadow binding builder", "implemented");
    for (const capability of [
      "production active runtime loop",
      "proof-owned evidence binding",
      "ledger writing",
      "obligation closure",
      "real command execution adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    for (const doc of [systemMap, capabilityMap, readme, structure]) {
      expect(doc).toContain("v0.89");
      expect(doc).toContain("shadow binding record and builder");
      expect(doc).toContain("shadow ledger binding integration");
      expect(doc).toContain("not proof evidence");
    }
    expect(systemMap).toContain("ProjectDevelopmentProofOwnedShadowBindingRecord");
    expect(systemMap).toContain("shadowOnly`, `canBindToProof`, `canWriteLedger`, `canCloseObligations`, `finalProofBinding`, `rawContentIncluded`, `rawContentAllowed`, and `selectedReadHashIsProof` stay locked");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");
    expect(systemMap).not.toContain("ledger writing is implemented");
    expect(systemMap).not.toContain("obligation closure is implemented");

    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });
  });

  it("keeps new files free of blocked wording and raw carrier fields", async () => {
    for (const file of [THIS_TEST_PATH, SOURCE_PATH]) {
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
