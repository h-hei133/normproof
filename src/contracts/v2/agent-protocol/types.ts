import type { WorkspaceRevision } from "../common.js";
import type { CheckpointKind } from "../checkpoint/types.js";
import type {
  AGENT_PROTOCOL_VERSION,
  GATE_STATUSES,
  PACKET_TYPES,
  REPAIR_INSTRUCTION_KINDS,
  REPAIR_PACKET_STATUSES,
  REPAIR_RESULT_STATUSES
} from "./constants.js";

export type { CheckpointKind };

export type AgentPacketType = (typeof PACKET_TYPES)[number];
export type GateStatus = (typeof GATE_STATUSES)[number];
export type RepairPacketStatus = (typeof REPAIR_PACKET_STATUSES)[number];
export type RepairResultStatus = (typeof REPAIR_RESULT_STATUSES)[number];
export type RepairInstructionKind = (typeof REPAIR_INSTRUCTION_KINDS)[number];
export type AgentProtocolVersion = typeof AGENT_PROTOCOL_VERSION;

export type TaskBody = {
  goal: string;
  domain: string;
  allowedMutationPaths: string[];
  forbiddenMutationPaths: string[];
};

export type TaskPacket = {
  type: "normproof.task_packet";
  version: AgentProtocolVersion;
  runId: string;
  task: TaskBody;
  requiredEvidenceIds: string[];
  allowedVerificationCommands: string[];
  completionRule: string;
};

export type CheckpointPacket = {
  type: "normproof.checkpoint_packet";
  version: AgentProtocolVersion;
  runId: string;
  checkpointId: string;
  kind: CheckpointKind;
  workspaceRevision: WorkspaceRevision;
  evidencePointerIds: string[];
  createdAt: string;
};

export type ObservationPointer = {
  id: string;
  path: string;
  kind: string;
};

export type ObservationPacket = {
  type: "normproof.observation_packet";
  version: AgentProtocolVersion;
  runId: string;
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  observationPointers: ObservationPointer[];
};

export type VerificationResult = {
  type: "normproof.verification_result";
  version: AgentProtocolVersion;
  runId: string;
  checkpointId: string;
  commandId: string;
  commandText: string;
  exitCode: number;
  stdoutPointer: string;
  stderrPointer: string;
  truncated: boolean;
  durationMs: number;
};

export type GateResult = {
  type: "normproof.gate_result";
  version: AgentProtocolVersion;
  runId: string;
  checkpointId: string;
  status: GateStatus;
  openObligationIds: string[];
  missingEvidenceIds: string[];
};

export type RepairInstruction = {
  kind: RepairInstructionKind;
  target?: string;
};

export type RepairPacket = {
  type: "normproof.repair_packet";
  version: AgentProtocolVersion;
  runId: string;
  repairPacketId: string;
  targetCheckpointId: string;
  targetWorkspaceRevision: WorkspaceRevision;
  status: RepairPacketStatus;
  instructions: RepairInstruction[];
  requiredEvidenceIds: string[];
  constraints: string[];
  completionRule: string;
};

export type RepairResult = {
  type: "normproof.repair_result";
  version: AgentProtocolVersion;
  runId: string;
  repairPacketId: string;
  checkpointId: string;
  status: RepairResultStatus;
  completedInstructionKinds: RepairInstructionKind[];
};

export type CompletionClaim = {
  type: "normproof.completion_claim";
  version: AgentProtocolVersion;
  runId: string;
  claimId: string;
  summary: string;
  isProof: false;
  proofEvidence: false;
};

export type FinalProofSummary = {
  type: "normproof.final_proof_summary";
  version: AgentProtocolVersion;
  runId: string;
  checkpointId: string;
  verdictPath: "verdict.json";
  ledgerPath: "ledger.json";
  verdictStatus: string;
};
