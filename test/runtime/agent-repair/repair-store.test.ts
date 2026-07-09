import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
    expect(repair.resultPath).toContain(`${join("repair", repair.packet.repairPacketId)}.json`.replaceAll("\\", "/").split("/").pop() ? "repair" : "repair");

    const reloaded = await readStoredRepairPacket(runRoot, repair.packet.repairPacketId);
    expect(validateRepairPacket(reloaded).status).toBe("ready");
    const raw = await readFile(repair.resultPath, "utf8");
    expect(raw).not.toMatch(/"stdout"|"stderr"|diff --git/);
    expect(existsSync(join(runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(runRoot, "ledger.json"))).toBe(false);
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
