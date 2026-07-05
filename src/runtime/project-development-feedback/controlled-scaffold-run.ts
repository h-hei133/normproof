import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  buildControlledScaffoldInputFromAdapterIntake,
  type ControlledScaffoldIntakeInput,
  type ControlledScaffoldIntakeResult
} from "../../adapters/project-development-feedback/controlled-scaffold-intake/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  runProjectDevelopmentControlledActiveIntegrationScaffold,
  type ProjectDevelopmentControlledActiveIntegrationScaffoldResult
} from "../../contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION = "0.62" as const;

const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const RUNTIME_GATES = {
  runtimeRunVersion: "runtime_run_version",
  runtimeCreatedAt: "runtime_created_at",
  runtimeNoRuntimeProofBehavior: "runtime_no_runtime_proof_behavior",
  intakeReady: "intake_ready",
  intakeScaffoldInputPresent: "intake_scaffold_input_present",
  intakeNoRuntimeProofBehavior: "intake_no_runtime_proof_behavior",
  scaffoldReady: "scaffold_ready",
  scaffoldNoRuntimeProofBehavior: "scaffold_no_runtime_proof_behavior"
} as const;

export type ControlledScaffoldRuntimeRunStatus = "runtime_scaffold_ready" | "blocked";

export type ControlledScaffoldRuntimeRunInput = {
  runtimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  intakeInput: ControlledScaffoldIntakeInput;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldRuntimeRunResult = {
  runtimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  status: ControlledScaffoldRuntimeRunStatus;
  acceptedIntakeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION;
  acceptedScaffoldVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION;
  intakeResult: ControlledScaffoldIntakeResult;
  scaffoldResult: ProjectDevelopmentControlledActiveIntegrationScaffoldResult;
  runtimeGateIds: string[];
  openRuntimeIssueIds: string[];
  blockingReasons: string[];
  noRuntimeProofBehavior: true;
};

function addGate(
  condition: boolean,
  gateId: string,
  runtimeGateIds: string[],
  openRuntimeIssueIds: string[],
  blockingReasons: string[]
): void {
  runtimeGateIds.push(gateId);
  if (!condition) {
    openRuntimeIssueIds.push(gateId);
    blockingReasons.push(gateId);
  }
}

export function runControlledScaffoldRuntimeRun(input: ControlledScaffoldRuntimeRunInput): ControlledScaffoldRuntimeRunResult {
  const runtimeGateIds: string[] = [];
  const openRuntimeIssueIds: string[] = [];
  const blockingReasons: string[] = [];

  addGate(
    input.runtimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    RUNTIME_GATES.runtimeRunVersion,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons
  );
  addGate(ISO_TIMESTAMP_WITH_TZ.test(input.createdAt), RUNTIME_GATES.runtimeCreatedAt, runtimeGateIds, openRuntimeIssueIds, blockingReasons);
  addGate(
    input.noRuntimeProofBehavior === true,
    RUNTIME_GATES.runtimeNoRuntimeProofBehavior,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons
  );
  const intakeResult = buildControlledScaffoldInputFromAdapterIntake(input.intakeInput);
  const scaffoldResult = runProjectDevelopmentControlledActiveIntegrationScaffold(intakeResult.scaffoldInput);

  addGate(intakeResult.status === "intake_ready", RUNTIME_GATES.intakeReady, runtimeGateIds, openRuntimeIssueIds, blockingReasons);
  addGate(
    intakeResult.scaffoldInput !== undefined,
    RUNTIME_GATES.intakeScaffoldInputPresent,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons
  );
  addGate(
    intakeResult.noRuntimeProofBehavior === true,
    RUNTIME_GATES.intakeNoRuntimeProofBehavior,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons
  );
  addGate(scaffoldResult.status === "scaffold_ready", RUNTIME_GATES.scaffoldReady, runtimeGateIds, openRuntimeIssueIds, blockingReasons);
  addGate(
    scaffoldResult.noRuntimeProofBehavior === true,
    RUNTIME_GATES.scaffoldNoRuntimeProofBehavior,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons
  );

  return {
    runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    status: blockingReasons.length === 0 ? "runtime_scaffold_ready" : "blocked",
    acceptedIntakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    acceptedScaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
    intakeResult,
    scaffoldResult,
    runtimeGateIds,
    openRuntimeIssueIds,
    blockingReasons,
    noRuntimeProofBehavior: true
  };
}
