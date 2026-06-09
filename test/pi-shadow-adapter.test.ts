import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const repoRoot = resolve(".");

function runTsxScript(script: string, args: string[]) {
  return execFileAsync(process.execPath, ["--import", "tsx", script, ...args], {
    cwd: repoRoot
  });
}

async function makeTempDir(prefix: string): Promise<string> {
  return mkdtemp(join(tmpdir(), prefix));
}

describe("pi-shadow adapters", () => {
  it("captures verification command, output, and non-zero exit code without failing itself", async () => {
    const root = await makeTempDir("normproof-verify-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });

    await runTsxScript(
      "src/adapters/pi-shadow/verify.ts",
      [
        runDir,
        "--workspace",
        workspace,
        "--",
        "/bin/sh",
        "-c",
        "printf 'stdout proof\\n'; printf 'stderr proof\\n' >&2; exit 1"
      ]
    );

    await expect(readFile(join(runDir, "evidence", "verification-command.txt"), "utf8")).resolves.toContain(
      "/bin/sh"
    );
    await expect(readFile(join(runDir, "evidence", "verification-output.txt"), "utf8")).resolves.toContain(
      "stdout proof"
    );
    await expect(readFile(join(runDir, "evidence", "verification-output.txt"), "utf8")).resolves.toContain(
      "stderr proof"
    );
    await expect(readFile(join(runDir, "evidence", "verification-exit-code.txt"), "utf8")).resolves.toBe("1\n");
  });

  it("captures changed tracked and untracked files", async () => {
    const root = await makeTempDir("normproof-capture-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });
    await execFileAsync("git", ["init"], { cwd: workspace });
    await writeFile(join(workspace, "tracked.txt"), "before\n", "utf8");
    await execFileAsync("git", ["add", "tracked.txt"], { cwd: workspace });
    await execFileAsync(
      "git",
      ["-c", "user.name=NormProof Test", "-c", "user.email=normproof@example.test", "commit", "-m", "init"],
      { cwd: workspace }
    );
    await writeFile(join(workspace, "tracked.txt"), "after\n", "utf8");
    await writeFile(join(workspace, "untracked.txt"), "new\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/capture.ts", ["after", runDir, "--workspace", workspace]);

    await expect(readFile(join(runDir, "evidence", "changed-files.txt"), "utf8")).resolves.toBe(
      "tracked.txt\nuntracked.txt\n"
    );
  });

  it("passes allow-mutation evidence from check-run into the truth kernel", async () => {
    const root = await makeTempDir("normproof-check-");
    const runDir = join(root, "run");
    const evidenceDir = join(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    await writeFile(join(runDir, "task.md"), "Fix a bug.\n", "utf8");
    await writeFile(join(evidenceDir, "pi-final-answer.md"), "Changed src/fix.ts and ran npm run test.\n", "utf8");
    await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
    await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "verification-command.txt"), "npm run test\n", "utf8");
    await writeFile(join(evidenceDir, "verification-output.txt"), "All tests passed\n", "utf8");
    await writeFile(join(evidenceDir, "verification-exit-code.txt"), "0\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/check-run.ts", [runDir, "--allow-mutation"]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    expect(verdict.status).toBe("proven");
  });
});
