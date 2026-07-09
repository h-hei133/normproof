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
    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("normproof verification stored"));
    expect(collected.text()).not.toContain("echo:/np verify");

    const sessionAfterVerify = attached.getSession();
    expect(sessionAfterVerify.lastVerificationId).toBe("typecheck");
    expect(sessionAfterVerify.proofArtifactsWritten).toBe(false);

    const resultPath = join(
      workspace,
      ".normproof",
      "runs",
      "run_ver",
      "verification",
      "typecheck",
      "result.json"
    );
    const packet = validateVerificationResult(JSON.parse(await readFile(resultPath, "utf8")));
    expect(packet.exitCode).toBe(0);

    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("normproof gate result stored"));
    expect(collected.text()).toContain("status=continue_allowed");
    expect(collected.text()).toContain("repair packets are not sent");
    expect(attached.getSession().lastGateStatus).toBe("continue_allowed");

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("lastVerificationId=typecheck"));
    expect(collected.text()).toContain("lastGateStatus=continue_allowed");

    expect(existsSync(join(workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(workspace, "ledger.json"))).toBe(false);
    attached.dispose();
  }, 30000);

  it("returns controlled error for unknown verify id without writing verification checkpoints", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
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
});
