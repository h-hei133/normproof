import {
  HOST_FEEDBACK_CONTRACT_NAME,
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type FeedbackStatus,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../host-feedback-contracts.js";
import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackTemplate
} from "../project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
  buildProjectDevelopmentFeedbackPacket
} from "./packet-builder.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION = "0.49";

export type ProjectDevelopmentFeedbackLoopInput = {
  loopHarnessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION;
  profile: ProjectDevelopmentFeedbackProfile;
  requests: HostStepRequest[];
  packetIdPrefix: string;
  firstIteration: number;
  maxRetryHint: number;
};

export type ProjectDevelopmentFeedbackLoopResult = {
  loopHarnessVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION;
  packets: GateFeedbackPacket[];
  terminalStatus: FeedbackStatus;
  finalCanFinalize: boolean;
};

function requireNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
}

function assertOrderedRequest(previous: HostStepRequest, current: HostStepRequest): void {
  if (current.runId !== previous.runId) {
    throw new Error("requests must share runId");
  }
  if (current.loopId !== previous.loopId) {
    throw new Error("requests must share loopId");
  }
  if (current.stepIndex <= previous.stepIndex) {
    throw new Error("request stepIndex must strictly increase");
  }
  if (Date.parse(current.createdAt) < Date.parse(previous.createdAt)) {
    throw new Error("request createdAt must not go backward");
  }
}

function uniqueInOrder(ids: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    output.push(id);
  }
  return output;
}

function templateIsApplicable(request: HostStepRequest, template: ProjectDevelopmentFeedbackTemplate): boolean {
  if (!request.openObligationIds.includes(template.obligationId)) return false;
  const evidenceById = new Map(request.evidenceSummary.map((entry) => [entry.evidenceId, entry]));
  return template.missingEvidenceIds.every((evidenceId) => {
    const evidence = evidenceById.get(evidenceId);
    return evidence?.present === false && evidence.status === "missing";
  });
}

function applicableTemplateIds(
  request: HostStepRequest,
  profile: ProjectDevelopmentFeedbackProfile
): string[] {
  return profile.feedbackTemplates
    .filter((template) => templateIsApplicable(request, template))
    .map((template) => template.id);
}

function buildContinuePacket(
  request: HostStepRequest,
  packetId: string,
  iteration: number,
  maxRetryHint: number,
  satisfiedObligationIds: string[]
): GateFeedbackPacket {
  return validateGateFeedbackPacket({
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId,
    requestId: request.requestId,
    runId: request.runId,
    loopId: request.loopId,
    status: "continue_allowed",
    items: [],
    repairInstructions: [],
    loopState: {
      loopId: request.loopId,
      iteration,
      satisfiedObligationIds,
      openObligationIds: [],
      blockedObligationIds: [],
      deferredObligationIds: [],
      lastFeedbackPacketId: packetId,
      canFinalize: true
    },
    resumePolicy: {
      resumeAllowed: true,
      nextExpectedAction: "finalize_or_continue",
      requiredEvidenceBeforeRetry: [],
      maxRetryHint,
      humanApprovalRequired: false
    },
    noRuntimeProofBehavior: true
  });
}

export function runProjectDevelopmentFeedbackLoop(input: ProjectDevelopmentFeedbackLoopInput): ProjectDevelopmentFeedbackLoopResult {
  if (input.loopHarnessVersion !== PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION) {
    throw new Error(`loopHarnessVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION}`);
  }
  requireNonNegativeInteger(input.firstIteration, "firstIteration");
  requireNonNegativeInteger(input.maxRetryHint, "maxRetryHint");
  if (input.requests.length < 2) throw new Error("requests must contain at least two entries");

  const profile = validateProjectDevelopmentFeedbackProfile(input.profile);
  const requests = input.requests.map((request) => validateHostStepRequest(request));
  const packets: GateFeedbackPacket[] = [];
  const satisfiedObligationIds: string[] = [];
  let previousRequest: HostStepRequest | undefined;
  let terminalReached = false;

  for (const [index, request] of requests.entries()) {
    if (terminalReached) {
      throw new Error("request must not appear after continue_allowed");
    }
    if (previousRequest) assertOrderedRequest(previousRequest, request);

    const iteration = input.firstIteration + index;
    const packetId = `${input.packetIdPrefix}${iteration}`;
    const sourceTemplateIds = applicableTemplateIds(request, profile);
    let packet: GateFeedbackPacket;

    if (sourceTemplateIds.length > 0) {
      packet = buildProjectDevelopmentFeedbackPacket({
        builderVersion: PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
        request,
        profile,
        packetId,
        sourceTemplateIds,
        iteration,
        maxRetryHint: input.maxRetryHint
      });
      satisfiedObligationIds.push(...packet.loopState.openObligationIds);
    } else {
      if (request.openObligationIds.length > 0) {
        throw new Error("request has open obligations without applicable repair template");
      }
      packet = buildContinuePacket(request, packetId, iteration, input.maxRetryHint, uniqueInOrder(satisfiedObligationIds));
      terminalReached = true;
    }

    packets.push(validateGateFeedbackPacket(packet));
    previousRequest = request;
  }

  const finalPacket = packets.at(-1);
  if (!finalPacket) throw new Error("loop did not produce packets");
  if (finalPacket.status === "repair_required") {
    throw new Error("final request must not produce repair_required");
  }

  return {
    loopHarnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
    packets,
    terminalStatus: finalPacket.status,
    finalCanFinalize: finalPacket.loopState.canFinalize
  };
}
