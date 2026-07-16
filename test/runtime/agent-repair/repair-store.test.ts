import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { validateRepairPacket } from "../../../src/contracts/v2/agent-protocol/index.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import {
  buildAndStoreRepairFromLatestGate,
  loadStoredRepairRecord,
  readStoredRepairPacket
} from "../../../src/runtime/agent-repair/repair-store.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import {
  AGENT_PROTOCOL_VERSION
} from "../../../src/contracts/v2/agent-protocol/index.js";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];
const HASH = "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-repair-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

async function storeVerification(input: {
  workspace: string;
  runRoot: string;
  runId: string;
  checkpointId: string;
  commandId: string;
  exitCode: number;
}): Promise<void> {
  const stored = await runAndStoreVerification({
    runId: input.runId,
    workspaceRoot: input.workspace,
    runRoot: input.runRoot,
    checkpointId: input.checkpointId,
    commandId: input.commandId,
    recordId: `verification_${input.commandId}_a`,
    createdAt: "2026-07-10T00:00:00.000Z",
    taskManifestHash: HASH,
    allowlist: {
      commands: [
        { commandId: input.commandId, argv: ["node", "-e", `process.exit(${input.exitCode})`] }
      ]
    },
    runner: async () => ({
      exitCode: input.exitCode,
      stdout: Buffer.alloc(0),
      stderr: Buffer.alloc(0),
      durationMs: 1
    })
  });
  expect(stored.status).toBe("ok");
}

async function createRepairRequiredGate(runId: string) {
  const workspace = await createGitWorkspace();
  const runRoot = join(workspace, ".normproof", "runs", runId);
  const checkpoint = await createStoredCheckpoint({
    runId,
    workspaceRoot: workspace,
    runRoot,
    taskManifestHash: HASH,
    kind: "verification"
  });
  if (checkpoint.status !== "ok") throw new Error("checkpoint setup failed");
  await storeVerification({
    workspace,
    runRoot,
    runId,
    checkpointId: checkpoint.record.checkpointId,
    commandId: "typecheck",
    exitCode: 2
  });
  const gate = await buildAndStoreGateResult({
    runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: ["typecheck"],
    runRoot,
    workspaceRoot: workspace
  });
  if (gate.status !== "ok") throw new Error("Gate setup failed");
  return { workspace, runRoot, runId, checkpoint, gate };
}

describe("repair store", () => {
  it("fails closed when the latest trusted Gate differs from the expected Gate", async () => {
    const fixture = await createRepairRequiredGate("run_repair_expected_gate");

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      expectedGateId: "gate_other"
    });

    expect(repair).toMatchObject({ status: "failed", reason: "gate_identity_mismatch" });
    expect(existsSync(join(fixture.runRoot, "repair"))).toBe(false);
  });

  it("reuses the exact Gate repair packet without creating a duplicate", async () => {
    const fixture = await createRepairRequiredGate("run_repair_exact_reuse");
    const gateMeta = JSON.parse(await readFile(fixture.gate.metaPath, "utf8")) as { gateId: string };

    const first = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      expectedGateId: gateMeta.gateId
    });
    const second = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      expectedGateId: gateMeta.gateId
    });

    expect(first).toMatchObject({ status: "ok", reused: false });
    expect(second).toMatchObject({
      status: "ok",
      reused: true,
      packet: { repairPacketId: first.status === "ok" ? first.packet.repairPacketId : "missing" }
    });
    expect(await readdir(join(fixture.runRoot, "repair"))).toHaveLength(2);
  });

  it("rejects repair construction when the selected Gate verification is missing", async () => {
    const fixture = await createRepairRequiredGate("run_repair_missing_verification");
    const meta = JSON.parse(await readFile(fixture.gate.metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      fixture.gate.metaPath,
      `${JSON.stringify({ ...meta, selectedVerificationRecordIds: ["verification_absent"] }, null, 2)}\n`
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    expect(repair.status).toBe("failed");
    expect(existsSync(join(fixture.runRoot, "repair"))).toBe(false);
  });

  it("rejects repair construction when Gate verification belongs to another checkpoint", async () => {
    const fixture = await createRepairRequiredGate("run_repair_other_checkpoint");
    const later = await createStoredCheckpoint({
      runId: fixture.runId,
      workspaceRoot: fixture.workspace,
      runRoot: fixture.runRoot,
      taskManifestHash: HASH,
      kind: "turn_end"
    });
    expect(later.status).toBe("ok");
    if (later.status !== "ok") return;
    await storeVerification({
      workspace: fixture.workspace,
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      checkpointId: later.record.checkpointId,
      commandId: "othercheck",
      exitCode: 2
    });
    const meta = JSON.parse(await readFile(fixture.gate.metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      fixture.gate.metaPath,
      `${JSON.stringify(
        { ...meta, selectedVerificationRecordIds: ["verification_othercheck_a"] },
        null,
        2
      )}\n`
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    expect(repair.status).toBe("failed");
    expect(existsSync(join(fixture.runRoot, "repair"))).toBe(false);
  });

  it("rejects repair construction when Gate verification is stale or workspace-mismatched", async () => {
    const stale = await createRepairRequiredGate("run_repair_stale_verification");
    const stalePath = join(
      stale.runRoot,
      "verification",
      "typecheck",
      "verification_typecheck_a",
      "meta.json"
    );
    const staleMeta = JSON.parse(await readFile(stalePath, "utf8")) as Record<string, unknown>;
    const staleRevision = { headSha: "f".repeat(40), dirtyDiffHash: "e".repeat(64) };
    await writeFile(
      stalePath,
      `${JSON.stringify(
        {
          ...staleMeta,
          postExecutionWorkspaceRevision: staleRevision,
          stale: true
        },
        null,
        2
      )}\n`
    );
    expect(
      (
        await buildAndStoreRepairFromLatestGate({
          runId: stale.runId,
          runRoot: stale.runRoot,
          workspaceRoot: stale.workspace
        })
      ).status
    ).toBe("failed");
    expect(existsSync(join(stale.runRoot, "repair"))).toBe(false);

    const mismatch = await createRepairRequiredGate("run_repair_workspace_mismatch");
    const mismatchPath = join(
      mismatch.runRoot,
      "verification",
      "typecheck",
      "verification_typecheck_a",
      "meta.json"
    );
    const mismatchMeta = JSON.parse(await readFile(mismatchPath, "utf8")) as Record<string, unknown>;
    const mismatchRevision = { headSha: "d".repeat(40), dirtyDiffHash: "c".repeat(64) };
    await writeFile(
      mismatchPath,
      `${JSON.stringify(
        {
          ...mismatchMeta,
          checkpointWorkspaceRevision: mismatchRevision,
          postExecutionWorkspaceRevision: mismatchRevision,
          stale: false
        },
        null,
        2
      )}\n`
    );
    expect(
      (
        await buildAndStoreRepairFromLatestGate({
          runId: mismatch.runId,
          runRoot: mismatch.runRoot,
          workspaceRoot: mismatch.workspace
        })
      ).status
    ).toBe("failed");
    expect(existsSync(join(mismatch.runRoot, "repair"))).toBe(false);
  });

  it("rejects a malformed run id before reading repair inputs", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_repair");

    const result = await buildAndStoreRepairFromLatestGate({
      runId: "bad run",
      runRoot,
      workspaceRoot: workspace
    });

    expect(result).toMatchObject({ status: "failed", reason: "invalid_run_id" });
    expect(existsSync(runRoot)).toBe(false);
  });

  it("stores repair_packet under run repair layout from repair_required gate", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_repair");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_repair",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    await storeVerification({
      workspace,
      runRoot,
      runId: "run_repair",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 2
    });
    const gate = await buildAndStoreGateResult({
      runId: "run_repair",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    expect(repair.packet.targetCheckpointId).toBe(checkpoint.record.checkpointId);
    expect(repair.packet.targetWorkspaceRevision).toEqual(checkpoint.record.workspaceRevision);
    expect(repair.resultPath).toContain("repair");

    const reloaded = await readStoredRepairPacket(runRoot, repair.packet.repairPacketId);
    expect(validateRepairPacket(reloaded).status).toBe("ready");
    const raw = await readFile(repair.resultPath, "utf8");
    expect(raw).not.toMatch(/"stdout"|"stderr"|diff --git/);
    expect(existsSync(join(runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(runRoot, "ledger.json"))).toBe(false);
  });

  it("requires checkpoint refresh for a workspace-stale gate without writing repair records", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_stale_repair";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: "a".repeat(64)
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await writeFile(join(workspace, "changed-after-checkpoint.txt"), "changed\n");
    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: [],
      runRoot,
      workspaceRoot: workspace
    });
    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.openObligationIds).toContain("workspace_revision_stale");

    const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot, workspaceRoot: workspace });

    expect(repair).toMatchObject({
      status: "failed",
      reason: "checkpoint_refresh_required"
    });
    if (repair.status !== "failed") return;
    expect(repair.message).toContain("create a new checkpoint");
    expect(repair.message).toContain("rerun required verification");
    expect(repair.message).toContain("run the gate again");
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("rejects a repair record directory symlink outside runRoot", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-repair-link-outside-"));
    tempDirs.push(outside);
    const runRoot = join(workspace, ".normproof", "runs", "run_repair_link");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_repair_link",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId: "run_repair_link",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 2
    });
    const gate = await buildAndStoreGateResult({
      runId: "run_repair_link",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(gate.status).toBe("ok");
    await symlink(outside, join(runRoot, "repair"), "dir");

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair_link",
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({ status: "failed", reason: "path_escape" });
    expect(await readdir(outside)).toEqual([]);
  });

  it("returns repair_write_failed when the repair packet directory cannot be created", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_repair_write_denied";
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
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 2
    });
    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(gate.status).toBe("ok");
    await writeFile(join(runRoot, "repair"), "not a directory\n", "utf8");

    const repair = await buildAndStoreRepairFromLatestGate({
      runId,
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({ status: "failed", reason: "repair_write_failed" });
  });

  it("binds repair to the gate checkpoint record, not a later checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_bind");

    const gateCheckpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(gateCheckpoint.status).toBe("ok");
    if (gateCheckpoint.status !== "ok") return;

    await storeVerification({
      workspace,
      runRoot,
      runId: "run_bind",
      checkpointId: gateCheckpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 2
    });
    await buildAndStoreGateResult({
      runId: "run_bind",
      checkpointId: gateCheckpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });

    // Unrelated later checkpoint must not become the repair target.
    await writeFile(join(workspace, "a.ts"), "export const later = 1;\n", "utf8");
    const laterCheckpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "turn_end"
    });
    expect(laterCheckpoint.status).toBe("ok");
    if (laterCheckpoint.status !== "ok") return;
    expect(laterCheckpoint.record.checkpointId).not.toBe(gateCheckpoint.record.checkpointId);

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_bind",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    expect(repair.packet.targetCheckpointId).toBe(gateCheckpoint.record.checkpointId);
    expect(repair.packet.targetCheckpointId).not.toBe(laterCheckpoint.record.checkpointId);
    expect(repair.packet.targetWorkspaceRevision).toEqual(gateCheckpoint.record.workspaceRevision);
  });

  it("returns controlled failure when matching checkpoint record is missing", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_missing_ckpt");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });

    const packet = {
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_missing_ckpt",
      checkpointId: "ckpt_does_not_exist",
      status: "repair_required",
      missingEvidenceIds: ["typecheck"],
      openObligationIds: ["failed_typecheck"]
    };
    await writeFile(join(gateDir, "gate_orphan.json"), `${JSON.stringify(packet, null, 2)}\n`, "utf8");
    await writeFile(
      join(gateDir, "gate_orphan.meta.json"),
      `${JSON.stringify({
        gateId: "gate_orphan",
        resultPath: "gate/gate_orphan.json",
        status: "repair_required",
        createdAt: "2026-06-01T00:00:00.000Z",
        missingEvidenceIds: [],
        failedEvidenceIds: ["typecheck"],
        openObligationIds: ["failed_typecheck"],
        selectedVerificationRecordIds: [],
        proofEvidence: false,
        proofTruth: false
      }, null, 2)}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_missing_ckpt",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("failed");
    if (repair.status !== "failed") return;
    expect(repair.reason).toBe("checkpoint_missing");
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("returns controlled failure when the latest gate record is invalid", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_gate");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });
    await writeFile(join(gateDir, "gate_invalid.json"), "not json\n", "utf8");
    await writeFile(
      join(gateDir, "gate_invalid.meta.json"),
      `${JSON.stringify({
        gateId: "gate_invalid",
        resultPath: "gate/gate_invalid.json",
        status: "repair_required",
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: [],
        openObligationIds: ["missing_typecheck"],
        selectedVerificationRecordIds: [],
        createdAt: "2026-07-10T00:00:00.000Z",
        proofEvidence: false,
        proofTruth: false
      })}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_invalid_gate",
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({
      status: "failed",
      reason: "gate_packet_invalid"
    });
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("rejects a latest gate record from another run", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_active_gate");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_active_gate",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });
    await writeFile(
      join(gateDir, "gate_other.json"),
      `${JSON.stringify({
        type: "normproof.gate_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_other",
        checkpointId: checkpoint.record.checkpointId,
        status: "repair_required",
        missingEvidenceIds: ["typecheck"],
        openObligationIds: ["missing_typecheck"]
      })}\n`,
      "utf8"
    );
    await writeFile(
      join(gateDir, "gate_other.meta.json"),
      `${JSON.stringify({
        gateId: "gate_other",
        resultPath: "gate/gate_other.json",
        status: "repair_required",
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: [],
        openObligationIds: ["missing_typecheck"],
        selectedVerificationRecordIds: [],
        createdAt: "2026-07-10T00:00:00.000Z",
        proofEvidence: false,
        proofTruth: false
      })}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_active_gate",
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({ status: "failed", reason: "gate_run_mismatch" });
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("distinguishes an invalid gate checkpoint from a missing checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_checkpoint");
    const checkpointId = "ckpt_invalid";
    const checkpointDir = join(runRoot, "checkpoints");
    const gateDir = join(runRoot, "gate");
    await mkdir(checkpointDir, { recursive: true });
    await mkdir(gateDir, { recursive: true });
    await writeFile(join(checkpointDir, `${checkpointId}.json`), "not json\n", "utf8");
    await writeFile(
      join(gateDir, "gate_invalid_checkpoint.json"),
      `${JSON.stringify({
        type: "normproof.gate_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_invalid_checkpoint",
        checkpointId,
        status: "repair_required",
        missingEvidenceIds: ["typecheck"],
        openObligationIds: ["missing_typecheck"]
      })}\n`,
      "utf8"
    );
    await writeFile(
      join(gateDir, "gate_invalid_checkpoint.meta.json"),
      `${JSON.stringify({
        gateId: "gate_invalid_checkpoint",
        resultPath: "gate/gate_invalid_checkpoint.json",
        status: "repair_required",
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: [],
        openObligationIds: ["missing_typecheck"],
        selectedVerificationRecordIds: [],
        createdAt: "2026-07-10T00:00:00.000Z",
        proofEvidence: false,
        proofTruth: false
      })}\n`,
      "utf8"
    );

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_invalid_checkpoint",
      runRoot,
      workspaceRoot: workspace
    });

    expect(repair).toMatchObject({ status: "failed", reason: "checkpoint_invalid" });
    expect(existsSync(join(runRoot, "repair"))).toBe(false);
  });

  it("stores repair meta with open obligations and missing or failed evidence ids", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_meta");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_meta",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    await storeVerification({
      workspace,
      runRoot,
      runId: "run_meta",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 2
    });
    await buildAndStoreGateResult({
      runId: "run_meta",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck", "unit_tests"],
      runRoot,
      workspaceRoot: workspace
    });

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_meta",
      runRoot,
      workspaceRoot: workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;

    expect(repair.metaPath).toBe(
      join(runRoot, "repair", `${repair.packet.repairPacketId}.meta.json`)
    );
    const meta = JSON.parse(await readFile(repair.metaPath, "utf8")) as {
      openObligationIds: string[];
      missingEvidenceIds: string[];
      failedEvidenceIds: string[];
      createdAt: string;
      proofEvidence: boolean;
      proofTruth: boolean;
    };
    expect(meta.failedEvidenceIds).toContain("typecheck");
    expect(meta.missingEvidenceIds).toContain("unit_tests");
    expect(meta.openObligationIds.length).toBeGreaterThan(0);
    expect(typeof meta.createdAt).toBe("string");
    expect(meta.createdAt.length).toBeGreaterThan(0);
    expect(meta.proofEvidence).toBe(false);
    expect(meta.proofTruth).toBe(false);

    // Public packet must not carry meta side-channel fields.
    const packet = JSON.parse(await readFile(repair.resultPath, "utf8")) as Record<string, unknown>;
    expect(packet).not.toHaveProperty("openObligationIds");
    expect(packet).not.toHaveProperty("failedEvidenceIds");
    expect(packet).not.toHaveProperty("proofTruth");
    expect(packet).not.toHaveProperty("createdAt");
  });

  it("fails when latest gate is continue_allowed or missing", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_repair2");
    const missing = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair2",
      runRoot,
      workspaceRoot: workspace
    });
    expect(missing.status).toBe("failed");
    if (missing.status !== "failed") return;
    expect(missing.reason).toBe("gate_missing");

    const checkpoint = await createStoredCheckpoint({
      runId: "run_repair2",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId: "run_repair2",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      exitCode: 0
    });
    await buildAndStoreGateResult({
      runId: "run_repair2",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    const notNeeded = await buildAndStoreRepairFromLatestGate({
      runId: "run_repair2",
      runRoot,
      workspaceRoot: workspace
    });
    expect(notNeeded.status).toBe("failed");
    if (notNeeded.status !== "failed") return;
    expect(notNeeded.reason).toBe("gate_not_repair_required");
  });

  it("distinguishes missing and invalid repair packet or meta files", async () => {
    const packet = {
      type: "normproof.repair_packet",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_partial_repair",
      repairPacketId: "repair_partial",
      targetCheckpointId: "ckpt_partial",
      targetWorkspaceRevision: {
        headSha: "abcdef1",
        dirtyDiffHash: "1234567890abcdef"
      },
      status: "ready",
      instructions: [{ kind: "run_verification_command", target: "typecheck" }],
      requiredEvidenceIds: ["typecheck"],
      constraints: ["process_record_only"],
      completionRule: "do_not_claim_complete_until_gate_passes"
    };
    const meta = {
      repairPacketId: "repair_partial",
      resultPath: "repair/repair_partial.json",
      runId: "run_partial_repair",
      gateCheckpointId: "ckpt_partial",
      openObligationIds: ["missing_typecheck"],
      missingEvidenceIds: ["typecheck"],
      failedEvidenceIds: [],
      createdAt: "2026-07-10T00:00:00.000Z",
      proofEvidence: false,
      proofTruth: false
    };

    async function repairDir(prefix: string) {
      const root = await mkdtemp(join(tmpdir(), prefix));
      tempDirs.push(root);
      const dir = join(root, "repair");
      await mkdir(dir, { recursive: true });
      return { root, dir };
    }

    const packetOnly = await repairDir("np-repair-packet-only-");
    await writeFile(
      join(packetOnly.dir, "repair_partial.json"),
      `${JSON.stringify(packet)}\n`,
      "utf8"
    );
    expect(await loadStoredRepairRecord(packetOnly.root, "repair_partial")).toMatchObject({
      status: "failed",
      reason: "repair_meta_missing"
    });

    const metaOnly = await repairDir("np-repair-meta-only-");
    await writeFile(
      join(metaOnly.dir, "repair_partial.meta.json"),
      `${JSON.stringify(meta)}\n`,
      "utf8"
    );
    expect(await loadStoredRepairRecord(metaOnly.root, "repair_partial")).toMatchObject({
      status: "failed",
      reason: "repair_packet_missing"
    });

    const invalidPacket = await repairDir("np-repair-invalid-packet-");
    await writeFile(join(invalidPacket.dir, "repair_partial.json"), "not json\n", "utf8");
    await writeFile(
      join(invalidPacket.dir, "repair_partial.meta.json"),
      `${JSON.stringify(meta)}\n`,
      "utf8"
    );
    expect(await loadStoredRepairRecord(invalidPacket.root, "repair_partial")).toMatchObject({
      status: "failed",
      reason: "repair_packet_invalid"
    });

    const invalidMeta = await repairDir("np-repair-invalid-meta-");
    await writeFile(
      join(invalidMeta.dir, "repair_partial.json"),
      `${JSON.stringify(packet)}\n`,
      "utf8"
    );
    await writeFile(join(invalidMeta.dir, "repair_partial.meta.json"), "not json\n", "utf8");
    expect(await loadStoredRepairRecord(invalidMeta.root, "repair_partial")).toMatchObject({
      status: "failed",
      reason: "repair_meta_invalid"
    });
  });
});
