import type { RepairInstruction } from "../../contracts/v2/agent-protocol/index.js";

export type RepairInstructionDecisionInput = {
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
};

export function decideRepairInstructions(
  input: RepairInstructionDecisionInput
): RepairInstruction[] {
  const instructions: RepairInstruction[] = [];
  for (const evidenceId of input.missingEvidenceIds) {
    instructions.push({ kind: "run_verification_command", target: evidenceId });
  }
  for (const evidenceId of input.failedEvidenceIds) {
    instructions.push({ kind: "fix_failed_test", target: evidenceId });
  }
  if (instructions.length === 0) {
    instructions.push({
      kind: "clarify_completion_claim",
      target: "gate_repair_required"
    });
  }
  return instructions;
}
