import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { validateRepairPacket } from "../../../src/contracts/v2/agent-protocol/index.js";

const execFileAsync = promisify(execFile);
const TSX_CLI = resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const ECHO_AGENT = resolve(process.cwd(), "test/fixtures/cli-supervisor/echo-agent.ts");
const HASH = "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";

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

async function waitFor(predicate: () => boolean, timeoutMs = 10000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-sup-repair-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "app.ts"), "export const v = 1;\n", "utf8");
  await execFileAsync("git", ["add", "app.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

describe("cli-supervisor repair packets", () => {
  it("stores a repair_packet via /np repair after a repair_required gate", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_repair",
      runId: "run_repair_sup",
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

    await attached.writeUserLine("/np repair");
    await waitFor(() => collected.text().includes("normproof repair packet stored"));
    expect(collected.text()).toContain("not sent automatically");
    expect(collected.text()).toContain("not automatically executed");
    expect(collected.text()).toContain("/np send repair");
    expect(collected.text()).not.toContain("never sent");
    expect(collected.text()).not.toContain("echo:/np repair");
    const repairStored = collected.text();
    const packetPathMatch = repairStored.match(/resultPath=([^\n]+)/);
    expect(packetPathMatch).toBeTruthy();

    const session = attached.getSession();
    expect(session.lastRepairPacketId).toBeTruthy();
    expect(session.proofArtifactsWritten).toBe(false);

    const repairId = session.lastRepairPacketId!;
    const path = join(workspace, ".normproof", "runs", "run_repair_sup", "repair", `${repairId}.json`);
    const packet = validateRepairPacket(JSON.parse(await readFile(path, "utf8")));
    expect(packet.status).toBe("ready");
    expect(packet.requiredEvidenceIds).toContain("typecheck");

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes(`lastRepairPacketId=${repairId}`));

    expect(existsSync(join(workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(workspace, "ledger.json"))).toBe(false);
    attached.dispose();
  }, 40000);

  it("returns controlled errors when gate is missing or repair is not needed", async () => {
    const workspace = await createGitWorkspace();
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      runId: "run_repair_err",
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
    await attached.writeUserLine("/np repair");
    await waitFor(() => collected.text().includes("normproof repair failed"));
    expect(collected.text()).toMatch(/gate_missing|no stored gate/);

    await attached.writeUserLine("/np verify typecheck");
    await waitFor(() => collected.text().includes("normproof verification stored"));
    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("status=continue_allowed"));
    await attached.writeUserLine("/np repair");
    await waitFor(() => collected.text().includes("gate_not_repair_required"));
    expect(collected.text()).not.toContain("echo:/np repair");
    attached.dispose();
  }, 40000);
});
