import {
  HOST_FEEDBACK_CONTRACT_NAME,
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../host-feedback-contracts.js";
import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile
} from "../project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
  buildProjectDevelopmentFeedbackPacket
} from "./packet-builder.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION = "0.48.1";

export type ProjectDevelopmentFeedbackExchangeInput = {
  harnessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION;
  profile: ProjectDevelopmentFeedbackProfile;
  initialRequest: HostStepRequest;
  repairedRequest: HostStepRequest;
  sourceTemplateIds: string[];
  repairPacketId: string;
  continuePacketId: string;
  repairIteration: number;
  continueIteration: number;
  maxRetryHint: number;
};

export type ProjectDevelopmentFeedbackExchangeResult = {
  harnessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION;
  repairPacket: GateFeedbackPacket;
  continuePacket: GateFeedbackPacket;
  requiredEvidenceIds: string[];
};

function requireNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
}

function assertRepairedRequest(
  initialRequest: HostStepRequest,
  repairedRequest: HostStepRequest,
  repairPacket: GateFeedbackPacket
): void {
  if (repairedRequest.runId !== initialRequest.runId) {
    throw new Error("repairedRequest.runId must match initialRequest.runId");
  }
  if (repairedRequest.loopId !== initialRequest.loopId) {
    throw new Error("repairedRequest.loopId must match initialRequest.loopId");
  }
  if (repairedRequest.stepIndex <= initialRequest.stepIndex) {
    throw new Error("repairedRequest.stepIndex must be greater than initialRequest.stepIndex");
  }

  const repairedEvidenceById = new Map(repairedRequest.evidenceSummary.map((entry) => [entry.evidenceId, entry]));
  for (const evidenceId of repairPacket.resumePolicy.requiredEvidenceBeforeRetry) {
    const evidence = repairedEvidenceById.get(evidenceId);
    if (!evidence || evidence.present !== true || evidence.status !== "present") {
      throw new Error(`repairedRequest required evidence must be present: ${evidenceId}`);
    }
  }

  for (const obligationId of repairPacket.loopState.openObligationIds) {
    if (repairedRequest.openObligationIds.includes(obligationId)) {
      throw new Error(`repairedRequest repaired obligation must not remain open: ${obligationId}`);
    }
  }

  if (repairedRequest.openObligationIds.length > 0) {
    throw new Error("repairedRequest open obligations must be empty for this two-step exchange");
  }
}

export function runProjectDevelopmentFeedbackExchange(
  input: ProjectDevelopmentFeedbackExchangeInput
): ProjectDevelopmentFeedbackExchangeResult {
  if (input.harnessVersion !== PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION) {
    throw new Error(`harnessVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION}`);
  }
  requireNonNegativeInteger(input.repairIteration, "repairIteration");
  requireNonNegativeInteger(input.continueIteration, "continueIteration");
  requireNonNegativeInteger(input.maxRetryHint, "maxRetryHint");
  if (input.continueIteration <= input.repairIteration) {
    throw new Error("continueIteration must be greater than repairIteration");
  }

  const profile = validateProjectDevelopmentFeedbackProfile(input.profile);
  const initialRequest = validateHostStepRequest(input.initialRequest);
  const repairedRequest = validateHostStepRequest(input.repairedRequest);

  const repairPacket = buildProjectDevelopmentFeedbackPacket({
    builderVersion: PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
    request: initialRequest,
    profile,
    packetId: input.repairPacketId,
    sourceTemplateIds: input.sourceTemplateIds,
    iteration: input.repairIteration,
    maxRetryHint: input.maxRetryHint
  });
  validateGateFeedbackPacket(repairPacket);

  assertRepairedRequest(initialRequest, repairedRequest, repairPacket);

  const continuePacket = validateGateFeedbackPacket({
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId: input.continuePacketId,
    requestId: repairedRequest.requestId,
    runId: repairedRequest.runId,
    loopId: repairedRequest.loopId,
    status: "continue_allowed",
    items: [],
    repairInstructions: [],
    loopState: {
      loopId: repairedRequest.loopId,
      iteration: input.continueIteration,
      satisfiedObligationIds: [...repairPacket.loopState.openObligationIds],
      openObligationIds: [],
      blockedObligationIds: [],
      deferredObligationIds: [],
      lastFeedbackPacketId: input.continuePacketId,
      canFinalize: true
    },
    resumePolicy: {
      resumeAllowed: true,
      nextExpectedAction: "finalize_or_continue",
      requiredEvidenceBeforeRetry: [],
      maxRetryHint: input.maxRetryHint,
      humanApprovalRequired: false
    },
    noRuntimeProofBehavior: true
  });

  return {
    harnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION,
    repairPacket,
    continuePacket,
    requiredEvidenceIds: [...repairPacket.resumePolicy.requiredEvidenceBeforeRetry]
  };
}
