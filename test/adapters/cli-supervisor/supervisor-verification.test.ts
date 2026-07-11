import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { validateGateResult, validateVerificationResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";

const execFileAsync = promisify(execFile);
const TSX_CLI = resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const ECHO_AGENT = resolve(process.cwd(), "test/fixtures/cli-supervisor/echo-agent.ts");
const HASH = "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function collect(stream: PassThrough): { text: () => string } {
  let raw = "";
  stream.on("data", (chunk: Buffer | string) => {
    raw += typeof chunk === "string" ? chunk : chunk.toString("utf8");
  });
  return { text: () => raw };
}

async function waitFor(predicate: () => boolean, timeoutMs = 8000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-sup-ver-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "app.ts"), "export const v = 1;\n", "utf8");
  await execFileAsync("git", ["add", "app.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("cli-supervisor verification and gate", () => {
  it("runs /np verify and /np gate when verification config is present", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_ver",
      runId: "run_ver",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.stdout.write('ok')"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify 1");
    await waitFor(() => collected.text().includes("normproof verification stored"));
    expect(collected.text()).not.toContain("echo:/np verify");

    const sessionAfterVerify = attached.getSession();
    expect(sessionAfterVerify.lastVerificationCommandId).toBe("typecheck");
    expect(sessionAfterVerify.lastVerificationRecordId).toBeTruthy();
    expect(sessionAfterVerify.lastVerificationRecordId).not.toBe("typecheck");
    expect(sessionAfterVerify.lastVerificationId).toBe("typecheck");
    expect(sessionAfterVerify.proofArtifactsWritten).toBe(false);

    const runRoot = join(workspace, ".normproof", "runs", "run_ver");
    const loaded = await loadStoredVerificationResults(runRoot, "run_ver");
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    const packet = validateVerificationResult(loaded.records[0]!.packet);
    expect(packet.exitCode).toBe(0);
    expect(packet.commandId).toBe("typecheck");
    expect(existsSync(join(runRoot, "verification", "1"))).toBe(false);

    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("normproof gate result stored"));
    expect(collected.text()).toContain("status=continue_allowed");
    expect(collected.text()).toContain("repair packets are not sent automatically");
    expect(collected.text()).not.toContain("repair packets are never sent");
    expect(attached.getSession().lastGateStatus).toBe("continue_allowed");

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("lastVerificationCommandId=typecheck"));
    expect(collected.text()).toMatch(/lastVerificationRecordId=verification_/);
    expect(collected.text()).toContain("lastGateStatus=continue_allowed");
    expect(collected.text()).toContain("verificationAliases=1=typecheck");

    expect(existsSync(join(workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(workspace, "ledger.json"))).toBe(false);
    attached.dispose();
  }, 30000);

  it("rejects unknown numeric aliases without executing or storing a command", async () => {
    const workspace = await createGitWorkspace();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_alias_unknown",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input: new PassThrough(), output }
    });
    await waitFor(() => collected.text().includes("echo-agent ready"));
    for (const alias of ["0", "2", "999"]) {
      await attached.writeUserLine(`/np verify ${alias}`);
      await waitFor(() => collected.text().includes(`unknown_command_alias=${alias}`));
    }
    const runRoot = join(workspace, ".normproof", "runs", "run_alias_unknown");
    expect(existsSync(join(runRoot, "verification"))).toBe(false);
    expect(existsSync(join(runRoot, "checkpoints"))).toBe(false);
    expect(attached.getSession().lastVerificationId).toBeNull();
    attached.dispose();
  }, 20000);

  it("returns controlled error for unknown verify id without writing verification checkpoints", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_ver_unknown",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify not_listed");
    await waitFor(() => collected.text().includes("normproof verification failed"));
    expect(collected.text()).toMatch(/unknown_command_id|not allowlisted|not_listed/);
    expect(collected.text()).not.toContain("echo:/np verify");

    const runRoot = join(workspace, ".normproof", "runs", "run_ver_unknown");
    expect(existsSync(join(runRoot, "verification"))).toBe(false);
    expect(existsSync(join(runRoot, "checkpoints"))).toBe(false);
    expect(existsSync(join(runRoot, "observations"))).toBe(false);
    expect(attached.getSession().lastVerificationId).toBeNull();
    expect(attached.getSession().proofArtifactsWritten).toBe(false);
    attached.dispose();
  }, 20000);

  it("returns controlled errors when verification config is missing", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_ver_missing",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("verification configuration is not configured"));
    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("verification configuration is not configured"));
    expect(collected.text()).not.toContain("echo:/np verify");
    expect(collected.text()).not.toContain("echo:/np gate");
    attached.dispose();
  }, 20000);

  it("returns repair_required when required verification failed", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_ver_fail",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(2)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("normproof verification stored"));
    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("status=repair_required"));
    expect(attached.getSession().lastGateStatus).toBe("repair_required");

    const gateFiles = join(workspace, ".normproof", "runs", "run_ver_fail", "gate");
    // at least one gate file
    expect(existsSync(gateFiles)).toBe(true);
    attached.dispose();
  }, 30000);

  it("binds multiple verification commands to one checkpoint for gate selection", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_multi_verification",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [
            { commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] },
            { commandId: "unit_tests", argv: ["node", "-e", "process.exit(0)"] }
          ]
        },
        requiredEvidenceIds: ["typecheck", "unit_tests"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("commandId=typecheck"));
    const checkpointId = attached.getSession().lastCheckpoint?.id;
    await attached.writeUserLine("/np verify unit_tests");
    await waitFor(() => collected.text().includes("commandId=unit_tests"));
    expect(attached.getSession().lastCheckpoint?.id).toBe(checkpointId);
    expect(attached.getSession().checkpointCount).toBe(1);

    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("status=continue_allowed"));
    attached.dispose();
  }, 30000);

  it("fails verification without a task manifest hash before writing records", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_verify_manifest_missing",
      workspaceRoot: workspace,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("task_manifest_hash_missing"));
    expect(existsSync(join(workspace, ".normproof", "runs", "run_verify_manifest_missing"))).toBe(
      false
    );
    attached.dispose();
  }, 20000);

  it("fails gate construction without a stored checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_gate_checkpoint_missing",
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("checkpoint_missing"));
    expect(existsSync(join(workspace, ".normproof", "runs", "run_gate_checkpoint_missing", "gate"))).toBe(false);
    attached.dispose();
  }, 20000);

  it("fails gate construction when stored verification JSON is invalid", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const runId = "run_gate_invalid_verification";
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId,
      workspaceRoot: workspace,
      taskManifestHash: HASH,
      verification: {
        allowlist: {
          commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
        },
        requiredEvidenceIds: ["typecheck"]
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof checkpoint stored"));
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const resultDir = join(runRoot, "verification", "typecheck");
    await import("node:fs/promises").then(({ mkdir }) => mkdir(resultDir, { recursive: true }));
    await writeFile(join(resultDir, "result.json"), "not json\n", "utf8");

    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("verification_record_invalid"));
    expect(existsSync(join(runRoot, "gate"))).toBe(false);
    expect(collected.text()).not.toContain("status=repair_required");
    attached.dispose();
  }, 20000);
});
