import type { RunInputs, Verdict } from "../../../src/contracts/base/types.js";
import { createArtifactContractMetadata } from "../../../src/contracts/artifacts/artifact-contracts.js";
import {
  AGENT_WORK_PACKET_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  agentWorkPacketProofBoundaryFlags,
  buildAgentPromptProjection,
  type AgentWorkPacket
} from "../../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
  buildAgentResultIntake,
  buildPostWorkReconciliationResult,
  defaultAgentResultIntakePolicy,
  type AgentResultIntake,
  type AgentStructuredResult
} from "../../../src/contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  buildGuardedCommandEntryOutput,
  type GuardedCommandEntryOutput
} from "../../../src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryStageSummary
} from "../../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateResult,
  type SelectedEvidenceReaderItemShape,
  type SelectedEvidenceReaderResultShape
} from "../../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
  PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
  type ProofOwnedBindingApprovalDecisionItem,
  type ProofOwnedBindingApprovalGateResult
} from "../../../src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
  SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
  type ShadowLedgerBindingItem,
  type ShadowLedgerBindingResult
} from "../../../src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME
} from "../../../src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.js";
import type { ProofObligationLedger } from "../../../src/core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../../src/engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";

export const CREATED_AT = "2026-07-07T00:00:00.000Z";
export const SOURCE_PATH = "src/adapters/project-development-feedback/self-development-workflow-command/index.ts";
export const PACKAGE_PATH = "package.json";

export function loopPolicy(): GuardedLoopEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    policyId: "guarded_loop_entry_policy_v092",
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireAcceptedDryRun: true,
    requireApprovedApprovalGate: true,
    requireReadyShadowBinding: true,
    allowPartialShadowLedger: true,
    requireValidSidecarArtifact: true,
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function stage(stageName: GuardedLoopEntryStageSummary["stageName"], stageStatus: string): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: `${stageName}_result_a`,
    stageStatus,
    auditStatus: "passed",
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

export function loopInput(overrides: Partial<GuardedLoopEntryBuildInput> = {}): GuardedLoopEntryBuildInput {
  return {
    resultId: "guarded_loop_result_a",
    loopRunId: "loop_run_a",
    hostStepId: "host_step_a",
    hostStepKind: "repair_step",
    loopCreatedAt: CREATED_AT,
    stageSummaries: [
      stage("inventory", "passed"),
      stage("selected_evidence_read", "passed"),
      stage("binding_candidate", "ready"),
      stage("feedback", "continue_allowed"),
      stage("dry_run", "accepted"),
      stage("approval_gate", "approved"),
      stage("shadow_binding", "ready"),
      stage("shadow_ledger_binding", "partial"),
      stage("sidecar_shadow_artifact", "valid")
    ],
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: [],
    ...overrides
  };
}

export function guardedOutput(): GuardedCommandEntryOutput {
  const guardedLoopEntryResult = buildGuardedLoopEntryResult(loopPolicy(), loopInput());
  return buildGuardedCommandEntryOutput({
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    policyId: "guarded_command_entry_policy_v093",
    deterministicJson: true,
    requireSingleObservationFlow: true,
    allowStdout: true,
    publicCommandEntry: true,
    guardedEntryOnly: true,
    commandOutputOnly: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  }, {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    loopInput: { loopRunId: "loop_run_a" },
    outputMode: "object_only",
    createdAt: CREATED_AT
  }, {
    guardedLoopEntryResult,
    guardedLoopEntryAudit: auditGuardedLoopEntryResult(loopPolicy(), guardedLoopEntryResult),
    feedbackResult: {
      loopResultId: "loop_run_a_result",
      status: "continue_allowed",
      nextAction: "continue",
      inventoryResultId: "inventory_result_a",
      selectedReadResultId: "selected_evidence_read_result_a",
      candidateResultId: "binding_candidate_result_a",
      candidateAuditStatus: "passed",
      repairItems: [],
      continueAllowed: true,
      finalizationAllowed: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false
    },
    shadowArtifactOutput: {
      artifactName: "project-development-binding-shadow.json",
      artifactText: "{\"artifactName\":\"project-development-binding-shadow.json\"}\n"
    }
  });
}

export function commandInput(mode: string, payload: Record<string, unknown>) {
  return {
    contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    commandId: `self_dev_${mode}`,
    mode,
    payload,
    policy: {
      contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
      policyId: "self_development_workflow_command_policy",
      deterministicJson: true,
      requiresExplicitStepMode: true,
      allowedModes: ["prepare_agent_work", "intake_agent_result", "admit_evidence", "reevaluate_proof"],
      proofBoundary: {
        publicCommandOnly: true,
        stepModeOnly: true,
        proofEvidence: false,
        canExecuteAgent: false,
        canExecuteCommand: false,
        canPatchLedger: false,
        canWriteLedger: false,
        canWriteVerdict: false,
        canWriteProofArtifacts: false,
        canCloseObligationsByCommand: false,
        canMutateBaselineRunInputs: false,
        canValidateCommandOutput: false,
        canValidateDiff: false,
        canInvokeContinuousIntegration: false,
        rawContentIncluded: false,
        rawContentAllowed: false
      }
    },
    createdAt: CREATED_AT
  };
}

export function preparePayload(): Record<string, unknown> {
  return {
    guardedCommandEntryOutput: guardedOutput(),
    runtimeAdmissionEnvelopeId: "runtime_envelope_a",
    packetId: "agent_work_packet_a",
    taskSummary: "Prepare compact work.",
    allowedMutationPaths: ["README.md"],
    requiredEvidenceReturnIds: ["typecheck_command"],
    requiredVerificationClaims: ["typecheck_passed"]
  };
}

export function packet(): AgentWorkPacket {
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

export function agentResult(): AgentStructuredResult {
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

export function inventory(): ReadOnlyWorkspaceInventoryAdapterResult {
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

export function selectedItem(): SelectedEvidenceReaderItemShape {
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

export function selected(): SelectedEvidenceReaderResultShape {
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

export function intake(workPacket = packet(), observed = selected()): AgentResultIntake {
  return buildAgentResultIntake({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    intakeId: "agent_result_intake_a",
    packet: workPacket,
    promptProjection: buildAgentPromptProjection(workPacket),
    agentResult: agentResult(),
    postWorkInventoryResult: inventory(),
    postWorkSelectedReadResult: observed,
    createdAt: CREATED_AT
  });
}

export function intakePayload(workPacket: unknown = packet(), promptProjection: unknown = buildAgentPromptProjection(packet())): Record<string, unknown> {
  return {
    packet: workPacket,
    promptProjection,
    agentResult: agentResult(),
    postWorkInventoryResult: inventory(),
    postWorkSelectedReadResult: selected(),
    intakeId: "agent_result_intake_a",
    reconciliationId: "post_work_reconciliation_a"
  };
}

export function candidate(): ProofOwnedEvidenceBindingCandidateDescriptor {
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

export function candidateResult(): ProofOwnedEvidenceBindingCandidateResult {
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

export function approvalItem(): ProofOwnedBindingApprovalDecisionItem {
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

export function approvalGateResult(): ProofOwnedBindingApprovalGateResult {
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

export function shadowLedgerResult(): ShadowLedgerBindingResult {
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

export function admissionPayload(currentIntake: unknown = intake(), reconciliation: unknown = buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), intake(), "post_work_reconciliation_a", CREATED_AT)): Record<string, unknown> {
  return {
    reconciliation,
    intake: currentIntake,
    postWorkSelectedReadResult: selected(),
    candidateResult: candidateResult(),
    approvalGateResult: approvalGateResult(),
    shadowLedgerPreviewResult: shadowLedgerResult(),
    inputId: "admission_input_a",
    admissionSetId: "admission_set_a"
  };
}

export function baselineRunInputs(): RunInputs {
  return {
    runId: "run_1",
    taskText: "Run proof preview.",
    taskAllowsMutation: false,
    evidences: {}
  };
}

export function reevaluationPayload(admissionSet: unknown, baseline: RunInputs = baselineRunInputs()): Record<string, unknown> {
  return {
    admissionSet,
    baselineRunInputs: baseline,
    compiledObligations: compiled(),
    task: task(),
    resultId: "controlled_result_a",
    augmentationId: "augmentation_a"
  };
}

export function verdict(status: Verdict["status"], obligationStatus: Verdict["obligations"][number]["status"]): Verdict {
  return {
    runId: "run_1",
    status,
    obligations: [{
      id: "verification_passed",
      title: "Verification passed",
      blocking: true,
      status: obligationStatus,
      evidenceIds: obligationStatus === "satisfied" ? ["evidence_typecheck"] : [],
      reason: obligationStatus
    }],
    evidence: [{
      id: obligationStatus === "satisfied" ? "evidence_typecheck" : "host_final_answer",
      kind: obligationStatus === "satisfied" ? "verification" : "final_answer",
      path: obligationStatus === "satisfied" ? "README.md" : "artifacts/final-answer.md",
      authority: obligationStatus === "satisfied" ? "A0" : "A4",
      summary: status
    }],
    summary: status
  };
}

export function ledger(): ProofObligationLedger {
  return {
    version: "0.8",
    runId: "run_1",
    generatedAt: CREATED_AT,
    schemaContracts: createArtifactContractMetadata({ verificationRunsPresent: false }),
    evidenceRegistry: { version: "0.8", items: [], summary: { presentCount: 0, missingCount: 0, byAuthority: {} } },
    obligations: [],
    evidenceBindings: [],
    proofGaps: [],
    summary: { statusCounts: { open: 0, satisfied: 0, failed: 0, not_proven: 0, waived: 0 }, openCount: 0, failedCount: 0, proofGapCount: 0 },
    derivation: {
      verdictStatus: "not_proven",
      blockingProblemCount: 0,
      failedBlockingObligationCount: 0,
      missingBlockingObligationCount: 0,
      blockingProofGapCount: 0,
      failedBlockingProofGapCount: 0,
      ledgerStatus: "not_proven",
      inputVerdictStatus: "not_proven",
      summary: "preview"
    }
  };
}

export function compiled(): CompiledObligationDocument {
  return { profile: { id: "profile_a", version: "0.1.0" }, obligations: [], sourceSummary: { "norm-profile": 0 } };
}

export function task(): TaskManifest {
  return {
    version: "0.5",
    taskId: "task_a",
    mode: "no-mutation",
    goal: "Run proof preview.",
    workspace: ".",
    allowsMutation: false,
    verification: { required: false, commands: [] }
  };
}
