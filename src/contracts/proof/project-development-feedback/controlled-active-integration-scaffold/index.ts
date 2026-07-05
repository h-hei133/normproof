import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  runProjectDevelopmentActiveIntegrationReplayHarness,
  type ProjectDevelopmentActiveIntegrationReplayInput
} from "../active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  validateProjectDevelopmentHostAdapterInvocation,
  type HostAdapterObservationKind,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../host-adapter-invocation-contracts/index.js";
import { type HostStepEvidenceAuthority } from "../../host-feedback-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION = "0.60";

type ControlledScaffoldReadinessResult = {
  readinessVersion: "0.59";
  status: "ready_for_controlled_scaffold_design" | "deferred" | "blocked";
  acceptedReplayVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION;
  readinessGateIds: string[];
  openReadinessIssueIds: string[];
  blockingReasons: string[];
  deferredReasons: string[];
  requiredBeforeControlledScaffold: string[];
  noRuntimeProofBehavior: boolean;
};

export type ControlledActiveIntegrationScaffoldStatus = "scaffold_ready" | "blocked";
export type ControlledScaffoldMode = "controlled_metadata_only";

export type ControlledScaffoldObservation = {
  observationId: string;
  kind: HostAdapterObservationKind;
  authority: HostStepEvidenceAuthority;
  present: boolean;
  status: "present" | "missing";
  compactSummary: string;
  pointer: string;
  rawContentAllowed: boolean;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldObservationBatch = {
  batchId: string;
  invocationId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  observations: ControlledScaffoldObservation[];
  rawContentAllowed: boolean;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldMapping = {
  mappingId: string;
  batchId: string;
  target: "HostFeedbackStepSubmission" | "EvidenceHandoffBundle" | "ReplayInput";
  observationIds: string[];
  outputSummary: string;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentControlledActiveIntegrationScaffoldInput = {
  scaffoldVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION;
  readinessResult: ControlledScaffoldReadinessResult;
  invocationInput: ProjectDevelopmentHostAdapterInvocationInput;
  replayInput: ProjectDevelopmentActiveIntegrationReplayInput;
  scaffoldMode: ControlledScaffoldMode;
  observationBatch: ControlledScaffoldObservationBatch;
  scaffoldMapping: ControlledScaffoldMapping;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentControlledActiveIntegrationScaffoldResult = {
  scaffoldVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION;
  status: ControlledActiveIntegrationScaffoldStatus;
  acceptedReadinessVersion: "0.59";
  acceptedInvocationVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION;
  acceptedReplayVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION;
  scaffoldGateIds: string[];
  openScaffoldIssueIds: string[];
  blockingReasons: string[];
  observationIds: string[];
  mappingId: string;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_OBSERVATION_KINDS: ReadonlySet<string> = new Set([
  "command_metadata",
  "file_metadata",
  "diff_metadata",
  "handoff_metadata",
  "decision_metadata"
]);
const VALID_MAPPING_TARGETS: ReadonlySet<string> = new Set([
  "HostFeedbackStepSubmission",
  "EvidenceHandoffBundle",
  "ReplayInput"
]);

const SCAFFOLD_GATES = {
  readinessReady: "readiness_ready",
  invocationReady: "invocation_ready",
  replayReady: "replay_ready",
  scaffoldModeControlledMetadataOnly: "scaffold_mode_controlled_metadata_only",
  observationBatchCompact: "observation_batch_compact",
  scaffoldMappingCompact: "scaffold_mapping_compact",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;

function requireVersion(version: unknown): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION) {
    throw new Error(`scaffoldVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION}`);
  }
}

function requireIsoTimestamp(value: unknown, name: string): void {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function isCompactId(value: unknown): value is string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value);
}

function isCompactText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 2_000;
}

function invocationReady(input: ProjectDevelopmentHostAdapterInvocationInput): boolean {
  try {
    return validateProjectDevelopmentHostAdapterInvocation(input).status === "invocation_ready";
  } catch {
    return false;
  }
}

function replayReady(input: ProjectDevelopmentActiveIntegrationReplayInput): boolean {
  try {
    return runProjectDevelopmentActiveIntegrationReplayHarness(input).status === "replay_ready";
  } catch {
    return false;
  }
}

function readinessReady(result: ControlledScaffoldReadinessResult): boolean {
  return result.readinessVersion === "0.59"
    && result.status === "ready_for_controlled_scaffold_design"
    && result.openReadinessIssueIds.length === 0
    && result.blockingReasons.length === 0
    && result.deferredReasons.length === 0
    && result.noRuntimeProofBehavior === true;
}

function observationPresentMatchesStatus(observation: ControlledScaffoldObservation): boolean {
  return (observation.present && observation.status === "present") || (!observation.present && observation.status === "missing");
}

function observationCompact(observation: ControlledScaffoldObservation): boolean {
  return isCompactId(observation.observationId)
    && VALID_OBSERVATION_KINDS.has(observation.kind)
    && VALID_AUTHORITIES.has(observation.authority)
    && typeof observation.present === "boolean"
    && (observation.status === "present" || observation.status === "missing")
    && observationPresentMatchesStatus(observation)
    && isCompactText(observation.compactSummary)
    && isCompactText(observation.pointer)
    && observation.rawContentAllowed === false
    && ISO_TIMESTAMP_WITH_TZ.test(observation.createdAt)
    && observation.noRuntimeProofBehavior === true;
}

function observationBatchCompact(input: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  const batch = input.observationBatch;
  const invocation = input.invocationInput.invocation;
  if (
    !isCompactId(batch.batchId)
    || batch.invocationId !== invocation.invocationId
    || batch.sessionId !== invocation.sessionId
    || batch.runId !== invocation.runId
    || batch.loopId !== invocation.loopId
    || batch.rawContentAllowed !== false
    || !ISO_TIMESTAMP_WITH_TZ.test(batch.createdAt)
    || batch.noRuntimeProofBehavior !== true
    || !Array.isArray(batch.observations)
    || batch.observations.length === 0
  ) {
    return false;
  }
  const ids = new Set<string>();
  for (const observation of batch.observations) {
    if (!observationCompact(observation) || ids.has(observation.observationId)) return false;
    ids.add(observation.observationId);
  }
  return true;
}

function scaffoldMappingCompact(input: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  const mapping = input.scaffoldMapping;
  if (
    !isCompactId(mapping.mappingId)
    || mapping.batchId !== input.observationBatch.batchId
    || !VALID_MAPPING_TARGETS.has(mapping.target)
    || !Array.isArray(mapping.observationIds)
    || mapping.observationIds.length === 0
    || !isCompactText(mapping.outputSummary)
    || mapping.rawContentAllowed !== false
    || mapping.noRuntimeProofBehavior !== true
  ) {
    return false;
  }
  const observationIds = new Set(input.observationBatch.observations.map((observation) => observation.observationId));
  return mapping.observationIds.every((observationId) => observationIds.has(observationId));
}

function noRuntimeProofBehavior(input: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  return input.noRuntimeProofBehavior === true
    && input.readinessResult.noRuntimeProofBehavior === true
    && input.invocationInput.noRuntimeProofBehavior === true
    && input.replayInput.noRuntimeProofBehavior === true
    && input.observationBatch.noRuntimeProofBehavior === true
    && input.observationBatch.observations.every((observation) => observation.noRuntimeProofBehavior === true)
    && input.scaffoldMapping.noRuntimeProofBehavior === true;
}

function addGate(passed: boolean, gateId: string, scaffoldGateIds: string[], openScaffoldIssueIds: string[], blockingReasons: string[]): void {
  if (passed) {
    scaffoldGateIds.push(gateId);
    return;
  }
  openScaffoldIssueIds.push(gateId);
  blockingReasons.push(gateId);
}

export function runProjectDevelopmentControlledActiveIntegrationScaffold(
  input: ProjectDevelopmentControlledActiveIntegrationScaffoldInput
): ProjectDevelopmentControlledActiveIntegrationScaffoldResult {
  requireVersion(input.scaffoldVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const scaffoldGateIds: string[] = [];
  const openScaffoldIssueIds: string[] = [];
  const blockingReasons: string[] = [];

  addGate(readinessReady(input.readinessResult), SCAFFOLD_GATES.readinessReady, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);
  addGate(invocationReady(input.invocationInput), SCAFFOLD_GATES.invocationReady, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);
  addGate(replayReady(input.replayInput), SCAFFOLD_GATES.replayReady, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);
  addGate(
    input.scaffoldMode === "controlled_metadata_only",
    SCAFFOLD_GATES.scaffoldModeControlledMetadataOnly,
    scaffoldGateIds,
    openScaffoldIssueIds,
    blockingReasons
  );
  addGate(observationBatchCompact(input), SCAFFOLD_GATES.observationBatchCompact, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);
  addGate(scaffoldMappingCompact(input), SCAFFOLD_GATES.scaffoldMappingCompact, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);
  addGate(noRuntimeProofBehavior(input), SCAFFOLD_GATES.noRuntimeProofBehavior, scaffoldGateIds, openScaffoldIssueIds, blockingReasons);

  return {
    scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
    status: blockingReasons.length === 0 ? "scaffold_ready" : "blocked",
    acceptedReadinessVersion: "0.59",
    acceptedInvocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    scaffoldGateIds,
    openScaffoldIssueIds,
    blockingReasons,
    observationIds: input.observationBatch.observations.map((observation) => observation.observationId),
    mappingId: input.scaffoldMapping.mappingId,
    noRuntimeProofBehavior: true
  };
}
