import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

const sharedAdmissionCalls = vi.hoisted(() => ({
  count: 0,
  transform: "none" as "none" | "duplicate_candidate" | "duplicate_target"
}));
vi.mock("../../src/runtime/evidence-admission/index.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/runtime/evidence-admission/index.js")>();
  return {
    ...actual,
    admitEvidence: (input: unknown) => {
      sharedAdmissionCalls.count += 1;
      if (sharedAdmissionCalls.transform === "none") return actual.admitEvidence(input);
      const typed = input as { eligibility: unknown; candidates: Array<Record<string, unknown>> };
      const first = typed.candidates[0];
      if (!first) return actual.admitEvidence(input);
      const duplicate = sharedAdmissionCalls.transform === "duplicate_candidate"
        ? { ...first }
        : {
            ...first,
            candidateId: `${String(first.candidateId)}_conflict`,
            sourceIdentity: `${String(first.sourceIdentity)}_conflict`
          };
      return actual.admitEvidence({
        ...typed,
        candidates: [...typed.candidates, duplicate]
      });
    }
  };
});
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
import {
  defaultProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionPolicy
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  buildProjectDevelopmentProofOwnedEvidenceAdmissionSet
} from "../../src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATHS = [
  "src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.ts",
  "src/adapters/project-development-feedback/proof-owned-evidence-admission-set/translation.ts",
  "src/adapters/project-development-feedback/proof-owned-evidence-admission-set/workflow.ts"
] as const;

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
    taskSummary: "Return selected-read metadata.",
    allowedScope: ["Metadata only."],
    forbiddenScope: ["No proof artifacts."],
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

function result(overrides: Partial<AgentStructuredResult> = {}): AgentStructuredResult {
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

function inventory(): ReadOnlyWorkspaceInventoryAdapterResult {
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

function selectedItem(
  overrides: Partial<SelectedEvidenceReaderItemShape> = {}
): SelectedEvidenceReaderItemShape {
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

function selected(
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
    metadataByteEstimate: 100,
    totalReadBytes: 10,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function intake(
  workPacket = packet(),
  observed = selected(),
  agentResult = result()
): AgentResultIntake {
  return buildAgentResultIntake({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    intakeId: "agent_result_intake_a",
    packet: workPacket,
    promptProjection: buildAgentPromptProjection(workPacket),
    agentResult,
    postWorkInventoryResult: inventory(),
    postWorkSelectedReadResult: observed,
    createdAt: CREATED_AT
  });
}

function candidate(
  overrides: Partial<ProofOwnedEvidenceBindingCandidateDescriptor> = {}
): ProofOwnedEvidenceBindingCandidateDescriptor {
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

function candidateResult(
  candidates: ProofOwnedEvidenceBindingCandidateDescriptor[] = [candidate()],
  overrides: Partial<ProofOwnedEvidenceBindingCandidateResult> = {}
): ProofOwnedEvidenceBindingCandidateResult {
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
    status: "ready",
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
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function approvalItem(
  overrides: Partial<ProofOwnedBindingApprovalDecisionItem> = {}
): ProofOwnedBindingApprovalDecisionItem {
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

function approvalGateResult(
  items: ProofOwnedBindingApprovalDecisionItem[] = [approvalItem()],
  overrides: Partial<ProofOwnedBindingApprovalGateResult> = {}
): ProofOwnedBindingApprovalGateResult {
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
    status: "approved",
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
    noRuntimeProofBehavior: true,
    ...overrides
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

function shadowLedgerResult(
  items: ShadowLedgerBindingItem[] = [shadowItem()],
  overrides: Partial<ShadowLedgerBindingResult> = {}
): ShadowLedgerBindingResult {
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
    status: "ready",
    items,
    wouldSatisfyItemIds: items.filter((item) => item.status === "would_satisfy").map((item) => item.shadowLedgerBindingItemId),
    wouldNotSatisfyItemIds: items.filter((item) => item.status === "would_not_satisfy").map((item) => item.shadowLedgerBindingItemId),
    blockedItemIds: items.filter((item) => item.status === "blocked").map((item) => item.shadowLedgerBindingItemId),
    rejectedItemIds: items.filter((item) => item.status === "rejected").map((item) => item.shadowLedgerBindingItemId),
    failedItemIds: items.filter((item) => item.status === "failed").map((item) => item.shadowLedgerBindingItemId),
    wouldSatisfyObligationIds: items.filter((item) => item.status === "would_satisfy").map((item) => item.obligationId),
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
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function linkedItem(
  suffix: string,
  hashValue = "abc"
): {
  selected: SelectedEvidenceReaderItemShape;
  evidenceReturn: AgentStructuredResult["evidenceReturns"][number];
  candidate: ProofOwnedEvidenceBindingCandidateDescriptor;
  approval: ProofOwnedBindingApprovalDecisionItem;
  shadow: ShadowLedgerBindingItem;
} {
  const selectedReadItemId = `selected_${suffix}`;
  const targetEvidenceId = `evidence_${suffix}`;
  const selectedEvidenceRequestId = `select_${suffix}`;
  const candidateId = `candidate_${suffix}`;
  const approvalDecisionItemId = `approval_item_${suffix}`;
  return {
    selected: selectedItem({
      itemId: selectedReadItemId,
      selectedEvidenceRequestId,
      targetEvidenceId,
      contentHashValue: hashValue
    }),
    evidenceReturn: {
      ...result().evidenceReturns[0]!,
      evidenceReturnId: `return_${suffix}`,
      targetEvidenceId,
      observedEvidenceId: selectedReadItemId
    },
    candidate: candidate({
      candidateId,
      selectedReadItemId,
      selectedEvidenceRequestId,
      targetEvidenceId,
      selectedReadHashValue: hashValue
    }),
    approval: approvalItem({
      decisionItemId: approvalDecisionItemId,
      dryRunItemId: `dry_run_item_${suffix}`,
      candidateId,
      selectedReadItemId,
      selectedEvidenceRequestId,
      targetEvidenceId,
      selectedReadHashValue: hashValue
    }),
    shadow: shadowItem({
      shadowLedgerBindingItemId: `shadow_ledger_item_${suffix}`,
      sourceShadowBindingRecordId: `shadow_binding_record_${suffix}`,
      sourceApprovalDecisionItemId: approvalDecisionItemId,
      sourceCandidateId: candidateId,
      targetEvidenceId,
      selectedReadItemId,
      selectedReadHashValue: hashValue,
      obligationId: `obligation_${suffix}`,
      projectionId: `projection_${suffix}`
    })
  };
}

function linkedRunOverrides(
  entries: ReturnType<typeof linkedItem>[]
): RunOverrides {
  return {
    observed: selected(entries.map((entry) => entry.selected)),
    agentResult: result({ evidenceReturns: entries.map((entry) => entry.evidenceReturn) }),
    reconciliation: {
      status: "accepted_for_review",
      proofAdmissionReady: true,
      acceptedEvidenceReturnIds: entries.map((entry) => entry.evidenceReturn.evidenceReturnId)
    },
    candidateResult: candidateResult(entries.map((entry) => entry.candidate)),
    approvalGateResult: approvalGateResult(entries.map((entry) => entry.approval)),
    shadowLedgerPreviewResult: shadowLedgerResult(entries.map((entry) => entry.shadow))
  };
}

type RunOverrides = {
  inputId?: string;
  policy?: ProofOwnedEvidenceAdmissionPolicy;
  observed?: SelectedEvidenceReaderResultShape | null;
  agentResult?: AgentStructuredResult;
  reconciliation?: Partial<PostWorkReconciliationResult>;
  candidateResult?: ProofOwnedEvidenceBindingCandidateResult;
  approvalGateResult?: ProofOwnedBindingApprovalGateResult;
  shadowLedgerPreviewResult?: ShadowLedgerBindingResult;
};

function run(overrides: RunOverrides = {}) {
  const workPacket = packet();
  const observedForIntake = overrides.observed ?? selected();
  const currentIntake = intake(workPacket, observedForIntake, overrides.agentResult ?? result());
  const reconciliation = buildPostWorkReconciliationResult(
    defaultAgentResultIntakePolicy(),
    currentIntake,
    "post_work_reconciliation_a",
    CREATED_AT
  );
  return buildProjectDevelopmentProofOwnedEvidenceAdmissionSet({
    reconciliation: { ...reconciliation, ...overrides.reconciliation },
    intake: currentIntake,
    postWorkSelectedReadResult: overrides.observed === undefined ? observedForIntake : overrides.observed,
    candidateResult: overrides.candidateResult ?? candidateResult(),
    approvalGateResult: overrides.approvalGateResult ?? approvalGateResult(),
    shadowLedgerPreviewResult: overrides.shadowLedgerPreviewResult ?? shadowLedgerResult(),
    policy: overrides.policy,
    inputId: overrides.inputId ?? "admission_input_a",
    admissionSetId: "admission_set_a",
    createdAt: CREATED_AT
  });
}

function runChecked(
  overrides: RunOverrides = {},
  transform: typeof sharedAdmissionCalls.transform = "none"
) {
  sharedAdmissionCalls.transform = transform;
  sharedAdmissionCalls.count = 0;
  const first = run(overrides);
  expect(sharedAdmissionCalls.count).toBe(1);
  sharedAdmissionCalls.count = 0;
  const second = run(overrides);
  expect(sharedAdmissionCalls.count).toBe(1);
  expect(first).toEqual(second);
  expect(Object.values(first.admissionSet.proofBoundary)).not.toContain(true);
  expect(first.admissionSet.currentBehaviorUnchanged).toBe(true);
  expect(first.admissionSet.proofSurfaceBehaviorUnchanged).toBe(true);
  expect(first.admissionSet.noRuntimeProofBehavior).toBe(true);
  expect(first.audit.rawContentCarrierIds).toEqual([]);
  expect(JSON.stringify(first)).not.toMatch(/"(?:rawContent|fileBody|commandOutput|evidenceContent)":/);
  return first;
}

function expectDecision(
  overrides: RunOverrides,
  decision: "admitted" | "rejected" | "needs_observation" | "failed",
  reasonCode?: string
) {
  const output = runChecked(overrides);
  expect(output.admissionSet.admissionDecision).toBe(decision);
  if (reasonCode) {
    expect(output.admissionSet.rejectedAdmissionItems.map((item) => item.reasonCode))
      .toContain(reasonCode);
  }
  return output;
}

describe("project-development proof-owned evidence admission set adapter", () => {
  it("returns deterministic admission set and audit metadata", () => {
    const first = run();
    const second = run();

    expect(first).toEqual(second);
    expect(first.admissionSet.admissionDecision).toBe("admitted");
    expect(first.admissionSet.admittedEvidencePointers).toHaveLength(1);
    expect(first.audit.status).toBe("passed");
  });

  it("calls the shared admission capability once per compatibility operation", () => {
    sharedAdmissionCalls.count = 0;
    run();
    expect(sharedAdmissionCalls.count).toBe(1);
  });

  it("validates the compatibility input before shared admission", () => {
    sharedAdmissionCalls.count = 0;
    expect(() => run({ inputId: "" })).toThrow(/inputId/);
    expect(sharedAdmissionCalls.count).toBe(0);
  });

  it("preserves workflow prerequisite decisions through one shared admission call", () => {
    expectDecision({
      reconciliation: { status: "failed", proofAdmissionReady: false }
    }, "failed", "reconciliation_not_ready");
    expectDecision({ observed: null }, "needs_observation");
    expectDecision({
      reconciliation: { proofAdmissionReady: false }
    }, "rejected", "reconciliation_not_ready");
    expectDecision({
      observed: selected([selectedItem()], { status: "partial" }),
      reconciliation: { status: "accepted_for_review", proofAdmissionReady: true }
    }, "rejected", "selected_read_result_not_passed");
    expectDecision({
      observed: selected([selectedItem({
        readStatus: "denied",
        deniedReason: "denied_pattern"
      })]),
      reconciliation: { status: "accepted_for_review", proofAdmissionReady: true }
    }, "rejected", "selected_read_item_not_accepted");
  });

  it("preserves linked workflow rejection reasons through one shared admission call", () => {
    expectDecision({
      agentResult: result({ evidenceReturns: [] }),
      reconciliation: {
        status: "accepted_for_review",
        proofAdmissionReady: true,
        acceptedEvidenceReturnIds: []
      }
    }, "rejected", "source_evidence_return_not_accepted");
    expectDecision({
      agentResult: result({
        evidenceReturns: [{
          ...result().evidenceReturns[0]!,
          targetEvidenceId: "evidence_other"
        }]
      }),
      reconciliation: {
        status: "accepted_for_review",
        proofAdmissionReady: true,
        acceptedEvidenceReturnIds: ["return_typecheck"]
      }
    }, "rejected", "target_evidence_id_mismatch");
    expectDecision({
      candidateResult: candidateResult([
        candidate({ candidateStatus: "waiting_for_evidence", blockedReason: "upstream_waiting" })
      ], { status: "partial" })
    }, "rejected", "candidate_not_ready");
    expectDecision({
      approvalGateResult: approvalGateResult([approvalItem({
        decision: "rejected_for_binding",
        decisionCodes: ["dry_run_not_accepted", "candidate_not_ready", "policy_blocked"],
        dryRunAccepted: false
      })], { status: "rejected" })
    }, "rejected", "approval_gate_not_approved");
    expectDecision({
      shadowLedgerPreviewResult: shadowLedgerResult([shadowItem({
        status: "rejected",
        reasonCodes: ["shadow_record_blocked", "shadow_preview_only"]
      })], { status: "rejected" })
    }, "rejected", "shadow_ledger_preview_not_ready");
  });

  it("lets only the shared runtime decide authority and hash acceptance", () => {
    expectDecision({
      observed: selected([selectedItem({ expectedAuthority: "A2" })]),
      reconciliation: { status: "accepted_for_review", proofAdmissionReady: true }
    }, "rejected", "authority_not_allowed");

    const canonicalHash = "a".repeat(64);
    const canonical = expectDecision({
      observed: selected([selectedItem({ contentHashValue: canonicalHash })])
    }, "admitted");
    expect(canonical.admissionSet.admittedEvidencePointers[0]?.hashValue).toBe(canonicalHash);

    const historical = expectDecision({}, "admitted");
    expect(historical.admissionSet.admittedEvidencePointers[0]?.hashValue).toBe("abc");
    expectDecision({
      observed: selected([selectedItem({ contentHashValue: "b".repeat(63) })])
    }, "admitted");

    for (const contentHashValue of [
      "ab",
      "ABC",
      "not-a-hash",
      "a".repeat(129)
    ]) {
      expectDecision({
        observed: selected([selectedItem({ contentHashValue })])
      }, "rejected", "hash_metadata_missing");
    }
    expectDecision({
      observed: selected([selectedItem({ contentHashStrategy: "none", contentHashValue: "" })])
    }, "rejected", "hash_metadata_missing");
  });

  it("preserves the compatibility authority policy in the shared attempt", () => {
    const a1Only = defaultProofOwnedEvidenceAdmissionPolicy({ allowedAuthorities: ["A1"] });
    expectDecision({ policy: a1Only }, "rejected", "authority_not_allowed");
    expectDecision({
      policy: a1Only,
      observed: selected([selectedItem({ expectedAuthority: "A1" })])
    }, "admitted");

    const none = defaultProofOwnedEvidenceAdmissionPolicy({ allowedAuthorities: [] });
    expectDecision({ policy: none }, "rejected", "authority_not_allowed");
  });

  it("fails closed when the shared runtime reports duplicate identities", () => {
    sharedAdmissionCalls.count = 0;
    sharedAdmissionCalls.transform = "duplicate_candidate";
    expect(() => run({})).toThrow(/unique candidate identities/);
    expect(sharedAdmissionCalls.count).toBe(1);
    sharedAdmissionCalls.transform = "none";

    const duplicateTarget = runChecked({}, "duplicate_target");
    expect(duplicateTarget.admissionSet).toMatchObject({
      admissionDecision: "rejected",
      admittedEvidencePointers: []
    });
    expect(duplicateTarget.admissionSet.rejectedAdmissionItems).toHaveLength(1);
    expect(duplicateTarget.admissionSet.rejectedAdmissionItems.every(
      (item) => item.reasonCode === "selected_read_item_not_accepted"
    )).toBe(true);
    sharedAdmissionCalls.transform = "none";
  });

  it("translates multiple admitted and rejected candidates deterministically", () => {
    const entries = [linkedItem("zeta"), linkedItem("alpha"), linkedItem("middle", "not-a-hash")];
    const output = runChecked(linkedRunOverrides(entries));

    expect(output.admissionSet.admissionDecision).toBe("rejected");
    expect(output.admissionSet.admittedEvidencePointers.map((item) => item.targetEvidenceId)).toEqual([
      "evidence_alpha",
      "evidence_zeta"
    ]);
    expect(output.admissionSet.rejectedAdmissionItems).toEqual([
      expect.objectContaining({
        targetEvidenceId: "evidence_middle",
        reasonCode: "hash_metadata_missing"
      })
    ]);

    const reordered = runChecked(linkedRunOverrides([...entries].reverse()));
    expect(reordered).toEqual(output);
  });

  it("imports only the shared admission runtime and no execution or proof writers", async () => {
    const source = (await Promise.all(SOURCE_PATHS.map((path) => readFile(path, "utf8")))).join("\n");
    const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

    expect(importTargets.filter((target) => /(^|\/|\.\.\/)runtime(\/|$)/.test(target))).toEqual([
      "../../../runtime/evidence-admission/index.js"
    ]);
    for (const layer of ["engine", "policy", "manifest"]) {
      expect(importTargets.some((target) => new RegExp(`(^|/|\\.\\./)${layer}(/|$)`).test(target))).toBe(false);
    }
    expect(source).not.toContain("child_process");
    expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
    expect(source).not.toMatch(/\b(readFile|writeFile|appendFile|mkdir|readdir|stat|rm|rename)\b/);
    expect(source).not.toContain("verdict.json");
    expect(source).not.toContain("ledger.json");
    expect(source).not.toMatch(/\bRunInputs\b/);
    expect(source).not.toContain("Continuous Integration");
    expect(source).toContain("sharedAdmissionPolicy");
    expect(source).toContain("validateEvidenceAdmissionOutputPair");
  });
});
