import {
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION
} from "./constants.js";
import {
  agentResultIntakeProofBoundaryFlags,
  agentResultIntakeRuntimeBoundaryFlags,
  validateAgentResultIntake,
  validateAgentResultIntakeInput,
  validateAgentResultIntakePolicy,
  validatePostWorkReconciliationResult
} from "./validators.js";
import type {
  AgentEvidenceReturn,
  AgentResultIntake,
  AgentResultIntakeInput,
  AgentResultIntakePolicy,
  PostWorkReconciliationResult,
  PostWorkReconciliationStatus
} from "./types.js";

export function defaultAgentResultIntakePolicy(overrides: Partial<AgentResultIntakePolicy> = {}): AgentResultIntakePolicy {
  return validateAgentResultIntakePolicy({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    policyId: "agent_result_intake_policy_v096",
    deterministicJson: true,
    requiresAgentWorkPacket: true,
    requiresPromptProjection: true,
    requiresPromptHashMatch: true,
    requiresPostWorkObservation: true,
    agentResultIsClaimOnly: true,
    observedMetadataIsProofEvidence: false,
    proofBoundary: agentResultIntakeProofBoundaryFlags(),
    ...agentResultIntakeRuntimeBoundaryFlags(),
    ...overrides
  });
}

export function buildAgentResultIntake(inputData: unknown): AgentResultIntake {
  const input = validateAgentResultIntakeInput(inputData);
  return validateAgentResultIntake({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    intakeId: input.intakeId,
    packet: input.packet,
    promptProjection: input.promptProjection,
    agentResult: input.agentResult,
    postWorkInventoryResult: input.postWorkInventoryResult,
    postWorkSelectedReadResult: input.postWorkSelectedReadResult,
    createdAt: input.createdAt
  } satisfies AgentResultIntakeInput);
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function observedInventoryPaths(intake: AgentResultIntake): Set<string> {
  if (!intake.postWorkInventoryResult || intake.postWorkInventoryResult.status !== "passed") return new Set();
  return new Set(
    intake.postWorkInventoryResult.items
      .filter((item) => item.status === "accepted")
      .flatMap((item) => [item.requestedPath, item.normalizedPath])
  );
}

function selectedAcceptedItems(intake: AgentResultIntake): NonNullable<AgentResultIntake["postWorkSelectedReadResult"]>["items"] {
  if (!intake.postWorkSelectedReadResult || intake.postWorkSelectedReadResult.status !== "passed") return [];
  return intake.postWorkSelectedReadResult.items.filter((item) => item.readStatus === "accepted");
}

function evidenceReturnMatchesObserved(
  evidenceReturn: AgentEvidenceReturn,
  acceptedItems: NonNullable<AgentResultIntake["postWorkSelectedReadResult"]>["items"]
): boolean {
  return evidenceReturn.claimStatus === "returned" && acceptedItems.some((item) =>
    item.itemId === evidenceReturn.observedEvidenceId
    && item.targetEvidenceId === evidenceReturn.targetEvidenceId
    && (item.requestedPath === evidenceReturn.claimedPath || item.normalizedPath === evidenceReturn.claimedPath)
  );
}

function deriveStatus(parts: {
  inventoryMissing: boolean;
  selectedReadMissing: boolean;
  inventoryFailed: boolean;
  selectedReadFailed: boolean;
  inventoryNotPassed: boolean;
  selectedReadNotPassed: boolean;
  agentStatus: AgentResultIntake["agentResult"]["status"];
  unmatchedChangedPathIds: string[];
  unmatchedEvidenceReturnIds: string[];
  claimOnlyCommandIds: string[];
  blockedReasonIds: string[];
  repairInstructionIds: string[];
}): PostWorkReconciliationStatus {
  if (parts.agentStatus === "failed" || parts.inventoryFailed || parts.selectedReadFailed) return "failed";
  if (parts.inventoryMissing || parts.selectedReadMissing || parts.inventoryNotPassed || parts.selectedReadNotPassed) return "needs_observation";
  if (parts.agentStatus === "blocked" || parts.blockedReasonIds.length > 0 || parts.unmatchedChangedPathIds.length > 0) return "blocked";
  if (
    parts.agentStatus === "needs_repair"
    || parts.repairInstructionIds.length > 0
    || parts.unmatchedEvidenceReturnIds.length > 0
    || parts.claimOnlyCommandIds.length > 0
  ) {
    return "needs_repair";
  }
  return "accepted_for_review";
}

export function buildPostWorkReconciliationResult(
  policyData: unknown,
  intakeData: unknown,
  reconciliationId: string,
  createdAt: string
): PostWorkReconciliationResult {
  const policy = validateAgentResultIntakePolicy(policyData);
  const intake = validateAgentResultIntake(intakeData);
  const inventoryMissing = intake.postWorkInventoryResult === null;
  const selectedReadMissing = intake.postWorkSelectedReadResult === null;
  const inventoryFailed = intake.postWorkInventoryResult?.status === "failed";
  const selectedReadFailed = intake.postWorkSelectedReadResult?.status === "failed";
  const inventoryNotPassed = !inventoryMissing && intake.postWorkInventoryResult?.status !== "passed" && !inventoryFailed;
  const selectedReadNotPassed = !selectedReadMissing && intake.postWorkSelectedReadResult?.status !== "passed" && !selectedReadFailed;
  const observedEvidenceAvailable = !inventoryMissing && !selectedReadMissing && !inventoryFailed && !selectedReadFailed && !inventoryNotPassed && !selectedReadNotPassed;
  const allowedMutationPaths = new Set(intake.packet.allowedMutationPaths);
  const inventoryPaths = observedInventoryPaths(intake);
  const acceptedSelectedItems = selectedAcceptedItems(intake);

  const acceptedChangedPathIds = intake.agentResult.changedPaths
    .filter((claim) => claim.claimStatus !== "changed" || (allowedMutationPaths.has(claim.path) && inventoryPaths.has(claim.path)))
    .map((claim) => claim.changedPathId);
  const unmatchedChangedPathIds = intake.agentResult.changedPaths
    .filter((claim) => claim.claimStatus === "changed" && (!allowedMutationPaths.has(claim.path) || !inventoryPaths.has(claim.path)))
    .map((claim) => claim.changedPathId);

  const evidenceReturnsByRequiredId = new Map(
    intake.agentResult.evidenceReturns.map((evidenceReturn) => [evidenceReturn.requiredEvidenceReturnId, evidenceReturn])
  );
  const acceptedEvidenceReturnIds = intake.packet.requiredEvidenceReturnIds
    .map((requiredId) => evidenceReturnsByRequiredId.get(requiredId))
    .filter((evidenceReturn): evidenceReturn is AgentEvidenceReturn => Boolean(evidenceReturn))
    .filter((evidenceReturn) => evidenceReturnMatchesObserved(evidenceReturn, acceptedSelectedItems))
    .map((evidenceReturn) => evidenceReturn.evidenceReturnId);
  const unmatchedEvidenceReturnIds = intake.packet.requiredEvidenceReturnIds
    .filter((requiredId) => {
      const evidenceReturn = evidenceReturnsByRequiredId.get(requiredId);
      return !evidenceReturn || !evidenceReturnMatchesObserved(evidenceReturn, acceptedSelectedItems);
    });
  const acceptedEvidenceReturnIdSet = new Set(acceptedEvidenceReturnIds);

  const verificationClaimsByRequiredId = new Map(
    intake.agentResult.verificationClaims.map((claim) => [claim.requiredVerificationClaimId, claim])
  );
  const claimOnlyCommandIds = intake.packet.requiredVerificationClaims.filter((requiredId) => {
    const claim = verificationClaimsByRequiredId.get(requiredId);
    return !claim || claim.claimStatus !== "passed" || !acceptedEvidenceReturnIdSet.has(claim.commandStatusPointerId);
  });

  const repairInstructionIds = unique([...intake.agentResult.repairRequests]);
  const blockedReasonIds = unique([
    ...intake.agentResult.blockedReasons,
    ...(unmatchedChangedPathIds.length > 0 ? ["changed_path_outside_allowed_mutation_paths"] : [])
  ]);
  const missingObservationIds = [
    ...(inventoryMissing ? ["post_work_inventory_result"] : []),
    ...(selectedReadMissing ? ["post_work_selected_read_result"] : []),
    ...(inventoryNotPassed ? ["post_work_inventory_result_not_passed"] : []),
    ...(selectedReadNotPassed ? ["post_work_selected_read_result_not_passed"] : [])
  ];
  const status = deriveStatus({
    inventoryMissing,
    selectedReadMissing,
    inventoryFailed,
    selectedReadFailed,
    inventoryNotPassed,
    selectedReadNotPassed,
    agentStatus: intake.agentResult.status,
    unmatchedChangedPathIds,
    unmatchedEvidenceReturnIds,
    claimOnlyCommandIds,
    blockedReasonIds,
    repairInstructionIds
  });
  const proofAdmissionReady = status === "accepted_for_review"
    && (intake.agentResult.status === "completed" || intake.agentResult.status === "partially_completed")
    && observedEvidenceAvailable
    && unmatchedChangedPathIds.length === 0
    && unmatchedEvidenceReturnIds.length === 0
    && claimOnlyCommandIds.length === 0
    && blockedReasonIds.length === 0
    && Object.values(policy.proofBoundary).every((value) => value === false);

  return validatePostWorkReconciliationResult({
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    reconciliationId,
    intakeId: intake.intakeId,
    packetId: intake.packet.packetId,
    agentResultId: intake.agentResult.resultId,
    status,
    agentClaimAcceptedAsMetadata: status !== "failed",
    observedEvidenceAvailable,
    proofAdmissionReady,
    missingObservationIds,
    unmatchedChangedPathIds,
    unmatchedEvidenceReturnIds,
    claimOnlyCommandIds,
    repairInstructionIds,
    blockedReasonIds,
    acceptedEvidenceReturnIds,
    acceptedChangedPathIds,
    createdAt,
    proofBoundary: agentResultIntakeProofBoundaryFlags(),
    ...agentResultIntakeRuntimeBoundaryFlags()
  });
}
