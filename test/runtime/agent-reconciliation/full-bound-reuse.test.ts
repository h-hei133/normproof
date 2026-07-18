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
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import {
  buildAndStoreRepairFromLatestGate,
  loadStoredRepairRecord
} from "../../../src/runtime/agent-repair/repair-store.js";
import {
  loadBoundReconciliationForResult,
  loadBoundRepairResultRecord,
  loadBoundRepairResultRecords,
  reconcileRepairResult,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { validateTrustedGateBinding } from "../../../src/runtime/agent-gate/index.js";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { createBoundRunFixture } from "../../adapters/cli-supervisor/active-run-fixture.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const MANIFEST_HASH = "f".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-full-bound-"));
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
  const stored = await loadStoredRepairRecord(runRoot, repair.packet.repairPacketId);
  if (stored.status !== "ok") throw new Error("repair reload failed");
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("projection failed");
  const begun = await beginDeliveryAttempt({
    runRoot,
    runId,
    sessionId: "session_full_bound",
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: "delivery_full_bound",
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
    sourceGateId: stored.record.meta.gateId!,
    delivery: begun.attempt,
    verificationRecordId: verification.capture.meta.recordId
  };
}

describe("full-bound repair-result reuse and shared Gate validation", () => {
  it("duplicate intake fails closed after source Gate deletion", async () => {
    const fixture = await sentRepairFixture("run_dup_gate_del");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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

    const dup = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(dup.status).toBe("failed");
  });

  it("duplicate intake fails closed after Gate verification tampering", async () => {
    const fixture = await sentRepairFixture("run_dup_gate_verify");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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

    const dup = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(dup.status).toBe("failed");
  });

  it("duplicate intake fails closed after repair-round tampering", async () => {
    const fixture = await sentRepairFixture("run_dup_round");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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

    const dup = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
        fixture.runId,
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64)
    });
    expect(dup.status).toBe("failed");
    if (dup.status !== "failed") return;
    expect(dup.reason).toBe("repair_round_mismatch");
  });

  it("post-write intake returns only after full-bound validation", async () => {
    const fixture = await sentRepairFixture("run_post_write");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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
    expect(intake.record.meta.repairRoundId).toMatch(/^repair_round_/);
    const bound = await loadBoundRepairResultRecord({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId
    });
    expect(bound.status).toBe("ok");
  });

  it("fails durable projection when the latest Gate no longer has a trusted verification binding", async () => {
    const fixture = await sentRepairFixture("run_projection_gate_binding");
    const metaPath = join(fixture.runRoot, "gate", `${fixture.sourceGateId}.meta.json`);
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      metaPath,
      `${JSON.stringify(
        { ...meta, selectedVerificationRecordIds: ["verification_missing_for_projection"] },
        null,
        2
      )}\n`
    );
    const active = await createBoundRunFixture({ ...fixture, manifestHash: MANIFEST_HASH });

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: true,
      ...active
    });
    expect(projection.status).toBe("failed");
    if (projection.status !== "failed") return;
    expect(projection.reason).toBe("gate_verification_mismatch");
  });

  it("fails closed when a repair-result body is present without metadata", async () => {
    const fixture = await sentRepairFixture("run_partial_repair_result");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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
    await rm(
      join(fixture.runRoot, "repair-result", `${intake.record.meta.resultRecordId}.meta.json`),
      { force: true }
    );

    const records = await loadBoundRepairResultRecords(fixture.runRoot, fixture.runId);
    expect(records).toMatchObject({
      status: "failed",
      reason: "repair_result_store_invalid"
    });
  });

  it("duplicate reconciliation fails after source Gate deletion", async () => {
    const fixture = await sentRepairFixture("run_reconcil_gate_del");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_full_bound",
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

    await rm(join(fixture.runRoot, "gate", `${fixture.sourceGateId}.json`), { force: true });
    await rm(join(fixture.runRoot, "gate", `${fixture.sourceGateId}.meta.json`), { force: true });

    const reuse = await loadBoundReconciliationForResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId
    });
    expect(reuse.status).toBe("failed");
  });

  it("shared Gate validation fails for verification bound to another checkpoint", async () => {
    const fixture = await sentRepairFixture("run_gate_other_ckpt");
    const later = await createStoredCheckpoint({
      runId: fixture.runId,
      workspaceRoot: fixture.root,
      runRoot: fixture.runRoot,
      taskManifestHash: MANIFEST_HASH
    });
    expect(later.status).toBe("ok");
    if (later.status !== "ok") return;
    await runAndStoreVerification({
      runId: fixture.runId,
      workspaceRoot: fixture.root,
      runRoot: fixture.runRoot,
      checkpointId: later.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_other_ckpt",
      createdAt: "2026-07-12T01:00:00.000Z",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }] },
      runner: async () => ({
        exitCode: 0,
        stdout: Buffer.alloc(0),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });
    const metaPath = join(fixture.runRoot, "gate", `${fixture.sourceGateId}.meta.json`);
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      metaPath,
      `${JSON.stringify(
        { ...meta, selectedVerificationRecordIds: ["verification_other_ckpt"] },
        null,
        2
      )}\n`
    );
    const trusted = await validateTrustedGateBinding({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: fixture.sourceGateId
    });
    expect(trusted.status).toBe("failed");
    if (trusted.status !== "failed") return;
    expect(trusted.reason).toMatch(/verification|mismatch|invalid/);
  });
});
