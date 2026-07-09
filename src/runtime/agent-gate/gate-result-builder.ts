import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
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

  // Side-channel meta (not the public gate_result contract) for failed vs missing split.
  const metaPath = join(runRoot, "gate", `${gateId}.meta.json`);
  await writeFile(
    metaPath,
    `${JSON.stringify(
      {
        gateId,
        resultPath: relativePath,
        status: built.status,
        missingEvidenceIds: built.missingEvidenceIds,
        failedEvidenceIds: built.failedEvidenceIds,
        openObligationIds: built.openObligationIds,
        createdAt: new Date().toISOString(),
        proofEvidence: false,
        proofTruth: false
      },
      null,
      2
    )}\n`,
    "utf8"
  );

  return {
    status: "ok",
    built,
    resultPath,
    proofEvidence: false,
    proofTruth: false
  };
}

export type LoadedGateRecord = {
  packet: GateResult;
  resultPath: string;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  proofEvidence: false;
};

/**
 * Load the latest stored gate_result packet and optional meta side-channel.
 */
/**
 * Load the latest stored gate_result packet and optional meta side-channel.
 * Latest is selected by gate meta createdAt; file name is the tie-breaker only.
 */
export async function loadLatestGateRecord(runRoot: string): Promise<LoadedGateRecord | null> {
  const gateDir = join(resolve(runRoot), "gate");
  let entries: string[] = [];
  try {
    entries = (await readdir(gateDir)).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json"));
  } catch {
    return null;
  }
  if (entries.length === 0) {
    return null;
  }

  type GateCandidate = { fileName: string; createdAt: string };
  const candidates: GateCandidate[] = [];
  for (const fileName of entries) {
    const gateId = fileName.replace(/\.json$/, "");
    const metaPath = join(gateDir, `${gateId}.meta.json`);
    let createdAt = "";
    try {
      const meta = JSON.parse(await readFile(metaPath, "utf8")) as { createdAt?: unknown };
      if (typeof meta.createdAt === "string") {
        createdAt = meta.createdAt;
      }
    } catch {
      // Missing or unreadable meta: rank by file name only.
    }
    candidates.push({ fileName, createdAt });
  }

  candidates.sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? -1 : 1;
    }
    return a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0;
  });

  const latest = candidates[candidates.length - 1]!;
  const resultPath = join(gateDir, latest.fileName);
  const packet = validateGateResult(JSON.parse(await readFile(resultPath, "utf8")));
  const gateId = latest.fileName.replace(/\.json$/, "");
  const metaPath = join(gateDir, `${gateId}.meta.json`);
  let missingEvidenceIds = [...packet.missingEvidenceIds];
  let failedEvidenceIds: string[] = [];
  let openObligationIds = [...packet.openObligationIds];
  try {
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as {
      missingEvidenceIds?: string[];
      failedEvidenceIds?: string[];
      openObligationIds?: string[];
    };
    if (Array.isArray(meta.missingEvidenceIds)) missingEvidenceIds = meta.missingEvidenceIds;
    if (Array.isArray(meta.failedEvidenceIds)) failedEvidenceIds = meta.failedEvidenceIds;
    if (Array.isArray(meta.openObligationIds)) openObligationIds = meta.openObligationIds;
  } catch {
    // Derive failed vs missing from open obligation prefixes when meta is absent.
    for (const id of packet.openObligationIds) {
      if (id.startsWith("failed_")) {
        failedEvidenceIds.push(id.slice("failed_".length));
      }
    }
    missingEvidenceIds = packet.missingEvidenceIds.filter((id) => !failedEvidenceIds.includes(id));
  }
  return {
    packet,
    resultPath,
    missingEvidenceIds,
    failedEvidenceIds,
    openObligationIds,
    proofEvidence: false
  };
}
