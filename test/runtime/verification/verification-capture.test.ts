import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  captureVerificationCommand,
  type CommandRunner
} from "../../../src/runtime/verification/verification-capture.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const allowlist = {
  commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.stdout.write('hello')"] }]
};

describe("verification capture", () => {
  it("captures allowlisted argv command with bounded pointer files and no raw bodies in JSON", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-cap-ws-"));
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    tempDirs.push(workspace);

    const big = "x".repeat(2000);
    const runner: CommandRunner = async () => ({
      exitCode: 0,
      stdout: Buffer.from(`${big}\n`),
      stderr: Buffer.from("warn\n"),
      durationMs: 12
    });

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      maxStdoutBytes: 100,
      maxStderrBytes: 100,
      runner
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.proofEvidence).toBe(false);
    expect(result.packet.exitCode).toBe(0);
    expect(result.packet.durationMs).toBe(12);
    expect(result.packet.truncated).toBe(true);
    expect(result.packet.stdoutPointer).toContain("verification/echo_ok/stdout.txt");
    expect(result.packet.stderrPointer).toContain("verification/echo_ok/stderr.txt");

    const validated = validateVerificationResult(result.packet);
    expect(validated.commandId).toBe("echo_ok");
    const json = await readFile(result.resultPath, "utf8");
    expect(json).not.toContain(big);
    expect(JSON.parse(json).stdout).toBeUndefined();
    expect(JSON.parse(json).stderr).toBeUndefined();

    const stdout = await readFile(result.stdoutAbsolutePath);
    expect(stdout.byteLength).toBeLessThanOrEqual(100);
  });

  it("rejects unknown command ids without spawning", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-cap-ws-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    let ran = false;
    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "not_listed",
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      runner: async () => {
        ran = true;
        return { exitCode: 0, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), durationMs: 1 };
      }
    });
    expect(result.status).toBe("failed");
    expect(ran).toBe(false);
  });
});
