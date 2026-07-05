import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult,
  type ControlledScaffoldRuntimeRunStatus
} from "../controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeActionKind,
  type ControlledScaffoldResumeResult,
  type ControlledScaffoldResumeStatus
} from "../controlled-scaffold-resume-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION = "0.64" as const;

export type ControlledScaffoldDryRunPacketStatus = "dry_run_ready" | "blocked";

export type ControlledScaffoldDryRunPacketInput = {
  packetVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION;
  runtimeRunResult: ControlledScaffoldRuntimeRunResult;
  resumeResult: ControlledScaffoldResumeResult;
  packetId: string;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldDryRunPacketResult = {
  packetVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION;
  status: ControlledScaffoldDryRunPacketStatus;
  packetId: string;
  acceptedRuntimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  acceptedResumeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION;
  runtimeStatus: ControlledScaffoldRuntimeRunStatus;
  resumeStatus: ControlledScaffoldResumeStatus;
  packetGateIds: string[];
  openPacketIssueIds: string[];
  blockingReasons: string[];
  resumeInstructionIds: ControlledScaffoldResumeActionKind[];
  dryRunSummary: string;
  noRuntimeProofBehavior: true;
};
