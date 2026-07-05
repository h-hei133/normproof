import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  runProjectDevelopmentActiveIntegrationReplayHarness,
  type ProjectDevelopmentActiveIntegrationReplayInput
} from "../../../contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  runProjectDevelopmentControlledActiveIntegrationScaffold,
  type ControlledScaffoldMapping,
  type ControlledScaffoldMode,
  type ControlledScaffoldObservationBatch,
  type ProjectDevelopmentControlledActiveIntegrationScaffoldInput
} from "../../../contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  validateProjectDevelopmentHostAdapterInvocation,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../../../contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION = "0.61";

export type ControlledScaffoldIntakeStatus = "intake_ready" | "blocked";

export type ControlledScaffoldHostEnvelope = {
  envelopeId: string;
  readinessResult: ProjectDevelopmentControlledActiveIntegrationScaffoldInput["readinessResult"];
  invocationInput: ProjectDevelopmentHostAdapterInvocationInput;
  replayInput: ProjectDevelopmentActiveIntegrationReplayInput;
  scaffoldMode: ControlledScaffoldMode;
  observationBatch: ControlledScaffoldObservationBatch;
  scaffoldMapping: ControlledScaffoldMapping;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldIntakeInput = {
  intakeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION;
  hostEnvelope: ControlledScaffoldHostEnvelope;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldIntakeResult = {
  intakeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION;
  status: ControlledScaffoldIntakeStatus;
  envelopeId: string;
  scaffoldInput: ProjectDevelopmentControlledActiveIntegrationScaffoldInput;
  intakeGateIds: string[];
  openIntakeIssueIds: string[];
  blockingReasons: string[];
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const INTAKE_GATES = {
  hostEnvelopeCompact: "host_envelope_compact",
  readinessReady: "readiness_ready",
  invocationReady: "invocation_ready",
  replayReady: "replay_ready",
  scaffoldModeControlledMetadataOnly: "scaffold_mode_controlled_metadata_only",
  observationBatchCompact: "observation_batch_compact",
  scaffoldMappingCompact: "scaffold_mapping_compact",
  scaffoldReady: "scaffold_ready",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;

function requireVersion(version: unknown): void {
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION) {
    throw new Error(`intakeVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION}`);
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

function hostEnvelopeCompact(envelope: ControlledScaffoldHostEnvelope): boolean {
  return isCompactId(envelope.envelopeId)
    && ISO_TIMESTAMP_WITH_TZ.test(envelope.createdAt)
    && envelope.noRuntimeProofBehavior === true;
}

function readinessReady(result: ProjectDevelopmentControlledActiveIntegrationScaffoldInput["readinessResult"]): boolean {
  return result.readinessVersion === "0.59"
    && result.acceptedReplayVersion === PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION
    && result.status === "ready_for_controlled_scaffold_design"
    && result.openReadinessIssueIds.length === 0
    && result.blockingReasons.length === 0
    && result.deferredReasons.length === 0
    && result.noRuntimeProofBehavior === true;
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

function observationBatchCompact(scaffoldInput: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  const result = runProjectDevelopmentControlledActiveIntegrationScaffold(scaffoldInput);
  return result.scaffoldGateIds.includes(INTAKE_GATES.observationBatchCompact);
}

function scaffoldMappingCompact(scaffoldInput: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  const result = runProjectDevelopmentControlledActiveIntegrationScaffold(scaffoldInput);
  return result.scaffoldGateIds.includes(INTAKE_GATES.scaffoldMappingCompact);
}

function scaffoldReady(scaffoldInput: ProjectDevelopmentControlledActiveIntegrationScaffoldInput): boolean {
  return runProjectDevelopmentControlledActiveIntegrationScaffold(scaffoldInput).status === "scaffold_ready";
}

function noRuntimeProofBehavior(input: ControlledScaffoldIntakeInput): boolean {
  return input.noRuntimeProofBehavior === true
    && input.hostEnvelope.noRuntimeProofBehavior === true
    && input.hostEnvelope.readinessResult.noRuntimeProofBehavior === true
    && input.hostEnvelope.invocationInput.noRuntimeProofBehavior === true
    && input.hostEnvelope.replayInput.noRuntimeProofBehavior === true
    && input.hostEnvelope.observationBatch.noRuntimeProofBehavior === true
    && input.hostEnvelope.observationBatch.observations.every((observation) => observation.noRuntimeProofBehavior === true)
    && input.hostEnvelope.scaffoldMapping.noRuntimeProofBehavior === true;
}

function buildScaffoldInput(input: ControlledScaffoldIntakeInput): ProjectDevelopmentControlledActiveIntegrationScaffoldInput {
  return {
    scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
    readinessResult: input.hostEnvelope.readinessResult,
    invocationInput: input.hostEnvelope.invocationInput,
    replayInput: input.hostEnvelope.replayInput,
    scaffoldMode: input.hostEnvelope.scaffoldMode,
    observationBatch: input.hostEnvelope.observationBatch,
    scaffoldMapping: input.hostEnvelope.scaffoldMapping,
    createdAt: input.createdAt,
    noRuntimeProofBehavior: input.noRuntimeProofBehavior
  };
}

function addGate(passed: boolean, gateId: string, intakeGateIds: string[], openIntakeIssueIds: string[], blockingReasons: string[]): void {
  if (passed) {
    intakeGateIds.push(gateId);
    return;
  }
  openIntakeIssueIds.push(gateId);
  blockingReasons.push(gateId);
}

export function buildControlledScaffoldInputFromAdapterIntake(input: ControlledScaffoldIntakeInput): ControlledScaffoldIntakeResult {
  requireVersion(input.intakeVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const scaffoldInput = buildScaffoldInput(input);
  const intakeGateIds: string[] = [];
  const openIntakeIssueIds: string[] = [];
  const blockingReasons: string[] = [];

  addGate(hostEnvelopeCompact(input.hostEnvelope), INTAKE_GATES.hostEnvelopeCompact, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(readinessReady(input.hostEnvelope.readinessResult), INTAKE_GATES.readinessReady, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(invocationReady(input.hostEnvelope.invocationInput), INTAKE_GATES.invocationReady, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(replayReady(input.hostEnvelope.replayInput), INTAKE_GATES.replayReady, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(
    input.hostEnvelope.scaffoldMode === "controlled_metadata_only",
    INTAKE_GATES.scaffoldModeControlledMetadataOnly,
    intakeGateIds,
    openIntakeIssueIds,
    blockingReasons
  );
  addGate(observationBatchCompact(scaffoldInput), INTAKE_GATES.observationBatchCompact, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(scaffoldMappingCompact(scaffoldInput), INTAKE_GATES.scaffoldMappingCompact, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(scaffoldReady(scaffoldInput), INTAKE_GATES.scaffoldReady, intakeGateIds, openIntakeIssueIds, blockingReasons);
  addGate(noRuntimeProofBehavior(input), INTAKE_GATES.noRuntimeProofBehavior, intakeGateIds, openIntakeIssueIds, blockingReasons);

  return {
    intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    status: blockingReasons.length === 0 ? "intake_ready" : "blocked",
    envelopeId: input.hostEnvelope.envelopeId,
    scaffoldInput,
    intakeGateIds,
    openIntakeIssueIds,
    blockingReasons,
    noRuntimeProofBehavior: true
  };
}
