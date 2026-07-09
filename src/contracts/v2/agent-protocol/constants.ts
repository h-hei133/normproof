import { V2_CONTRACT_VERSION } from "../common.js";

export const AGENT_PROTOCOL_VERSION = V2_CONTRACT_VERSION;

export const PACKET_TYPES = [
  "normproof.task_packet",
  "normproof.checkpoint_packet",
  "normproof.observation_packet",
  "normproof.verification_result",
  "normproof.gate_result",
  "normproof.repair_packet",
  "normproof.repair_result",
  "normproof.completion_claim",
  "normproof.final_proof_summary"
] as const;

export const GATE_STATUSES = [
  "continue_allowed",
  "repair_required",
  "blocked",
  "failed"
] as const;

export const REPAIR_PACKET_STATUSES = [
  "ready",
  "stale",
  "blocked",
  "failed"
] as const;

export const REPAIR_RESULT_STATUSES = [
  "applied",
  "partial",
  "failed",
  "stale"
] as const;

export const REPAIR_INSTRUCTION_KINDS = [
  "run_verification_command",
  "provide_diff_evidence",
  "restore_forbidden_path",
  "add_test_evidence",
  "request_human_approval",
  "clarify_completion_claim",
  "fix_failed_test"
] as const;

export const VERDICT_ARTIFACT_PATH = "verdict.json" as const;
export const LEDGER_ARTIFACT_PATH = "ledger.json" as const;

export const TASK_PACKET_KEYS = new Set([
  "type",
  "version",
  "runId",
  "task",
  "requiredEvidenceIds",
  "allowedVerificationCommands",
  "completionRule"
]);

export const TASK_BODY_KEYS = new Set([
  "goal",
  "domain",
  "allowedMutationPaths",
  "forbiddenMutationPaths"
]);

export const CHECKPOINT_PACKET_KEYS = new Set([
  "type",
  "version",
  "runId",
  "checkpointId",
  "kind",
  "workspaceRevision",
  "evidencePointerIds",
  "createdAt"
]);

export const OBSERVATION_PACKET_KEYS = new Set([
  "type",
  "version",
  "runId",
  "checkpointId",
  "workspaceRevision",
  "observationPointers"
]);

export const OBSERVATION_POINTER_KEYS = new Set(["id", "path", "kind"]);

export const VERIFICATION_RESULT_KEYS = new Set([
  "type",
  "version",
  "runId",
  "checkpointId",
  "commandId",
  "commandText",
  "exitCode",
  "stdoutPointer",
  "stderrPointer",
  "truncated",
  "durationMs"
]);

export const GATE_RESULT_KEYS = new Set([
  "type",
  "version",
  "runId",
  "checkpointId",
  "status",
  "openObligationIds",
  "missingEvidenceIds"
]);

export const REPAIR_PACKET_KEYS = new Set([
  "type",
  "version",
  "runId",
  "repairPacketId",
  "targetCheckpointId",
  "targetWorkspaceRevision",
  "status",
  "instructions",
  "requiredEvidenceIds",
  "constraints",
  "completionRule"
]);

export const REPAIR_INSTRUCTION_KEYS = new Set(["kind", "target"]);

export const REPAIR_RESULT_KEYS = new Set([
  "type",
  "version",
  "runId",
  "repairPacketId",
  "checkpointId",
  "status",
  "completedInstructionKinds"
]);

export const COMPLETION_CLAIM_KEYS = new Set([
  "type",
  "version",
  "runId",
  "claimId",
  "summary",
  "isProof",
  "proofEvidence"
]);

export const FINAL_PROOF_SUMMARY_KEYS = new Set([
  "type",
  "version",
  "runId",
  "checkpointId",
  "verdictPath",
  "ledgerPath",
  "verdictStatus"
]);
