import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION, type RepairResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  completeDeliveryAttempt
} from "../../../src/runtime/agent-delivery/index.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  loadBoundReconciliationRecords,
  reconcileRepairResult,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const MANIFEST_HASH = "f".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-reconcil-bind-"));
  roots.push(root);
  await execFileAsync("git", ["init"], { cwd: root });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: root });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: root });
  await writeFile(join(root, "a.ts"), "export {}\n");
  await execFileAsync("git", ["add", "a.ts"], { cwd: root });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: root });
  return root;
}

async function sentRepairFixture(runId = "run_reconcil_bind") {
  const root = await workspace();
  const runRoot = join(root, ".normproof", "runs", runId);
  const checkpoint = await createStoredCheckpoint({
    runId,
    workspaceRoot: root,
    runRoot,
    taskManifestHash: MANIFEST_HASH
  });
  if (checkpoint.status !== "ok") throw new Error("checkpoint fixture failed");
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
  if (verification.status !== "ok") throw new Error("verification fixture failed");
  const gate = await buildAndStoreGateResult({
    runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: ["typecheck"],
    runRoot,
    workspaceRoot: root
  });
  if (gate.status !== "ok") throw new Error("gate fixture failed");
  const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot, workspaceRoot: root });
  if (repair.status !== "ok") throw new Error("repair fixture failed");
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("projection fixture failed");
  const begun = await beginDeliveryAttempt({
    runRoot,
    runId,
    sessionId: "session_reconcil_bind",
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: "delivery_reconcil_bind",
    attemptedAt: "2026-07-12T00:00:01.000Z"
  });
  if (begun.status !== "ok") throw new Error("delivery fixture failed");
  await completeDeliveryAttempt({
    runRoot,
    attempt: begun.attempt,
    status: "sent",
    completedAt: "2026-07-12T00:00:02.000Z"
  });
  return { root, runId, runRoot, repair: repair.packet, delivery: begun.attempt };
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

describe("canonical reconciliation binding", () => {
  it("audits all stored reconciliation records during load and rejects tampered bindings", async () => {
    const fixture = await sentRepairFixture();
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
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

    const loaded = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0]!.record.resultRecordId).toBe(intake.record.meta.resultRecordId);

    // Tamper gate identity binding.
    const path = reconciled.path;
    const raw = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
    await writeFile(
      path,
      `${JSON.stringify({ ...raw, resultingGateId: "gate_tampered_missing" }, null, 2)}\n`
    );
    const tampered = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(tampered.status).toBe("failed");
  });

  it("persists blocked outcomes without inventing a gate identity", async () => {
    const fixture = await sentRepairFixture("run_reconcil_blocked");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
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
    const blocked = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: {
        commands: [{ commandId: "other_only", argv: ["node", "-e", "process.exit(0)"] }]
      },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(blocked.status).toBe("ok");
    if (blocked.status !== "ok") return;
    expect(blocked.record.status).toBe("blocked");
    expect(blocked.record.resultingGateId).toBeNull();
    expect(blocked.record.postRepairCheckpointId).toBeNull();
    expect(blocked.record.failureStage).toBe("verification_plan");
    expect(blocked.record.failureReason).toBe("verification_mapping_missing");
    expect(blocked.record.resultingGateId).not.toBe("gate_reconciliation_failed");

    const again = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: {
        commands: [{ commandId: "other_only", argv: ["node", "-e", "process.exit(0)"] }]
      },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(again).toMatchObject({ status: "ok", reused: true });
  });

  it("rejects late intake after a later sent repair supersedes the source", async () => {
    const fixture = await sentRepairFixture("run_reconcil_supersede");
    // Create a later sent repair delivery for the same packet (simulates a later round).
    const projection = buildRepairProjection(fixture.repair);
    expect(projection.status).toBe("ok");
    if (projection.status !== "ok") return;
    const later = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_later",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_later_repair",
      attemptedAt: "2026-07-12T01:00:00.000Z"
    });
    expect(later.status).toBe("ok");
    if (later.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: later.attempt,
      status: "sent",
      completedAt: "2026-07-12T01:00:01.000Z"
    });

    const rejected = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(rejected).toMatchObject({
      status: "failed",
      reason: "repair_source_superseded"
    });
  });

  it("rejects a second intake for an older delivery after reconciliation of a newer open round", async () => {
    const fixture = await sentRepairFixture("run_reconcil_second_intake");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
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
    await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });

    // Another delivery for the same packet after reconciliation of this round is not open.
    // Attempting intake on a brand-new delivery id for an older packet still fails if superseded by reconcil.
    const projection = buildRepairProjection(fixture.repair);
    if (projection.status !== "ok") return;
    const extra = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_extra",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_after_reconcil",
      attemptedAt: "2026-07-12T02:00:00.000Z"
    });
    if (extra.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: extra.attempt,
      status: "sent",
      completedAt: "2026-07-12T02:00:01.000Z"
    });
    // First delivery is superseded by later sent repair.
    const lateOld = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "b".repeat(64)
    });
    expect(lateOld.status).toBe("failed");
  });

  it("does not let delayed reconciliation creation supersede a later delivery", async () => {
    const fixture = await sentRepairFixture("run_reconcil_delayed");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64),
      receivedAt: "2026-07-12T00:00:03.000Z"
    });
    expect(intake.status).toBe("ok");
    if (intake.status !== "ok") return;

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

    const raw = JSON.parse(await readFile(reconciled.path, "utf8")) as Record<string, unknown>;
    await writeFile(
      reconciled.path,
      `${JSON.stringify({ ...raw, createdAt: "2026-07-14T00:00:00.000Z" }, null, 2)}\n`
    );

    const projection = buildRepairProjection(fixture.repair);
    expect(projection.status).toBe("ok");
    if (projection.status !== "ok") return;
    const later = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_delayed_later",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_reconcil_delayed_later",
      attemptedAt: "2026-07-13T00:00:00.000Z"
    });
    expect(later.status).toBe("ok");
    if (later.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: later.attempt,
      status: "sent",
      completedAt: "2026-07-13T00:00:01.000Z"
    });

    const accepted = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_delayed_later",
      deliveryId: later.attempt.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "b".repeat(64),
      receivedAt: "2026-07-13T00:00:02.000Z"
    });
    expect(accepted.status).toBe("ok");
  });

  it("rejects bindings that claim missing checkpoint, verification, or gate identities", async () => {
    const fixture = await sentRepairFixture("run_reconcil_missing_bind");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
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

    const path = reconciled.path;
    const raw = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;

    await writeFile(
      path,
      `${JSON.stringify({ ...raw, postRepairCheckpointId: "ckpt_missing_post" }, null, 2)}\n`
    );
    const missingCkpt = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(missingCkpt).toMatchObject({
      status: "failed",
      reason: "reconciliation_post_checkpoint_missing"
    });

    await writeFile(
      path,
      `${JSON.stringify(
        {
          ...raw,
          postRepairCheckpointId: raw.postRepairCheckpointId,
          verificationRecordIds: ["verification_missing_record"]
        },
        null,
        2
      )}\n`
    );
    const missingVerify = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(missingVerify).toMatchObject({
      status: "failed",
      reason: "reconciliation_verification_mismatch"
    });

    await writeFile(
      path,
      `${JSON.stringify(
        {
          ...raw,
          resultingGateId: "gate_missing_identity",
          resultingGateStatus: "repair_required"
        },
        null,
        2
      )}\n`
    );
    const missingGate = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(missingGate).toMatchObject({
      status: "failed",
      reason: "reconciliation_gate_missing"
    });
  });

  it("rejects conflicting duplicate reconciliation content after exclusive write", async () => {
    const fixture = await sentRepairFixture("run_reconcil_conflict");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_reconcil_bind",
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
    const first = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;

    // Conflict: durable file exists but bindings are broken → reconcile must not invent a new outcome.
    const raw = JSON.parse(await readFile(first.path, "utf8")) as Record<string, unknown>;
    await writeFile(
      first.path,
      `${JSON.stringify({ ...raw, resultingGateId: "gate_conflict_missing" }, null, 2)}\n`
    );
    const conflicted = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(conflicted.status).toBe("failed");
    expect(conflicted).toMatchObject({ reason: "reconciliation_gate_missing" });
  });
});
