import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { promisify } from "node:util";
import { validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  BoundedStreamBuffer,
  captureVerificationCommand,
  DEFAULT_OUTPUT_BYTE_LIMIT,
  defaultCommandRunner,
  type CommandRunner
} from "../../../src/runtime/verification/verification-capture.js";
import { captureWorkspaceRevision } from "../../../src/runtime/checkpoint/workspace-revision.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";

const tempDirs: string[] = [];
const execFileAsync = promisify(execFile);

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const allowlist = {
  commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.stdout.write('hello')"] }]
};

async function createGitWorkspace(prefix: string): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("verification capture", () => {
  it("stores truthful bounded command and exit-code evidence leaves", async () => {
    const workspace = await createGitWorkspace("np-cap-proof-leaves-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_proof_leaves",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      runner: async () => ({
        exitCode: 7,
        stdout: Buffer.from("output"),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    const commandBytes = Buffer.from(allowlist.commands[0]!.argv.join(" "));
    const exitCodeBytes = Buffer.from("7");
    expect(result.meta).toMatchObject({
      commandPointer: "verification/echo_ok/verification_proof_leaves/command.txt",
      commandByteSize: commandBytes.byteLength,
      commandHash: createHash("sha256").update(commandBytes).digest("hex"),
      exitCodePointer: "verification/echo_ok/verification_proof_leaves/exit-code.txt",
      exitCodeByteSize: exitCodeBytes.byteLength,
      exitCodeHash: createHash("sha256").update(exitCodeBytes).digest("hex")
    });
    expect(await readFile(join(runRoot, result.meta.commandPointer!))).toEqual(commandBytes);
    expect(await readFile(join(runRoot, result.meta.exitCodePointer!))).toEqual(exitCodeBytes);
  });

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    16 * 1024 * 1024 + 1
  ])("rejects invalid output limit %s before invoking the command runner", async (limit) => {
    const workspace = await createGitWorkspace("np-cap-invalid-limit-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;
    let ran = false;

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_invalid_limit",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      maxStdoutBytes: limit,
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

    expect(result).toMatchObject({ status: "failed", reason: "invalid_limit" });
    expect(ran).toBe(false);
  });

  it("keeps default output limits and accepts zero as fully truncated", async () => {
    const workspace = await createGitWorkspace("np-cap-zero-limit-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;
    let defaults: { stdout: number; stderr: number } | null = null;
    const defaultResult = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_default_limit",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      runner: async ({ maxStdoutBytes, maxStderrBytes }) => {
        defaults = { stdout: maxStdoutBytes, stderr: maxStderrBytes };
        return {
          exitCode: 0,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        };
      }
    });
    expect(defaultResult.status).toBe("ok");
    expect(defaults).toEqual({
      stdout: DEFAULT_OUTPUT_BYTE_LIMIT,
      stderr: DEFAULT_OUTPUT_BYTE_LIMIT
    });

    const zeroResult = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_zero_limit",
      createdAt: "2026-07-10T00:00:01.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      maxStdoutBytes: 0,
      maxStderrBytes: 0,
      runner: async () => ({
        exitCode: 0,
        stdout: Buffer.from("stdout"),
        stderr: Buffer.from("stderr"),
        durationMs: 1
      })
    });
    expect(zeroResult.status).toBe("ok");
    if (zeroResult.status !== "ok") return;
    expect(zeroResult.packet.truncated).toBe(true);
    expect((await readFile(zeroResult.stdoutAbsolutePath)).byteLength).toBe(0);
    expect((await readFile(zeroResult.stderrAbsolutePath)).byteLength).toBe(0);
  });

  it("returns verification_write_failed when a pointer file cannot be written", async () => {
    const workspace = await createGitWorkspace("np-cap-pointer-fail-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const recordRoot = join(runRoot, "verification", "echo_ok", "verification_pointer_fail");
    await mkdir(join(recordRoot, "stdout.txt"), { recursive: true });
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_pointer_fail",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      runner: async () => ({
        exitCode: 0,
        stdout: Buffer.from("output"),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });

    expect(result).toMatchObject({ status: "failed", reason: "verification_write_failed" });
  });

  it.each(["result.json", "meta.json"])(
    "returns verification_write_failed when %s cannot be replaced",
    async (blockedName) => {
      const workspace = await createGitWorkspace("np-cap-json-fail-");
      const runRoot = join(workspace, ".normproof", "runs", "run_v");
      const recordRoot = join(runRoot, "verification", "echo_ok", `verification_${blockedName[0]}_fail`);
      await mkdir(join(recordRoot, blockedName), { recursive: true });
      const revision = await captureWorkspaceRevision(workspace);
      expect(revision.status).toBe("ok");
      if (revision.status !== "ok") return;

      const result = await captureVerificationCommand({
        runId: "run_v",
        checkpointId: "ckpt_verification_1",
        commandId: "echo_ok",
        recordId: `verification_${blockedName[0]}_fail`,
        createdAt: "2026-07-10T00:00:00.000Z",
        checkpointWorkspaceRevision: revision.revision,
        allowlist,
        runRoot,
        workspaceRoot: workspace,
        runner: async () => ({
          exitCode: 0,
          stdout: Buffer.from("output"),
          stderr: Buffer.alloc(0),
          durationMs: 1
        })
      });

      expect(result).toMatchObject({ status: "failed", reason: "verification_write_failed" });
      expect((await loadStoredVerificationResults(runRoot, "run_v")).status).toBe("failed");
    }
  );

  it("rejects a verification record directory symlink outside runRoot before spawning", async () => {
    const workspace = await createGitWorkspace("np-cap-link-");
    const outside = await mkdtemp(join(tmpdir(), "np-cap-link-outside-"));
    tempDirs.push(outside);
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const recordRoot = join(runRoot, "verification", "echo_ok", "verification_echo_ok_link");
    await mkdir(join(runRoot, "verification", "echo_ok"), { recursive: true });
    await symlink(outside, recordRoot, "dir");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;
    let ran = false;

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "verification_echo_ok_link",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
      allowlist,
      runRoot,
      workspaceRoot: workspace,
      runner: async () => {
        ran = true;
        return {
          exitCode: 0,
          stdout: Buffer.from("outside"),
          stderr: Buffer.alloc(0),
          durationMs: 1
        };
      }
    });

    expect(result).toMatchObject({ status: "failed", reason: "path_escape" });
    expect(ran).toBe(false);
    await expect(access(join(outside, "stdout.txt"))).rejects.toMatchObject({ code: "ENOENT" });
  });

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

    const workspace = await createGitWorkspace("np-cap-ws-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;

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
      recordId: "verification_echo_ok_a",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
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
    expect(result.packet.stdoutPointer).toContain(
      "verification/echo_ok/verification_echo_ok_a/stdout.txt"
    );
    expect(result.meta.recordId).toBe("verification_echo_ok_a");
    expect(result.meta.stale).toBe(false);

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
    const workspace = await createGitWorkspace("np-cap-ws-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;
    let ran = false;
    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "not_listed",
      recordId: "verification_not_listed_a",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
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

  it("rejects a path-like record id before spawning", async () => {
    const workspace = await createGitWorkspace("np-cap-path-");
    const runRoot = join(workspace, ".normproof", "runs", "run_v");
    const revision = await captureWorkspaceRevision(workspace);
    expect(revision.status).toBe("ok");
    if (revision.status !== "ok") return;
    let ran = false;

    const result = await captureVerificationCommand({
      runId: "run_v",
      checkpointId: "ckpt_verification_1",
      commandId: "echo_ok",
      recordId: "../../../../escape",
      createdAt: "2026-07-10T00:00:00.000Z",
      checkpointWorkspaceRevision: revision.revision,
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

    expect(result).toMatchObject({ status: "failed", reason: "invalid_record_id" });
    expect(ran).toBe(false);
  });
});
