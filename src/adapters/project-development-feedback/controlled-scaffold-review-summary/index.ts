import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult,
  type ControlledScaffoldRuntimeRunStatus
} from "../../../contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
  type ControlledScaffoldDryRunPacketResult,
  type ControlledScaffoldDryRunPacketStatus
} from "../controlled-scaffold-dry-run-packet/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeActionKind,
  type ControlledScaffoldResumeResult,
  type ControlledScaffoldResumeStatus
} from "../../../policy/project-development-feedback/controlled-scaffold-resume.js";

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

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const SUMMARY_GATES = {
  summaryVersion: "summary_version",
  summaryIdCompact: "summary_id_compact",
  runtimeRunResultAccepted: "runtime_run_result_accepted",
  resumeResultAccepted: "resume_result_accepted",
  dryRunPacketResultAccepted: "dry_run_packet_result_accepted",
  runtimeStatusMatch: "runtime_status_match",
  resumeStatusMatch: "resume_status_match",
  reviewStatusPairAllowed: "review_status_pair_allowed",
  packetBlockerAvailable: "packet_blocker_available",
  resumeInstructionAvailable: "resume_instruction_available",
  resumeInstructionIdsMatch: "resume_instruction_ids_match",
  resumeInstructionRawContentExcluded: "resume_instruction_raw_content_excluded",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;

function requireVersion(value: unknown): void {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION) {
    throw new Error(`summaryVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION}`);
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
  summaryGateIds: string[],
  openSummaryIssueIds: string[],
  blockingReasons: string[]
): void {
  summaryGateIds.push(gateId);
  if (!condition) {
    openSummaryIssueIds.push(gateId);
    blockingReasons.push(gateId);
  }
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function isCompactId(value: unknown): value is string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value);
}

function packetIssueIds(packet: ControlledScaffoldDryRunPacketResult): string[] {
  return unique([...packet.openPacketIssueIds, ...packet.blockingReasons]);
}

function reviewStatusPairAllowed(input: ControlledScaffoldReviewSummaryInput): boolean {
  if (input.dryRunPacketResult.status === "blocked") {
    return true;
  }
  return (input.runtimeRunResult.status === "runtime_scaffold_ready" && input.resumeResult.status === "no_resume_needed")
    || (input.runtimeRunResult.status === "blocked" && input.resumeResult.status === "resume_ready")
    || (input.runtimeRunResult.status === "blocked" && input.resumeResult.status === "blocked");
}

function hostActionFor(input: ControlledScaffoldReviewSummaryInput): ControlledScaffoldReviewHostAction {
  if (input.dryRunPacketResult.status === "blocked") {
    return "inspect_packet_blockers";
  }
  if (input.runtimeRunResult.status === "runtime_scaffold_ready" && input.resumeResult.status === "no_resume_needed") {
    return "no_action_needed";
  }
  if (input.runtimeRunResult.status === "blocked" && input.resumeResult.status === "resume_ready") {
    return "show_resume_instructions";
  }
  return "show_resume_blockers";
}

function compactSummaryFor(hostAction: ControlledScaffoldReviewHostAction): string {
  switch (hostAction) {
    case "no_action_needed":
      return "controlled scaffold review no action needed";
    case "show_resume_instructions":
      return "controlled scaffold review resume instructions available";
    case "show_resume_blockers":
      return "controlled scaffold review resume blockers available";
    case "inspect_packet_blockers":
      return "controlled scaffold review packet blockers available";
  }
}

function resumeInstructionIdsMatch(input: ControlledScaffoldReviewSummaryInput): boolean {
  return JSON.stringify(input.resumeResult.resumeInstructionIds) === JSON.stringify(input.dryRunPacketResult.resumeInstructionIds);
}

function resumeInstructionAvailable(input: ControlledScaffoldReviewSummaryInput): boolean {
  if (input.resumeResult.status !== "resume_ready") {
    return true;
  }
  return input.resumeResult.resumeInstructionIds.length > 0 && input.resumeResult.instructions.length > 0;
}

function resumeInstructionsSafe(result: ControlledScaffoldResumeResult): boolean {
  return result.instructions.every((instruction) => instruction.rawContentAllowed === false);
}

function noRuntimeProofBehavior(input: ControlledScaffoldReviewSummaryInput): boolean {
  const scaffoldInput = input.runtimeRunResult.intakeResult.scaffoldInput;
  return input.noRuntimeProofBehavior === true
    && input.runtimeRunResult.noRuntimeProofBehavior === true
    && input.runtimeRunResult.intakeResult.noRuntimeProofBehavior === true
    && scaffoldInput.noRuntimeProofBehavior === true
    && scaffoldInput.observationBatch.noRuntimeProofBehavior === true
    && scaffoldInput.scaffoldMapping.noRuntimeProofBehavior === true
    && input.runtimeRunResult.scaffoldResult.noRuntimeProofBehavior === true
    && input.resumeResult.noRuntimeProofBehavior === true
    && input.resumeResult.instructions.every((instruction) => instruction.noRuntimeProofBehavior === true)
    && input.dryRunPacketResult.noRuntimeProofBehavior === true;
}

export function buildControlledScaffoldReviewSummary(
  input: ControlledScaffoldReviewSummaryInput
): ControlledScaffoldReviewSummaryResult {
  requireVersion(input.summaryVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const summaryGateIds: string[] = [];
  const openSummaryIssueIds: string[] = [];
  const blockingReasons: string[] = [];
  const issues = packetIssueIds(input.dryRunPacketResult);

  addGate(true, SUMMARY_GATES.summaryVersion, summaryGateIds, openSummaryIssueIds, blockingReasons);
  addGate(isCompactId(input.summaryId), SUMMARY_GATES.summaryIdCompact, summaryGateIds, openSummaryIssueIds, blockingReasons);
  addGate(
    input.runtimeRunResult.runtimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    SUMMARY_GATES.runtimeRunResultAccepted,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    input.resumeResult.resumeVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION
      && input.resumeResult.acceptedRuntimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    SUMMARY_GATES.resumeResultAccepted,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    input.dryRunPacketResult.packetVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION
      && input.dryRunPacketResult.acceptedRuntimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION
      && input.dryRunPacketResult.acceptedResumeVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    SUMMARY_GATES.dryRunPacketResultAccepted,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    input.dryRunPacketResult.runtimeStatus === input.runtimeRunResult.status,
    SUMMARY_GATES.runtimeStatusMatch,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    input.dryRunPacketResult.resumeStatus === input.resumeResult.status,
    SUMMARY_GATES.resumeStatusMatch,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    reviewStatusPairAllowed(input),
    SUMMARY_GATES.reviewStatusPairAllowed,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    input.dryRunPacketResult.status !== "blocked" || issues.length > 0,
    SUMMARY_GATES.packetBlockerAvailable,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionAvailable(input),
    SUMMARY_GATES.resumeInstructionAvailable,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionIdsMatch(input),
    SUMMARY_GATES.resumeInstructionIdsMatch,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionsSafe(input.resumeResult),
    SUMMARY_GATES.resumeInstructionRawContentExcluded,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );
  addGate(
    noRuntimeProofBehavior(input),
    SUMMARY_GATES.noRuntimeProofBehavior,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons
  );

  const hostAction = hostActionFor(input);
  const status = blockingReasons.length === 0 ? "review_summary_ready" : "blocked";

  return {
    summaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
    status,
    summaryId: input.summaryId,
    acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    acceptedResumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    acceptedDryRunPacketVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
    runtimeStatus: input.runtimeRunResult.status,
    resumeStatus: input.resumeResult.status,
    dryRunPacketStatus: input.dryRunPacketResult.status,
    hostAction,
    summaryGateIds,
    openSummaryIssueIds,
    blockingReasons,
    packetIssueIds: issues,
    resumeInstructionIds: [...input.resumeResult.resumeInstructionIds],
    compactSummary: compactSummaryFor(hostAction),
    rawContentAllowed: false,
    noRuntimeProofBehavior: true
  };
}
