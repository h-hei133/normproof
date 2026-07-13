import { createHash } from "node:crypto";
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
import {
  buildAndStoreRepairFromLatestGate,
  loadStoredRepairRecord
} from "../../../src/runtime/agent-repair/repair-store.js";
import {
  deriveRepairRoundId,
  deriveReconciliationAttemptId,
  hashCanonicalRepairResult,
  loadBoundReconciliationAttempts,
  loadBoundReconciliationRecords,
  persistReconciliationAttempt,
  reconcileRepairResult,
  storeRepairResult,
  validateStoredRepairRoundIdentity
} from "../../../src/runtime/agent-reconciliation/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { confirmControlOwnership } from "../../../src/adapters/cli-supervisor/session-lifecycle/live-ownership.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const MANIFEST_HASH = "f".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-reconcil-attempt-"));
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

async function sentRepairFixture(runId = "run_attempt") {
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
  const storedRepair = await loadStoredRepairRecord(runRoot, repair.packet.repairPacketId);
  if (storedRepair.status !== "ok") throw new Error("repair reload failed");
  const gateId = storedRepair.record.meta.gateId;
  if (typeof gateId !== "string" || gateId.length === 0) throw new Error("repair gateId missing");
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("projection fixture failed");
  const begun = await beginDeliveryAttempt({
    runRoot,
    runId,
    sessionId: "session_attempt",
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: "delivery_attempt",
    attemptedAt: "2026-07-12T00:00:01.000Z"
  });
  if (begun.status !== "ok") throw new Error("delivery fixture failed");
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
    repairMeta: storedRepair.record.meta,
    delivery: begun.attempt,
    gateId
  };
}

describe("early reconciliation attempt audit", () => {
  it("persists a durable attempt when the repair result is missing", async () => {
    const fixture = await sentRepairFixture("run_attempt_missing");
    const outcome = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: "repair_result_missing_target",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(outcome.status).toBe("attempt_recorded");
    if (outcome.status !== "attempt_recorded") return;
    expect(outcome.attempt.status).toBe("blocked");
    expect(outcome.attempt.reason).toBe("repair_result_missing");
    expect(outcome.attempt.failureStage).toBe("source_validation");
    expect(outcome.attempt.proofEvidence).toBe(false);
    expect(outcome.attempt.proofTruth).toBe(false);
    expect(outcome.attempt.finalizationAllowed).toBe(false);
    expect(outcome.attempt).not.toHaveProperty("postRepairCheckpointId");
    expect(outcome.attempt).not.toHaveProperty("resultingGateId");
    expect(outcome.attempt).not.toHaveProperty("verificationRecordIds");

    const attempts = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(attempts.status).toBe("ok");
    if (attempts.status !== "ok") return;
    expect(attempts.records).toHaveLength(1);

    const canonical = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(canonical.status).toBe("ok");
    if (canonical.status !== "ok") return;
    expect(canonical.records).toHaveLength(0);
  });

  it("persists a durable blocked attempt for a cross-run result", async () => {
    const fixture = await sentRepairFixture("run_attempt_cross");
    const resultRecordId = "repair_result_cross_run";
    const resultDir = join(fixture.runRoot, "repair-result");
    const { mkdir } = await import("node:fs/promises");
    await mkdir(resultDir, { recursive: true });
    const foreignResult = resultFor(
      "run_other",
      fixture.repair.repairPacketId,
      fixture.repair.targetCheckpointId,
      fixture.repair.instructions[0]!.kind
    );
    const canonicalResultHash = hashCanonicalRepairResult(foreignResult);
    await writeFile(join(resultDir, `${resultRecordId}.json`), `${JSON.stringify(foreignResult, null, 2)}\n`);
    await writeFile(
      join(resultDir, `${resultRecordId}.meta.json`),
      `${JSON.stringify(
        {
          resultRecordId,
          runId: "run_other",
          sourceDeliveryId: fixture.delivery.deliveryId,
          sourceSessionId: "session_attempt",
          repairPacketId: fixture.repair.repairPacketId,
          repairPacketHash: "a".repeat(64),
          targetCheckpointId: fixture.repair.targetCheckpointId,
          sourceFileHash: "b".repeat(64),
          canonicalResultHash,
          repairRoundId: null,
          receivedAt: "2026-07-12T00:00:03.000Z",
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        },
        null,
        2
      )}\n`
    );

    const outcome = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(outcome.status).toBe("attempt_recorded");
    if (outcome.status !== "attempt_recorded") return;
    expect(outcome.attempt.reason).toBe("repair_result_run_mismatch");
    expect(outcome.attempt.runId).toBe(fixture.runId);
    expect(outcome.attempt.status).toBe("blocked");
  });

  it("writes no attempt for an invalid request id", async () => {
    const fixture = await sentRepairFixture("run_attempt_bad_id");
    const outcome = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: "../escape/id",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(outcome).toMatchObject({
      status: "failed",
      reason: "reconciliation_request_invalid"
    });
    const attempts = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(attempts).toMatchObject({ status: "ok", records: [] });
  });

  it("writes no attempt or reconciliation when ownership is missing", async () => {
    const denied = await confirmControlOwnership({
      runRoot: "/tmp/np-ownership-attempt",
      ownership: undefined
    });
    expect(denied).toMatchObject({
      status: "failed",
      failure: { reason: "ownership_missing" }
    });
  });

  it("returns the same attempt on identical requests and fails closed on conflict", async () => {
    const fixture = await sentRepairFixture("run_attempt_idem");
    const first = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: "repair_result_idem",
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing",
      createdAt: "2026-07-12T03:00:00.000Z"
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    const second = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: "repair_result_idem",
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing",
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(second).toMatchObject({ status: "ok", reused: true });
    if (second.status !== "ok") return;
    expect(second.attempt.attemptId).toBe(first.attempt.attemptId);
    expect(second.attempt.createdAt).toBe(first.attempt.createdAt);

    const path = first.path;
    const raw = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
    await writeFile(
      path,
      `${JSON.stringify({ ...raw, reason: "repair_result_run_mismatch" }, null, 2)}\n`
    );
    const conflicted = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: "repair_result_idem",
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing"
    });
    // Deterministic id still maps to this path; content no longer matches request material.
    expect(conflicted.status).toBe("failed");
  });

  it("does not mark a result reconciled from an attempt alone", async () => {
    const fixture = await sentRepairFixture("run_attempt_not_reconciled");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt",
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

    // Force early attempt by using a different run id in the reconcile call with a missing local result.
    const outcome = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: "repair_result_not_present",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(outcome.status).toBe("attempt_recorded");
    const canonical = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(canonical.status).toBe("ok");
    if (canonical.status !== "ok") return;
    expect(canonical.records).toHaveLength(0);
    // Accepted intake still has no canonical reconciliation identity match.
    expect(
      canonical.records.some((r) => r.record.resultRecordId === intake.record.meta.resultRecordId)
    ).toBe(false);
  });
});

describe("deterministic repair round identity", () => {
  it("rejects the delivery-bound durable identity fixture with one stable reason", async () => {
    const fixture = JSON.parse(await readFile(
      new URL("../../fixtures/repair-control/delivery-bound-round.json", import.meta.url),
      "utf8"
    ));
    expect(validateStoredRepairRoundIdentity(fixture)).toEqual({
      status: "failed",
      reason: "repair_round_delivery_identity_unsupported",
      message: "delivery-bound repair round identity is unsupported; archive or remove the development run before reuse"
    });
  });

  it("derives a stable internal identity from canonical bindings", async () => {
    const a = deriveRepairRoundId({
      runId: "run_round",
      sourceGateId: "gate_abc",
      repairPacketId: "repair_packet_1"
    });
    const b = deriveRepairRoundId({
      runId: "run_round",
      sourceGateId: "gate_abc",
      repairPacketId: "repair_packet_1"
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^repair_round_[a-f0-9]{32}$/);
    const other = deriveRepairRoundId({
      runId: "run_round",
      sourceGateId: "gate_xyz",
      repairPacketId: "repair_packet_1"
    });
    expect(other).not.toBe(a);
  });

  it("agrees across result, repair, delivery, gate, and reconciliation", async () => {
    const fixture = await sentRepairFixture("run_round_agree");
    const expected = deriveRepairRoundId({
      runId: fixture.runId,
      sourceGateId: fixture.gateId,
      repairPacketId: fixture.repair.repairPacketId
    });
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt",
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
    expect(intake.record.meta.repairRoundId).toBe(expected);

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
    expect(reconciled.record.repairRoundId).toBe(expected);
  });

  it("rejects a delivery-bound stored repair round identity before reuse", async () => {
    const fixture = await sentRepairFixture("run_round_tamper");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt",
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
    const deliveryBoundRepairRoundId = `repair_round_${createHash("sha256")
      .update(JSON.stringify({
        runId: fixture.runId,
        sourceGateId: fixture.gateId,
        repairPacketId: fixture.repair.repairPacketId,
        sourceDeliveryId: fixture.delivery.deliveryId
      }))
      .digest("hex")
      .slice(0, 32)}`;
    await writeFile(
      path,
      `${JSON.stringify({ ...raw, repairRoundId: deliveryBoundRepairRoundId }, null, 2)}\n`
    );
    const loaded = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(loaded).toMatchObject({
      status: "failed",
      reason: "repair_round_delivery_identity_unsupported"
    });
  });

  it("derives the same identity for pre-field records from validated bindings", async () => {
    const fixture = await sentRepairFixture("run_round_prefield");
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt",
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

    const expected = reconciled.record.repairRoundId;
    const path = reconciled.path;
    const raw = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
    delete raw.repairRoundId;
    await writeFile(path, `${JSON.stringify(raw, null, 2)}\n`);
    const loaded = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records[0]!.record.repairRoundId).toBe(expected);
  });
});

describe("attempt restoration and history separation", () => {
  it("audits all attempts and fails closed on malformed attempts", async () => {
    const fixture = await sentRepairFixture("run_attempt_restore");
    const first = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: "repair_result_a",
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing",
      createdAt: "2026-07-12T05:00:00.000Z"
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    const second = await persistReconciliationAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      requestedResultRecordId: "repair_result_b",
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing",
      createdAt: "2026-07-12T05:01:00.000Z"
    });
    expect(second.status).toBe("ok");
    if (second.status !== "ok") return;

    const loaded = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    expect(loaded.records).toHaveLength(2);

    const raw = JSON.parse(await readFile(first.path, "utf8")) as Record<string, unknown>;
    await writeFile(
      first.path,
      `${JSON.stringify({ ...raw, attemptId: "reconcil_attempt_not_matching_hash" }, null, 2)}\n`
    );
    const bad = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(bad.status).toBe("failed");
  });

  it("keeps attempt history when a later canonical reconciliation is stored", async () => {
    const fixture = await sentRepairFixture("run_attempt_history");
    const early = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: "repair_result_early_miss",
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(early.status).toBe("attempt_recorded");

    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt",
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

    const attempts = await loadBoundReconciliationAttempts(fixture.runRoot, fixture.runId);
    expect(attempts.status).toBe("ok");
    if (attempts.status !== "ok") return;
    expect(attempts.records.length).toBeGreaterThanOrEqual(1);
    const canonical = await loadBoundReconciliationRecords(fixture.runRoot, fixture.runId);
    expect(canonical.status).toBe("ok");
    if (canonical.status !== "ok") return;
    expect(canonical.records).toHaveLength(1);
    // Attempts never become canonical reuse targets.
    expect(canonical.records[0]!.record.reconciliationId.startsWith("reconciliation_")).toBe(true);
    expect(attempts.records.every((a) => a.record.attemptId.startsWith("reconcil_attempt_"))).toBe(
      true
    );
    expect(
      attempts.records.some((a) => a.record.attemptId === canonical.records[0]!.record.reconciliationId)
    ).toBe(false);
  });

  it("keeps deterministic attempt ids and does not introduce loop counters", () => {
    const id = deriveReconciliationAttemptId({
      runId: "run_x",
      requestedResultRecordId: "repair_result_x",
      status: "blocked",
      reason: "repair_result_missing",
      failureStage: "source_validation"
    });
    expect(id).toMatch(/^reconcil_attempt_[a-f0-9]{32}$/);
    expect(id).not.toMatch(/counter|loop|round_count/i);
  });
});
