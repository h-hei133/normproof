import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireInt,
  requireIsoTimestamp,
  requireNumber,
  requireObj,
  requireStr,
  requireStringArray,
  requireWorkspaceRevision,
  unique,
  type WorkspaceRevision
} from "../common.js";
import { CHECKPOINT_KINDS } from "../checkpoint/constants.js";
import {
  AGENT_PROTOCOL_VERSION,
  CHECKPOINT_PACKET_KEYS,
  COMPLETION_CLAIM_KEYS,
  FINAL_PROOF_SUMMARY_KEYS,
  GATE_RESULT_KEYS,
  GATE_STATUSES,
  LEDGER_ARTIFACT_PATH,
  OBSERVATION_PACKET_KEYS,
  OBSERVATION_POINTER_KEYS,
  REPAIR_INSTRUCTION_KEYS,
  REPAIR_INSTRUCTION_KINDS,
  REPAIR_PACKET_KEYS,
  REPAIR_PACKET_STATUSES,
  REPAIR_RESULT_KEYS,
  REPAIR_RESULT_STATUSES,
  TASK_BODY_KEYS,
  TASK_PACKET_KEYS,
  VERDICT_ARTIFACT_PATH,
  VERIFICATION_RESULT_KEYS
} from "./constants.js";
import type {
  CheckpointPacket,
  CompletionClaim,
  FinalProofSummary,
  GateResult,
  ObservationPacket,
  ObservationPointer,
  RepairInstruction,
  RepairPacket,
  RepairResult,
  TaskBody,
  TaskPacket,
  VerificationResult
} from "./types.js";

function requireVersion(value: unknown, label: string): typeof AGENT_PROTOCOL_VERSION {
  if (value !== AGENT_PROTOCOL_VERSION) {
    throw new Error(`${label} must be ${AGENT_PROTOCOL_VERSION}`);
  }
  return AGENT_PROTOCOL_VERSION;
}

function requireType<T extends string>(value: unknown, expected: T, label: string): T {
  if (value !== expected) {
    throw new Error(`${label} must be ${expected}`);
  }
  return expected;
}

function requireTaskBody(value: unknown, label: string): TaskBody {
  const obj = requireObj(value, label);
  rejectUnknown(obj, TASK_BODY_KEYS, label);
  return {
    goal: requireStr(obj.goal, `${label}.goal`),
    domain: requireCompactId(obj.domain, `${label}.domain`),
    allowedMutationPaths: unique(requireStringArray(obj.allowedMutationPaths, `${label}.allowedMutationPaths`), `${label}.allowedMutationPaths`),
    forbiddenMutationPaths: unique(
      requireStringArray(obj.forbiddenMutationPaths, `${label}.forbiddenMutationPaths`),
      `${label}.forbiddenMutationPaths`
    )
  };
}

function requireObservationPointer(value: unknown, label: string): ObservationPointer {
  const obj = requireObj(value, label);
  rejectUnknown(obj, OBSERVATION_POINTER_KEYS, label);
  return {
    id: requireCompactId(obj.id, `${label}.id`),
    path: requireStr(obj.path, `${label}.path`),
    kind: requireCompactId(obj.kind, `${label}.kind`)
  };
}

function requireRepairInstruction(value: unknown, label: string): RepairInstruction {
  const obj = requireObj(value, label);
  rejectUnknown(obj, REPAIR_INSTRUCTION_KEYS, label);
  const kind = requireEnum(obj.kind, REPAIR_INSTRUCTION_KINDS, `${label}.kind`);
  if (obj.target === undefined) {
    return { kind };
  }
  return {
    kind,
    target: requireStr(obj.target, `${label}.target`)
  };
}

export function validateTaskPacket(data: unknown): TaskPacket {
  rejectRawAndSecretCarriers(data, "TaskPacket");
  const obj = requireObj(data, "TaskPacket");
  rejectUnknown(obj, TASK_PACKET_KEYS, "TaskPacket");
  return {
    type: requireType(obj.type, "normproof.task_packet", "TaskPacket.type"),
    version: requireVersion(obj.version, "TaskPacket.version"),
    runId: requireCompactId(obj.runId, "TaskPacket.runId"),
    task: requireTaskBody(obj.task, "TaskPacket.task"),
    requiredEvidenceIds: unique(requireStringArray(obj.requiredEvidenceIds, "TaskPacket.requiredEvidenceIds"), "TaskPacket.requiredEvidenceIds"),
    allowedVerificationCommands: unique(
      requireStringArray(obj.allowedVerificationCommands, "TaskPacket.allowedVerificationCommands"),
      "TaskPacket.allowedVerificationCommands"
    ),
    completionRule: requireStr(obj.completionRule, "TaskPacket.completionRule")
  };
}

export function validateCheckpointPacket(data: unknown): CheckpointPacket {
  rejectRawAndSecretCarriers(data, "CheckpointPacket");
  const obj = requireObj(data, "CheckpointPacket");
  rejectUnknown(obj, CHECKPOINT_PACKET_KEYS, "CheckpointPacket");
  return {
    type: requireType(obj.type, "normproof.checkpoint_packet", "CheckpointPacket.type"),
    version: requireVersion(obj.version, "CheckpointPacket.version"),
    runId: requireCompactId(obj.runId, "CheckpointPacket.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "CheckpointPacket.checkpointId"),
    kind: requireEnum(obj.kind, CHECKPOINT_KINDS, "CheckpointPacket.kind"),
    workspaceRevision: requireWorkspaceRevision(obj.workspaceRevision, "CheckpointPacket.workspaceRevision"),
    evidencePointerIds: unique(
      requireStringArray(obj.evidencePointerIds, "CheckpointPacket.evidencePointerIds"),
      "CheckpointPacket.evidencePointerIds"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "CheckpointPacket.createdAt")
  };
}

export function validateObservationPacket(data: unknown): ObservationPacket {
  rejectRawAndSecretCarriers(data, "ObservationPacket");
  const obj = requireObj(data, "ObservationPacket");
  rejectUnknown(obj, OBSERVATION_PACKET_KEYS, "ObservationPacket");
  if (!Array.isArray(obj.observationPointers)) {
    throw new Error("ObservationPacket.observationPointers must be an array");
  }
  return {
    type: requireType(obj.type, "normproof.observation_packet", "ObservationPacket.type"),
    version: requireVersion(obj.version, "ObservationPacket.version"),
    runId: requireCompactId(obj.runId, "ObservationPacket.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "ObservationPacket.checkpointId"),
    workspaceRevision: requireWorkspaceRevision(obj.workspaceRevision, "ObservationPacket.workspaceRevision"),
    observationPointers: obj.observationPointers.map((item, index) =>
      requireObservationPointer(item, `ObservationPacket.observationPointers[${index}]`)
    )
  };
}

export function validateVerificationResult(data: unknown): VerificationResult {
  rejectRawAndSecretCarriers(data, "VerificationResult");
  const obj = requireObj(data, "VerificationResult");
  rejectUnknown(obj, VERIFICATION_RESULT_KEYS, "VerificationResult");
  return {
    type: requireType(obj.type, "normproof.verification_result", "VerificationResult.type"),
    version: requireVersion(obj.version, "VerificationResult.version"),
    runId: requireCompactId(obj.runId, "VerificationResult.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "VerificationResult.checkpointId"),
    commandId: requireCompactId(obj.commandId, "VerificationResult.commandId"),
    commandText: requireStr(obj.commandText, "VerificationResult.commandText"),
    exitCode: requireInt(obj.exitCode, "VerificationResult.exitCode"),
    stdoutPointer: requireStr(obj.stdoutPointer, "VerificationResult.stdoutPointer"),
    stderrPointer: requireStr(obj.stderrPointer, "VerificationResult.stderrPointer"),
    truncated: requireBoolean(obj.truncated, "VerificationResult.truncated"),
    durationMs: requireNumber(obj.durationMs, "VerificationResult.durationMs")
  };
}

export function validateGateResult(data: unknown): GateResult {
  rejectRawAndSecretCarriers(data, "GateResult");
  const obj = requireObj(data, "GateResult");
  rejectUnknown(obj, GATE_RESULT_KEYS, "GateResult");
  return {
    type: requireType(obj.type, "normproof.gate_result", "GateResult.type"),
    version: requireVersion(obj.version, "GateResult.version"),
    runId: requireCompactId(obj.runId, "GateResult.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "GateResult.checkpointId"),
    status: requireEnum(obj.status, GATE_STATUSES, "GateResult.status"),
    openObligationIds: unique(requireStringArray(obj.openObligationIds, "GateResult.openObligationIds"), "GateResult.openObligationIds"),
    missingEvidenceIds: unique(requireStringArray(obj.missingEvidenceIds, "GateResult.missingEvidenceIds"), "GateResult.missingEvidenceIds")
  };
}

export function validateRepairPacket(data: unknown): RepairPacket {
  rejectRawAndSecretCarriers(data, "RepairPacket");
  const obj = requireObj(data, "RepairPacket");
  rejectUnknown(obj, REPAIR_PACKET_KEYS, "RepairPacket");
  if (!Array.isArray(obj.instructions)) {
    throw new Error("RepairPacket.instructions must be an array");
  }
  const targetWorkspaceRevision: WorkspaceRevision = requireWorkspaceRevision(
    obj.targetWorkspaceRevision,
    "RepairPacket.targetWorkspaceRevision"
  );
  return {
    type: requireType(obj.type, "normproof.repair_packet", "RepairPacket.type"),
    version: requireVersion(obj.version, "RepairPacket.version"),
    runId: requireCompactId(obj.runId, "RepairPacket.runId"),
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairPacket.repairPacketId"),
    targetCheckpointId: requireCompactId(obj.targetCheckpointId, "RepairPacket.targetCheckpointId"),
    targetWorkspaceRevision,
    status: requireEnum(obj.status, REPAIR_PACKET_STATUSES, "RepairPacket.status"),
    instructions: obj.instructions.map((item, index) => requireRepairInstruction(item, `RepairPacket.instructions[${index}]`)),
    requiredEvidenceIds: unique(requireStringArray(obj.requiredEvidenceIds, "RepairPacket.requiredEvidenceIds"), "RepairPacket.requiredEvidenceIds"),
    constraints: unique(requireStringArray(obj.constraints, "RepairPacket.constraints"), "RepairPacket.constraints"),
    completionRule: requireStr(obj.completionRule, "RepairPacket.completionRule")
  };
}

export function validateRepairResult(data: unknown): RepairResult {
  rejectRawAndSecretCarriers(data, "RepairResult");
  const obj = requireObj(data, "RepairResult");
  rejectUnknown(obj, REPAIR_RESULT_KEYS, "RepairResult");
  if (!Array.isArray(obj.completedInstructionKinds)) {
    throw new Error("RepairResult.completedInstructionKinds must be an array");
  }
  return {
    type: requireType(obj.type, "normproof.repair_result", "RepairResult.type"),
    version: requireVersion(obj.version, "RepairResult.version"),
    runId: requireCompactId(obj.runId, "RepairResult.runId"),
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairResult.repairPacketId"),
    checkpointId: requireCompactId(obj.checkpointId, "RepairResult.checkpointId"),
    status: requireEnum(obj.status, REPAIR_RESULT_STATUSES, "RepairResult.status"),
    completedInstructionKinds: obj.completedInstructionKinds.map((item, index) =>
      requireEnum(item, REPAIR_INSTRUCTION_KINDS, `RepairResult.completedInstructionKinds[${index}]`)
    )
  };
}

export function validateCompletionClaim(data: unknown): CompletionClaim {
  rejectRawAndSecretCarriers(data, "CompletionClaim");
  const obj = requireObj(data, "CompletionClaim");
  rejectUnknown(obj, COMPLETION_CLAIM_KEYS, "CompletionClaim");
  return {
    type: requireType(obj.type, "normproof.completion_claim", "CompletionClaim.type"),
    version: requireVersion(obj.version, "CompletionClaim.version"),
    runId: requireCompactId(obj.runId, "CompletionClaim.runId"),
    claimId: requireCompactId(obj.claimId, "CompletionClaim.claimId"),
    summary: requireStr(obj.summary, "CompletionClaim.summary"),
    isProof: requireFalse(obj.isProof, "CompletionClaim.isProof"),
    proofEvidence: requireFalse(obj.proofEvidence, "CompletionClaim.proofEvidence")
  };
}

export function validateFinalProofSummary(data: unknown): FinalProofSummary {
  rejectRawAndSecretCarriers(data, "FinalProofSummary");
  const obj = requireObj(data, "FinalProofSummary");
  rejectUnknown(obj, FINAL_PROOF_SUMMARY_KEYS, "FinalProofSummary");
  const verdictPath = requireStr(obj.verdictPath, "FinalProofSummary.verdictPath");
  const ledgerPath = requireStr(obj.ledgerPath, "FinalProofSummary.ledgerPath");
  if (verdictPath !== VERDICT_ARTIFACT_PATH) {
    throw new Error(`FinalProofSummary.verdictPath must be ${VERDICT_ARTIFACT_PATH}`);
  }
  if (ledgerPath !== LEDGER_ARTIFACT_PATH) {
    throw new Error(`FinalProofSummary.ledgerPath must be ${LEDGER_ARTIFACT_PATH}`);
  }
  return {
    type: requireType(obj.type, "normproof.final_proof_summary", "FinalProofSummary.type"),
    version: requireVersion(obj.version, "FinalProofSummary.version"),
    runId: requireCompactId(obj.runId, "FinalProofSummary.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "FinalProofSummary.checkpointId"),
    verdictPath: VERDICT_ARTIFACT_PATH,
    ledgerPath: LEDGER_ARTIFACT_PATH,
    verdictStatus: requireCompactId(obj.verdictStatus, "FinalProofSummary.verdictStatus")
  };
}
