import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateRepairPacket,
  type RepairPacket
} from "../../contracts/v2/agent-protocol/index.js";
import { loadLatestGateRecord } from "../agent-gate/index.js";
import { listCheckpointRecordsOrdered } from "../checkpoint/index.js";
import type { CheckpointRecord } from "../../contracts/v2/checkpoint/index.js";
import { isWithinRoot } from "../checkpoint/path-safety.js";
import { buildRepairPacket } from "./repair-packet-builder.js";

const FALLBACK_REVISION = {
  headSha: "0000000",
  dirtyDiffHash: "0000000000000000000000000000000000000000000000000000000000000000"
};

export type StoreRepairPacketOk = {
  status: "ok";
  packet: RepairPacket;
  resultPath: string;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  proofEvidence: false;
  proofTruth: false;
};

export type StoreRepairPacketFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type StoreRepairPacketResult = StoreRepairPacketOk | StoreRepairPacketFailed;

export async function readStoredRepairPacket(
  runRoot: string,
  repairPacketId: string
): Promise<RepairPacket> {
  const path = join(resolve(runRoot), "repair", `${repairPacketId}.json`);
  return validateRepairPacket(JSON.parse(await readFile(path, "utf8")));
}

export async function listStoredRepairPacketIds(runRoot: string): Promise<string[]> {
  const dir = join(resolve(runRoot), "repair");
  try {
    const entries = await readdir(dir);
    return entries.filter((name) => name.endsWith(".json")).map((name) => name.replace(/\.json$/, "")).sort();
  } catch {
    return [];
  }
}

async function latestCheckpoint(runRoot: string): Promise<CheckpointRecord | null> {
  const ordered = await listCheckpointRecordsOrdered(runRoot);
  if (ordered.length === 0) return null;
  return ordered[ordered.length - 1]!;
}

/**
 * Load latest gate_result, build a repair_packet when repair_required, and store it.
 * Process record only — no agent injection or automatic repair execution.
 */
export async function buildAndStoreRepairFromLatestGate(input: {
  runId: string;
  runRoot: string;
  workspaceRoot: string;
}): Promise<StoreRepairPacketResult> {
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

  const gateRecord = await loadLatestGateRecord(runRoot);
  if (!gateRecord) {
    return {
      status: "failed",
      reason: "gate_missing",
      message: "no stored gate_result is available for repair",
      proofEvidence: false
    };
  }

  if (gateRecord.packet.status !== "repair_required") {
    return {
      status: "failed",
      reason: "gate_not_repair_required",
      message: `latest gate status is ${gateRecord.packet.status}; repair is not needed`,
      proofEvidence: false
    };
  }

  const checkpoint = await latestCheckpoint(runRoot);
  const targetCheckpointId = checkpoint?.checkpointId ?? gateRecord.packet.checkpointId;
  const targetWorkspaceRevision = checkpoint?.workspaceRevision ?? FALLBACK_REVISION;

  const built = buildRepairPacket({
    runId: input.runId,
    gate: gateRecord.packet,
    targetCheckpointId,
    targetWorkspaceRevision,
    missingEvidenceIds: gateRecord.missingEvidenceIds,
    failedEvidenceIds: gateRecord.failedEvidenceIds,
    openObligationIds: gateRecord.openObligationIds
  });

  if (built.status !== "ok") {
    return {
      status: "failed",
      reason: built.reason,
      message: built.message,
      proofEvidence: false
    };
  }

  const relativePath = join("repair", `${built.packet.repairPacketId}.json`).replaceAll("\\", "/");
  const resultPath = join(runRoot, relativePath);
  if (!isWithinRoot(runRoot, resultPath)) {
    return {
      status: "failed",
      reason: "path_escape",
      message: "repair packet path escapes runRoot",
      proofEvidence: false
    };
  }

  const packetJson = JSON.stringify(built.packet);
  if (
    packetJson.includes("diff --git") ||
    packetJson.includes("@@ ") ||
    /"stdout"|"stderr"/.test(packetJson)
  ) {
    return {
      status: "failed",
      reason: "raw_body_embedded",
      message: "repair packet must not embed raw stdout, stderr, or diff bodies",
      proofEvidence: false
    };
  }

  await mkdir(join(runRoot, "repair"), { recursive: true });
  await writeFile(resultPath, `${JSON.stringify(built.packet, null, 2)}\n`, "utf8");

  return {
    status: "ok",
    packet: built.packet,
    resultPath,
    missingEvidenceIds: built.missingEvidenceIds,
    failedEvidenceIds: built.failedEvidenceIds,
    openObligationIds: built.openObligationIds,
    proofEvidence: false,
    proofTruth: false
  };
}
