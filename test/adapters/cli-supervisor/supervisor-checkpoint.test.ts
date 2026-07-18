import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { validateCheckpointRecord } from "../../../src/contracts/v2/checkpoint/index.js";
import { createBoundRunFixture } from "./active-run-fixture.js";

const execFileAsync = promisify(execFile);
const TSX_CLI = resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const ECHO_AGENT = resolve(process.cwd(), "test/fixtures/cli-supervisor/echo-agent.ts");
const MANIFEST_HASH = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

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

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("timed out waiting for condition");
    }
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-sup-ckpt-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "app.ts"), "export const v = 1;\n", "utf8");
  await execFileAsync("git", ["add", "app.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("cli-supervisor stored checkpoints", () => {
  it("stores checkpoint records and observation metadata from /np checkpoint", async () => {
    const workspace = await createGitWorkspace();
    await writeFile(join(workspace, "app.ts"), "export const v = 2;\n", "utf8");

    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_ckpt",
      runId: "run_ckpt",
      workspaceRoot: workspace,
      taskManifestHash: MANIFEST_HASH,
      pathPolicy: {
        allowedPathPatterns: ["app.ts"],
        forbiddenPathPatterns: []
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("agent work line");
    await waitFor(() => collected.text().includes("echo:agent work line"));

    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof checkpoint stored"));
    expect(collected.text()).toContain("proofEvidence=false");
    expect(collected.text()).not.toContain("echo:/np checkpoint");

    const session = attached.getSession();
    expect(session.checkpointCount).toBe(1);
    expect(session.lastCheckpoint?.stored).toBe(true);
    expect(session.lastCheckpoint?.id).toMatch(/^ckpt_/);
    expect(session.proofArtifactsWritten).toBe(false);

    const recordPath = session.lastCheckpoint?.recordPath;
    expect(recordPath).toBeTruthy();
    expect(recordPath).toMatch(/^checkpoints\/ckpt_/);
    const absoluteRecordPath = join(
      workspace,
      ".normproof",
      "runs",
      "run_ckpt",
      recordPath!
    );
    const recordRaw = await readFile(absoluteRecordPath, "utf8");
    const record = validateCheckpointRecord(JSON.parse(recordRaw));
    expect(record.parentCheckpointId).toBe("root");
    expect(recordRaw).not.toContain("diff --git");

    const obsPath = join(workspace, ".normproof", "runs", "run_ckpt", "observations", `observation-${record.checkpointId}.json`);
    expect(existsSync(obsPath)).toBe(true);
    const obs = JSON.parse(await readFile(obsPath, "utf8")) as { proofEvidence: boolean; diffPointer: { path: string } };
    expect(obs.proofEvidence).toBe(false);
    expect(obs.diffPointer.path).toContain("observations/");

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("checkpointCount=1"));
    expect(collected.text()).toContain(`lastCheckpoint=${record.checkpointId}`);

    expect(existsSync(join(workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(workspace, "ledger.json"))).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_ckpt", "verdict.json"))).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_ckpt", "ledger.json"))).toBe(false);

    attached.dispose();
  }, 20000);

  it("does not forward control lines and does not run gate or repair side effects", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_ckpt_2",
      workspaceRoot: workspace,
      taskManifestHash: MANIFEST_HASH,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("verification configuration is not configured"));
    await attached.writeUserLine("/np finalize");
    await waitFor(() => collected.text().includes("unknown /np command"));
    expect(collected.text()).not.toContain("echo:/np gate");
    expect(collected.text()).not.toContain("echo:/np finalize");
    expect(collected.text()).not.toContain("repair packet stored");
    expect(attached.getSession().proofArtifactsWritten).toBe(false);
    attached.dispose();
  }, 15000);

  it("fails checkpoint storage without a task manifest hash and keeps status and exit available", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_manifest_missing",
      workspaceRoot: workspace,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("task_manifest_hash_missing"));
    const runRoot = join(workspace, ".normproof", "runs", "run_manifest_missing");
    expect(existsSync(runRoot)).toBe(false);

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("status=attached"));
    await attached.writeUserLine("/np exit");
    await waitFor(() => collected.text().includes("normproof supervisor exiting"));
    expect(collected.text()).not.toContain("echo:/np checkpoint");
    attached.dispose();
  }, 20000);

  it("fails durable ownership before checkpoint storage writes a process record", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const runRoot = join(workspace, ".normproof", "runs", "run_ownership_missing");
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_ownership_missing",
      runId: "run_ownership_missing",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      deliveryOwnership: {
        runId: "run_ownership_missing",
        sessionId: "session_ownership_missing",
        leaseToken: "0".repeat(64),
        childProcessId: process.pid
      },
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("lease_missing"));
    expect(existsSync(runRoot)).toBe(false);
    expect(attached.getSession().checkpointCount).toBe(0);
    attached.dispose();
  }, 20000);

  it("renders a controlled storage failure and continues serialized command processing", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_storage_failure");
    await mkdir(runRoot, { recursive: true });
    await writeFile(join(runRoot, "observations"), "not a directory\n", "utf8");
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_storage_failure",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await expect(attached.writeUserLine("/np checkpoint")).resolves.toBeUndefined();
    await waitFor(() => collected.text().includes("observation_write_failed"));
    await expect(attached.writeUserLine("/np status")).resolves.toBeUndefined();
    await waitFor(() => collected.text().includes("status=attached"));
    expect(attached.getSession().checkpointCount).toBe(0);
    attached.dispose();
  }, 20000);

  it("fails closed after a successful checkpoint when durable projection cannot validate", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_projection_failure");
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const active = await createBoundRunFixture({
      runRoot,
      runId: "run_projection_failure",
      manifestHash: MANIFEST_HASH
    });
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_projection_failure",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      ...active,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof checkpoint stored"));
    expect(attached.getSession().checkpointCount).toBe(1);

    await mkdir(join(runRoot, "gate"), { recursive: true });
    await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof durable state invalid"));
    expect(collected.text()).toContain("normproof checkpoint stored");
    expect(collected.text()).toContain("operationOutcome=succeeded");
    expect(attached.getSession().durableStateValid).toBe(false);
    expect(attached.getSession().mutationsBlocked).toBe(true);
    // The last known valid projection is retained rather than guessing at the partial state.
    expect(attached.getSession().checkpointCount).toBe(1);

    await attached.writeUserLine("ordinary agent line after durable failure");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(collected.text()).not.toContain("echo:ordinary agent line after durable failure");

    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("reason=durable_state_invalid"));
    for (const command of ["start", "next", "approve", "stop"]) {
      await attached.writeUserLine(`/np ${command}`);
    }
    await waitFor(() => (collected.text().match(/reason=durable_state_invalid/g) ?? []).length >= 5);
    expect(existsSync(join(runRoot, "repair-control"))).toBe(false);
    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("durableStateValid=false"));
    await attached.writeUserLine("/np exit");
    await waitFor(() => collected.text().includes("normproof supervisor exiting"));
    attached.dispose();
  }, 20000);

  it("blocks further mutation when repair-control projection observation fails", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_repair_projection_failure");
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const active = await createBoundRunFixture({
      runRoot,
      runId: "run_repair_projection_failure",
      manifestHash: MANIFEST_HASH
    });
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_repair_projection_failure",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: MANIFEST_HASH,
      ...active,
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof checkpoint stored"));
    expect(attached.getSession().checkpointCount).toBe(1);

    await mkdir(join(runRoot, "repair-control"), { recursive: true });
    await writeFile(join(runRoot, "repair-control", "unexpected.txt"), "invalid layout\n", "utf8");
    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof durable state invalid"));
    expect(collected.text()).toContain("durableStateInvalidReason=repair_control_layout_invalid");
    expect(attached.getSession().durableStateValid).toBe(false);
    expect(attached.getSession().mutationsBlocked).toBe(true);
    expect(attached.getSession().checkpointCount).toBe(1);

    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("reason=durable_state_invalid"));
    expect(attached.getSession().checkpointCount).toBe(1);
    await attached.writeUserLine("/np exit");
    await waitFor(() => collected.text().includes("normproof supervisor exiting"));
    attached.dispose();
  }, 20000);
});
