import {
  auditProofOwnedEvidenceBindingCandidates,
  buildProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateAuditResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  auditProofOwnedBindingDryRun,
  buildProofOwnedBindingDryRunResult,
  type ProofOwnedBindingDryRunAuditResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import {
  auditProofOwnedBindingApprovalGate,
  buildProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateAuditResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  observeReadOnlyWorkspaceInventory
} from "../read-only-workspace-inventory-adapter/index.js";
import {
  observeSelectedEvidenceReads
} from "../selected-evidence-reader-adapter/index.js";
import {
  buildMinimalActiveHostFeedbackLoopFailedResult,
  buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata
} from "../minimal-active-host-feedback-loop/index.js";
import {
  buildProjectDevelopmentShadowBinding
} from "../shadow-binding-builder/index.js";
import {
  buildProjectDevelopmentShadowLedgerBindingIntegration
} from "../shadow-ledger-binding-integration/index.js";
import {
  buildProjectDevelopmentSidecarShadowBindingArtifactOutput,
  type ProjectDevelopmentSidecarShadowBindingArtifactOutput
} from "../sidecar-shadow-binding-artifact-output/index.js";
import { blockedReasonsFor } from "./blocked-reasons.js";
import {
  minimalFeedbackInput,
  type GuardedProjectDevelopmentLoopEntryInput,
  type GuardedProjectDevelopmentLoopEntryOutput
} from "./input.js";
import { approvalRepairItems, feedbackRepairItems, selectedReadRepairItems } from "./repairs.js";
import { buildAudit, buildResult, failedOutput, failedSidecarStage } from "./result.js";
import { stage } from "./stages.js";
import type { GuardedLoopEntryStageSummary } from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";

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
      stageSummaries.push(failedSidecarStage());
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
    return failedOutput(input, feedbackResult, [...stageSummaries, failedSidecarStage()], "upstream_validator_failed");
  }
}
