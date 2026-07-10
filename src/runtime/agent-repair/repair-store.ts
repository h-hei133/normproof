import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateRepairPacket,
  type RepairPacket
} from "../../contracts/v2/agent-protocol/index.js";
import { loadLatestGateRecord } from "../agent-gate/index.js";
import { readCheckpointRecord } from "../checkpoint/index.js";
import { isWithinRoot } from "../checkpoint/path-safety.js";
import { buildRepairPacket } from "./repair-packet-builder.js";

export type StoreRepairPacketOk = {
  status: "ok";
  packet: RepairPacket;
  resultPath: string;
  metaPath: string;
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
    return entries
      .filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json"))
      .map((name) => name.replace(/\.json$/, ""))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Load latest gate_result, build a repair_packet when repair_required, and store it.
 * Binds to the selected gate's checkpoint record only.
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

  let gateRecord: Awaited<ReturnType<typeof loadLatestGateRecord>>;
  try {
    gateRecord = await loadLatestGateRecord(runRoot);
  } catch {
    return {
      status: "failed",
      reason: "gate_invalid",
      message: "latest stored gate_result is invalid or unreadable",
      proofEvidence: false
    };
  }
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

  const targetCheckpointId = gateRecord.packet.checkpointId;
  let targetWorkspaceRevision: { headSha: string; dirtyDiffHash: string };
  try {
    const checkpoint = await readCheckpointRecord(runRoot, targetCheckpointId);
    targetWorkspaceRevision = checkpoint.workspaceRevision;
  } catch {
    return {
      status: "failed",
      reason: "checkpoint_missing",
      message: `matching checkpoint record not found for gate checkpointId ${targetCheckpointId}`,
      proofEvidence: false
    };
  }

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
  const metaRelativePath = join("repair", `${built.packet.repairPacketId}.meta.json`).replaceAll(
    "\\",
    "/"
  );
  const metaPath = join(runRoot, metaRelativePath);
  if (!isWithinRoot(runRoot, resultPath) || !isWithinRoot(runRoot, metaPath)) {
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

  const createdAt = new Date().toISOString();
  const meta = {
    repairPacketId: built.packet.repairPacketId,
    resultPath: relativePath,
    gateCheckpointId: targetCheckpointId,
    openObligationIds: built.openObligationIds,
    missingEvidenceIds: built.missingEvidenceIds,
    failedEvidenceIds: built.failedEvidenceIds,
    createdAt,
    proofEvidence: false,
    proofTruth: false
  };
  const metaJson = JSON.stringify(meta);
  if (
    metaJson.includes("diff --git") ||
    metaJson.includes("@@ ") ||
    /"stdout"|"stderr"/.test(metaJson)
  ) {
    return {
      status: "failed",
      reason: "raw_body_embedded",
      message: "repair meta must not embed raw stdout, stderr, or diff bodies",
      proofEvidence: false
    };
  }

  await mkdir(join(runRoot, "repair"), { recursive: true });
  await writeFile(resultPath, `${JSON.stringify(built.packet, null, 2)}\n`, "utf8");
  await writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");

  return {
    status: "ok",
    packet: built.packet,
    resultPath,
    metaPath,
    missingEvidenceIds: built.missingEvidenceIds,
    failedEvidenceIds: built.failedEvidenceIds,
    openObligationIds: built.openObligationIds,
    proofEvidence: false,
    proofTruth: false
  };
}
