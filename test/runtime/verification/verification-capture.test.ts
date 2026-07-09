import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  BoundedStreamBuffer,
  captureVerificationCommand,
  defaultCommandRunner,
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
  it("bounds stream buffers while receiving and keeps pointer files within limits", async () => {
    const buffer = new BoundedStreamBuffer(100);
    // Simulate many large chunks after the limit.
    for (let i = 0; i < 50; i += 1) {
      buffer.push(Buffer.alloc(1000, 0x61));
    }
    expect(buffer.byteLength).toBe(100);
    expect(buffer.peakRetainedBytes).toBe(100);
    expect(buffer.truncated).toBe(true);
    expect(buffer.toBuffer().byteLength).toBe(100);

    const workspace = await mkdtemp(join(tmpdir(), "np-cap-ws-"));
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    tempDirs.push(workspace);

    const runner: CommandRunner = async ({ maxStdoutBytes, maxStderrBytes }) => {
      const stdout = new BoundedStreamBuffer(maxStdoutBytes);
      const stderr = new BoundedStreamBuffer(maxStderrBytes);
      for (let i = 0; i < 200; i += 1) {
        stdout.push(Buffer.alloc(4096, 0x78));
        stderr.push(Buffer.alloc(2048, 0x79));
      }
      return {
        exitCode: 0,
        stdout: stdout.toBuffer(),
        stderr: stderr.toBuffer(),
        durationMs: 12,
        stdoutTruncated: stdout.truncated,
        stderrTruncated: stderr.truncated,
        peakStdoutRetainedBytes: stdout.peakRetainedBytes,
        peakStderrRetainedBytes: stderr.peakRetainedBytes
      };
    };

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      maxStdoutBytes: 100,
      maxStderrBytes: 80,
      runner
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.packet.truncated).toBe(true);
    expect(result.peakStdoutRetainedBytes).toBeLessThanOrEqual(100);
    expect(result.peakStderrRetainedBytes).toBeLessThanOrEqual(80);
    expect(result.packet.stdoutPointer).toContain("verification/echo_ok/stdout.txt");

    const validated = validateVerificationResult(result.packet);
    expect(validated.commandId).toBe("echo_ok");
    const json = await readFile(result.resultPath, "utf8");
    expect(JSON.parse(json).stdout).toBeUndefined();
    expect(JSON.parse(json).stderr).toBeUndefined();

    const stdout = await readFile(result.stdoutAbsolutePath);
    const stderr = await readFile(result.stderrAbsolutePath);
    expect(stdout.byteLength).toBeLessThanOrEqual(100);
    expect(stderr.byteLength).toBeLessThanOrEqual(80);
  });

  it("bounds defaultCommandRunner output while the child process streams", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-cap-default-"));
    tempDirs.push(workspace);
    // Generate far more than the limit; runner must not retain it all.
    const run = await defaultCommandRunner({
      argv: [
        "node",
        "-e",
        "for (let i = 0; i < 5000; i++) { process.stdout.write('x'.repeat(1000)); process.stderr.write('y'.repeat(500)); }"
      ],
      cwd: workspace,
      maxStdoutBytes: 256,
      maxStderrBytes: 128
    });
    expect(run.stdout.byteLength).toBeLessThanOrEqual(256);
    expect(run.stderr.byteLength).toBeLessThanOrEqual(128);
    expect(run.stdoutTruncated).toBe(true);
    expect(run.stderrTruncated).toBe(true);
    expect(run.peakStdoutRetainedBytes).toBeLessThanOrEqual(256);
    expect(run.peakStderrRetainedBytes).toBeLessThanOrEqual(128);
    expect(run.exitCode).toBe(0);
  }, 15000);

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
        return {
          exitCode: 0,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        };
      }
    });
    expect(result.status).toBe("failed");
    expect(ran).toBe(false);
  });
});
