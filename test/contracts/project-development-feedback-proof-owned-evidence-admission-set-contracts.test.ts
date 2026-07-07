import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import * as domainContracts from "../../src/contracts/proof/project-development-feedback/index.js";
import {
  AGENT_WORK_PACKET_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  agentWorkPacketProofBoundaryFlags,
  buildAgentPromptProjection,
  type AgentWorkPacket
} from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
  buildAgentResultIntake,
  buildPostWorkReconciliationResult,
  defaultAgentResultIntakePolicy,
  type AgentResultIntake,
  type AgentStructuredResult,
  type PostWorkReconciliationResult
} from "../../src/contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  auditProofOwnedEvidenceAdmissionSet,
  buildProofOwnedEvidenceAdmissionSet,
  defaultProofOwnedEvidenceAdmissionPolicy,
  parseProofOwnedEvidenceAdmissionInputText,
  parseProofOwnedEvidenceAdmissionPolicyText,
  parseProofOwnedEvidenceAdmissionSetText,
  validateAdmittedEvidencePointer,
  validateProofOwnedEvidenceAdmissionAudit,
  validateProofOwnedEvidenceAdmissionInput,
  validateProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionSet,
  validateRejectedEvidenceAdmissionItem,
  type ProofOwnedEvidenceAdmissionInput,
  type ProofOwnedEvidenceAdmissionSet,
  type RejectedEvidenceAdmissionReasonCode
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateResult,
  type SelectedEvidenceReaderItemShape,
  type SelectedEvidenceReaderResultShape
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
  PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
  type ProofOwnedBindingApprovalDecisionItem,
  type ProofOwnedBindingApprovalGateResult
} from "../../src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  type ShadowLedgerBindingItem,
  type ShadowLedgerBindingResult
} from "../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";

type HasExport<T> = T extends never ? false : true;
type _AdmissionSetExport = HasExport<ProofOwnedEvidenceAdmissionSet>;

function packet(): AgentWorkPacket {
  return {
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: "agent_work_packet_a",
    sourceEnvelopeId: "runtime_envelope_a",
    sourceCommandRunId: "guarded_command_run_a",
    admissionStatus: "continue",
    nextAction: "continue",
    packetStatus: "ready_for_agent",
    taskSummary: "Return post-work selected-read metadata.",
    allowedScope: ["Use deterministic metadata only."],
    forbiddenScope: ["Do not write proof artifacts."],
    repairInstructions: [],
    expectedResultContract: {
      contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION
    },
    requiredResultFields: [
      "contract",
      "version",
      "resultId",
      "packetId",
      "status",
      "summary",
      "changedPaths",
      "evidenceReturns",
      "verificationClaims",
      "blockedReasons",
      "repairRequests",
      "createdAt",
      "currentBehaviorUnchanged",
      "proofSurfaceBehaviorUnchanged",
      "noRuntimeProofBehavior"
    ],
    allowedResultStatuses: ["completed", "partially_completed", "needs_repair", "blocked", "failed"],
    requiredEvidenceReturnIds: ["typecheck_command"],
    allowedMutationPaths: ["README.md"],
    requiredVerificationClaims: ["typecheck_passed"],
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    promptProjectionId: "agent_work_packet_a_prompt_projection",
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function agentResult(overrides: Partial<AgentStructuredResult> = {}): AgentStructuredResult {
  return {
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    resultId: "agent_result_a",
    packetId: "agent_work_packet_a",
    status: "completed",
    summary: "Metadata returned.",
    changedPaths: [{ changedPathId: "changed_readme", path: "README.md", claimStatus: "changed" }],
    evidenceReturns: [{
      evidenceReturnId: "return_typecheck",
      requiredEvidenceReturnId: "typecheck_command",
      targetEvidenceId: "evidence_typecheck",
      observedEvidenceId: "selected_typecheck",
      claimedPath: "README.md",
      claimStatus: "returned"
    }],
    verificationClaims: [{
      verificationClaimId: "claim_typecheck",
      requiredVerificationClaimId: "typecheck_passed",
      claimStatus: "passed",
      commandStatusPointerId: "return_typecheck",
      notes: []
    }],
    blockedReasons: [],
    repairRequests: [],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryResult(): ReadOnlyWorkspaceInventoryAdapterResult {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_a",
    requestId: "inventory_request_a",
    policyId: "inventory_policy_a",
    status: "passed",
    items: [{
      itemId: "inventory_readme",
      requestedPath: "README.md",
      normalizedPath: "README.md",
      itemKind: "file",
      exists: true,
      declaredSizeBytes: 10,
      hashStrategy: "declared_sha256",
      hashValue: "abc",
      status: "accepted",
      deniedReason: "none",
      rawContentAllowed: false
    }],
    acceptedItemIds: ["inventory_readme"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    metadataByteEstimate: 100,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function selectedItem(overrides: Partial<SelectedEvidenceReaderItemShape> = {}): SelectedEvidenceReaderItemShape {
  return {
    itemId: "selected_typecheck",
    selectedEvidenceRequestId: "select_typecheck",
    sourceInventoryItemId: "inventory_readme",
    targetEvidenceId: "evidence_typecheck",
    requestedPath: "README.md",
    normalizedPath: "README.md",
    evidenceKind: "verification_status_file",
    expectedAuthority: "A0",
    exists: true,
    itemKind: "file",
    declaredSizeBytes: 10,
    readStatus: "accepted",
    deniedReason: "none",
    contentHashStrategy: "sha256",
    contentHashValue: "abc",
    metadataByteEstimate: 100,
    rawContentReturned: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function selectedReadResult(
  items: SelectedEvidenceReaderItemShape[] = [selectedItem()],
  overrides: Partial<SelectedEvidenceReaderResultShape> = {}
): SelectedEvidenceReaderResultShape {
  return {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: "selected_read_result_a",
    adapterRunId: "selected_reader_run_a",
    policyId: "selected_reader_policy_a",
    inventoryResultId: "inventory_result_a",
    status: "passed",
    items,
    acceptedItemIds: items.filter((item) => item.readStatus === "accepted").map((item) => item.itemId),
    deniedItemIds: items.filter((item) => item.readStatus === "denied").map((item) => item.itemId),
    missingItemIds: items.filter((item) => item.readStatus === "missing").map((item) => item.itemId),
    oversizedItemIds: items.filter((item) => item.readStatus === "oversized").map((item) => item.itemId),
    hashMismatchItemIds: items.filter((item) => item.readStatus === "hash_mismatch").map((item) => item.itemId),
    unsupportedKindItemIds: items.filter((item) => item.readStatus === "unsupported_kind").map((item) => item.itemId),
    metadataByteEstimate: 100 * items.length,
    totalReadBytes: 10 * items.length,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function intake(currentPacket = packet(), currentResult = agentResult(), selected = selectedReadResult()): AgentResultIntake {
  return buildAgentResultIntake({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    packet: currentPacket,
    promptProjection: buildAgentPromptProjection(currentPacket),
    agentResult: currentResult,
    postWorkInventoryResult: inventoryResult(),
    postWorkSelectedReadResult: selected,
    intakeId: "agent_result_intake_a",
    createdAt: CREATED_AT
  });
}

function reconciliation(currentIntake: AgentResultIntake, overrides: Partial<PostWorkReconciliationResult> = {}): PostWorkReconciliationResult {
  return {
    ...buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      currentIntake,
      "post_work_reconciliation_a",
      CREATED_AT
    ),
    ...overrides
  };
}

function candidate(overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}): ProofOwnedEvidenceBindingCandidateDescriptor {
  return {
    candidateId: "candidate_typecheck",
    sourceHandoffItemId: "handoff_item_a",
    sourceInventoryItemId: "inventory_readme",
    selectedReadItemId: "selected_typecheck",
    selectedEvidenceRequestId: "select_typecheck",
    targetEvidenceId: "evidence_typecheck",
    expectedAuthority: "A0",
    evidenceKind: "verification_status_file",
    pointerKind: "verification_command_status",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "abc",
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
    resultId: "binding_candidate_result_a",
    policyId: "binding_candidate_policy_a",
    handoffResultId: "handoff_result_a",
    diffReadinessResultId: "diff_readiness_a",
    commandReadinessResultId: "command_readiness_a",
    ciReadinessResultId: "ci_readiness_a",
    inventoryResultId: "inventory_result_a",
    selectedReadResultId: "selected_read_result_a",
    status: candidates.every((item) => item.candidateStatus === "ready_for_binding_review") ? "ready" : "partial",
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
    noRuntimeProofBehavior: true
  };
}

function approvalItem(overrides: Partial<ProofOwnedBindingApprovalDecisionItem> = {}): ProofOwnedBindingApprovalDecisionItem {
  return {
    decisionItemId: "approval_item_typecheck",
    dryRunItemId: "dry_run_item_typecheck",
    candidateId: "candidate_typecheck",
    dryRunResultId: "dry_run_result_a",
    candidateResultId: "binding_candidate_result_a",
    feedbackLoopResultId: "feedback_loop_result_a",
    sourceInventoryItemId: "inventory_readme",
    selectedReadItemId: "selected_typecheck",
    selectedEvidenceRequestId: "select_typecheck",
    targetEvidenceId: "evidence_typecheck",
    expectedAuthority: "A0",
    candidateStatus: "ready_for_binding_review",
    candidateBlockedReason: "none",
    feedbackStatus: "continue_allowed",
    dryRunStatus: "accepted_for_dry_run",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "abc",
    decision: "approved_for_shadow_binding",
    decisionCodes: [
      "dry_run_accepted",
      "dry_run_audit_passed",
      "candidate_ready",
      "feedback_continue_allowed",
      "hash_metadata_present",
      "authority_allowed",
      "source_target_links_clean",
      "raw_content_absent",
      "approval_boundary_safe"
    ],
    authorityAllowed: true,
    hashMetadataPresent: true,
    sourceTargetLinksClean: true,
    feedbackAllowsApproval: true,
    dryRunAccepted: true,
    dryRunAuditPassed: true,
    upstreamLinksClean: true,
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function approvalGateResult(items: ProofOwnedBindingApprovalDecisionItem[] = [approvalItem()]): ProofOwnedBindingApprovalGateResult {
  return {
    contract: PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    resultId: "approval_gate_result_a",
    policyId: "approval_gate_policy_a",
    dryRunResultId: "dry_run_result_a",
    dryRunResultStatus: "accepted",
    dryRunAuditStatus: "passed",
    candidateResultId: "binding_candidate_result_a",
    candidateResultStatus: "ready",
    feedbackLoopResultId: "feedback_loop_result_a",
    feedbackLoopStatus: "continue_allowed",
    createdAt: CREATED_AT,
    status: items.every((item) => item.decision === "approved_for_shadow_binding") ? "approved" : "rejected",
    items,
    approvedItemIds: items.filter((item) => item.decision === "approved_for_shadow_binding").map((item) => item.decisionItemId),
    rejectedItemIds: items.filter((item) => item.decision === "rejected_for_binding").map((item) => item.decisionItemId),
    humanReviewItemIds: items.filter((item) => item.decision === "requires_human_review").map((item) => item.decisionItemId),
    strongerEvidenceItemIds: items.filter((item) => item.decision === "requires_stronger_evidence").map((item) => item.decisionItemId),
    failedItemIds: items.filter((item) => item.decision === "approval_failed").map((item) => item.decisionItemId),
    checkedDryRunItemIds: items.map((item) => item.dryRunItemId),
    checkedCandidateIds: items.map((item) => item.candidateId),
    targetEvidenceIds: items.map((item) => item.targetEvidenceId),
    selectedReadItemIds: items.map((item) => item.selectedReadItemId),
    approvalGateOnly: true,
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

function shadowItem(overrides: Partial<ShadowLedgerBindingItem> = {}): ShadowLedgerBindingItem {
  return {
    shadowLedgerBindingItemId: "shadow_ledger_item_typecheck",
    sourceShadowBindingRecordId: "shadow_binding_record_a",
    sourceApprovalDecisionItemId: "approval_item_typecheck",
    sourceCandidateId: "candidate_typecheck",
    targetEvidenceId: "evidence_typecheck",
    selectedReadItemId: "selected_typecheck",
    selectedReadHashStrategy: "sha256",
    selectedReadHashValue: "abc",
    expectedAuthority: "A0",
    obligationId: "obligation_typecheck",
    projectionId: "projection_typecheck",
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

function shadowLedgerResult(items: ShadowLedgerBindingItem[] = [shadowItem()]): ShadowLedgerBindingResult {
  const wouldSatisfy = items.filter((item) => item.status === "would_satisfy");
  const status = items.some((item) => item.status === "failed")
    ? "failed"
    : items.length > 0 && items.every((item) => item.status === "blocked")
      ? "blocked"
      : items.length > 0 && items.every((item) => item.status === "rejected")
        ? "rejected"
        : items.length > 0 && items.every((item) => item.status === "would_satisfy")
          ? "ready"
          : items.some((item) => item.status === "blocked")
            ? "blocked"
            : items.some((item) => item.status === "rejected")
              ? "rejected"
              : "partial";
  return {
    contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    resultId: "shadow_ledger_result_a",
    policyId: "shadow_ledger_policy_a",
    shadowBindingResultId: "shadow_binding_result_a",
    shadowBindingAuditStatus: "passed",
    approvalGateResultId: "approval_gate_result_a",
    approvalGateResultStatus: "approved",
    candidateResultId: "binding_candidate_result_a",
    candidateResultStatus: "ready",
    feedbackLoopResultId: "feedback_loop_result_a",
    feedbackLoopStatus: "continue_allowed",
    createdAt: CREATED_AT,
    status,
    items,
    wouldSatisfyItemIds: wouldSatisfy.map((item) => item.shadowLedgerBindingItemId),
    wouldNotSatisfyItemIds: items.filter((item) => item.status === "would_not_satisfy").map((item) => item.shadowLedgerBindingItemId),
    blockedItemIds: items.filter((item) => item.status === "blocked").map((item) => item.shadowLedgerBindingItemId),
    rejectedItemIds: items.filter((item) => item.status === "rejected").map((item) => item.shadowLedgerBindingItemId),
    failedItemIds: items.filter((item) => item.status === "failed").map((item) => item.shadowLedgerBindingItemId),
    wouldSatisfyObligationIds: wouldSatisfy.map((item) => item.obligationId),
    wouldRemainUnsatisfiedObligationIds: items.filter((item) => item.status !== "would_satisfy").map((item) => item.obligationId),
    checkedShadowBindingRecordIds: items.map((item) => item.sourceShadowBindingRecordId),
    checkedObligationProjectionIds: items.map((item) => item.projectionId),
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

function admissionInput(overrides: Partial<ProofOwnedEvidenceAdmissionInput> = {}): ProofOwnedEvidenceAdmissionInput {
  const selected = selectedReadResult();
  const currentIntake = intake(packet(), agentResult(), selected);
  return {
    contract: PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    inputId: "admission_input_a",
    policy: defaultProofOwnedEvidenceAdmissionPolicy(),
    reconciliation: reconciliation(currentIntake),
    intake: currentIntake,
    postWorkSelectedReadResult: selected,
    candidateResult: candidateResult(),
    approvalGateResult: approvalGateResult(),
    shadowLedgerPreviewResult: shadowLedgerResult(),
    admissionSetId: "admission_set_a",
    createdAt: CREATED_AT,
    ...overrides
  };
}

function build(overrides: Partial<ProofOwnedEvidenceAdmissionInput> = {}) {
  return buildProofOwnedEvidenceAdmissionSet(admissionInput(overrides));
}

function expectRejected(reasonCode: RejectedEvidenceAdmissionReasonCode, overrides: Partial<ProofOwnedEvidenceAdmissionInput>) {
  const result = build(overrides);
  expect(result.rejectedAdmissionItems.map((item) => item.reasonCode)).toContain(reasonCode);
}

describe("project-development proof-owned evidence admission set contracts", () => {
  it("exports v0.97 contract helpers from both barrels", () => {
    expect(domainContracts.PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME)
      .toBe(PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME);
    expect(centralContracts.validateProofOwnedEvidenceAdmissionSet).toBe(validateProofOwnedEvidenceAdmissionSet);
    expect(centralContracts.buildProofOwnedEvidenceAdmissionSet).toBe(buildProofOwnedEvidenceAdmissionSet);
  });

  it("validates policy, input, admission set, pointer, rejected item, and audit", () => {
    const input = admissionInput();
    const set = buildProofOwnedEvidenceAdmissionSet(input);
    const audit = auditProofOwnedEvidenceAdmissionSet(input.policy, set);
    const rejected = validateRejectedEvidenceAdmissionItem({
      rejectedAdmissionItemId: "rejected_selected_typecheck_reconciliation_not_ready",
      targetEvidenceId: "evidence_typecheck",
      sourceSelectedReadItemId: "selected_typecheck",
      sourceEvidenceReturnId: "return_typecheck",
      reasonCode: "reconciliation_not_ready"
    });

    expect(validateProofOwnedEvidenceAdmissionPolicy(input.policy)).toEqual(input.policy);
    expect(validateProofOwnedEvidenceAdmissionInput(input)).toEqual(input);
    expect(validateProofOwnedEvidenceAdmissionSet(set)).toEqual(set);
    expect(validateAdmittedEvidencePointer(set.admittedEvidencePointers[0]).admittedEvidencePointerId).toBe("admitted_selected_typecheck");
    expect(rejected.reasonCode).toBe("reconciliation_not_ready");
    expect(validateProofOwnedEvidenceAdmissionAudit(audit).status).toBe("passed");
  });

  it("parses deterministic JSON payloads", () => {
    const input = admissionInput();
    const set = buildProofOwnedEvidenceAdmissionSet(input);

    expect(parseProofOwnedEvidenceAdmissionPolicyText(JSON.stringify(input.policy))).toEqual(input.policy);
    expect(parseProofOwnedEvidenceAdmissionInputText(JSON.stringify(input))).toEqual(input);
    expect(parseProofOwnedEvidenceAdmissionSetText(JSON.stringify(set))).toEqual(set);
  });

  it("admits matched accepted post-work selected-read items only", () => {
    const unmatched = selectedItem({
      itemId: "selected_unmatched",
      selectedEvidenceRequestId: "select_unmatched",
      targetEvidenceId: "evidence_unmatched",
      contentHashValue: "def"
    });
    const selected = selectedReadResult([selectedItem(), unmatched]);
    const currentIntake = intake(packet(), agentResult(), selected);
    const result = build({
      intake: currentIntake,
      postWorkSelectedReadResult: selected,
      reconciliation: reconciliation(currentIntake),
      candidateResult: candidateResult([
        candidate(),
        candidate({
          candidateId: "candidate_unmatched",
          selectedReadItemId: "selected_unmatched",
          selectedEvidenceRequestId: "select_unmatched",
          targetEvidenceId: "evidence_unmatched",
          selectedReadHashValue: "def"
        })
      ]),
      approvalGateResult: approvalGateResult([
        approvalItem(),
        approvalItem({
          decisionItemId: "approval_item_unmatched",
          candidateId: "candidate_unmatched",
          selectedReadItemId: "selected_unmatched",
          selectedEvidenceRequestId: "select_unmatched",
          targetEvidenceId: "evidence_unmatched",
          selectedReadHashValue: "def"
        })
      ])
    });

    expect(result.admittedEvidencePointers.map((item) => item.sourceSelectedReadItemId)).toEqual(["selected_typecheck"]);
    expect(result.rejectedAdmissionItems.map((item) => item.sourceSelectedReadItemId)).toContain("selected_unmatched");
    expect(result.rejectedAdmissionItems.map((item) => item.reasonCode)).toContain("source_evidence_return_not_accepted");
  });

  it("keeps admitted pointers metadata-only for later RunInputs projection", () => {
    const pointer = build().admittedEvidencePointers[0];

    expect(pointer).toMatchObject({
      normalizedPath: "README.md",
      authority: "A0",
      byteSize: 10,
      hashStrategy: "sha256",
      hashValue: "abc"
    });
    expect(pointer.runInputsProjection).toEqual({
      projectionKind: "metadata_only",
      mayConvertLater: true,
      mutatesRunInputs: false,
      writesVerdict: false,
      writesLedger: false,
      closesObligations: false,
      runsProofReevaluation: false
    });
  });

  it("rejects admitted pointer payloads without usable hash metadata", () => {
    const pointer = build().admittedEvidencePointers[0];

    expect(() => validateAdmittedEvidencePointer({ ...pointer, hashStrategy: "none" }))
      .toThrow("AdmittedEvidencePointer.hashStrategy must not be none");
    expect(() => validateAdmittedEvidencePointer({ ...pointer, hashValue: "" }))
      .toThrow("AdmittedEvidencePointer.hashValue must be a non-empty string");
  });

  it("rejects when reconciliation proofAdmissionReady is false", () => {
    const input = admissionInput();
    expectRejected("reconciliation_not_ready", {
      reconciliation: { ...input.reconciliation, proofAdmissionReady: false }
    });
  });

  it("rejects missing, blocked, failed, or not-passed selected-read observation", () => {
    expect(build({ postWorkSelectedReadResult: null }).admissionDecision).toBe("needs_observation");
    for (const status of ["partial", "blocked", "failed"] as const) {
      expectRejected("selected_read_result_not_passed", {
        postWorkSelectedReadResult: selectedReadResult([selectedItem()], { status })
      });
    }
  });

  it("rejects selected evidence item states that are not accepted", () => {
    expectRejected("selected_read_item_not_accepted", {
      postWorkSelectedReadResult: selectedReadResult([
        selectedItem({ readStatus: "denied", deniedReason: "denied_pattern" })
      ])
    });
  });

  it("rejects selected evidence authority outside A0 or A1", () => {
    expectRejected("authority_not_allowed", {
      postWorkSelectedReadResult: selectedReadResult([selectedItem({ expectedAuthority: "A2" })])
    });
  });

  it("rejects selected evidence without usable hash metadata", () => {
    expectRejected("hash_metadata_missing", {
      postWorkSelectedReadResult: selectedReadResult([selectedItem({ contentHashStrategy: "none", contentHashValue: "none" })])
    });
  });

  it("rejects target evidence mismatches against accepted evidence returns", () => {
    const input = admissionInput();
    expectRejected("target_evidence_id_mismatch", {
      reconciliation: { ...input.reconciliation, acceptedEvidenceReturnIds: ["return_typecheck"] },
      intake: intake(packet(), agentResult({
        evidenceReturns: [{
          evidenceReturnId: "return_typecheck",
          requiredEvidenceReturnId: "typecheck_command",
          targetEvidenceId: "evidence_other",
          observedEvidenceId: "selected_typecheck",
          claimedPath: "README.md",
          claimStatus: "returned"
        }]
      }))
    });
  });

  it("rejects when candidate is not ready", () => {
    expectRejected("candidate_not_ready", {
      candidateResult: candidateResult([
        candidate({ candidateStatus: "waiting_for_evidence", blockedReason: "upstream_waiting" })
      ])
    });
  });

  it("rejects when approval gate is not approved", () => {
    expectRejected("approval_gate_not_approved", {
      approvalGateResult: approvalGateResult([
        approvalItem({
          decision: "rejected_for_binding",
          decisionCodes: ["dry_run_not_accepted", "candidate_not_ready", "policy_blocked"],
          dryRunAccepted: false
        })
      ])
    });
  });

  it("rejects when shadow ledger preview is rejected, blocked, or failed", () => {
    for (const status of ["rejected", "blocked", "failed"] as const) {
      expectRejected("shadow_ledger_preview_not_ready", {
        shadowLedgerPreviewResult: shadowLedgerResult([shadowItem({
          status,
          reasonCodes: ["shadow_record_blocked", "shadow_preview_only"]
        })])
      });
    }
  });

  it("keeps every v0.97 proof boundary flag false", () => {
    const set = build();

    expect(Object.values(set.proofBoundary).every((value) => value === false)).toBe(true);
    expect(set.currentBehaviorUnchanged).toBe(true);
    expect(set.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(set.noRuntimeProofBehavior).toBe(true);
  });

  it("audit fails unsafe boundary flags without admitting proof evidence", () => {
    const input = admissionInput();
    const set = buildProofOwnedEvidenceAdmissionSet(input);
    const failed = auditProofOwnedEvidenceAdmissionSet(input.policy, {
      ...set,
      proofBoundary: { ...set.proofBoundary, canWriteLedger: true }
    });

    expect(failed.status).toBe("failed");
    expect(failed.invalidBoundaryFlagIds).toContain("canWriteLedger");
  });
});
