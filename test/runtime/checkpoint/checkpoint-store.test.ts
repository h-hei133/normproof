import { access, chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { ROOT_PARENT_MARKER, validateCheckpointRecord } from "../../../src/contracts/v2/checkpoint/index.js";
import {
  createStoredCheckpoint,
  listCheckpointRecordFiles,
  readCheckpointRecord,
  resolveRunRoot
} from "../../../src/runtime/checkpoint/checkpoint-store.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];
const MANIFEST_HASH = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-store-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "file.ts"), "export const n = 1;\n", "utf8");
  await execFileAsync("git", ["add", "file.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("checkpoint store", () => {
  it.each([
    ["run id", { runId: "bad run" }, "invalid_run_id"],
    ["task manifest hash", { taskManifestHash: "bad" }, "invalid_task_manifest_hash"],
    ["checkpoint id", { checkpointId: "../bad" }, "invalid_checkpoint_id"],
    ["created time", { createdAt: "not-a-time" }, "invalid_created_at"],
    ["diff limit", { maxDiffBytes: Number.NaN }, "invalid_limit"],
    [
      "path policy",
      { pathPolicy: { allowedPathPatterns: "src/**", forbiddenPathPatterns: [] } },
      "invalid_path_policy"
    ]
  ])("rejects malformed %s before creating the run root", async (_label, override, reason) => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_input");

    const result = await createStoredCheckpoint({
      runId: "run_invalid_input",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      ...(override as object)
    });

    expect(result).toMatchObject({ status: "failed", reason });
    await expect(access(runRoot)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("writes and reads validated records with root parent chain under the run layout", async () => {
    const workspace = await createGitWorkspace();
    await writeFile(join(workspace, "file.ts"), "export const n = 2;\n", "utf8");
    const runId = "run_store_1";
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId });

    const first = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      kind: "before"
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;

    expect(first.record.parentCheckpointId).toBe(ROOT_PARENT_MARKER);
    expect(first.proofEvidence).toBe(false);
    expect(first.proofTruth).toBe(false);
    expect(first.recordPath).toContain(`${join(".normproof", "runs", runId, "checkpoints")}`);

    const validated = validateCheckpointRecord(first.record);
    expect(validated.checkpointId).toBe(first.record.checkpointId);
    const raw = await readFile(first.recordPath, "utf8");
    expect(raw).not.toContain("diff --git");
    expect(raw).not.toContain("@@ ");

    await writeFile(join(workspace, "file.ts"), "export const n = 3;\n", "utf8");
    const second = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      kind: "turn_end"
    });
    expect(second.status).toBe("ok");
    if (second.status !== "ok") return;
    expect(second.record.parentCheckpointId).toBe(first.record.checkpointId);

    const files = await listCheckpointRecordFiles(runRoot);
    expect(files.length).toBe(2);
    const reloaded = await readCheckpointRecord(runRoot, second.record.checkpointId);
    expect(reloaded.parentCheckpointId).toBe(first.record.checkpointId);
  });

  it("fails controlled for non-git workspaces without writing proof artifacts", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-store-nongit-"));
    tempDirs.push(workspace);
    const result = await createStoredCheckpoint({
      runId: "run_x",
      workspaceRoot: workspace,
      taskManifestHash: MANIFEST_HASH
    });
    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;
    expect(result.proofEvidence).toBe(false);
    expect(result.reason).toMatch(/not_a_git_workspace|git/);
  });

  it("denies explicit runRoot outside workspaceRoot before writing", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-store-outside-"));
    tempDirs.push(outside);
    const result = await createStoredCheckpoint({
      runId: "run_escape",
      workspaceRoot: workspace,
      runRoot: outside,
      taskManifestHash: MANIFEST_HASH
    });
    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;
    expect(result.reason).toBe("run_root_outside_workspace");
    expect(result.proofEvidence).toBe(false);
  });

  it("rejects a .normproof symlink that escapes the workspace before writing", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-store-link-outside-"));
    tempDirs.push(outside);
    await symlink(outside, join(workspace, ".normproof"), "dir");

    const result = await createStoredCheckpoint({
      runId: "run_link_escape",
      workspaceRoot: workspace,
      taskManifestHash: MANIFEST_HASH
    });

    expect(result).toMatchObject({ status: "failed", reason: "run_root_outside_workspace" });
    await expect(access(join(outside, "runs"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects a runs symlink that escapes the workspace before writing", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-runs-link-outside-"));
    tempDirs.push(outside);
    await mkdir(join(workspace, ".normproof"));
    await symlink(outside, join(workspace, ".normproof", "runs"), "dir");

    const result = await createStoredCheckpoint({
      runId: "run_runs_escape",
      workspaceRoot: workspace,
      taskManifestHash: MANIFEST_HASH
    });

    expect(result).toMatchObject({ status: "failed", reason: "run_root_outside_workspace" });
    await expect(access(join(outside, "run_runs_escape"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects a checkpoint record directory symlink outside runRoot", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-record-link-outside-"));
    tempDirs.push(outside);
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId: "run_record_escape" });
    await mkdir(runRoot, { recursive: true });
    await symlink(outside, join(runRoot, "checkpoints"), "dir");

    const result = await createStoredCheckpoint({
      runId: "run_record_escape",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH
    });

    expect(result).toMatchObject({ status: "failed" });
    await expect(access(join(outside, "ckpt_turn_end_1.json"))).rejects.toMatchObject({
      code: "ENOENT"
    });
  });

  it("chains multi-kind parents by creation order, not filename sort", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_chain";
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId });
    const kinds = ["before", "turn_end", "final"] as const;
    const created: string[] = [];

    for (let i = 0; i < kinds.length; i += 1) {
      await writeFile(join(workspace, "file.ts"), `export const n = ${i + 10};\n`, "utf8");
      const result = await createStoredCheckpoint({
        runId,
        workspaceRoot: workspace,
        runRoot,
        taskManifestHash: MANIFEST_HASH,
        kind: kinds[i],
        // Monotonic createdAt so parent resolution cannot rely on filename sort.
        createdAt: `2026-07-09T00:00:0${i}.000Z`
      });
      expect(result.status).toBe("ok");
      if (result.status !== "ok") return;
      created.push(result.record.checkpointId);
      if (i === 0) {
        expect(result.record.parentCheckpointId).toBe(ROOT_PARENT_MARKER);
      } else {
        expect(result.record.parentCheckpointId).toBe(created[i - 1]);
      }
    }

    // Lexicographic last filename would be ckpt_turn_end_*; parent of a fourth must still be final.
    await writeFile(join(workspace, "file.ts"), "export const n = 99;\n", "utf8");
    const fourth = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      kind: "repair",
      createdAt: "2026-07-09T00:00:03.000Z"
    });
    expect(fourth.status).toBe("ok");
    if (fourth.status !== "ok") return;
    expect(fourth.record.parentCheckpointId).toBe(created[2]);
    expect(fourth.record.parentCheckpointId).toContain("final");
    expect(fourth.record.parentCheckpointId).not.toContain("turn_end");
  });

  it("fails controlled when an existing checkpoint record is invalid", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_invalid_checkpoint";
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId });
    const first = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    await writeFile(first.recordPath, "not json\n", "utf8");

    const next = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH
    });

    expect(next).toMatchObject({ status: "failed", reason: "checkpoint_invalid" });
  });

  it("returns checkpoint_write_failed when the checkpoint target cannot be replaced", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_checkpoint_write_denied";
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId });
    const checkpointsDir = join(runRoot, "checkpoints");
    await mkdir(checkpointsDir, { recursive: true });
    await mkdir(join(runRoot, "observations"), { recursive: true });
    await chmod(checkpointsDir, 0o500);

    let result;
    try {
      result = await createStoredCheckpoint({
        runId,
        workspaceRoot: workspace,
        runRoot,
        taskManifestHash: MANIFEST_HASH
      });
    } finally {
      await chmod(checkpointsDir, 0o700);
    }

    expect(result).toMatchObject({ status: "failed", reason: "checkpoint_write_failed" });
  });

  it("rejects an existing checkpoint from another run", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = resolveRunRoot({ workspaceRoot: workspace, runId: "run_active" });
    const other = await createStoredCheckpoint({
      runId: "run_other",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH
    });
    expect(other.status).toBe("ok");

    const active = await createStoredCheckpoint({
      runId: "run_active",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH
    });

    expect(active).toMatchObject({ status: "failed", reason: "checkpoint_run_mismatch" });
    expect(await listCheckpointRecordFiles(runRoot)).toHaveLength(1);
  });
});
