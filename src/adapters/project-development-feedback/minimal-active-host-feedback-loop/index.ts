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
  auditProofOwnedEvidenceBindingCandidates,
  buildProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateAuditStatus,
  type ProofOwnedEvidenceBindingCandidateBlockedReason,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidatePolicy,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateStatus
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ContinuousIntegrationStatusReadinessResult
} from "../../../contracts/proof/project-development-feedback/continuous-integration-status-pointer-policy-contracts/index.js";
import {
  type DeterministicDiffReadinessResult
} from "../../../contracts/proof/project-development-feedback/deterministic-diff-evidence-policy-contracts/index.js";
import {
  type ProofOwnedEvidencePointerHandoffResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  type VerificationCommandReadinessResult
} from "../../../contracts/proof/project-development-feedback/verification-command-observation-policy-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION = "0.86" as const;
export const MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME = "ProjectDevelopmentMinimalActiveHostFeedbackLoop" as const;

export type MinimalActiveHostFeedbackStepKind = "work_step" | "repair_step" | "finalization_attempt";
export type MinimalActiveHostFeedbackLoopStatus = "continue_allowed" | "repair_required" | "blocked" | "failed";
export type MinimalActiveHostFeedbackNextAction = "continue" | "repair" | "stop";
export type MinimalActiveHostFeedbackRepairReason =
  | "missing_selected_evidence"
  | "oversized_selected_evidence"
  | "denied_selected_evidence"
  | "source_link_mismatch"
  | "target_evidence_mismatch"
  | "authority_not_allowed"
  | "hash_mismatch"
  | "unsafe_metadata";
export type MinimalActiveHostFeedbackRepairAction = "provide_selected_evidence" | "revise_selection_or_policy" | "fix_metadata";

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

export type MinimalActiveHostFeedbackRepairItem = {
  repairItemId: string;
  candidateId: string;
  selectedEvidenceRequestId: string;
  sourceInventoryItemId: string;
  targetEvidenceId: string;
  reason: MinimalActiveHostFeedbackRepairReason;
  sourceCandidateStatus: ProofOwnedEvidenceBindingCandidateStatus | "input_validation_failed";
  sourceBlockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason | "compact_input_invalid";
  nextAction: MinimalActiveHostFeedbackRepairAction;
  proofEvidenceRole: "none";
  rawContentAllowed: false;
};

export type MinimalActiveHostFeedbackLoopResult = {
  contract: typeof MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION;
  loopResultId: string;
  loopRunId: string;
  hostStepId: string;
  hostStepKind: MinimalActiveHostFeedbackStepKind;
  status: MinimalActiveHostFeedbackLoopStatus;
  nextAction: MinimalActiveHostFeedbackNextAction;
  inventoryResultId: string;
  selectedReadResultId: string;
  candidateResultId: string;
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus | "not_run";
  repairItems: MinimalActiveHostFeedbackRepairItem[];
  continueAllowed: boolean;
  finalizationAllowed: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type MinimalActiveHostFeedbackObservedMetadata = {
  inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult;
  selectedReadResult: SelectedEvidenceReaderResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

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

function validateLoopInput(input: MinimalActiveHostFeedbackLoopInput): {
  loopRunId: string;
  hostStepId: string;
  hostStepKind: MinimalActiveHostFeedbackStepKind;
  createdAt: string;
} {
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

function safeCompactId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function resultShell(
  input: MinimalActiveHostFeedbackLoopInput,
  status: MinimalActiveHostFeedbackLoopStatus,
  nextAction: MinimalActiveHostFeedbackNextAction,
  repairItems: MinimalActiveHostFeedbackRepairItem[],
  ids: {
    inventoryResultId?: string;
    selectedReadResultId?: string;
    candidateResultId?: string;
    candidateAuditStatus?: ProofOwnedEvidenceBindingCandidateAuditStatus | "not_run";
  } = {}
): MinimalActiveHostFeedbackLoopResult {
  const loopRunId = safeCompactId(input?.loopRunId, "loop_run_invalid");
  const hostStepId = safeCompactId(input?.hostStepId, "host_step_invalid");
  const hostStepKind =
    input?.hostStepKind === "work_step" || input?.hostStepKind === "repair_step" || input?.hostStepKind === "finalization_attempt"
      ? input.hostStepKind
      : "work_step";
  return {
    contract: MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION,
    loopResultId: `${loopRunId}_result`,
    loopRunId,
    hostStepId,
    hostStepKind,
    status,
    nextAction,
    inventoryResultId: ids.inventoryResultId ?? "not_available",
    selectedReadResultId: ids.selectedReadResultId ?? "not_available",
    candidateResultId: ids.candidateResultId ?? "not_available",
    candidateAuditStatus: ids.candidateAuditStatus ?? "not_run",
    repairItems,
    continueAllowed: status === "continue_allowed",
    finalizationAllowed: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function failedInputResult(input: MinimalActiveHostFeedbackLoopInput): MinimalActiveHostFeedbackLoopResult {
  return resultShell(input, "failed", "stop", [
    {
      repairItemId: "repair_input_metadata",
      candidateId: "input_metadata",
      selectedEvidenceRequestId: "input_metadata",
      sourceInventoryItemId: "input_metadata",
      targetEvidenceId: "input_metadata",
      reason: "unsafe_metadata",
      sourceCandidateStatus: "input_validation_failed",
      sourceBlockedReason: "compact_input_invalid",
      nextAction: "fix_metadata",
      proofEvidenceRole: "none",
      rawContentAllowed: false
    }
  ]);
}

export function buildMinimalActiveHostFeedbackLoopFailedResult(input: MinimalActiveHostFeedbackLoopInput): MinimalActiveHostFeedbackLoopResult {
  return failedInputResult(input);
}

function repairReasonForCandidate(candidate: ProofOwnedEvidenceBindingCandidateDescriptor): MinimalActiveHostFeedbackRepairReason {
  switch (candidate.blockedReason) {
    case "selected_read_absent":
    case "selected_read_missing":
    case "hash_metadata_missing":
    case "upstream_waiting":
      return "missing_selected_evidence";
    case "selected_read_oversized":
      return "oversized_selected_evidence";
    case "selected_read_denied":
    case "selected_read_kind_blocked":
    case "inventory_item_not_accepted":
    case "policy_blocked":
    case "source_handoff_not_ready":
    case "upstream_blocked":
      return "denied_selected_evidence";
    case "source_link_mismatch":
      return "source_link_mismatch";
    case "target_evidence_id_mismatch":
      return "target_evidence_mismatch";
    case "authority_not_allowed":
      return "authority_not_allowed";
    case "hash_mismatch":
      return "hash_mismatch";
    default:
      return "unsafe_metadata";
  }
}

function repairActionForReason(reason: MinimalActiveHostFeedbackRepairReason): MinimalActiveHostFeedbackRepairAction {
  if (reason === "missing_selected_evidence") return "provide_selected_evidence";
  if (reason === "oversized_selected_evidence" || reason === "denied_selected_evidence" || reason === "authority_not_allowed") {
    return "revise_selection_or_policy";
  }
  return "fix_metadata";
}

function repairItemsForCandidates(candidateResult: ProofOwnedEvidenceBindingCandidateResult): MinimalActiveHostFeedbackRepairItem[] {
  return candidateResult.candidates
    .filter((candidate) => candidate.candidateStatus !== "ready_for_binding_review")
    .map((candidate) => {
      const reason = repairReasonForCandidate(candidate);
      return {
        repairItemId: `repair_${candidate.candidateId}`,
        candidateId: candidate.candidateId,
        selectedEvidenceRequestId: candidate.selectedEvidenceRequestId,
        sourceInventoryItemId: candidate.sourceInventoryItemId,
        targetEvidenceId: candidate.targetEvidenceId,
        reason,
        sourceCandidateStatus: candidate.candidateStatus,
        sourceBlockedReason: candidate.blockedReason,
        nextAction: repairActionForReason(reason),
        proofEvidenceRole: "none",
        rawContentAllowed: false
      };
    });
}

function deriveStatus(
  hostStepKind: MinimalActiveHostFeedbackStepKind,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus
): MinimalActiveHostFeedbackLoopStatus {
  const hasFailed = candidateAuditStatus === "failed" || candidateResult.status === "failed" || candidateResult.failedCandidateIds.length > 0;
  const hasBlocked = candidateAuditStatus === "blocked" || candidateResult.status === "blocked" || candidateResult.blockedCandidateIds.length > 0;
  const hasWaiting = candidateAuditStatus === "partial" || candidateResult.status === "partial" || candidateResult.waitingCandidateIds.length > 0;
  if (hasFailed) return "failed";
  if (hostStepKind === "finalization_attempt" && (hasWaiting || hasBlocked)) return "blocked";
  if (hasBlocked) return "blocked";
  if (hasWaiting) return "repair_required";
  return "continue_allowed";
}

function nextActionForStatus(status: MinimalActiveHostFeedbackLoopStatus): MinimalActiveHostFeedbackNextAction {
  if (status === "continue_allowed") return "continue";
  if (status === "repair_required") return "repair";
  return "stop";
}

export function buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata(
  input: MinimalActiveHostFeedbackLoopInput,
  observed: MinimalActiveHostFeedbackObservedMetadata
): MinimalActiveHostFeedbackLoopResult {
  let validated: ReturnType<typeof validateLoopInput>;
  try {
    validated = validateLoopInput(input);
  } catch {
    return failedInputResult(input);
  }

  try {
    const status = deriveStatus(validated.hostStepKind, observed.candidateResult, observed.candidateAuditStatus);
    const repairItems = repairItemsForCandidates(observed.candidateResult);
    const feedbackRepairItems =
      status === "continue_allowed"
        ? []
        : repairItems.length > 0
          ? repairItems
          : failedInputResult(input).repairItems;
    return resultShell(input, status, nextActionForStatus(status), feedbackRepairItems, {
      inventoryResultId: observed.inventoryResult.resultId,
      selectedReadResultId: observed.selectedReadResult.resultId,
      candidateResultId: observed.candidateResult.resultId,
      candidateAuditStatus: observed.candidateAuditStatus
    });
  } catch {
    return failedInputResult(input);
  }
}

export async function runMinimalActiveHostFeedbackLoop(input: MinimalActiveHostFeedbackLoopInput): Promise<MinimalActiveHostFeedbackLoopResult> {
  let validated: ReturnType<typeof validateLoopInput>;
  try {
    validated = validateLoopInput(input);
  } catch {
    return failedInputResult(input);
  }

  try {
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
    return buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata(input, {
      inventoryResult,
      selectedReadResult,
      candidateResult,
      candidateAuditStatus: candidateAudit.status
    });
  } catch {
    return failedInputResult(input);
  }
}
