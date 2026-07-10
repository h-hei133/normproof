import {
  AGENT_PROTOCOL_VERSION,
  validateGateResult,
  type GateResult,
  type GateStatus,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";

export type BuildGateResultInput = {
  runId: string;
  checkpointId: string;
  requiredEvidenceIds: string[];
  verificationResults: VerificationResult[];
};

export type BuiltGateResult = {
  packet: GateResult;
  status: GateStatus;
  openObligationIds: string[];
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  proofEvidence: false;
  proofTruth: false;
};

/** Build a gate process packet from already selected verification records. */
export function buildGateResult(input: BuildGateResultInput): BuiltGateResult {
  const byCommand = new Map<string, VerificationResult>();
  for (const result of input.verificationResults) {
    byCommand.set(result.commandId, result);
  }

  const missingEvidenceIds: string[] = [];
  const failedEvidenceIds: string[] = [];
  const openObligationIds: string[] = [];

  for (const evidenceId of input.requiredEvidenceIds) {
    const captured = byCommand.get(evidenceId);
    if (!captured) {
      missingEvidenceIds.push(evidenceId);
      openObligationIds.push(`missing_${evidenceId}`);
      continue;
    }
    if (captured.exitCode !== 0) {
      failedEvidenceIds.push(evidenceId);
      openObligationIds.push(`failed_${evidenceId}`);
    }
  }

  const status: GateStatus =
    missingEvidenceIds.length === 0 && failedEvidenceIds.length === 0
      ? "continue_allowed"
      : "repair_required";

  const packet = validateGateResult({
    type: "normproof.gate_result",
    version: AGENT_PROTOCOL_VERSION,
    runId: input.runId,
    checkpointId: input.checkpointId,
    status,
    openObligationIds,
    missingEvidenceIds: [...missingEvidenceIds, ...failedEvidenceIds]
  });

  return {
    packet,
    status,
    openObligationIds,
    missingEvidenceIds,
    failedEvidenceIds,
    proofEvidence: false,
    proofTruth: false
  };
}
