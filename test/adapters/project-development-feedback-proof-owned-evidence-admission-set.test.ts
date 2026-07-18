import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

const sharedAdmissionCalls = vi.hoisted(() => ({ count: 0 }));
vi.mock("../../src/runtime/evidence-admission/index.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/runtime/evidence-admission/index.js")>();
  return {
    ...actual,
    admitEvidence: (input: unknown) => {
      sharedAdmissionCalls.count += 1;
      return actual.admitEvidence(input);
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
  type AgentStructuredResult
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
  buildProjectDevelopmentProofOwnedEvidenceAdmissionSet
} from "../../src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.ts";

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

function result(): AgentStructuredResult {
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
    noRuntimeProofBehavior: true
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

function selectedItem(): SelectedEvidenceReaderItemShape {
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
    rawContentAllowed: false
  };
}

function selected(): SelectedEvidenceReaderResultShape {
  return {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: "selected_read_result_a",
    adapterRunId: "selected_reader_run_a",
    policyId: "selected_reader_policy_a",
    inventoryResultId: "inventory_result_a",
    status: "passed",
    items: [selectedItem()],
    acceptedItemIds: ["selected_typecheck"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    hashMismatchItemIds: [],
    unsupportedKindItemIds: [],
    metadataByteEstimate: 100,
    totalReadBytes: 10,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function intake(workPacket = packet(), observed = selected()): AgentResultIntake {
  return buildAgentResultIntake({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    intakeId: "agent_result_intake_a",
    packet: workPacket,
    promptProjection: buildAgentPromptProjection(workPacket),
    agentResult: result(),
    postWorkInventoryResult: inventory(),
    postWorkSelectedReadResult: observed,
    createdAt: CREATED_AT
  });
}

function candidate(): ProofOwnedEvidenceBindingCandidateDescriptor {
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
    selectedReadHashIsProof: false
  };
}

function candidateResult(): ProofOwnedEvidenceBindingCandidateResult {
  const current = candidate();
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
    candidates: [current],
    readyCandidateIds: [current.candidateId],
    waitingCandidateIds: [],
    blockedCandidateIds: [],
    failedCandidateIds: [],
    targetEvidenceIds: [current.targetEvidenceId],
    selectedReadItemIds: [current.selectedReadItemId],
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

function approvalItem(): ProofOwnedBindingApprovalDecisionItem {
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
    rawContentAllowed: false
  };
}

function approvalGateResult(): ProofOwnedBindingApprovalGateResult {
  const item = approvalItem();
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
    items: [item],
    approvedItemIds: [item.decisionItemId],
    rejectedItemIds: [],
    humanReviewItemIds: [],
    strongerEvidenceItemIds: [],
    failedItemIds: [],
    checkedDryRunItemIds: [item.dryRunItemId],
    checkedCandidateIds: [item.candidateId],
    targetEvidenceIds: [item.targetEvidenceId],
    selectedReadItemIds: [item.selectedReadItemId],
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

function shadowLedgerResult(): ShadowLedgerBindingResult {
  const item: ShadowLedgerBindingItem = {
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
    shadowBindingIsProofEvidence: false
  };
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

function run() {
  const workPacket = packet();
  const observed = selected();
  const currentIntake = intake(workPacket, observed);
  return buildProjectDevelopmentProofOwnedEvidenceAdmissionSet({
    reconciliation: buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), currentIntake, "post_work_reconciliation_a", CREATED_AT),
    intake: currentIntake,
    postWorkSelectedReadResult: observed,
    candidateResult: candidateResult(),
    approvalGateResult: approvalGateResult(),
    shadowLedgerPreviewResult: shadowLedgerResult(),
    inputId: "admission_input_a",
    admissionSetId: "admission_set_a",
    createdAt: CREATED_AT
  });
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

  it("imports only the shared admission runtime and no execution or proof writers", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");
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
    expect(source).not.toContain("RunInputs");
    expect(source).not.toContain("Continuous Integration");
  });
});
