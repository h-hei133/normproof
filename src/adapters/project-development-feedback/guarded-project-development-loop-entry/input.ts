import type {
  GuardedLoopEntryAudit,
  GuardedLoopEntryHostStepKind,
  GuardedLoopEntryPolicy,
  GuardedLoopEntryResult
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidatePolicy
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedBindingDryRunPolicy
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import type {
  ProofOwnedBindingApprovalGatePolicy
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import type { ProofOwnedShadowBindingPolicy } from "../../../contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterPolicy,
  ReadOnlyWorkspaceInventoryAdapterRequest
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  ShadowLedgerBindingPolicy,
  ShadowObligationProjection
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import type { SidecarShadowBindingArtifactPolicy } from "../../../contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.js";
import type {
  SelectedEvidenceReaderAdapterPolicy,
  SelectedEvidenceReaderRequest
} from "../selected-evidence-reader-adapter/index.js";
import type {
  MinimalActiveHostFeedbackLoopInput,
  MinimalActiveHostFeedbackLoopResult,
  MinimalActiveHostFeedbackLoopUpstreamMetadata
} from "../minimal-active-host-feedback-loop/index.js";
import type {
  ProjectDevelopmentSidecarShadowBindingArtifactOutput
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

export function minimalFeedbackInput(input: GuardedProjectDevelopmentLoopEntryInput): MinimalActiveHostFeedbackLoopInput {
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
