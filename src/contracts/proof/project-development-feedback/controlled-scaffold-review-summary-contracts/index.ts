import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult,
  type ControlledScaffoldRuntimeRunStatus
} from "../controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
  type ControlledScaffoldDryRunPacketResult,
  type ControlledScaffoldDryRunPacketStatus
} from "../controlled-scaffold-dry-run-packet-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeActionKind,
  type ControlledScaffoldResumeResult,
  type ControlledScaffoldResumeStatus
} from "../controlled-scaffold-resume-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION = "0.65" as const;

export type ControlledScaffoldReviewSummaryStatus = "review_summary_ready" | "blocked";

export type ControlledScaffoldReviewHostAction =
  | "no_action_needed"
  | "show_resume_instructions"
  | "show_resume_blockers"
  | "inspect_packet_blockers";

export type ControlledScaffoldReviewSummaryInput = {
  summaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION;
  runtimeRunResult: ControlledScaffoldRuntimeRunResult;
  resumeResult: ControlledScaffoldResumeResult;
  dryRunPacketResult: ControlledScaffoldDryRunPacketResult;
  summaryId: string;
  createdAt: string;
  noRuntimeProofBehavior: boolean;
};

export type ControlledScaffoldReviewSummaryResult = {
  summaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION;
  status: ControlledScaffoldReviewSummaryStatus;
  summaryId: string;
  acceptedRuntimeRunVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION;
  acceptedResumeVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION;
  acceptedDryRunPacketVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION;
  runtimeStatus: ControlledScaffoldRuntimeRunStatus;
  resumeStatus: ControlledScaffoldResumeStatus;
  dryRunPacketStatus: ControlledScaffoldDryRunPacketStatus;
  hostAction: ControlledScaffoldReviewHostAction;
  summaryGateIds: string[];
  openSummaryIssueIds: string[];
  blockingReasons: string[];
  packetIssueIds: string[];
  resumeInstructionIds: ControlledScaffoldResumeActionKind[];
  compactSummary: string;
  rawContentAllowed: false;
  noRuntimeProofBehavior: true;
};
