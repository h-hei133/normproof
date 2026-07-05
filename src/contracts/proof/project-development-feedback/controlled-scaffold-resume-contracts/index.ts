import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../controlled-scaffold-runtime-run-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION = "0.63" as const;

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
