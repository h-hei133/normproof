import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../../contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION = "0.63" as const;

const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const RESUME_GATES = {
  resumeVersion: "resume_version",
  resumeCreatedAt: "resume_created_at",
  resumeNoRuntimeProofBehavior: "resume_no_runtime_proof_behavior",
  runtimeRunResultAccepted: "runtime_run_result_accepted",
  resumeInstructionAvailable: "resume_instruction_available"
} as const;

const ACTION_ORDER: ControlledScaffoldResumeActionKind[] = [
  "repair_runtime_envelope",
  "repair_no_runtime_proof_behavior",
  "repair_host_envelope",
  "repair_readiness_result",
  "repair_invocation_input",
  "repair_replay_input",
  "repair_observation_batch",
  "repair_scaffold_mapping",
  "repair_scaffold_input"
];

const GATE_ACTIONS: Record<string, ControlledScaffoldResumeActionKind> = {
  runtime_run_version: "repair_runtime_envelope",
  runtime_created_at: "repair_runtime_envelope",
  runtime_no_runtime_proof_behavior: "repair_no_runtime_proof_behavior",
  intake_no_runtime_proof_behavior: "repair_no_runtime_proof_behavior",
  scaffold_no_runtime_proof_behavior: "repair_no_runtime_proof_behavior",
  no_runtime_proof_behavior: "repair_no_runtime_proof_behavior",
  intake_ready: "repair_host_envelope",
  host_envelope_compact: "repair_host_envelope",
  readiness_ready: "repair_readiness_result",
  invocation_ready: "repair_invocation_input",
  replay_ready: "repair_replay_input",
  observation_batch_compact: "repair_observation_batch",
  scaffold_mapping_compact: "repair_scaffold_mapping",
  scaffold_ready: "repair_scaffold_input",
  intake_scaffold_input_present: "repair_scaffold_input",
  scaffold_mode_controlled_metadata_only: "repair_scaffold_input"
};

export type ControlledScaffoldResumeStatus = "no_resume_needed" | "resume_ready" | "blocked";

export type ControlledScaffoldResumeActionKind =
  | "repair_runtime_envelope"
  | "repair_no_runtime_proof_behavior"
  | "repair_host_envelope"
  | "repair_readiness_result"
  | "repair_invocation_input"
  | "repair_replay_input"
  | "repair_observation_batch"
  | "repair_scaffold_mapping"
  | "repair_scaffold_input";

export type ControlledScaffoldResumeInstruction = {
  instructionId: ControlledScaffoldResumeActionKind;
  actionKind: ControlledScaffoldResumeActionKind;
  sourceGateIds: string[];
  compactSummary: string;
  retryAllowed: true;
  rawContentAllowed: false;
  noRuntimeProofBehavior: true;
};

export type ControlledScaffoldResumeInput = {
  resumeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION;
  runtimeRunResult: ControlledScaffoldRuntimeRunResult;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldResumeResult = {
  resumeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION;
  status: ControlledScaffoldResumeStatus;
  acceptedRuntimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  resumeInstructionIds: ControlledScaffoldResumeActionKind[];
  instructions: ControlledScaffoldResumeInstruction[];
  resumeGateIds: string[];
  openResumeIssueIds: string[];
  blockingReasons: string[];
  sourceRuntimeGateIds: string[];
  sourceIntakeGateIds: string[];
  sourceScaffoldGateIds: string[];
  noRuntimeProofBehavior: true;
};

function requireVersion(value: unknown): void {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION) {
    throw new Error(`resumeVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION}`);
  }
}

function requireIsoTimestamp(value: unknown, name: string): void {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be ISO timestamp with timezone marker`);
  }
}

function addGate(
  condition: boolean,
  gateId: string,
  resumeGateIds: string[],
  openResumeIssueIds: string[],
  blockingReasons: string[]
): void {
  resumeGateIds.push(gateId);
  if (!condition) {
    openResumeIssueIds.push(gateId);
    blockingReasons.push(gateId);
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function collectRuntimeGateIds(result: ControlledScaffoldRuntimeRunResult): string[] {
  return unique([
    ...result.openRuntimeIssueIds,
    ...result.blockingReasons
  ]);
}

function collectIntakeGateIds(result: ControlledScaffoldRuntimeRunResult): string[] {
  return unique([
    ...result.intakeResult.openIntakeIssueIds,
    ...result.intakeResult.blockingReasons
  ]);
}

function collectScaffoldGateIds(result: ControlledScaffoldRuntimeRunResult): string[] {
  return unique([
    ...result.scaffoldResult.openScaffoldIssueIds,
    ...result.scaffoldResult.blockingReasons
  ]);
}

function actionForGate(gateId: string): ControlledScaffoldResumeActionKind {
  return GATE_ACTIONS[gateId] ?? "repair_scaffold_input";
}

function compactSummaryFor(actionKind: ControlledScaffoldResumeActionKind): string {
  switch (actionKind) {
    case "repair_runtime_envelope":
      return "repair runtime envelope metadata";
    case "repair_no_runtime_proof_behavior":
      return "repair no runtime proof behavior metadata";
    case "repair_host_envelope":
      return "repair compact host envelope metadata";
    case "repair_readiness_result":
      return "repair readiness result metadata";
    case "repair_invocation_input":
      return "repair invocation input metadata";
    case "repair_replay_input":
      return "repair replay input metadata";
    case "repair_observation_batch":
      return "repair compact observation batch metadata";
    case "repair_scaffold_mapping":
      return "repair compact scaffold mapping metadata";
    case "repair_scaffold_input":
      return "repair controlled scaffold input metadata";
  }
}

function buildInstructions(sourceGateIds: string[]): ControlledScaffoldResumeInstruction[] {
  const byAction = new Map<ControlledScaffoldResumeActionKind, string[]>();
  for (const gateId of sourceGateIds) {
    const actionKind = actionForGate(gateId);
    byAction.set(actionKind, [...(byAction.get(actionKind) ?? []), gateId]);
  }

  return ACTION_ORDER.flatMap((actionKind) => {
    const mappedGateIds = byAction.get(actionKind);
    if (!mappedGateIds) return [];
    return [{
      instructionId: actionKind,
      actionKind,
      sourceGateIds: unique(mappedGateIds),
      compactSummary: compactSummaryFor(actionKind),
      retryAllowed: true,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    }];
  });
}

export function buildControlledScaffoldHostResume(input: ControlledScaffoldResumeInput): ControlledScaffoldResumeResult {
  requireVersion(input.resumeVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const resumeGateIds: string[] = [];
  const openResumeIssueIds: string[] = [];
  const blockingReasons: string[] = [];

  addGate(true, RESUME_GATES.resumeVersion, resumeGateIds, openResumeIssueIds, blockingReasons);
  addGate(true, RESUME_GATES.resumeCreatedAt, resumeGateIds, openResumeIssueIds, blockingReasons);
  addGate(input.noRuntimeProofBehavior === true, RESUME_GATES.resumeNoRuntimeProofBehavior, resumeGateIds, openResumeIssueIds, blockingReasons);
  addGate(
    input.runtimeRunResult.runtimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    RESUME_GATES.runtimeRunResultAccepted,
    resumeGateIds,
    openResumeIssueIds,
    blockingReasons
  );

  if (blockingReasons.length > 0) {
    return {
      resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      status: "blocked",
      acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      resumeInstructionIds: [],
      instructions: [],
      resumeGateIds,
      openResumeIssueIds,
      blockingReasons,
      sourceRuntimeGateIds: [],
      sourceIntakeGateIds: [],
      sourceScaffoldGateIds: [],
      noRuntimeProofBehavior: true
    };
  }

  const sourceRuntimeGateIds = collectRuntimeGateIds(input.runtimeRunResult);
  const sourceIntakeGateIds = collectIntakeGateIds(input.runtimeRunResult);
  const sourceScaffoldGateIds = collectScaffoldGateIds(input.runtimeRunResult);
  const sourceGateIds = unique([...sourceRuntimeGateIds, ...sourceIntakeGateIds, ...sourceScaffoldGateIds]);
  const instructions = input.runtimeRunResult.status === "blocked" ? buildInstructions(sourceGateIds) : [];
  const resumeInstructionIds = instructions.map((instruction) => instruction.instructionId);

  if (input.runtimeRunResult.status === "blocked" && instructions.length === 0) {
    addGate(false, RESUME_GATES.resumeInstructionAvailable, resumeGateIds, openResumeIssueIds, blockingReasons);
    return {
      resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      status: "blocked",
      acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      resumeInstructionIds: [],
      instructions: [],
      resumeGateIds,
      openResumeIssueIds,
      blockingReasons,
      sourceRuntimeGateIds,
      sourceIntakeGateIds,
      sourceScaffoldGateIds,
      noRuntimeProofBehavior: true
    };
  }

  return {
    resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    status: input.runtimeRunResult.status === "runtime_scaffold_ready" ? "no_resume_needed" : "resume_ready",
    acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    resumeInstructionIds,
    instructions,
    resumeGateIds,
    openResumeIssueIds,
    blockingReasons,
    sourceRuntimeGateIds,
    sourceIntakeGateIds,
    sourceScaffoldGateIds,
    noRuntimeProofBehavior: true
  };
}
