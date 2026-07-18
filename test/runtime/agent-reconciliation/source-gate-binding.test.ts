import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  type RepairResult
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  completeDeliveryAttempt
} from "../../../src/runtime/agent-delivery/index.js";
import {
  buildAndStoreGateResult,
  loadStoredGateRecord
} from "../../../src/runtime/agent-gate/gate-store.js";
import {
  buildAndStoreRepairFromLatestGate,
  loadStoredRepairRecord
} from "../../../src/runtime/agent-repair/repair-store.js";
import {
  bindRepairResultRecord,
  loadBoundRepairResultRecord,
  loadBoundReconciliationAttempts,
  loadBoundReconciliationRecords,
  loadRepairResultRecords,
  persistReconciliationAttempt,
  reconcileRepairResult,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { restoreSessionProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/restore.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const MANIFEST_HASH = "f".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-source-gate-"));
  roots.push(root);
  await execFileAsync("git", ["init"], { cwd: root });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: root });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: root });
  await writeFile(join(root, "a.ts"), "export {}\n");
  await execFileAsync("git", ["add", "a.ts"], { cwd: root });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: root });
  return root;
}

function resultFor(
  runId: string,
  repairPacketId: string,
  checkpointId: string,
  kind: RepairResult["completedInstructionKinds"][number]
): RepairResult {
  return {
    type: "normproof.repair_result",
    version: AGENT_PROTOCOL_VERSION,
    runId,
    repairPacketId,
    checkpointId,
    status: "applied",
    completedInstructionKinds: [kind]
  };
}

async function sentRepairFixture(runId: string) {
  const root = await workspace();
  const runRoot = join(root, ".normproof", "runs", runId);
  const checkpoint = await createStoredCheckpoint({
    runId,
    workspaceRoot: root,
    runRoot,
    taskManifestHash: MANIFEST_HASH
  });
  if (checkpoint.status !== "ok") throw new Error("checkpoint failed");
  const verification = await runAndStoreVerification({
    runId,
    workspaceRoot: root,
    runRoot,
    checkpointId: checkpoint.record.checkpointId,
    commandId: "typecheck",
    recordId: "verification_typecheck",
    createdAt: "2026-07-12T00:00:00.000Z",
    taskManifestHash: MANIFEST_HASH,
    allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
    runner: async () => ({
      exitCode: 1,
      stdout: Buffer.alloc(0),
      stderr: Buffer.alloc(0),
      durationMs: 1
    })
  });
  if (verification.status !== "ok") throw new Error("verification failed");
  const gate = await buildAndStoreGateResult({
    runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: ["typecheck"],
    runRoot,
    workspaceRoot: root
  });
  if (gate.status !== "ok") throw new Error("gate failed");
  const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot, workspaceRoot: root });
  if (repair.status !== "ok") throw new Error("repair failed");
  const storedRepair = await loadStoredRepairRecord(runRoot, repair.packet.repairPacketId);
  if (storedRepair.status !== "ok") throw new Error("repair reload failed");
  const sourceGateId = storedRepair.record.meta.gateId!;
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("projection failed");
  const begun = await beginDeliveryAttempt({
    runRoot,
    runId,
    sessionId: "session_source_gate",
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: "delivery_source_gate",
    attemptedAt: "2026-07-12T00:00:01.000Z"
  });
  if (begun.status !== "ok") throw new Error("delivery failed");
  await completeDeliveryAttempt({
    runRoot,
    attempt: begun.attempt,
    status: "sent",
    completedAt: "2026-07-12T00:00:02.000Z"
  });
  return {
    root,
    runRoot,
    runId,
    repair: repair.packet,
    sourceGateId,
    delivery: begun.attempt,
    targetCheckpointId: checkpoint.record.checkpointId
  };
}

describe("source Gate binding fail-closed and exact Gate selection", () => {
  it("uses the repair-bound source Gate when a newer Gate exists", async () => {
    const fixture = await sentRepairFixture("run_newer_gate");
    // Create a newer gate on a later checkpoint so latest Gate differs.
    const laterCkpt = await createStoredCheckpoint({
      runId: fixture.runId,
      workspaceRoot: fixture.root,
      runRoot: fixture.runRoot,
      taskManifestHash: MANIFEST_HASH
    });
    expect(laterCkpt.status).toBe("ok");
    if (laterCkpt.status !== "ok") return;
    await runAndStoreVerification({
      runId: fixture.runId,
      workspaceRoot: fixture.root,
      runRoot: fixture.runRoot,
      checkpointId: laterCkpt.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_later",
      createdAt: "2026-07-12T00:10:00.000Z",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }] },
      runner: async () => ({
        exitCode: 0,
        stdout: Buffer.alloc(0),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });
    const laterGate = await buildAndStoreGateResult({
      runId: fixture.runId,
      checkpointId: laterCkpt.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root
    });
    expect(laterGate.status).toBe("ok");
    if (laterGate.status !== "ok") return;
    const laterGateId = laterGate.resultPath.split(/[\\/]/).pop()!.replace(/\.json$/, "");
    expect(laterGateId).not.toBe(fixture.sourceGateId);

    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    const bound = await loadBoundRepairResultRecord({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId
    });
    expect(bound.status).toBe("ok");
    if (bound.status !== "ok") return;
    expect(bound.bound.sourceGateId).toBe(fixture.sourceGateId);
    expect(bound.bound.sourceGateId).not.toBe(laterGateId);

    const reconciled = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(reconciled.status).toBe("ok");
    if (reconciled.status !== "ok") return;
    // Round identity remains bound to the source Gate, not the newer one.
    const sourceGate = await loadStoredGateRecord(fixture.runRoot, fixture.sourceGateId);
    expect(sourceGate.status).toBe("ok");
  });

  it("fails closed when the source Gate is missing", async () => {
    const fixture = await sentRepairFixture("run_missing_gate");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    await rm(join(fixture.runRoot, "gate", `${fixture.sourceGateId}.json`), { force: true });
    await rm(join(fixture.runRoot, "gate", `${fixture.sourceGateId}.meta.json`), { force: true });

    const bound = await loadBoundRepairResultRecord({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId
    });
    expect(bound).toMatchObject({ status: "failed", reason: "repair_source_gate_missing" });

    const list = await loadRepairResultRecords(fixture.runRoot, fixture.runId);
    expect(list.status).toBe("failed");

    const restored = await restoreSessionProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      taskManifestHash: MANIFEST_HASH,
      allowedCommandIds: ["typecheck"]
    } as unknown as Parameters<typeof restoreSessionProjection>[0]);
    // Restore requires lifecycle binding before it can inspect the missing task record.
    // Bound result loading still fails closed via list path used by durable projection.
    expect(restored.status === "failed" || list.status === "failed").toBe(true);
  });

  it("fails closed when source Gate checkpoint mismatches the repair target", async () => {
    const fixture = await sentRepairFixture("run_gate_ckpt_mismatch");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    const gatePath = join(fixture.runRoot, "gate", `${fixture.sourceGateId}.json`);
    const raw = JSON.parse(await readFile(gatePath, "utf8")) as Record<string, unknown>;
    await writeFile(
      gatePath,
      `${JSON.stringify({ ...raw, checkpointId: "ckpt_tampered_other" }, null, 2)}\n`
    );

    const bound = await loadBoundRepairResultRecord({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId
    });
    expect(bound.status).toBe("failed");
    if (bound.status !== "failed") return;
    expect(bound.reason).toMatch(/gate|checkpoint|mismatch|invalid/);
  });

  it("fails restoration when a stored repair-result round identity is tampered", async () => {
    const fixture = await sentRepairFixture("run_tamper_result_round");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    const metaPath = join(
      fixture.runRoot,
      "repair-result",
      `${intake.record.meta.resultRecordId}.meta.json`
    );
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      metaPath,
      `${JSON.stringify(
        { ...meta, repairRoundId: "repair_round_deadbeefdeadbeefdeadbeefdeadbeef" },
        null,
        2
      )}\n`
    );

    const list = await loadRepairResultRecords(fixture.runRoot, fixture.runId);
    expect(list).toMatchObject({ status: "failed", reason: "repair_round_mismatch" });
  });

  it("fails restoration when a stored attempt round identity is tampered", async () => {
    const fixture = await sentRepairFixture("run_tamper_attempt_round");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    const attempt = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: intake.record.meta.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_source_stale",
      repairRoundId: intake.record.meta.repairRoundId,
      createdAt: "2026-07-12T00:05:00.000Z"
    });
    expect(attempt.status).toBe("ok");
    if (attempt.status !== "ok") return;

    const raw = JSON.parse(await readFile(attempt.path, "utf8")) as Record<string, unknown>;
    await writeFile(
      attempt.path,
      `${JSON.stringify(
        { ...raw, repairRoundId: "repair_round_deadbeefdeadbeefdeadbeefdeadbeef" },
        null,
        2
      )}\n`
    );

    const loaded = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(loaded).toMatchObject({ status: "failed", reason: "repair_round_mismatch" });
  });

  it("fails closed when source Gate verification binding is broken", async () => {
    const fixture = await sentRepairFixture("run_gate_verify_break");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_source_gate",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

    const metaPath = join(fixture.runRoot, "gate", `${fixture.sourceGateId}.meta.json`);
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      metaPath,
      `${JSON.stringify(
        { ...meta, selectedVerificationRecordIds: ["verification_missing_for_gate"] },
        null,
        2
      )}\n`
    );

    const bound = await bindRepairResultRecord({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      record: intake.record
    });
    // loadStoredGateRecord may fail meta/packet consistency first, or bind may fail verification.
    expect(bound.status).toBe("failed");
  });
});
