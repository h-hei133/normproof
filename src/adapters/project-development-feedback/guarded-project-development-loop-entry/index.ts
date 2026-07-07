import {
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryResult,
  type GuardedLoopEntryAudit,
  type GuardedLoopEntryBlockedReason,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryHostStepKind,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryRepairItem,
  type GuardedLoopEntryRepairReason,
  type GuardedLoopEntryStageName,
  type GuardedLoopEntryStageSummary,
  type GuardedLoopEntryResult
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import {
  auditProofOwnedEvidenceBindingCandidates,
  buildProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateAuditResult,
  type ProofOwnedEvidenceBindingCandidatePolicy,
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  auditProofOwnedBindingDryRun,
  buildProofOwnedBindingDryRunResult,
  type ProofOwnedBindingDryRunAuditResult,
  type ProofOwnedBindingDryRunPolicy,
  type ProofOwnedBindingDryRunResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import {
  auditProofOwnedBindingApprovalGate,
  buildProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateAuditResult,
  type ProofOwnedBindingApprovalGatePolicy,
  type ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import { type ProofOwnedShadowBindingPolicy } from "../../../contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  type ShadowLedgerBindingPolicy,
  type ShadowObligationProjection
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import { type SidecarShadowBindingArtifactPolicy } from "../../../contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";
import {
  observeReadOnlyWorkspaceInventory
} from "../read-only-workspace-inventory-adapter/index.js";
import {
  observeSelectedEvidenceReads,
  type SelectedEvidenceReaderAdapterPolicy,
  type SelectedEvidenceReaderRequest,
  type SelectedEvidenceReaderResult
} from "../selected-evidence-reader-adapter/index.js";
import {
  buildMinimalActiveHostFeedbackLoopFailedResult,
  buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata,
  type MinimalActiveHostFeedbackLoopInput,
  type MinimalActiveHostFeedbackLoopResult,
  type MinimalActiveHostFeedbackLoopUpstreamMetadata
} from "../minimal-active-host-feedback-loop/index.js";
import {
  buildProjectDevelopmentShadowBinding,
  type ProjectDevelopmentShadowBindingBuilderOutput
} from "../shadow-binding-builder/index.js";
import {
  buildProjectDevelopmentShadowLedgerBindingIntegration,
  type ProjectDevelopmentShadowLedgerBindingIntegrationOutput
} from "../shadow-ledger-binding-integration/index.js";
import {
  buildProjectDevelopmentSidecarShadowBindingArtifactOutput,
  type ProjectDevelopmentSidecarShadowBindingArtifactOutput
} from "../sidecar-shadow-binding-artifact-output/index.js";

export type GuardedProjectDevelopmentLoopEntryInput = {
  loopRunId: string;
  workspaceBasePath: string;
  hostStepId: string;
  hostStepKind: GuardedLoopEntryHostStepKind;
  requestedPaths: string[];
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[];
  inventoryPolicy: ReadOnlyWorkspaceInventoryAdapterPolicy;
  inventoryRequest: ReadOnlyWorkspaceInventoryAdapterRequest;
  selectedEvidencePolicy: SelectedEvidenceReaderAdapterPolicy;
  bindingCandidatePolicy: ProofOwnedEvidenceBindingCandidatePolicy;
  dryRunPolicy: ProofOwnedBindingDryRunPolicy;
  approvalGatePolicy: ProofOwnedBindingApprovalGatePolicy;
  shadowBindingPolicy: ProofOwnedShadowBindingPolicy;
  shadowLedgerPolicy: ShadowLedgerBindingPolicy;
  sidecarArtifactPolicy: SidecarShadowBindingArtifactPolicy;
  guardedLoopEntryPolicy: GuardedLoopEntryPolicy;
  obligationProjections: ShadowObligationProjection[];
  upstreamMetadata: MinimalActiveHostFeedbackLoopUpstreamMetadata;
  artifactCreatedAt: string;
  loopCreatedAt: string;
  maxInventoryItemBytes?: number;
};

export type GuardedProjectDevelopmentLoopEntryOutput = {
  guardedLoopEntryResult: GuardedLoopEntryResult;
  guardedLoopEntryAudit: GuardedLoopEntryAudit;
  feedbackResult: MinimalActiveHostFeedbackLoopResult;
  shadowArtifactOutput?: ProjectDevelopmentSidecarShadowBindingArtifactOutput;
};

type StageParts = {
  stageSummaries: GuardedLoopEntryStageSummary[];
  repairItems: GuardedLoopEntryRepairItem[];
  blockedReasons: GuardedLoopEntryBlockedReason[];
  unsafeMetadataIds: string[];
  rawContentCarrierIds: string[];
  artifactSummaryMismatchIds: string[];
};

function minimalFeedbackInput(input: GuardedProjectDevelopmentLoopEntryInput): MinimalActiveHostFeedbackLoopInput {
  return {
    loopRunId: input.loopRunId,
    workspaceBasePath: input.workspaceBasePath,
    hostStepId: input.hostStepId,
    hostStepKind: input.hostStepKind,
    requestedPaths: input.requestedPaths,
    selectedEvidenceRequests: input.selectedEvidenceRequests,
    inventoryPolicy: input.inventoryPolicy,
    inventoryRequest: input.inventoryRequest,
    selectedEvidencePolicy: input.selectedEvidencePolicy,
    bindingCandidatePolicy: input.bindingCandidatePolicy,
    upstreamMetadata: input.upstreamMetadata,
    createdAt: input.loopCreatedAt,
    maxInventoryItemBytes: input.maxInventoryItemBytes
  };
}

function compactId(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120) || "guarded_loop_entry_item";
}

function stage(
  stageName: GuardedLoopEntryStageName,
  stageResultId: string,
  stageStatus: string,
  auditStatus: string
): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: compactId(stageResultId),
    stageStatus: compactId(stageStatus),
    auditStatus: compactId(auditStatus),
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

function repairItem(stageName: GuardedLoopEntryStageName, repairReason: GuardedLoopEntryRepairReason, targetId: string): GuardedLoopEntryRepairItem {
  return {
    repairItemId: compactId(`${stageName}_${repairReason}_${targetId}`),
    stageName,
    repairReason,
    targetId: compactId(targetId)
  };
}

function blockedReason(
  stageName: GuardedLoopEntryStageName,
  blockedReasonValue: GuardedLoopEntryBlockedReason["blockedReason"],
  targetId: string
): GuardedLoopEntryBlockedReason {
  return {
    blockedReasonId: compactId(`${stageName}_${blockedReasonValue}_${targetId}`),
    stageName,
    blockedReason: blockedReasonValue,
    targetId: compactId(targetId)
  };
}

function selectedReadRepairItems(result: SelectedEvidenceReaderResult): GuardedLoopEntryRepairItem[] {
  return result.items.flatMap((item) => {
    if (item.readStatus === "missing") return [repairItem("selected_evidence_read", "missing_selected_evidence", item.itemId)];
    if (item.readStatus === "oversized") return [repairItem("selected_evidence_read", "oversized_selected_evidence", item.itemId)];
    if (item.readStatus === "accepted" && (item.contentHashStrategy === "none" || item.contentHashValue.length === 0)) {
      return [repairItem("selected_evidence_read", "missing_selected_read_hash", item.itemId)];
    }
    return [];
  });
}

function feedbackRepairItems(result: MinimalActiveHostFeedbackLoopResult): GuardedLoopEntryRepairItem[] {
  if (result.status !== "repair_required") return [];
  if (result.repairItems.length === 0) return [repairItem("feedback", "repair_feedback", result.loopResultId)];
  return result.repairItems.map((item) => {
    if (item.reason === "missing_selected_evidence") return repairItem("feedback", "missing_selected_evidence", item.repairItemId);
    if (item.reason === "oversized_selected_evidence") return repairItem("feedback", "oversized_selected_evidence", item.repairItemId);
    return repairItem("feedback", "repair_feedback", item.repairItemId);
  });
}

function approvalRepairItems(result: ProofOwnedBindingApprovalGateResult): GuardedLoopEntryRepairItem[] {
  return [
    ...result.humanReviewItemIds.map((id) => repairItem("approval_gate", "human_review_required", id)),
    ...result.strongerEvidenceItemIds.map((id) => repairItem("approval_gate", "stronger_evidence_required", id))
  ];
}

function blockedReasonsFor(input: {
  hostStepKind: GuardedLoopEntryHostStepKind;
  feedbackResult: MinimalActiveHostFeedbackLoopResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  dryRunResult: ProofOwnedBindingDryRunResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  shadowBindingResult?: ProjectDevelopmentShadowBindingBuilderOutput["shadowBindingResult"];
  shadowLedgerBindingResult?: ProjectDevelopmentShadowLedgerBindingIntegrationOutput["shadowLedgerBindingResult"];
}): GuardedLoopEntryBlockedReason[] {
  return [
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "finalization_attempt", input.feedbackResult.loopResultId)] : []),
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "proof_binding_unavailable", input.feedbackResult.loopResultId)] : []),
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "ledger_writing_unavailable", input.feedbackResult.loopResultId)] : []),
    ...(input.candidateResult.status === "blocked" ? [blockedReason("binding_candidate", "candidate_blocked", input.candidateResult.resultId)] : []),
    ...(input.dryRunResult.status === "rejected" ? [blockedReason("dry_run", "dry_run_rejected", input.dryRunResult.resultId)] : []),
    ...(input.approvalGateResult.status === "rejected" ? [blockedReason("approval_gate", "approval_rejected", input.approvalGateResult.resultId)] : []),
    ...(input.shadowBindingResult?.status === "blocked" ? [blockedReason("shadow_binding", "shadow_binding_blocked", input.shadowBindingResult.resultId)] : []),
    ...(["blocked", "rejected"].includes(input.shadowLedgerBindingResult?.status ?? "")
      ? [blockedReason("shadow_ledger_binding", "shadow_ledger_blocked", input.shadowLedgerBindingResult?.resultId ?? "shadow_ledger_missing")]
      : [])
  ];
}

function buildResult(input: GuardedProjectDevelopmentLoopEntryInput, parts: StageParts): GuardedLoopEntryResult {
  return validateGuardedLoopEntryResult(
    buildGuardedLoopEntryResult(input.guardedLoopEntryPolicy, {
      resultId: `${input.loopRunId}_guarded_loop_entry`,
      loopRunId: input.loopRunId,
      hostStepId: input.hostStepId,
      hostStepKind: input.hostStepKind,
      loopCreatedAt: input.loopCreatedAt,
      stageSummaries: parts.stageSummaries,
      repairItems: parts.repairItems,
      blockedReasons: parts.blockedReasons,
      unsafeMetadataIds: parts.unsafeMetadataIds,
      rawContentCarrierIds: parts.rawContentCarrierIds,
      artifactSummaryMismatchIds: parts.artifactSummaryMismatchIds
    } satisfies GuardedLoopEntryBuildInput)
  );
}

function buildAudit(input: GuardedProjectDevelopmentLoopEntryInput, result: GuardedLoopEntryResult): GuardedLoopEntryAudit {
  return validateGuardedLoopEntryAudit(auditGuardedLoopEntryResult(input.guardedLoopEntryPolicy, result));
}

function failedOutput(
  input: GuardedProjectDevelopmentLoopEntryInput,
  feedbackResult: MinimalActiveHostFeedbackLoopResult,
  stageSummaries: GuardedLoopEntryStageSummary[],
  unsafeMetadataId: string
): GuardedProjectDevelopmentLoopEntryOutput {
  const result = buildResult(input, {
    stageSummaries,
    repairItems: [],
    blockedReasons: input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "finalization_attempt", feedbackResult.loopResultId)] : [],
    unsafeMetadataIds: [compactId(unsafeMetadataId)],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: []
  });
  return {
    guardedLoopEntryResult: result,
    guardedLoopEntryAudit: buildAudit(input, result),
    feedbackResult
  };
}

export async function runGuardedProjectDevelopmentLoopEntry(input: GuardedProjectDevelopmentLoopEntryInput): Promise<GuardedProjectDevelopmentLoopEntryOutput> {
  const feedbackInput = minimalFeedbackInput(input);
  let feedbackResult = buildMinimalActiveHostFeedbackLoopFailedResult(feedbackInput);
  const stageSummaries: GuardedLoopEntryStageSummary[] = [];

  try {
    const inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult = await observeReadOnlyWorkspaceInventory({
      adapterRunId: `${input.loopRunId}_inventory`,
      workspaceBasePath: input.workspaceBasePath,
      policy: input.inventoryPolicy,
      request: input.inventoryRequest,
      createdAt: input.loopCreatedAt,
      maxItemBytes: input.maxInventoryItemBytes
    });
    stageSummaries.push(stage("inventory", inventoryResult.resultId, inventoryResult.status, inventoryResult.status === "failed" ? "failed" : "passed"));

    const selectedReadResult = await observeSelectedEvidenceReads({
      adapterRunId: `${input.loopRunId}_selected`,
      workspaceBasePath: input.workspaceBasePath,
      inventoryResult,
      selectedEvidenceRequests: input.selectedEvidenceRequests,
      policy: input.selectedEvidencePolicy,
      createdAt: input.loopCreatedAt
    });
    stageSummaries.push(stage("selected_evidence_read", selectedReadResult.resultId, selectedReadResult.status, selectedReadResult.status === "failed" ? "failed" : "passed"));

    const candidateResult = buildProofOwnedEvidenceBindingCandidateResult(
      input.bindingCandidatePolicy,
      input.upstreamMetadata.handoffResult,
      input.upstreamMetadata.diffReadinessResult,
      input.upstreamMetadata.commandReadinessResult,
      input.upstreamMetadata.continuousIntegrationReadinessResult,
      inventoryResult,
      selectedReadResult
    );
    const candidateAudit: ProofOwnedEvidenceBindingCandidateAuditResult = auditProofOwnedEvidenceBindingCandidates(
      input.bindingCandidatePolicy,
      candidateResult,
      input.upstreamMetadata.handoffResult,
      input.upstreamMetadata.diffReadinessResult,
      input.upstreamMetadata.commandReadinessResult,
      input.upstreamMetadata.continuousIntegrationReadinessResult,
      inventoryResult,
      selectedReadResult
    );
    stageSummaries.push(stage("binding_candidate", candidateResult.resultId, candidateResult.status, candidateAudit.status));
    feedbackResult = buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata(feedbackInput, {
      inventoryResult,
      selectedReadResult,
      candidateResult,
      candidateAuditStatus: candidateAudit.status
    });
    stageSummaries.push(stage("feedback", feedbackResult.loopResultId, feedbackResult.status, feedbackResult.status === "failed" ? "failed" : "passed"));

    const dryRunResult = buildProofOwnedBindingDryRunResult(input.dryRunPolicy, candidateResult, feedbackResult, input.loopCreatedAt);
    const dryRunAudit: ProofOwnedBindingDryRunAuditResult = auditProofOwnedBindingDryRun(input.dryRunPolicy, dryRunResult, candidateResult, feedbackResult);
    stageSummaries.push(stage("dry_run", dryRunResult.resultId, dryRunResult.status, dryRunAudit.status));

    const approvalGateResult = buildProofOwnedBindingApprovalGateResult(input.approvalGatePolicy, dryRunResult, dryRunAudit, candidateResult, feedbackResult, input.loopCreatedAt);
    const approvalGateAudit: ProofOwnedBindingApprovalGateAuditResult = auditProofOwnedBindingApprovalGate(
      input.approvalGatePolicy,
      approvalGateResult,
      dryRunResult,
      dryRunAudit,
      candidateResult,
      feedbackResult
    );
    stageSummaries.push(stage("approval_gate", approvalGateResult.resultId, approvalGateResult.status, approvalGateAudit.status));

    const shadowBindingOutput = buildProjectDevelopmentShadowBinding({
      approvalGateResult,
      approvalGateAudit,
      dryRunResult,
      candidateResult,
      feedbackLoopResult: feedbackResult,
      policy: input.shadowBindingPolicy,
      createdAt: input.loopCreatedAt
    });
    stageSummaries.push(stage("shadow_binding", shadowBindingOutput.shadowBindingResult.resultId, shadowBindingOutput.shadowBindingResult.status, shadowBindingOutput.shadowBindingAudit.status));

    const shadowLedgerOutput = buildProjectDevelopmentShadowLedgerBindingIntegration({
      shadowBindingResult: shadowBindingOutput.shadowBindingResult,
      shadowBindingAudit: shadowBindingOutput.shadowBindingAudit,
      approvalGateResult,
      candidateResult,
      feedbackLoopResult: feedbackResult,
      obligationProjections: input.obligationProjections,
      policy: input.shadowLedgerPolicy,
      createdAt: input.loopCreatedAt
    });
    stageSummaries.push(
      stage(
        "shadow_ledger_binding",
        shadowLedgerOutput.shadowLedgerBindingResult.resultId,
        shadowLedgerOutput.shadowLedgerBindingResult.status,
        shadowLedgerOutput.shadowLedgerBindingAudit.status
      )
    );

    let shadowArtifactOutput: ProjectDevelopmentSidecarShadowBindingArtifactOutput | undefined;
    let artifactSummaryMismatchIds: string[] = [];
    let unsafeMetadataIds: string[] = [];
    try {
      shadowArtifactOutput = buildProjectDevelopmentSidecarShadowBindingArtifactOutput({
        policy: input.sidecarArtifactPolicy,
        shadowBindingResult: shadowBindingOutput.shadowBindingResult,
        shadowBindingAudit: shadowBindingOutput.shadowBindingAudit,
        shadowLedgerBindingResult: shadowLedgerOutput.shadowLedgerBindingResult,
        shadowLedgerBindingAudit: shadowLedgerOutput.shadowLedgerBindingAudit,
        artifactCreatedAt: input.artifactCreatedAt
      });
      artifactSummaryMismatchIds = shadowArtifactOutput.artifactAudit.summaryMismatchIds;
      unsafeMetadataIds = shadowArtifactOutput.artifactAudit.unsafeMetadataIds;
      stageSummaries.push(
        stage(
          "sidecar_shadow_artifact",
          shadowArtifactOutput.artifact.resultId,
          shadowArtifactOutput.artifactAudit.status === "passed" ? "valid" : "failed",
          shadowArtifactOutput.artifactAudit.status
        )
      );
    } catch {
      unsafeMetadataIds = ["sidecar_shadow_artifact_invalid"];
      stageSummaries.push(stage("sidecar_shadow_artifact", "sidecar_shadow_artifact_invalid", "failed", "failed"));
    }

    const repairItems = [
      ...selectedReadRepairItems(selectedReadResult),
      ...feedbackRepairItems(feedbackResult),
      ...approvalRepairItems(approvalGateResult)
    ];
    const blockedReasons = blockedReasonsFor({
      hostStepKind: input.hostStepKind,
      feedbackResult,
      candidateResult,
      dryRunResult,
      approvalGateResult,
      shadowBindingResult: shadowBindingOutput.shadowBindingResult,
      shadowLedgerBindingResult: shadowLedgerOutput.shadowLedgerBindingResult
    });
    const result = buildResult(input, {
      stageSummaries,
      repairItems,
      blockedReasons,
      unsafeMetadataIds,
      rawContentCarrierIds: shadowArtifactOutput?.artifactAudit.rawContentCarrierIds ?? [],
      artifactSummaryMismatchIds
    });
    return {
      guardedLoopEntryResult: result,
      guardedLoopEntryAudit: buildAudit(input, result),
      feedbackResult,
      ...(shadowArtifactOutput ? { shadowArtifactOutput } : {})
    };
  } catch {
    return failedOutput(input, feedbackResult, [...stageSummaries, stage("sidecar_shadow_artifact", "sidecar_shadow_artifact_invalid", "failed", "failed")], "upstream_validator_failed");
  }
}
