import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  AGENT_PROTOCOL_VERSION,
  validateGateResult,
  type GateResult,
  type GateStatus,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";
import { isWithinRoot } from "../checkpoint/path-safety.js";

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

/**
 * Build a gate_result process record from required evidence ids and captured
 * verification results. Success means a matching verification_result exists
 * with exitCode 0 for each required evidence id (typically a command id).
 */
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

export type StoreGateResultInput = BuildGateResultInput & {
  runRoot: string;
  workspaceRoot: string;
  gateId?: string;
};

export type StoreGateResultOk = {
  status: "ok";
  built: BuiltGateResult;
  resultPath: string;
  proofEvidence: false;
  proofTruth: false;
};

export type StoreGateResultFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type StoreGateResultResult = StoreGateResultOk | StoreGateResultFailed;

export async function buildAndStoreGateResult(
  input: StoreGateResultInput
): Promise<StoreGateResultResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const runRoot = resolve(input.runRoot);
  if (!isWithinRoot(workspaceRoot, runRoot)) {
    return {
      status: "failed",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside workspaceRoot",
      proofEvidence: false
    };
  }

  const built = buildGateResult(input);
  const gateId = input.gateId ?? `gate_${built.packet.checkpointId}`;
  const relativePath = join("gate", `${gateId}.json`).replaceAll("\\", "/");
  const resultPath = join(runRoot, relativePath);
  if (!isWithinRoot(runRoot, resultPath)) {
    return {
      status: "failed",
      reason: "path_escape",
      message: "gate result path escapes runRoot",
      proofEvidence: false
    };
  }

  await mkdir(join(runRoot, "gate"), { recursive: true });
  await writeFile(resultPath, `${JSON.stringify(built.packet, null, 2)}\n`, "utf8");

  return {
    status: "ok",
    built,
    resultPath,
    proofEvidence: false,
    proofTruth: false
  };
}
