import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  loadStoredVerificationResults,
  readStoredVerificationResult,
  runAndStoreVerification
} from "../../../src/runtime/verification/verification-store.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];
const HASH = "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc";

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-vstore-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("verification store", () => {
  it("stores verification_result under run verification layout and creates a verification checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_store");
    const result = await runAndStoreVerification({
      runId: "run_store",
      workspaceRoot: workspace,
      runRoot,
      commandId: "echo_ok",
      taskManifestHash: HASH,
      allowlist: {
        commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.stdout.write('ok')"] }]
      },
      runner: async () => ({
        exitCode: 0,
        stdout: Buffer.from("ok"),
        stderr: Buffer.alloc(0),
        durationMs: 5
      })
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.checkpoint.record.kind).toBe("verification");
    expect(result.capture.packet.checkpointId).toBe(result.checkpoint.record.checkpointId);

    const stored = await readStoredVerificationResult(runRoot, "echo_ok");
    expect(validateVerificationResult(stored).exitCode).toBe(0);
    const json = await readFile(join(runRoot, "verification", "echo_ok", "result.json"), "utf8");
    expect(json).not.toMatch(/"stdout"\s*:/);
    expect(existsSync(join(runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(runRoot, "ledger.json"))).toBe(false);

    const all = await loadStoredVerificationResults(runRoot);
    expect(all).toHaveLength(1);
  });

  it("fails unknown command ids before writing checkpoint, observation, or verification records", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_unknown");
    let ran = false;
    const result = await runAndStoreVerification({
      runId: "run_unknown",
      workspaceRoot: workspace,
      runRoot,
      commandId: "not_listed",
      taskManifestHash: HASH,
      allowlist: {
        commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.stdout.write('ok')"] }]
      },
      runner: async () => {
        ran = true;
        return {
          exitCode: 0,
          stdout: Buffer.from("should not run"),
          stderr: Buffer.alloc(0),
          durationMs: 1
        };
      }
    });

    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;
    expect(result.reason).toBe("unknown_command_id");
    expect(ran).toBe(false);
    expect(existsSync(join(runRoot, "checkpoints"))).toBe(false);
    expect(existsSync(join(runRoot, "observations"))).toBe(false);
    expect(existsSync(join(runRoot, "verification"))).toBe(false);
    // Entire run root should have no process-record writes for this failed path.
    if (existsSync(runRoot)) {
      expect(readdirSync(runRoot)).toEqual([]);
    }
  });
});
