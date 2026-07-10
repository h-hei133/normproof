import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { validateRepairPacket } from "../../../src/contracts/v2/agent-protocol/index.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/index.js";
import {
  buildAndStoreRepairFromLatestGate,
  readStoredRepairPacket
} from "../../../src/runtime/agent-repair/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/index.js";
import {
  AGENT_PROTOCOL_VERSION,
  type VerificationResult
} from "../../../src/contracts/v2/agent-protocol/index.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];
const HASH = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-repair-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

function verification(commandId: string, exitCode: number, checkpointId: string): VerificationResult {
  return {
    type: "normproof.verification_result",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_repair",
    checkpointId,
    commandId,
    commandText: "node -e process.exit(1)",
    exitCode,
    stdoutPointer: `verification/${commandId}/stdout.txt`,
    stderrPointer: `verification/${commandId}/stderr.txt`,
    truncated: false,
    durationMs: 1
  };
}

describe("repair store", () => {
  it("stores repair_packet under run repair layout from repair_required gate", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_repair");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_repair",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    const gate = await buildAndStoreGateResult({
      runId: "run_repair",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      verificationResults: [verification("typecheck", 2, checkpoint.record.checkpointId)],
      runRoot,
      workspaceRoot: workspace
    });
    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    expect(repair.packet.targetCheckpointId).toBe(checkpoint.record.checkpointId);
    expect(repair.packet.targetWorkspaceRevision).toEqual(checkpoint.record.workspaceRevision);
    expect(repair.resultPath).toContain("repair");

    const reloaded = await readStoredRepairPacket(runRoot, repair.packet.repairPacketId);
    expect(validateRepairPacket(reloaded).status).toBe("ready");
    const raw = await readFile(repair.resultPath, "utf8");
    expect(raw).not.toMatch(/"stdout"|"stderr"|diff --git/);
    expect(existsSync(join(runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(runRoot, "ledger.json"))).toBe(false);
  });

  it("binds repair to the gate checkpoint record, not a later checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_bind");

    const gateCheckpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(gateCheckpoint.status).toBe("ok");
    if (gateCheckpoint.status !== "ok") return;

    await buildAndStoreGateResult({
      runId: "run_bind",
      checkpointId: gateCheckpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      verificationResults: [verification("typecheck", 2, gateCheckpoint.record.checkpointId)],
      runRoot,
      workspaceRoot: workspace
    });

    // Unrelated later checkpoint must not become the repair target.
    await writeFile(join(workspace, "a.ts"), "export const later = 1;\n", "utf8");
    const laterCheckpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "turn_end"
    });
    expect(laterCheckpoint.status).toBe("ok");
    if (laterCheckpoint.status !== "ok") return;
    expect(laterCheckpoint.record.checkpointId).not.toBe(gateCheckpoint.record.checkpointId);

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_bind",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    expect(repair.packet.targetCheckpointId).toBe(gateCheckpoint.record.checkpointId);
    expect(repair.packet.targetCheckpointId).not.toBe(laterCheckpoint.record.checkpointId);
    expect(repair.packet.targetWorkspaceRevision).toEqual(gateCheckpoint.record.workspaceRevision);
  });

  it("returns controlled failure when matching checkpoint record is missing", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_missing_ckpt");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });

    const packet = {
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_missing_ckpt",
      checkpointId: "ckpt_does_not_exist",
      status: "repair_required",
      missingEvidenceIds: ["typecheck"],
      openObligationIds: ["failed_typecheck"]
    };
    await writeFile(join(gateDir, "gate_orphan.json"), `${JSON.stringify(packet, null, 2)}\n`, "utf8");
    await writeFile(
      join(gateDir, "gate_orphan.meta.json"),
      `${JSON.stringify({
        gateId: "gate_orphan",
        createdAt: "2026-06-01T00:00:00.000Z",
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: ["typecheck"],
        openObligationIds: ["failed_typecheck"],
        proofEvidence: false,
        proofTruth: false
      }, null, 2)}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_missing_ckpt",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("failed");
    if (repair.status !== "failed") return;
    expect(repair.reason).toBe("checkpoint_missing");
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("returns controlled failure when the latest gate record is invalid", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_gate");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });
    await writeFile(join(gateDir, "gate_invalid.json"), "not json\n", "utf8");
    await writeFile(
      join(gateDir, "gate_invalid.meta.json"),
      `${JSON.stringify({ createdAt: "2026-07-10T00:00:00.000Z" })}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_invalid_gate",
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({
      status: "failed",
      reason: "gate_invalid"
    });
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("stores repair meta with open obligations and missing or failed evidence ids", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_meta");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_meta",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    await buildAndStoreGateResult({
      runId: "run_meta",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck", "unit_tests"],
      verificationResults: [verification("typecheck", 2, checkpoint.record.checkpointId)],
      runRoot,
      workspaceRoot: workspace
    });

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_meta",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;

    expect(repair.metaPath).toBe(
      join(runRoot, "repair", `${repair.packet.repairPacketId}.meta.json`)
    );
    const meta = JSON.parse(await readFile(repair.metaPath, "utf8")) as {
      openObligationIds: string[];
      missingEvidenceIds: string[];
      failedEvidenceIds: string[];
      createdAt: string;
      proofEvidence: boolean;
      proofTruth: boolean;
    };
    expect(meta.failedEvidenceIds).toContain("typecheck");
    expect(meta.missingEvidenceIds).toContain("unit_tests");
    expect(meta.openObligationIds.length).toBeGreaterThan(0);
    expect(typeof meta.createdAt).toBe("string");
    expect(meta.createdAt.length).toBeGreaterThan(0);
    expect(meta.proofEvidence).toBe(false);
    expect(meta.proofTruth).toBe(false);

    // Public packet must not carry meta side-channel fields.
    const packet = JSON.parse(await readFile(repair.resultPath, "utf8")) as Record<string, unknown>;
    expect(packet).not.toHaveProperty("openObligationIds");
    expect(packet).not.toHaveProperty("failedEvidenceIds");
    expect(packet).not.toHaveProperty("proofTruth");
    expect(packet).not.toHaveProperty("createdAt");
  });

  it("fails when latest gate is continue_allowed or missing", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_repair2");
    const missing = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair2",
      runRoot,
      workspaceRoot: workspace
    });
    expect(missing.status).toBe("failed");
    if (missing.status !== "failed") return;
    expect(missing.reason).toBe("gate_missing");

    const checkpoint = await createStoredCheckpoint({
      runId: "run_repair2",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await buildAndStoreGateResult({
      runId: "run_repair2",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      verificationResults: [verification("typecheck", 0, checkpoint.record.checkpointId)],
      runRoot,
      workspaceRoot: workspace
    });
    const notNeeded = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair2",
      runRoot,
      workspaceRoot: workspace
    });
    expect(notNeeded.status).toBe("failed");
    if (notNeeded.status !== "failed") return;
    expect(notNeeded.reason).toBe("gate_not_repair_required");
  });
});
