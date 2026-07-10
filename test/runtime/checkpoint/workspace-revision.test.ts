import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { buildDirtyDiffMaterial } from "../../../src/runtime/checkpoint/safe-git-state.js";
import { captureWorkspaceRevision } from "../../../src/runtime/checkpoint/workspace-revision.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitFixture(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "np-rev-"));
  tempDirs.push(dir);
  await execFileAsync("git", ["init"], { cwd: dir });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: dir });
  await writeFile(join(dir, "README.md"), "hello\n", "utf8");
  await execFileAsync("git", ["add", "README.md"], { cwd: dir });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: dir });
  return dir;
}

describe("workspace revision capture", () => {
  it("captures HEAD sha and dirty diff hash for a git workspace", async () => {
    const dir = await createGitFixture();
    await writeFile(join(dir, "README.md"), "hello dirty\n", "utf8");

    const result = await captureWorkspaceRevision(dir);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.revision.headSha).toMatch(/^[a-f0-9]{7,40}$/i);
    expect(result.revision.dirtyDiffHash).toMatch(/^[a-f0-9]{64}$/i);

    const clean = await createGitFixture();
    const cleanResult = await captureWorkspaceRevision(clean);
    expect(cleanResult.status).toBe("ok");
    if (cleanResult.status !== "ok") return;
    // dirty workspace should not match clean dirty hash for same content tree after edit
    expect(result.revision.dirtyDiffHash).not.toBe(cleanResult.revision.dirtyDiffHash);
  });

  it("returns controlled unsupported for non-git workspaces", async () => {
    const dir = await mkdtemp(join(tmpdir(), "np-nongit-"));
    tempDirs.push(dir);
    await mkdir(join(dir, "src"), { recursive: true });
    await writeFile(join(dir, "src", "a.ts"), "export {}\n", "utf8");

    const result = await captureWorkspaceRevision(dir);
    expect(result.status).toBe("unsupported");
    if (result.status !== "unsupported") return;
    expect(result.reason).toBe("not_a_git_workspace");
    expect(result.message).toMatch(/not a git repository/i);
  });

  it("keeps accepted process-record writes out of workspace freshness", async () => {
    const dir = await createGitFixture();
    const ignoredPathPrefixes = [".normproof/runs/run_v26"];
    const before = await captureWorkspaceRevision(dir, { ignoredPathPrefixes });
    expect(before.status).toBe("ok");
    if (before.status !== "ok") return;

    const processRecord = join(dir, ".normproof", "runs", "run_v26", "task", "meta.json");
    await mkdir(join(dir, ".normproof", "runs", "run_v26", "task"), { recursive: true });
    await writeFile(processRecord, '{"proofEvidence":false,"proofTruth":false}\n');

    const after = await captureWorkspaceRevision(dir, { ignoredPathPrefixes });
    expect(after.status).toBe("ok");
    if (after.status !== "ok") return;
    expect(after.revision).toEqual(before.revision);
  });

  it("keeps secret bodies out of dirty material while secret path markers still move the hash", async () => {
    const dir = await createGitFixture();
    const secretBody = "SUPER_SECRET_REVISION_BODY_VALUE";
    await writeFile(join(dir, ".env"), `TOKEN=${secretBody}\n`, "utf8");
    await execFileAsync("git", ["add", ".env"], { cwd: dir });
    await execFileAsync("git", ["commit", "-m", "add env"], { cwd: dir });

    const before = await captureWorkspaceRevision(dir);
    expect(before.status).toBe("ok");
    if (before.status !== "ok") return;

    await writeFile(join(dir, ".env"), `TOKEN=${secretBody}_CHANGED\n`, "utf8");
    const afterSecretEdit = await captureWorkspaceRevision(dir);
    expect(afterSecretEdit.status).toBe("ok");
    if (afterSecretEdit.status !== "ok") return;

    const material = await buildDirtyDiffMaterial(dir);
    expect(material).not.toContain(secretBody);
    expect(material).not.toContain("SUPER_SECRET_REVISION_BODY");
    expect(material).toContain("secret-path:.env");
    expect(afterSecretEdit.revision.dirtyDiffHash).not.toBe(before.revision.dirtyDiffHash);

    // Deterministic: same tree yields same hash.
    const again = await captureWorkspaceRevision(dir);
    expect(again.status).toBe("ok");
    if (again.status !== "ok") return;
    expect(again.revision.dirtyDiffHash).toBe(afterSecretEdit.revision.dirtyDiffHash);
  });
});
