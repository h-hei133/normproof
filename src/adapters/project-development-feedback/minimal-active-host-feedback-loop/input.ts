import type {
  ContinuousIntegrationStatusReadinessResult
} from "../../../contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.js";
import type {
  DeterministicDiffReadinessResult
} from "../../../contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidatePolicy
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedEvidencePointerHandoffResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterPolicy,
  ReadOnlyWorkspaceInventoryAdapterRequest
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  VerificationCommandReadinessResult
} from "../../../contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";
import type {
  SelectedEvidenceReaderAdapterPolicy,
  SelectedEvidenceReaderRequest
} from "../selected-evidence-reader-adapter/index.js";

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export type MinimalActiveHostFeedbackStepKind = "work_step" | "repair_step" | "finalization_attempt";

export type MinimalActiveHostFeedbackLoopUpstreamMetadata = {
  handoffResult: ProofOwnedEvidencePointerHandoffResult;
  diffReadinessResult: DeterministicDiffReadinessResult;
  commandReadinessResult: VerificationCommandReadinessResult;
  continuousIntegrationReadinessResult: ContinuousIntegrationStatusReadinessResult;
};

export type MinimalActiveHostFeedbackLoopInput = {
  loopRunId: string;
  workspaceBasePath: string;
  hostStepId: string;
  hostStepKind: MinimalActiveHostFeedbackStepKind;
  requestedPaths: string[];
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[];
  inventoryPolicy: ReadOnlyWorkspaceInventoryAdapterPolicy;
  inventoryRequest: ReadOnlyWorkspaceInventoryAdapterRequest;
  selectedEvidencePolicy: SelectedEvidenceReaderAdapterPolicy;
  bindingCandidatePolicy: ProofOwnedEvidenceBindingCandidatePolicy;
  upstreamMetadata: MinimalActiveHostFeedbackLoopUpstreamMetadata;
  createdAt: string;
  maxInventoryItemBytes?: number;
};

export type MinimalActiveHostFeedbackValidatedInput = {
  loopRunId: string;
  hostStepId: string;
  hostStepKind: MinimalActiveHostFeedbackStepKind;
  createdAt: string;
};

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) {
    throw new Error(`${name} must be a compact identifier`);
  }
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be an ISO timestamp with timezone marker`);
  }
  return value;
}

function requireStepKind(value: unknown): MinimalActiveHostFeedbackStepKind {
  if (value === "work_step" || value === "repair_step" || value === "finalization_attempt") return value;
  throw new Error("hostStepKind must be supported");
}

function requireStringArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || entry.length === 0)) {
    throw new Error(`${name} must be non-empty strings`);
  }
  return [...value];
}

function assertRequestedPathConsistency(input: MinimalActiveHostFeedbackLoopInput): void {
  const requestedPaths = requireStringArray(input.requestedPaths, "requestedPaths");
  const inventoryPaths = requireStringArray(input.inventoryRequest?.requestedPaths, "inventoryRequest.requestedPaths");
  const left = [...requestedPaths].sort();
  const right = [...inventoryPaths].sort();
  if (left.length !== right.length || left.some((entry, index) => entry !== right[index])) {
    throw new Error("requested path metadata must match inventory request");
  }
}

export function validateLoopInput(input: MinimalActiveHostFeedbackLoopInput): MinimalActiveHostFeedbackValidatedInput {
  const loopRunId = requireCompactId(input.loopRunId, "loopRunId");
  const hostStepId = requireCompactId(input.hostStepId, "hostStepId");
  const hostStepKind = requireStepKind(input.hostStepKind);
  const createdAt = requireIsoTimestamp(input.createdAt, "createdAt");
  if (typeof input.workspaceBasePath !== "string" || input.workspaceBasePath.length === 0) {
    throw new Error("workspaceBasePath must be present");
  }
  assertRequestedPathConsistency(input);
  if (!Array.isArray(input.selectedEvidenceRequests)) {
    throw new Error("selectedEvidenceRequests must be an array");
  }
  return { loopRunId, hostStepId, hostStepKind, createdAt };
}

export function safeCompactId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}
