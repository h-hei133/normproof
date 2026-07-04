import {
  type FeedbackStatus
} from "../host-feedback-contracts.js";
import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile
} from "../project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
  runProjectDevelopmentFeedbackLoop,
  type ProjectDevelopmentFeedbackLoopResult
} from "./loop-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  validateHostFeedbackSession,
  validateHostFeedbackStepResult,
  validateHostFeedbackStepSubmission,
  type HostFeedbackSession,
  type HostFeedbackStepResult,
  type HostFeedbackStepSubmission
} from "./adapter-boundary-contracts.js";
import {
  validateEvidenceHandoffAgainstResult,
  validateEvidenceHandoffBundle,
  type EvidenceHandoffBundle,
  type EvidenceHandoffValidationResult
} from "./evidence-handoff-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION = "0.53";

export type ProjectDevelopmentFeedbackAdapterShellInput = {
  shellVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION;
  profile: ProjectDevelopmentFeedbackProfile;
  session: HostFeedbackSession;
  submissions: HostFeedbackStepSubmission[];
  handoffBundles: EvidenceHandoffBundle[];
  packetIdPrefix: string;
  resultIdPrefix: string;
  firstIteration: number;
  maxRetryHint: number;
};

export type ProjectDevelopmentFeedbackAdapterShellResult = {
  shellVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION;
  sessionId: string;
  results: HostFeedbackStepResult[];
  handoffValidations: EvidenceHandoffValidationResult[];
  loopResult: ProjectDevelopmentFeedbackLoopResult;
  terminalStatus: FeedbackStatus;
  finalCanFinalize: boolean;
  noRuntimeProofBehavior: true;
};

function requireVersion(version: string): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION) {
    throw new Error(`shellVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION}`);
  }
}

function requireNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
}

function requireCompactText(value: string, name: string): void {
  if (typeof value !== "string" || value.length === 0 || value.length > 2000) throw new Error(`${name} must be compact string`);
}

function assertSubmissionOrder(previous: HostFeedbackStepSubmission, current: HostFeedbackStepSubmission): void {
  if (current.submissionIndex <= previous.submissionIndex) throw new Error("submissionIndex must strictly increase");
  if (current.request.stepIndex <= previous.request.stepIndex) throw new Error("stepIndex must strictly increase");
  if (Date.parse(current.createdAt) < Date.parse(previous.createdAt)) throw new Error("createdAt must not go backward");
}

function assertHandoffItemInNextSubmission(
  handoff: EvidenceHandoffBundle,
  nextSubmission: HostFeedbackStepSubmission
): void {
  for (const item of handoff.items) {
    if (!item.present || item.status !== "present" || item.rawContentAllowed !== false) continue;
    const requestEvidence = nextSubmission.request.evidenceSummary.find((entry) => entry.evidenceId === item.evidenceId);
    if (!requestEvidence) {
      throw new Error(`handoff evidence must enter next request.evidenceSummary: ${item.evidenceId}`);
    }
    if (!requestEvidence.present || requestEvidence.status !== "present") {
      throw new Error(`handoff evidence must be present in next request.evidenceSummary: ${item.evidenceId}`);
    }
    if (requestEvidence.authority !== item.authority) {
      throw new Error(`handoff evidence authority mismatch in next request: ${item.evidenceId}`);
    }
    if (requestEvidence.sourceKind !== item.kind) {
      throw new Error(`handoff evidence kind mismatch in next request: ${item.evidenceId}`);
    }
    const pointer = nextSubmission.evidencePointers.find((entry) => entry.evidenceId === item.evidenceId);
    if (!pointer) {
      throw new Error(`handoff evidence must enter next evidencePointers: ${item.evidenceId}`);
    }
    if (!pointer.present || pointer.status !== "present") {
      throw new Error(`handoff evidence must be present in next evidencePointers: ${item.evidenceId}`);
    }
    if (pointer.authority !== item.authority) {
      throw new Error(`handoff evidence authority mismatch in next pointer: ${item.evidenceId}`);
    }
    if (pointer.kind !== item.kind) {
      throw new Error(`handoff evidence kind mismatch in next pointer: ${item.evidenceId}`);
    }
  }

}

export function runProjectDevelopmentFeedbackAdapterShell(
  input: ProjectDevelopmentFeedbackAdapterShellInput
): ProjectDevelopmentFeedbackAdapterShellResult {
  requireVersion(input.shellVersion);
  requireCompactText(input.packetIdPrefix, "packetIdPrefix");
  requireCompactText(input.resultIdPrefix, "resultIdPrefix");
  requireNonNegativeInteger(input.firstIteration, "firstIteration");
  requireNonNegativeInteger(input.maxRetryHint, "maxRetryHint");
  if (input.submissions.length < 2) throw new Error("submissions must contain at least two entries");
  if (input.handoffBundles.length !== input.submissions.length - 1) {
    throw new Error("handoffBundles must have one entry between each pair of submissions");
  }

  const profile = validateProjectDevelopmentFeedbackProfile(input.profile);
  const session = validateHostFeedbackSession(input.session);
  if (session.status !== "open") throw new Error("session must be open");
  const submissions = input.submissions.map((submission) => validateHostFeedbackStepSubmission(submission, session));
  const handoffBundles = input.handoffBundles.map((bundle) => validateEvidenceHandoffBundle(bundle));

  for (let index = 1; index < submissions.length; index += 1) {
    assertSubmissionOrder(submissions[index - 1]!, submissions[index]!);
  }
  for (const submission of submissions) {
    if (submission.request.runId !== session.runId) throw new Error("submission request runId must match session runId");
    if (submission.request.loopId !== session.loopId) throw new Error("submission request loopId must match session loopId");
  }

  const loopResult = runProjectDevelopmentFeedbackLoop({
    loopHarnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
    profile,
    requests: submissions.map((submission) => submission.request),
    packetIdPrefix: input.packetIdPrefix,
    firstIteration: input.firstIteration,
    maxRetryHint: input.maxRetryHint
  });

  const results = loopResult.packets.map((packet, index) => validateHostFeedbackStepResult({
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    resultId: `${input.resultIdPrefix}${input.firstIteration + index}`,
    sessionId: session.sessionId,
    submissionId: submissions[index]!.submissionId,
    submissionIndex: submissions[index]!.submissionIndex,
    packet,
    terminal: packet.status === "continue_allowed" || packet.status === "blocked",
    resumeAllowed: packet.resumePolicy.resumeAllowed,
    requiredEvidenceBeforeRetry: packet.resumePolicy.requiredEvidenceBeforeRetry,
    createdAt: submissions[index]!.createdAt,
    noRuntimeProofBehavior: true
  }, session, submissions[index]));

  const handoffValidations: EvidenceHandoffValidationResult[] = [];
  for (const [index, handoff] of handoffBundles.entries()) {
    const result = results[index]!;
    if (result.packet.status === "continue_allowed") {
      throw new Error("continue_allowed must not be followed by another request");
    }
    const validation = validateEvidenceHandoffAgainstResult(handoff, result);
    assertHandoffItemInNextSubmission(handoff, submissions[index + 1]!);
    handoffValidations.push(validation);
  }

  return {
    shellVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
    sessionId: session.sessionId,
    results,
    handoffValidations,
    loopResult,
    terminalStatus: loopResult.terminalStatus,
    finalCanFinalize: loopResult.finalCanFinalize,
    noRuntimeProofBehavior: true
  };
}
