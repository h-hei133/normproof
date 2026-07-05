import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult,
  type ControlledScaffoldRuntimeRunStatus
} from "../../../contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeActionKind,
  type ControlledScaffoldResumeResult,
  type ControlledScaffoldResumeStatus
} from "../../../policy/project-development-feedback/controlled-scaffold-resume.js";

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

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const PACKET_GATES = {
  packetVersion: "packet_version",
  packetIdCompact: "packet_id_compact",
  runtimeRunResultAccepted: "runtime_run_result_accepted",
  resumeResultAccepted: "resume_result_accepted",
  dryRunStatusPairAllowed: "dry_run_status_pair_allowed",
  resumeInstructionAvailable: "resume_instruction_available",
  resumeInstructionIdsMatch: "resume_instruction_ids_match",
  resumeInstructionRawContentExcluded: "resume_instruction_raw_content_excluded",
  noRuntimeProofBehavior: "no_runtime_proof_behavior"
} as const;

function requireVersion(value: unknown): void {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION) {
    throw new Error(`packetVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION}`);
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
  packetGateIds: string[],
  openPacketIssueIds: string[],
  blockingReasons: string[]
): void {
  packetGateIds.push(gateId);
  if (!condition) {
    openPacketIssueIds.push(gateId);
    blockingReasons.push(gateId);
  }
}

function isCompactId(value: unknown): value is string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value);
}

function statusPairAllowed(
  runtimeStatus: ControlledScaffoldRuntimeRunStatus,
  resumeStatus: ControlledScaffoldResumeStatus
): boolean {
  return (runtimeStatus === "runtime_scaffold_ready" && resumeStatus === "no_resume_needed")
    || (runtimeStatus === "blocked" && resumeStatus === "resume_ready")
    || (runtimeStatus === "blocked" && resumeStatus === "blocked");
}

function resumeInstructionAvailable(input: ControlledScaffoldDryRunPacketInput): boolean {
  if (input.runtimeRunResult.status !== "blocked" || input.resumeResult.status !== "resume_ready") {
    return true;
  }
  return input.resumeResult.resumeInstructionIds.length > 0 && input.resumeResult.instructions.length > 0;
}

function resumeInstructionIdsMatch(result: ControlledScaffoldResumeResult): boolean {
  const instructionIds = result.instructions.map((instruction) => instruction.instructionId);
  return JSON.stringify(result.resumeInstructionIds) === JSON.stringify(instructionIds);
}

function resumeInstructionsSafe(result: ControlledScaffoldResumeResult): boolean {
  return result.instructions.every((instruction) => instruction.rawContentAllowed === false);
}

function noRuntimeProofBehavior(input: ControlledScaffoldDryRunPacketInput): boolean {
  const scaffoldInput = input.runtimeRunResult.intakeResult.scaffoldInput;
  return input.noRuntimeProofBehavior === true
    && input.runtimeRunResult.noRuntimeProofBehavior === true
    && input.runtimeRunResult.intakeResult.noRuntimeProofBehavior === true
    && scaffoldInput.noRuntimeProofBehavior === true
    && scaffoldInput.observationBatch.noRuntimeProofBehavior === true
    && scaffoldInput.scaffoldMapping.noRuntimeProofBehavior === true
    && input.runtimeRunResult.scaffoldResult.noRuntimeProofBehavior === true
    && input.resumeResult.noRuntimeProofBehavior === true
    && input.resumeResult.instructions.every((instruction) => instruction.noRuntimeProofBehavior === true);
}

export function buildControlledScaffoldDryRunPacket(
  input: ControlledScaffoldDryRunPacketInput
): ControlledScaffoldDryRunPacketResult {
  requireVersion(input.packetVersion);
  requireIsoTimestamp(input.createdAt, "createdAt");

  const packetGateIds: string[] = [];
  const openPacketIssueIds: string[] = [];
  const blockingReasons: string[] = [];

  addGate(true, PACKET_GATES.packetVersion, packetGateIds, openPacketIssueIds, blockingReasons);
  addGate(isCompactId(input.packetId), PACKET_GATES.packetIdCompact, packetGateIds, openPacketIssueIds, blockingReasons);
  addGate(
    input.runtimeRunResult.runtimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    PACKET_GATES.runtimeRunResultAccepted,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    input.resumeResult.resumeVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION
      && input.resumeResult.acceptedRuntimeRunVersion === PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    PACKET_GATES.resumeResultAccepted,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    statusPairAllowed(input.runtimeRunResult.status, input.resumeResult.status),
    PACKET_GATES.dryRunStatusPairAllowed,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionAvailable(input),
    PACKET_GATES.resumeInstructionAvailable,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionIdsMatch(input.resumeResult),
    PACKET_GATES.resumeInstructionIdsMatch,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    resumeInstructionsSafe(input.resumeResult),
    PACKET_GATES.resumeInstructionRawContentExcluded,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );
  addGate(
    noRuntimeProofBehavior(input),
    PACKET_GATES.noRuntimeProofBehavior,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons
  );

  const status = blockingReasons.length === 0 ? "dry_run_ready" : "blocked";

  return {
    packetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
    status,
    packetId: input.packetId,
    acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    acceptedResumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    runtimeStatus: input.runtimeRunResult.status,
    resumeStatus: input.resumeResult.status,
    packetGateIds,
    openPacketIssueIds,
    blockingReasons,
    resumeInstructionIds: [...input.resumeResult.resumeInstructionIds],
    dryRunSummary: status === "dry_run_ready"
      ? "controlled scaffold dry run packet ready"
      : "controlled scaffold dry run packet blocked",
    noRuntimeProofBehavior: true
  };
}
