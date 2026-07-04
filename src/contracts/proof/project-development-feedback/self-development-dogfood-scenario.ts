import {
  type FeedbackStatus,
  type HostStepEvidenceSummary
} from "../host-feedback-contracts.js";
import {
  validateProjectDevelopmentFeedbackProfile,
  type ProjectDevelopmentFeedbackProfile
} from "../project-development-feedback-profile-contracts.js";
import {
  validateHostFeedbackSession,
  validateHostFeedbackStepSubmission,
  type HostFeedbackEvidencePointer,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "./adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
  runProjectDevelopmentFeedbackAdapterShell,
  type ProjectDevelopmentFeedbackAdapterShellResult
} from "./adapter-shell-harness.js";
import {
  validateEvidenceHandoffBundle,
  type EvidenceHandoffBundle
} from "./evidence-handoff-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION = "0.54";

const TYPECHECK_EVIDENCE_IDS = ["typecheck_command", "typecheck_exit_code"] as const;
const TEST_EVIDENCE_IDS = ["test_command", "test_exit_code"] as const;
const BENCHMARK_EVIDENCE_IDS = ["benchmark_command", "benchmark_exit_code"] as const;
const FINAL_EVIDENCE_IDS = [...TEST_EVIDENCE_IDS, ...BENCHMARK_EVIDENCE_IDS] as const;

export type ProjectDevelopmentDogfoodScenarioInput = {
  scenarioVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION;
  profile: ProjectDevelopmentFeedbackProfile;
  session: HostFeedbackSession;
  initialSubmission: HostFeedbackStepSubmission;
  typecheckHandoffBundle: EvidenceHandoffBundle;
  finalHandoffBundle: EvidenceHandoffBundle;
  packetIdPrefix: string;
  resultIdPrefix: string;
  firstIteration: number;
  maxRetryHint: number;
};

export type ProjectDevelopmentDogfoodScenarioResult = {
  scenarioVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION;
  shellResult: ProjectDevelopmentFeedbackAdapterShellResult;
  scenarioSummary: {
    initialStatus: FeedbackStatus;
    afterTypecheckStatus: FeedbackStatus;
    finalStatus: FeedbackStatus;
    finalCanFinalize: boolean;
    satisfiedEvidenceIds: string[];
    remainingMissingEvidenceIds: string[];
  };
  noRuntimeProofBehavior: true;
};

function requireVersion(version: string): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION) {
    throw new Error(`scenarioVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION}`);
  }
}

function requireCompactText(value: string, name: string): void {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_000) throw new Error(`${name} must be compact string`);
}

function requireNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function plusMinutes(timestamp: string, minutes: number): string {
  return new Date(Date.parse(timestamp) + minutes * 60_000).toISOString();
}

function uniqueInOrder(values: string[]): string[] {
  return [...new Set(values)];
}

function requireEvidenceSet(bundle: EvidenceHandoffBundle, expectedIds: readonly string[], name: string): void {
  const expected = new Set(expectedIds);
  const provided = new Set(bundle.items.filter((item) => item.present && item.status === "present").map((item) => item.evidenceId));
  for (const item of bundle.items) {
    if (!expected.has(item.evidenceId)) throw new Error(`${name} handoff contains unexpected evidence: ${item.evidenceId}`);
  }
  for (const evidenceId of expectedIds) {
    if (!provided.has(evidenceId)) throw new Error(`${name} handoff missing ${evidenceId}`);
  }
}

function pointerStatus(entry: HostStepEvidenceSummary): HostFeedbackEvidencePointer["status"] {
  return entry.present && entry.status === "present" ? "present" : "missing";
}

function syncPointers(evidenceSummary: HostStepEvidenceSummary[]): HostFeedbackEvidencePointer[] {
  return evidenceSummary.map((entry) => ({
    evidenceId: entry.evidenceId,
    kind: entry.sourceKind,
    authority: entry.authority,
    present: entry.present,
    status: pointerStatus(entry),
    compactSummary: `${entry.evidenceId} compact pointer`,
    rawContentAllowed: false
  }));
}

function markHandoffPresent(
  evidenceSummary: HostStepEvidenceSummary[],
  handoff: EvidenceHandoffBundle
): HostStepEvidenceSummary[] {
  const handoffItems = new Map(handoff.items.map((item) => [item.evidenceId, item]));
  return evidenceSummary.map((entry) => {
    const handoffItem = handoffItems.get(entry.evidenceId);
    if (!handoffItem || !handoffItem.present || handoffItem.status !== "present") return entry;
    return {
      ...entry,
      present: true,
      status: "present",
      estimatedBytes: Math.max(entry.estimatedBytes, 64)
    };
  });
}

function withoutObligations(current: string[], removed: readonly string[]): string[] {
  const removedSet = new Set(removed);
  return current.filter((obligationId) => !removedSet.has(obligationId));
}

function makeNextSubmission(
  previous: HostFeedbackStepSubmission,
  handoff: EvidenceHandoffBundle,
  suffix: string,
  minutesAfterPrevious: number,
  removedObligationIds: readonly string[],
  summary: string
): HostFeedbackStepSubmission {
  const next = clone(previous);
  const createdAt = plusMinutes(previous.createdAt, minutesAfterPrevious);
  next.submissionId = `${previous.submissionId}-${suffix}`;
  next.submissionIndex = previous.submissionIndex + 1;
  next.createdAt = createdAt;
  next.request.requestId = `${previous.request.requestId}-${suffix}`;
  next.request.stepIndex = previous.request.stepIndex + 1;
  next.request.createdAt = createdAt;
  next.request.evidenceSummary = markHandoffPresent(previous.request.evidenceSummary, handoff);
  next.request.openObligationIds = withoutObligations(previous.request.openObligationIds, removedObligationIds);
  next.request.hostClaim.summary = summary;
  next.request.hostClaim.completionClaimed = next.request.openObligationIds.length === 0;
  next.request.hostClaim.claimStatus = next.request.openObligationIds.length === 0 ? "complete" : "partial";
  next.evidencePointers = syncPointers(next.request.evidenceSummary);
  return next;
}

function missingEvidenceIds(submission: HostFeedbackStepSubmission): string[] {
  return submission.request.evidenceSummary
    .filter((entry) => !entry.present || entry.status === "missing")
    .map((entry) => entry.evidenceId);
}

function assertScenarioInvariants(result: ProjectDevelopmentFeedbackAdapterShellResult, remainingMissingEvidenceIds: string[]): void {
  const statuses = result.stepResults.map((entry) => entry.packet.status);
  if (statuses[0] !== "repair_required") throw new Error("initial status invariant must be repair_required");
  if (statuses[1] !== "repair_required") throw new Error("after typecheck status invariant must be repair_required");
  if (result.terminalStatus !== "continue_allowed") throw new Error("final status invariant must be continue_allowed");
  if (result.finalCanFinalize !== true) throw new Error("finalCanFinalize invariant must be true");
  if (remainingMissingEvidenceIds.length > 0) throw new Error("final status invariant requires no remaining missing evidence");
}

export function runProjectDevelopmentDogfoodScenario(
  input: ProjectDevelopmentDogfoodScenarioInput
): ProjectDevelopmentDogfoodScenarioResult {
  requireVersion(input.scenarioVersion);
  requireCompactText(input.packetIdPrefix, "packetIdPrefix");
  requireCompactText(input.resultIdPrefix, "resultIdPrefix");
  requireNonNegativeInteger(input.firstIteration, "firstIteration");
  requireNonNegativeInteger(input.maxRetryHint, "maxRetryHint");

  const profile = validateProjectDevelopmentFeedbackProfile(input.profile);
  const session = validateHostFeedbackSession(input.session);
  if (session.status !== "open") throw new Error("session must be open");
  const initialSubmission = validateHostFeedbackStepSubmission(input.initialSubmission, session);
  const typecheckHandoffBundle = validateEvidenceHandoffBundle(input.typecheckHandoffBundle);
  const finalHandoffBundle = validateEvidenceHandoffBundle(input.finalHandoffBundle);
  requireEvidenceSet(typecheckHandoffBundle, TYPECHECK_EVIDENCE_IDS, "typecheck");
  requireEvidenceSet(finalHandoffBundle, FINAL_EVIDENCE_IDS, "final");

  const afterTypecheckSubmission = makeNextSubmission(
    initialSubmission,
    typecheckHandoffBundle,
    "typecheck",
    1,
    ["typecheck_evidence_present"],
    "Compact typecheck evidence is present; compact test and benchmark evidence are missing."
  );
  const finalSubmission = makeNextSubmission(
    afterTypecheckSubmission,
    finalHandoffBundle,
    "final",
    1,
    ["test_evidence_present", "benchmark_evidence_present"],
    "Changed files and compact verification evidence are present."
  );
  const remainingMissingEvidenceIds = missingEvidenceIds(finalSubmission);
  if (finalSubmission.request.openObligationIds.length > 0) {
    throw new Error("final status invariant requires no remaining open obligations");
  }

  const shellResult = runProjectDevelopmentFeedbackAdapterShell({
    shellVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
    profile,
    session,
    submissions: [initialSubmission, afterTypecheckSubmission, finalSubmission],
    handoffBundles: [typecheckHandoffBundle, finalHandoffBundle],
    packetIdPrefix: input.packetIdPrefix,
    resultIdPrefix: input.resultIdPrefix,
    firstIteration: input.firstIteration,
    maxRetryHint: input.maxRetryHint
  });
  assertScenarioInvariants(shellResult, remainingMissingEvidenceIds);

  return {
    scenarioVersion: PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
    shellResult,
    scenarioSummary: {
      initialStatus: shellResult.stepResults[0]!.packet.status,
      afterTypecheckStatus: shellResult.stepResults[1]!.packet.status,
      finalStatus: shellResult.terminalStatus,
      finalCanFinalize: shellResult.finalCanFinalize,
      satisfiedEvidenceIds: uniqueInOrder(shellResult.handoffResults.flatMap((handoff) => handoff.providedEvidenceIds)),
      remainingMissingEvidenceIds
    },
    noRuntimeProofBehavior: true
  };
}
