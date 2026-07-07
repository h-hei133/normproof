import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { RunInputs, Verdict } from "../../src/contracts/base/types.js";
import { createArtifactContractMetadata } from "../../src/contracts/artifacts/artifact-contracts.js";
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
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  buildGuardedCommandEntryOutput,
  type GuardedCommandEntryOutput
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryStageSummary
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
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
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME
} from "../../src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.js";
import {
  main,
  runProjectDevelopmentSelfDevelopmentWorkflowCommand,
  runProjectDevelopmentSelfDevelopmentWorkflowCommandText
} from "../../src/adapters/project-development-feedback/self-development-workflow-command/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/self-development-workflow-command/index.ts";
const PACKAGE_PATH = "package.json";

function loopPolicy(): GuardedLoopEntryPolicy {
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

function stage(stageName: GuardedLoopEntryStageSummary["stageName"], stageStatus: string): GuardedLoopEntryStageSummary {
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

function loopInput(overrides: Partial<GuardedLoopEntryBuildInput> = {}): GuardedLoopEntryBuildInput {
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

function guardedOutput(): GuardedCommandEntryOutput {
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

function commandInput(mode: string, payload: Record<string, unknown>) {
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

function agentResult(): AgentStructuredResult {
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
    agentResult: agentResult(),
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

function verdict(status: Verdict["status"], obligationStatus: Verdict["obligations"][number]["status"]): Verdict {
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

function ledger(): ProofObligationLedger {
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

function compiled(): CompiledObligationDocument {
  return { profile: { id: "profile_a", version: "0.1.0" }, obligations: [], sourceSummary: { "norm-profile": 0 } };
}

function task(): TaskManifest {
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

describe("project-development self-development workflow command adapter", () => {
  it("prepare_agent_work calls existing v0.94 and v0.95 surfaces", async () => {
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("prepare_agent_work", {
      guardedCommandEntryOutput: guardedOutput(),
      runtimeAdmissionEnvelopeId: "runtime_envelope_a",
      packetId: "agent_work_packet_a",
      taskSummary: "Prepare compact work.",
      allowedMutationPaths: ["README.md"],
      requiredEvidenceReturnIds: ["typecheck_command"],
      requiredVerificationClaims: ["typecheck_passed"]
    }));

    expect(output.status).toBe("prepared");
    expect(output.resultPayload.runtimeAdmissionEnvelope).toMatchObject({ envelopeId: "runtime_envelope_a" });
    expect(output.resultPayload.agentWorkPacket).toMatchObject({ packetId: "agent_work_packet_a" });
    expect(output.resultPayload.promptProjection).toMatchObject({ packetId: "agent_work_packet_a" });
    expect(output.noArtifactWrite).toBe(true);
  });

  it("intake_agent_result calls existing v0.96 reconciliation surface", async () => {
    const currentPacket = packet();
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("intake_agent_result", {
      packet: currentPacket,
      promptProjection: buildAgentPromptProjection(currentPacket),
      agentResult: agentResult(),
      postWorkInventoryResult: inventory(),
      postWorkSelectedReadResult: selected(),
      intakeId: "agent_result_intake_a",
      reconciliationId: "post_work_reconciliation_a"
    }));

    expect(output.status).toBe("reconciled");
    expect(output.resultPayload.agentResultIntake).toMatchObject({ intakeId: "agent_result_intake_a" });
    expect(output.resultPayload.postWorkReconciliationResult).toMatchObject({ reconciliationId: "post_work_reconciliation_a" });
    expect(output.resultPayload.postWorkReconciliationAudit).toMatchObject({ status: "passed" });
  });

  it("admit_evidence calls existing v0.97 admission surface", async () => {
    const currentPacket = packet();
    const observed = selected();
    const currentIntake = intake(currentPacket, observed);
    const output = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", {
      reconciliation: buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), currentIntake, "post_work_reconciliation_a", CREATED_AT),
      intake: currentIntake,
      postWorkSelectedReadResult: observed,
      candidateResult: candidateResult(),
      approvalGateResult: approvalGateResult(),
      shadowLedgerPreviewResult: shadowLedgerResult(),
      inputId: "admission_input_a",
      admissionSetId: "admission_set_a"
    }));

    expect(output.status).toBe("admitted");
    expect(output.resultPayload.admissionSet).toMatchObject({ admissionSetId: "admission_set_a", admissionDecision: "admitted" });
    expect(output.resultPayload.admissionAudit).toMatchObject({ status: "passed" });
  });

  it("reevaluate_proof blocks when explicit proof runtime inputs are missing and calls v0.98 when helpers are injected", async () => {
    const currentPacket = packet();
    const observed = selected();
    const currentIntake = intake(currentPacket, observed);
    const admissionOutput = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("admit_evidence", {
      reconciliation: buildPostWorkReconciliationResult(defaultAgentResultIntakePolicy(), currentIntake, "post_work_reconciliation_a", CREATED_AT),
      intake: currentIntake,
      postWorkSelectedReadResult: observed,
      candidateResult: candidateResult(),
      approvalGateResult: approvalGateResult(),
      shadowLedgerPreviewResult: shadowLedgerResult(),
      inputId: "admission_input_a",
      admissionSetId: "admission_set_a"
    }));
    const baselineRunInputs: RunInputs = {
      runId: "run_1",
      taskText: "Run proof preview.",
      taskAllowsMutation: false,
      evidences: {}
    };
    const payload = {
      admissionSet: admissionOutput.resultPayload.admissionSet,
      baselineRunInputs,
      compiledObligations: compiled(),
      task: task(),
      resultId: "controlled_result_a",
      augmentationId: "augmentation_a"
    };
    const blocked = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", payload));
    let proofCalls = 0;
    let ledgerCalls = 0;
    const reevaluated = await runProjectDevelopmentSelfDevelopmentWorkflowCommand(commandInput("reevaluate_proof", payload), {
      proofRuntime: {
        reader: async () => ({ content: null, error: "not_loaded" }),
        evaluateProof: async (inputs): Promise<EvaluatedCompiledRun> => {
          proofCalls += 1;
          const hasProjectedEvidence = inputs.evidences?.evidence_typecheck !== undefined;
          return { verdict: hasProjectedEvidence ? verdict("proven", "satisfied") : verdict("not_proven", "missing"), compiledObligations: compiled() };
        },
        buildLedger: async (): Promise<ProofObligationLedger> => {
          ledgerCalls += 1;
          return ledger();
        }
      }
    });

    expect(blocked.status).toBe("blocked");
    expect(blocked.blockedReasonIds).toContain("proof_runtime_helpers_missing");
    const preview = reevaluated.resultPayload.controlledProofReevaluationResult as { status: string };
    expect(reevaluated.status).toBe("reevaluated");
    expect(preview.status).toBe("integrated");
    expect(proofCalls).toBe(2);
    expect(ledgerCalls).toBe(2);
  });

  it("returns deterministic JSON text and main reads one input path to stdout", async () => {
    const input = commandInput("prepare_agent_work", {
      guardedCommandEntryOutput: guardedOutput(),
      runtimeAdmissionEnvelopeId: "runtime_envelope_a",
      packetId: "agent_work_packet_a",
      taskSummary: "Prepare compact work.",
      allowedMutationPaths: ["README.md"],
      requiredEvidenceReturnIds: ["typecheck_command"],
      requiredVerificationClaims: ["typecheck_passed"]
    });
    const text = await runProjectDevelopmentSelfDevelopmentWorkflowCommandText(JSON.stringify(input));
    const output = JSON.parse(text) as { commandId: string };
    const tmp = await mkdtemp(join(tmpdir(), "normproof-self-dev-"));
    const path = join(tmp, "input.json");
    const writes: string[] = [];
    const originalWrite = process.stdout.write;
    try {
      await writeFile(path, JSON.stringify(input), "utf8");
      process.stdout.write = ((chunk: string | Uint8Array) => {
        writes.push(String(chunk));
        return true;
      }) as typeof process.stdout.write;
      const code = await main([path]);
      expect(code).toBe(0);
    } finally {
      process.stdout.write = originalWrite;
      await rm(tmp, { recursive: true, force: true });
    }

    expect(text).toBe(JSON.stringify(output, null, 2) + "\n");
    expect(writes.join("")).toBe(text);
  });

  it("adds exactly one package script and keeps the adapter outside unsafe APIs", async () => {
    const packageJson = JSON.parse(await readFile(PACKAGE_PATH, "utf8")) as { scripts: Record<string, string> };
    const source = await readFile(SOURCE_PATH, "utf8");
    const importTargets = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);

    expect(packageJson.scripts["project-development:self-dev"]).toBe("tsx src/adapters/project-development-feedback/self-development-workflow-command/index.ts");
    expect(Object.keys(packageJson.scripts).filter((key) => key === "project-development:self-dev")).toHaveLength(1);
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toMatch(/verdict\\.json|ledger\\.json/);
    expect(source).not.toContain("canPatchLedger: true");
    expect(source).not.toContain("canWriteLedger: true");
    expect(source).not.toContain("canCloseObligationsByCommand: true");
    expect(source).not.toContain("canInvokeContinuousIntegration: true");
    expect(source).not.toContain("canValidateDiff: true");
    expect(importTargets.some((target) => /child_process|continuous-integration|ci-runner|github-actions/.test(target))).toBe(false);
    expect(resolve(SOURCE_PATH)).toContain("self-development-workflow-command");
  });
});
