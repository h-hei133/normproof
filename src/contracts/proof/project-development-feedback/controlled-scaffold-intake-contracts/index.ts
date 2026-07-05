import type {
  ProjectDevelopmentActiveIntegrationReplayInput
} from "../active-integration-replay-harness/index.js";
import type {
  ControlledScaffoldMapping,
  ControlledScaffoldMode,
  ControlledScaffoldObservationBatch,
  ProjectDevelopmentControlledActiveIntegrationScaffoldInput
} from "../controlled-active-integration-scaffold/index.js";
import type {
  ProjectDevelopmentHostAdapterInvocationInput
} from "../host-adapter-invocation-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION = "0.61" as const;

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
