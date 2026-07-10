import { access, mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import {
  captureWorkspaceObservation,
  isSecretPath
} from "../../../src/runtime/checkpoint/workspace-observation.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<{ workspace: string; runRoot: string }> {
  const workspace = await mkdtemp(join(tmpdir(), "np-obs-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "allowed.ts"), "export const a = 1;\n", "utf8");
  await execFileAsync("git", ["add", "allowed.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  const runRoot = join(workspace, ".normproof", "runs", "run_obs");
  await mkdir(runRoot, { recursive: true });
  return { workspace, runRoot };
}

describe("workspace observation capture", () => {
  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    16 * 1024 * 1024 + 1
  ])("rejects invalid diff limit %s before workspace capture", async (maxDiffBytes) => {
    const workspace = await mkdtemp(join(tmpdir(), "np-obs-invalid-limit-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_obs");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_limit",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] },
      maxDiffBytes
    });

    expect(result).toMatchObject({ status: "unsupported", reason: "invalid_limit" });
    await expect(access(runRoot)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it.each([
    ["run id", { runId: "bad run" }, "invalid_run_id"],
    ["checkpoint id", { checkpointId: "../bad" }, "invalid_checkpoint_id"]
  ])("rejects a malformed %s before writing observations", async (_label, override, reason) => {
    const { workspace, runRoot } = await createGitWorkspace();

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_1",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] },
      ...(override as object)
    });

    expect(result).toMatchObject({ status: "unsupported", reason });
    await expect(access(join(runRoot, "observations"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("captures changed path ids, diff pointer, hash, bytes, and path policy status", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    await writeFile(join(workspace, "allowed.ts"), "export const a = 2;\n", "utf8");
    await writeFile(join(workspace, "extra.ts"), "export const b = 1;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_1",
      pathPolicy: {
        allowedPathPatterns: ["allowed.ts", "extra.ts"],
        forbiddenPathPatterns: ["package.json"]
      }
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.observation.proofEvidence).toBe(false);
    expect(result.observation.proofTruth).toBe(false);
    expect(result.observation.changedFileSummary.changedCount).toBeGreaterThan(0);
    expect(result.observation.changedFileSummary.pathIds).toContain("allowed.ts");
    expect(result.observation.diffPointer.path).toBe("observations/diff-ckpt_turn_end_1.patch");
    expect(result.observation.diffPointer.hash).toMatch(/^[a-f0-9]{64}$/i);
    expect(result.observation.diffPointer.byteSize).toBeGreaterThan(0);
    expect(result.observation.allowedPathStatus).toBe("pass");
    expect(result.observation.forbiddenPathStatus).toBe("pass");

    const meta = JSON.parse(await readFile(result.observationPath, "utf8")) as {
      diffPointer: { path: string };
      changedFileSummary: { pathIds: string[] };
    };
    expect(meta.diffPointer.path).toContain("observations/");
    expect(JSON.stringify(meta)).not.toContain("export const a = 2");

    const diffText = await readFile(result.diffAbsolutePath, "utf8");
    expect(diffText.length).toBeGreaterThan(0);
  });

  it("marks forbidden path violations and bounds large diffs", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    await writeFile(join(workspace, "package.json"), "{}\n", "utf8");
    const large = `${"x".repeat(2000)}\n`.repeat(50);
    await writeFile(join(workspace, "allowed.ts"), large, "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_2",
      pathPolicy: {
        allowedPathPatterns: ["allowed.ts"],
        forbiddenPathPatterns: ["package.json"]
      },
      maxDiffBytes: 1024
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.observation.forbiddenPathStatus).toBe("violation");
    expect(result.observation.allowedPathStatus).toBe("violation");
    expect(result.observation.diffPointer.truncated).toBe(true);
    expect(result.observation.diffPointer.byteSize).toBeLessThanOrEqual(1024);
  });

  it("accepts a zero diff limit as fully truncated output", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    await writeFile(join(workspace, "allowed.ts"), "export const a = 2;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_zero",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] },
      maxDiffBytes: 0
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.observation.diffPointer).toMatchObject({ byteSize: 0, truncated: true });
    expect((await readFile(result.diffAbsolutePath)).byteLength).toBe(0);
  });

  it("denies secret path classification helper without reading secret bodies", () => {
    expect(isSecretPath(".env")).toBe(true);
    expect(isSecretPath("secrets/token.txt")).toBe(true);
    expect(isSecretPath("src/app.ts")).toBe(false);
  });

  it("returns unsupported for non-git workspaces", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-obs-nongit-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_x");
    await mkdir(runRoot, { recursive: true });
    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_x",
      checkpointId: "ckpt_turn_end_1",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] }
    });
    expect(result.status).toBe("unsupported");
  });

  it("excludes secret path bodies from captured diff text", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    const secretMarker = "SUPER_SECRET_VALUE_SHOULD_NOT_APPEAR";
    await writeFile(join(workspace, ".env"), `TOKEN=${secretMarker}\n`, "utf8");
    await execFileAsync("git", ["add", ".env"], { cwd: workspace });
    await execFileAsync("git", ["commit", "-m", "add env"], { cwd: workspace });
    await writeFile(join(workspace, ".env"), `TOKEN=${secretMarker}_CHANGED\n`, "utf8");
    await writeFile(join(workspace, "allowed.ts"), "export const a = 3;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_secret",
      pathPolicy: {
        allowedPathPatterns: ["allowed.ts", ".env"],
        forbiddenPathPatterns: []
      }
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.observation.changedFileSummary.pathIds).toContain("allowed.ts");
    // Secret path names remain visible for awareness; bodies do not.
    expect(result.observation.changedFileSummary.pathIds).toContain(".env");

    const diffText = await readFile(result.diffAbsolutePath, "utf8");
    expect(diffText).not.toContain(secretMarker);
    expect(diffText).not.toContain("SUPER_SECRET");
    expect(diffText).toMatch(/allowed\.ts|export const a/);
  });

  it("flags forbidden secret path names without putting secret bodies in the diff", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    const secretMarker = "FORBIDDEN_SECRET_BODY_VALUE";
    await writeFile(join(workspace, ".env"), `TOKEN=${secretMarker}\n`, "utf8");
    await execFileAsync("git", ["add", ".env"], { cwd: workspace });
    await execFileAsync("git", ["commit", "-m", "add env"], { cwd: workspace });
    await writeFile(join(workspace, ".env"), `TOKEN=${secretMarker}_CHANGED\n`, "utf8");
    await writeFile(join(workspace, "allowed.ts"), "export const a = 9;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_forbidden_secret",
      pathPolicy: {
        allowedPathPatterns: ["allowed.ts", ".env"],
        forbiddenPathPatterns: [".env"]
      }
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.observation.forbiddenPathStatus).toBe("violation");
    expect(result.observation.changedFileSummary.pathIds).toContain(".env");
    const diffText = await readFile(result.diffAbsolutePath, "utf8");
    expect(diffText).not.toContain(secretMarker);
    expect(diffText).not.toContain("FORBIDDEN_SECRET");
  });

  it("denies runRoot outside workspaceRoot", async () => {
    const { workspace } = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-obs-outside-"));
    tempDirs.push(outside);
    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot: outside,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_1",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] }
    });
    expect(result.status).toBe("denied");
    if (result.status !== "denied") return;
    expect(result.reason).toBe("run_root_outside_workspace");
  });

  it("denies an observations directory symlink outside runRoot without writing", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-obs-link-outside-"));
    tempDirs.push(outside);
    await symlink(outside, join(runRoot, "observations"), "dir");
    await writeFile(join(workspace, "allowed.ts"), "export const a = 2;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_link",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] }
    });

    expect(result).toMatchObject({ status: "denied", reason: "path_escape" });
    expect(await readdir(outside)).toEqual([]);
  });

  it("returns observation_write_failed when the observation directory cannot be created", async () => {
    const { workspace, runRoot } = await createGitWorkspace();
    await writeFile(join(runRoot, "observations"), "not a directory\n", "utf8");
    await writeFile(join(workspace, "allowed.ts"), "export const a = 2;\n", "utf8");

    const result = await captureWorkspaceObservation({
      workspaceRoot: workspace,
      runRoot,
      runId: "run_obs",
      checkpointId: "ckpt_turn_end_write_denied",
      pathPolicy: { allowedPathPatterns: [], forbiddenPathPatterns: [] }
    });

    expect(result).toMatchObject({ status: "unsupported", reason: "observation_write_failed" });
  });
});
