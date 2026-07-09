import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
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
});
