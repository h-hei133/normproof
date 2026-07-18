import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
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

async function createPointerFixture(maxStdoutBytes = 8) {
  const workspace = await createGitWorkspace();
  const runId = `run_pointer_${maxStdoutBytes}`;
  const runRoot = join(workspace, ".normproof", "runs", runId);
  const result = await runAndStoreVerification({
    runId,
    workspaceRoot: workspace,
    runRoot,
    commandId: "echo_ok",
    recordId: "verification_echo_ok_pointer",
    createdAt: "2026-07-10T00:00:00.000Z",
    taskManifestHash: HASH,
    maxStdoutBytes,
    maxStderrBytes: 8,
    allowlist: {
      commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.exit(0)"] }]
    },
    runner: async () => ({
      exitCode: 0,
      stdout: Buffer.from("out"),
      stderr: Buffer.from("err"),
      durationMs: 1
    })
  });
  if (result.status !== "ok") throw new Error(result.message);
  return { workspace, runId, runRoot, result };
}

async function rewriteStdoutPointer(
  fixture: Awaited<ReturnType<typeof createPointerFixture>>,
  pointer: string
): Promise<void> {
  const packet = JSON.parse(await readFile(fixture.result.capture.resultPath, "utf8")) as {
    stdoutPointer: string;
  };
  const meta = JSON.parse(await readFile(fixture.result.capture.metaPath, "utf8")) as {
    stdoutPointer: string;
  };
  packet.stdoutPointer = pointer;
  meta.stdoutPointer = pointer;
  await writeFile(fixture.result.capture.resultPath, `${JSON.stringify(packet)}\n`, "utf8");
  await writeFile(fixture.result.capture.metaPath, `${JSON.stringify(meta)}\n`, "utf8");
}

describe("verification store", () => {
  it("rejects partial proof leaf metadata", async () => {
    const fixture = await createPointerFixture();
    const meta = JSON.parse(await readFile(fixture.result.capture.metaPath, "utf8")) as Record<string, unknown>;
    delete meta.commandHash;
    await writeFile(fixture.result.capture.metaPath, `${JSON.stringify(meta)}\n`, "utf8");

    expect(await loadStoredVerificationResults(fixture.runRoot, fixture.runId)).toMatchObject({
      status: "failed",
      reason: "verification_meta_invalid"
    });
  });

  it("loads intact bounded pointer files", async () => {
    const fixture = await createPointerFixture();

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded.status).toBe("ok");
  });

  it.each([
    ["stdout", "verification_pointer_missing", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => rm(fixture.result.capture.stdoutAbsolutePath)],
    ["stderr", "verification_pointer_missing", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => rm(fixture.result.capture.stderrAbsolutePath)],
    ["command", "verification_pointer_missing", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => rm(join(fixture.runRoot, fixture.result.capture.meta.commandPointer!))],
    ["exit code", "verification_pointer_missing", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => rm(join(fixture.runRoot, fixture.result.capture.meta.exitCodePointer!))]
  ])("fails when the %s pointer file is missing", async (_stream, reason, damage) => {
    const fixture = await createPointerFixture();
    await damage(fixture);

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded).toMatchObject({ status: "failed", reason });
  });

  it.each([
    ["stdout", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => writeFile(fixture.result.capture.stdoutAbsolutePath, "bad", "utf8")],
    ["stderr", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => writeFile(fixture.result.capture.stderrAbsolutePath, "bad", "utf8")],
    ["command", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => writeFile(
      join(fixture.runRoot, fixture.result.capture.meta.commandPointer!),
      Buffer.alloc(fixture.result.capture.meta.commandByteSize!, 0)
    )],
    ["exit code", (fixture: Awaited<ReturnType<typeof createPointerFixture>>) => writeFile(
      join(fixture.runRoot, fixture.result.capture.meta.exitCodePointer!),
      Buffer.from("1")
    )]
  ])("fails when the %s pointer hash no longer matches", async (_stream, damage) => {
    const fixture = await createPointerFixture();
    await damage(fixture);

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded).toMatchObject({
      status: "failed",
      reason: "verification_pointer_hash_mismatch"
    });
  });

  it("rejects a pointer path outside its verification record directory", async () => {
    const fixture = await createPointerFixture();
    await rewriteStdoutPointer(
      fixture,
      "verification/echo_ok/another_record/stdout.txt"
    );

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded).toMatchObject({ status: "failed", reason: "verification_pointer_invalid" });
  });

  it("rejects an absolute pointer path", async () => {
    const fixture = await createPointerFixture();
    await rewriteStdoutPointer(fixture, join(tmpdir(), "absolute-stdout.txt"));

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded).toMatchObject({ status: "failed", reason: "verification_pointer_invalid" });
  });

  it("rejects a pointer file larger than its recorded limit", async () => {
    const fixture = await createPointerFixture(4);
    await writeFile(fixture.result.capture.stdoutAbsolutePath, "12345", "utf8");

    const loaded = await loadStoredVerificationResults(fixture.runRoot, fixture.runId);

    expect(loaded).toMatchObject({ status: "failed", reason: "verification_pointer_oversized" });
  });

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

    const stored = await readStoredVerificationResult(
      runRoot,
      "echo_ok",
      result.capture.recordId
    );
    expect(validateVerificationResult(stored).exitCode).toBe(0);
    const json = await readFile(result.capture.resultPath, "utf8");
    expect(json).not.toMatch(/"stdout"\s*:/);
    expect(existsSync(join(runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(runRoot, "ledger.json"))).toBe(false);

    const loaded = await loadStoredVerificationResults(runRoot, "run_store");
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0]!.meta.checkpointWorkspaceRevision).toEqual(
      result.checkpoint.record.workspaceRevision
    );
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

  it("rejects a malformed record id before creating a checkpoint or running the command", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_bad_record");
    let ran = false;

    const result = await runAndStoreVerification({
      runId: "run_bad_record",
      workspaceRoot: workspace,
      runRoot,
      commandId: "echo_ok",
      recordId: "../bad",
      taskManifestHash: HASH,
      allowlist: {
        commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.exit(0)"] }]
      },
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
    expect(existsSync(runRoot)).toBe(false);
  });

  it("rejects invalid limits before creating a checkpoint or running the command", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_bad_limit");
    let ran = false;

    const result = await runAndStoreVerification({
      runId: "run_bad_limit",
      workspaceRoot: workspace,
      runRoot,
      commandId: "echo_ok",
      taskManifestHash: HASH,
      maxStderrBytes: Number.POSITIVE_INFINITY,
      allowlist: {
        commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.exit(0)"] }]
      },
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
    expect(existsSync(runRoot)).toBe(false);
  });

  it("fails closed instead of skipping invalid verification JSON", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_verification");
    const resultDir = join(runRoot, "verification", "typecheck", "verification_typecheck_bad");
    await mkdir(resultDir, { recursive: true });
    await writeFile(join(resultDir, "result.json"), "not json\n", "utf8");

    const loaded = await loadStoredVerificationResults(runRoot, "run_invalid_verification");

    expect(loaded).toMatchObject({
      status: "failed",
      reason: "verification_record_invalid",
      commandId: "typecheck"
    });
  });

  it("rejects verification records from another run", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_active");
    const recordId = "verification_typecheck_other";
    const resultDir = join(runRoot, "verification", "typecheck", recordId);
    await mkdir(resultDir, { recursive: true });
    await writeFile(
      join(resultDir, "result.json"),
      `${JSON.stringify({
        type: "normproof.verification_result",
        version: "2.1",
        runId: "run_other",
        checkpointId: "ckpt_verification_1",
        commandId: "typecheck",
        commandText: "npm run typecheck",
        exitCode: 0,
        stdoutPointer: "verification/typecheck/stdout.txt",
        stderrPointer: "verification/typecheck/stderr.txt",
        truncated: false,
        durationMs: 1
      })}\n`,
      "utf8"
    );
    await writeFile(
      join(resultDir, "meta.json"),
      `${JSON.stringify({
        recordId,
        createdAt: "2026-07-10T00:00:00.000Z",
        runId: "run_other",
        checkpointId: "ckpt_verification_1",
        commandId: "typecheck",
        checkpointWorkspaceRevision: {
          headSha: "abcdef1",
          dirtyDiffHash: "1234567890abcdef"
        },
        postExecutionWorkspaceRevision: {
          headSha: "abcdef1",
          dirtyDiffHash: "1234567890abcdef"
        },
        stale: false,
        resultPath: `verification/typecheck/${recordId}/result.json`,
        stdoutPointer: `verification/typecheck/${recordId}/stdout.txt`,
        stderrPointer: `verification/typecheck/${recordId}/stderr.txt`,
        proofEvidence: false,
        proofTruth: false
      })}\n`,
      "utf8"
    );

    const loaded = await loadStoredVerificationResults(runRoot, "run_active");

    expect(loaded).toMatchObject({
      status: "failed",
      reason: "verification_run_mismatch",
      commandId: "typecheck"
    });
  });

  it("preserves repeated command history for one checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_history";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    for (const [recordId, exitCode] of [
      ["verification_echo_ok_a", 1],
      ["verification_echo_ok_b", 0]
    ] as const) {
      const stored = await runAndStoreVerification({
        runId,
        workspaceRoot: workspace,
        runRoot,
        checkpointId: checkpoint.record.checkpointId,
        commandId: "echo_ok",
        recordId,
        createdAt: "2026-07-10T00:00:00.000Z",
        taskManifestHash: HASH,
        allowlist: {
          commands: [{ commandId: "echo_ok", argv: ["node", "-e", "process.exit(0)"] }]
        },
        runner: async () => ({
          exitCode,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        })
      });
      expect(stored.status).toBe("ok");
    }

    const loaded = await loadStoredVerificationResults(runRoot, runId);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records.map((record) => record.meta.recordId)).toEqual([
      "verification_echo_ok_a",
      "verification_echo_ok_b"
    ]);
  });

  it("marks a successful command stale when it changes the workspace", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_stale";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    const stored = await runAndStoreVerification({
      runId,
      workspaceRoot: workspace,
      runRoot,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "mutate",
      recordId: "verification_mutate_a",
      createdAt: "2026-07-10T00:00:00.000Z",
      taskManifestHash: HASH,
      allowlist: {
        commands: [{ commandId: "mutate", argv: ["node", "-e", "process.exit(0)"] }]
      },
      runner: async () => {
        await writeFile(join(workspace, "a.ts"), "export const changed = true;\n", "utf8");
        return {
          exitCode: 0,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        };
      }
    });

    expect(stored.status).toBe("ok");
    if (stored.status !== "ok") return;
    expect(stored.capture.meta.stale).toBe(true);
    expect(stored.capture.meta.postExecutionWorkspaceRevision).not.toEqual(
      checkpoint.record.workspaceRevision
    );
  });

  it("distinguishes missing packet, missing meta, and invalid meta", async () => {
    async function storedRecord(runId: string) {
      const workspace = await createGitWorkspace();
      const runRoot = join(workspace, ".normproof", "runs", runId);
      const stored = await runAndStoreVerification({
        runId,
        workspaceRoot: workspace,
        runRoot,
        commandId: "typecheck",
        recordId: `verification_typecheck_${runId}`,
        createdAt: "2026-07-10T00:00:00.000Z",
        taskManifestHash: HASH,
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        runner: async () => ({
          exitCode: 0,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        })
      });
      expect(stored.status).toBe("ok");
      if (stored.status !== "ok") throw new Error("verification setup failed");
      return { workspace, runRoot, stored };
    }

    const packetMissing = await storedRecord("run_packet_missing");
    await rm(packetMissing.stored.capture.resultPath);
    expect(
      await loadStoredVerificationResults(packetMissing.runRoot, "run_packet_missing")
    ).toMatchObject({ status: "failed", reason: "verification_record_missing" });

    const metaMissing = await storedRecord("run_meta_missing");
    await rm(metaMissing.stored.capture.metaPath);
    expect(await loadStoredVerificationResults(metaMissing.runRoot, "run_meta_missing")).toMatchObject(
      { status: "failed", reason: "verification_meta_missing" }
    );

    const metaInvalid = await storedRecord("run_meta_invalid");
    await writeFile(metaInvalid.stored.capture.metaPath, "not json\n", "utf8");
    expect(await loadStoredVerificationResults(metaInvalid.runRoot, "run_meta_invalid")).toMatchObject(
      { status: "failed", reason: "verification_meta_invalid" }
    );
  });
});
