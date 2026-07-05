export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION = "0.62" as const;

export type ControlledScaffoldRuntimeRunStatus = "runtime_scaffold_ready" | "blocked";

export type ControlledScaffoldRuntimeRunSourceIntakeResult = {
  intakeVersion: "0.61";
  status: "intake_ready" | "blocked";
  envelopeId: string;
  scaffoldInput: {
    scaffoldVersion: "0.60";
    readinessResult: unknown;
    invocationInput: {
      invocation: {
        invocationId: string;
        sessionId: string;
        runId: string;
        loopId: string;
      };
    };
    replayInput: unknown;
    scaffoldMode: string;
    observationBatch: {
      batchId: string;
      invocationId?: string;
      sessionId?: string;
      runId?: string;
      loopId?: string;
      observations: Array<{ observationId: string }>;
      rawContentAllowed?: boolean;
      createdAt?: string;
      noRuntimeProofBehavior?: boolean;
    };
    scaffoldMapping: {
      mappingId: string;
      batchId?: string;
      target?: string;
      observationIds?: string[];
      outputSummary?: string;
      rawContentAllowed?: boolean;
      noRuntimeProofBehavior?: boolean;
    };
    createdAt?: string;
    noRuntimeProofBehavior?: boolean;
  };
  intakeGateIds: string[];
  openIntakeIssueIds: string[];
  blockingReasons: string[];
  noRuntimeProofBehavior: true;
};

export type ControlledScaffoldRuntimeRunSourceScaffoldResult = {
  scaffoldVersion: "0.60";
  status: "scaffold_ready" | "blocked";
  acceptedReadinessVersion?: string;
  acceptedInvocationVersion?: string;
  acceptedReplayVersion?: string;
  scaffoldGateIds: string[];
  openScaffoldIssueIds: string[];
  blockingReasons: string[];
  observationIds?: string[];
  mappingId?: string;
  noRuntimeProofBehavior: true;
};

export type ControlledScaffoldRuntimeRunResult = {
  runtimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  status: ControlledScaffoldRuntimeRunStatus;
  acceptedIntakeVersion: "0.61";
  acceptedScaffoldVersion: "0.60";
  intakeResult: ControlledScaffoldRuntimeRunSourceIntakeResult;
  scaffoldResult: ControlledScaffoldRuntimeRunSourceScaffoldResult;
  runtimeGateIds: string[];
  openRuntimeIssueIds: string[];
  blockingReasons: string[];
  noRuntimeProofBehavior: true;
};
