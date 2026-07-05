import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult
} from "../active-integration-design-proposal/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  validateProjectDevelopmentHostAdapterInvocation,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../host-adapter-invocation-contracts/index.js";
import {
  runProjectDevelopmentDogfoodScenario,
  type ProjectDevelopmentDogfoodScenarioInput
} from "../self-development-dogfood-scenario.js";
import { type FeedbackStatus } from "../../host-feedback-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION = "0.58";

export type ActiveIntegrationReplayStatus = "replay_ready" | "blocked";

export type ActiveIntegrationReplayEventKind =
  | "design_proposal_ready"
  | "adapter_invocation_ready"
  | "observation_batch_ready"
  | "submission_mapping_ready"
  | "dogfood_initial_repair"
  | "dogfood_after_typecheck_repair"
  | "dogfood_final_continue"
  | "decision_ready";

export type ActiveIntegrationReplayEvent = {
  eventId: string;
  order: number;
  kind: ActiveIntegrationReplayEventKind;
  sessionId: string;
  runId: string;
  loopId: string;
  relatedId: string;
  compactSummary: string;
  rawContentAllowed: boolean;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentActiveIntegrationReplayInput = {
  replayVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION;
  designProposalResult: ProjectDevelopmentActiveIntegrationDesignProposalResult;
  invocationInput: ProjectDevelopmentHostAdapterInvocationInput;
  dogfoodScenarioInput: ProjectDevelopmentDogfoodScenarioInput;
  replayEvents: ActiveIntegrationReplayEvent[];
  expectedStatuses: [FeedbackStatus, FeedbackStatus, FeedbackStatus];
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentActiveIntegrationReplayResult = {
  replayVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION;
  status: ActiveIntegrationReplayStatus;
  acceptedDesignProposalVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION;
  acceptedInvocationVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION;
  eventIds: string[];
  replayGateIds: string[];
  openReplayIssueIds: string[];
  dogfoodStatuses: [FeedbackStatus, FeedbackStatus, FeedbackStatus];
  finalCanFinalize: boolean;
  requiredBeforeControlledScaffold: string[];
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const REQUIRED_EVENT_KINDS: readonly ActiveIntegrationReplayEventKind[] = [
  "design_proposal_ready",
  "adapter_invocation_ready",
  "observation_batch_ready",
  "submission_mapping_ready",
  "dogfood_initial_repair",
  "dogfood_after_typecheck_repair",
  "dogfood_final_continue",
  "decision_ready"
] as const;
const REQUIRED_DOGFOOD_STATUSES: [FeedbackStatus, FeedbackStatus, FeedbackStatus] = [
  "repair_required",
  "repair_required",
  "continue_allowed"
];
const REPLAY_GATES = {
  designProposalReady: "design_proposal_ready",
  invocationReady: "invocation_ready",
  dogfoodScenarioReady: "dogfood_scenario_ready",
  replayEventsCompactOrdered: "replay_events_compact_ordered",
  replayEventKindsComplete: "replay_event_kinds_complete",
  replayIdentityMatches: "replay_identity_matches",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;
const REQUIRED_BEFORE_CONTROLLED_SCAFFOLD = [
  "record_explicit_human_approval_before_controlled_scaffold",
  "keep_replay_metadata_out_of_proof_surfaces",
  "complete_runtime_integration_design_review"
] as const;
const VALID_EVENT_KINDS: ReadonlySet<string> = new Set(REQUIRED_EVENT_KINDS);

function requireVersion(version: unknown): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION) {
    throw new Error(`replayVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION}`);
  }
}

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
  return value;
}

function requireCompactText(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2_000) throw new Error(`${name} must be compact string`);
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): void {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function requireEventKind(value: unknown, name: string): ActiveIntegrationReplayEventKind {
  if (typeof value !== "string" || !VALID_EVENT_KINDS.has(value)) throw new Error(`${name} must be valid event kind`);
  return value as ActiveIntegrationReplayEventKind;
}

function sameStatuses(actual: readonly FeedbackStatus[], expected: readonly FeedbackStatus[]): boolean {
  return actual.length === expected.length && actual.every((status, index) => status === expected[index]);
}

function designProposalReady(input: ProjectDevelopmentActiveIntegrationReplayInput): boolean {
  const result = input.designProposalResult;
  const invocationProposal = input.invocationInput.designProposalResult;
  return result.proposalVersion === PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION
    && result.status === "design_ready"
    && result.openDesignIssueIds.length === 0
    && result.noRuntimeProofBehavior === true
    && invocationProposal.proposalVersion === result.proposalVersion
    && invocationProposal.proposalId === result.proposalId;
}

function validateReplayEvent(event: ActiveIntegrationReplayEvent, index: number): ActiveIntegrationReplayEventKind {
  requireCompactId(event.eventId, `replayEvents[${index}].eventId`);
  if (!Number.isInteger(event.order) || event.order <= 0) throw new Error(`replayEvents[${index}].order must be positive integer`);
  const kind = requireEventKind(event.kind, `replayEvents[${index}].kind`);
  requireCompactId(event.sessionId, `replayEvents[${index}].sessionId`);
  requireCompactId(event.runId, `replayEvents[${index}].runId`);
  requireCompactId(event.loopId, `replayEvents[${index}].loopId`);
  requireCompactId(event.relatedId, `replayEvents[${index}].relatedId`);
  requireCompactText(event.compactSummary, `replayEvents[${index}].compactSummary`);
  if (event.rawContentAllowed !== false) throw new Error(`replayEvents[${index}].rawContentAllowed must be false`);
  requireIsoTimestamp(event.createdAt, `replayEvents[${index}].createdAt`);
  return kind;
}

function replayEventsCompactOrdered(events: ActiveIntegrationReplayEvent[]): boolean {
  if (!Array.isArray(events) || events.length === 0) return false;
  for (let index = 0; index < events.length; index += 1) {
    validateReplayEvent(events[index]!, index);
    if (events[index]!.noRuntimeProofBehavior !== true) return false;
    if (index > 0 && events[index]!.order <= events[index - 1]!.order) return false;
  }
  return true;
}

function replayEventKindsComplete(events: ActiveIntegrationReplayEvent[]): boolean {
  const counts = new Map<ActiveIntegrationReplayEventKind, number>();
  events.forEach((event, index) => {
    const kind = validateReplayEvent(event, index);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  });
  return REQUIRED_EVENT_KINDS.every((kind) => counts.get(kind) === 1) && counts.size === REQUIRED_EVENT_KINDS.length;
}

function replayIdentityMatches(input: ProjectDevelopmentActiveIntegrationReplayInput): boolean {
  const expectedSessionId = input.invocationInput.invocation.sessionId;
  const expectedRunId = input.invocationInput.invocation.runId;
  const expectedLoopId = input.invocationInput.invocation.loopId;
  if (
    input.dogfoodScenarioInput.session.sessionId !== expectedSessionId
    || input.dogfoodScenarioInput.session.runId !== expectedRunId
    || input.dogfoodScenarioInput.session.loopId !== expectedLoopId
  ) {
    return false;
  }
  return input.replayEvents.every((event) =>
    event.sessionId === expectedSessionId
    && event.runId === expectedRunId
    && event.loopId === expectedLoopId
  );
}

function evaluateDogfood(input: ProjectDevelopmentActiveIntegrationReplayInput): {
  ready: boolean;
  statuses: [FeedbackStatus, FeedbackStatus, FeedbackStatus];
  finalCanFinalize: boolean;
} {
  try {
    const result = runProjectDevelopmentDogfoodScenario(input.dogfoodScenarioInput);
    const statuses: [FeedbackStatus, FeedbackStatus, FeedbackStatus] = [
      result.scenarioSummary.initialStatus,
      result.scenarioSummary.afterTypecheckStatus,
      result.scenarioSummary.finalStatus
    ];
    const ready = result.noRuntimeProofBehavior === true
      && sameStatuses(input.expectedStatuses, REQUIRED_DOGFOOD_STATUSES)
      && sameStatuses(statuses, REQUIRED_DOGFOOD_STATUSES)
      && result.scenarioSummary.finalCanFinalize === true;
    return {
      ready,
      statuses,
      finalCanFinalize: result.scenarioSummary.finalCanFinalize
    };
  } catch {
    return {
      ready: false,
      statuses: [...input.expectedStatuses],
      finalCanFinalize: false
    };
  }
}

function addGate(
  passed: boolean,
  gateId: string,
  replayGateIds: string[],
  openReplayIssueIds: string[],
  requiredBeforeControlledScaffold: string[]
): void {
  if (passed) {
    replayGateIds.push(gateId);
    return;
  }
  openReplayIssueIds.push(gateId);
  requiredBeforeControlledScaffold.push(gateId);
}

export function runProjectDevelopmentActiveIntegrationReplayHarness(
  input: ProjectDevelopmentActiveIntegrationReplayInput
): ProjectDevelopmentActiveIntegrationReplayResult {
  requireVersion(input.replayVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const replayGateIds: string[] = [];
  const openReplayIssueIds: string[] = [];
  const requiredBeforeControlledScaffold: string[] = [];

  const invocationResult = validateProjectDevelopmentHostAdapterInvocation(input.invocationInput);
  const dogfood = evaluateDogfood(input);

  addGate(designProposalReady(input), REPLAY_GATES.designProposalReady, replayGateIds, openReplayIssueIds, requiredBeforeControlledScaffold);
  addGate(invocationResult.status === "invocation_ready", REPLAY_GATES.invocationReady, replayGateIds, openReplayIssueIds, requiredBeforeControlledScaffold);
  addGate(dogfood.ready, REPLAY_GATES.dogfoodScenarioReady, replayGateIds, openReplayIssueIds, requiredBeforeControlledScaffold);
  addGate(
    replayEventsCompactOrdered(input.replayEvents),
    REPLAY_GATES.replayEventsCompactOrdered,
    replayGateIds,
    openReplayIssueIds,
    requiredBeforeControlledScaffold
  );
  addGate(
    replayEventKindsComplete(input.replayEvents),
    REPLAY_GATES.replayEventKindsComplete,
    replayGateIds,
    openReplayIssueIds,
    requiredBeforeControlledScaffold
  );
  addGate(replayIdentityMatches(input), REPLAY_GATES.replayIdentityMatches, replayGateIds, openReplayIssueIds, requiredBeforeControlledScaffold);
  addGate(
    input.noRuntimeProofBehavior === true
      && input.designProposalResult.noRuntimeProofBehavior === true
      && input.invocationInput.noRuntimeProofBehavior === true
      && input.dogfoodScenarioInput.session.noRuntimeProofBehavior === true
      && input.replayEvents.every((event) => event.noRuntimeProofBehavior === true),
    REPLAY_GATES.noRuntimeProofBehavior,
    replayGateIds,
    openReplayIssueIds,
    requiredBeforeControlledScaffold
  );

  const status: ActiveIntegrationReplayStatus = openReplayIssueIds.length === 0 ? "replay_ready" : "blocked";

  return {
    replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    status,
    acceptedDesignProposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    acceptedInvocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    eventIds: input.replayEvents.map((event) => event.eventId),
    replayGateIds,
    openReplayIssueIds,
    dogfoodStatuses: dogfood.statuses,
    finalCanFinalize: dogfood.finalCanFinalize,
    requiredBeforeControlledScaffold: status === "replay_ready"
      ? [...REQUIRED_BEFORE_CONTROLLED_SCAFFOLD]
      : requiredBeforeControlledScaffold,
    noRuntimeProofBehavior: true
  };
}
