import {
  auditProofOwnedEvidenceBindingCandidates,
  buildProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateAuditStatus,
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  observeReadOnlyWorkspaceInventory
} from "../read-only-workspace-inventory-adapter/index.js";
import {
  observeSelectedEvidenceReads,
  type SelectedEvidenceReaderResult
} from "../selected-evidence-reader-adapter/index.js";
import type { MinimalActiveHostFeedbackLoopInput, MinimalActiveHostFeedbackValidatedInput } from "./input.js";

export type MinimalActiveHostFeedbackObservedMetadata = {
  inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult;
  selectedReadResult: SelectedEvidenceReaderResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus;
};

export async function observeMinimalActiveHostFeedbackMetadata(
  input: MinimalActiveHostFeedbackLoopInput,
  validated: MinimalActiveHostFeedbackValidatedInput
): Promise<MinimalActiveHostFeedbackObservedMetadata> {
  const inventoryResult = await observeReadOnlyWorkspaceInventory({
    adapterRunId: `${validated.loopRunId}_inventory`,
    workspaceBasePath: input.workspaceBasePath,
    policy: input.inventoryPolicy,
    request: input.inventoryRequest,
    createdAt: validated.createdAt,
    maxItemBytes: input.maxInventoryItemBytes
  });
  const selectedReadResult = await observeSelectedEvidenceReads({
    adapterRunId: `${validated.loopRunId}_selected`,
    workspaceBasePath: input.workspaceBasePath,
    inventoryResult,
    selectedEvidenceRequests: input.selectedEvidenceRequests,
    policy: input.selectedEvidencePolicy,
    createdAt: validated.createdAt
  });
  const candidateResult = buildProofOwnedEvidenceBindingCandidateResult(
    input.bindingCandidatePolicy,
    input.upstreamMetadata.handoffResult,
    input.upstreamMetadata.diffReadinessResult,
    input.upstreamMetadata.commandReadinessResult,
    input.upstreamMetadata.continuousIntegrationReadinessResult,
    inventoryResult,
    selectedReadResult
  );
  const candidateAudit = auditProofOwnedEvidenceBindingCandidates(
    input.bindingCandidatePolicy,
    candidateResult,
    input.upstreamMetadata.handoffResult,
    input.upstreamMetadata.diffReadinessResult,
    input.upstreamMetadata.commandReadinessResult,
    input.upstreamMetadata.continuousIntegrationReadinessResult,
    inventoryResult,
    selectedReadResult
  );
  return {
    inventoryResult,
    selectedReadResult,
    candidateResult,
    candidateAuditStatus: candidateAudit.status
  };
}
