import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION, type RepairResult } from "../../../src/contracts/v2/agent-protocol/index.js";
import { completeDeliveryAttempt, beginDeliveryAttempt, buildRepairProjection } from "../../../src/runtime/agent-delivery/index.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { hashRepairPacket } from "../../../src/runtime/agent-repair/repair-packet-builder.js";
import { reconcileRepairResult, storeRepairResult, deriveRepairRoundId } from "../../../src/runtime/agent-reconciliation/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import {
  confirmHandoff,
  prepareHandoff,
  type HandoffRepairBinding
} from "../../../src/runtime/operator-handoff/index.js";
import { deriveRoundStorageId } from "../../../src/runtime/repair-control/identity.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const MANIFEST_HASH = "f".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-repair-result-"));
  roots.push(root);
  await execFileAsync("git", ["init"], { cwd: root });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: root });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: root });
  await writeFile(join(root, "a.ts"), "export {}\n");
  await execFileAsync("git", ["add", "a.ts"], { cwd: root });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: root });
  return root;
}

async function repairFixture() {
  const root = await workspace();
  const runId = "run_repair_result";
  const runRoot = join(root, ".normproof", "runs", runId);
  const checkpoint = await createStoredCheckpoint({ runId, workspaceRoot: root, runRoot, taskManifestHash: MANIFEST_HASH });
  if (checkpoint.status !== "ok") throw new Error("checkpoint fixture failed");
  const verification = await runAndStoreVerification({
    runId, workspaceRoot: root, runRoot, checkpointId: checkpoint.record.checkpointId,
    commandId: "typecheck", recordId: "verification_typecheck", createdAt: "2026-07-12T00:00:00.000Z",
    taskManifestHash: MANIFEST_HASH,
    allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
    runner: async () => ({ exitCode: 1, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), durationMs: 1 })
  });
  if (verification.status !== "ok") throw new Error("verification fixture failed");
  const gate = await buildAndStoreGateResult({ runId, checkpointId: checkpoint.record.checkpointId, requiredEvidenceIds: ["typecheck"], runRoot, workspaceRoot: root, gateId: "gate_repair_result" });
  if (gate.status !== "ok") throw new Error("gate fixture failed");
  const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot, workspaceRoot: root });
  if (repair.status !== "ok") throw new Error("repair fixture failed");
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("projection fixture failed");
  const begun = await beginDeliveryAttempt({ runRoot, runId, sessionId: "session_repair_result", childProcessId: process.pid, packetType: "repair", packetId: projection.packetId, packetHash: projection.packetHash, projectionHash: projection.projectionHash, projectionByteSize: projection.projectionByteSize, deliveryId: "delivery_repair_result", attemptedAt: "2026-07-12T00:00:01.000Z" });
  if (begun.status !== "ok") throw new Error("delivery fixture failed");
  return { root, runId, runRoot, gateId: "gate_repair_result", repair: repair.packet, delivery: begun.attempt };
}

function resultFor(repairPacketId: string, checkpointId: string, instructionKind: RepairResult["completedInstructionKinds"][number]): RepairResult {
  return { type: "normproof.repair_result", version: AGENT_PROTOCOL_VERSION, runId: "run_repair_result", repairPacketId, checkpointId, status: "applied", completedInstructionKinds: [instructionKind] };
}

describe("repair result store", () => {
  it("accepts one sent canonical repair claim and preserves non-proof flags", async () => {
    const fixture = await repairFixture();
    const completed = await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: fixture.delivery, status: "sent", completedAt: "2026-07-12T00:00:02.000Z" });
    expect(completed.status).toBe("ok");
    const stored = await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result: resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind), sourceFileHash: "a".repeat(64), receivedAt: "2026-07-12T00:00:03.000Z" });
    expect(stored).toMatchObject({ status: "ok", reused: false, proofEvidence: false, proofTruth: false, finalizationAllowed: false });
    if (stored.status !== "ok") return;
    expect(stored.record.meta.repairPacketHash).toBe(fixture.delivery.packetHash);
    expect(existsSync(stored.record.resultPath)).toBe(true);
    expect(existsSync(join(fixture.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(fixture.runRoot, "ledger.json"))).toBe(false);
  });

  it("accepts an explicitly confirmed operator handoff without creating a delivery source", async () => {
    const fixture = await repairFixture();
    await rm(join(fixture.runRoot, "delivery"), { recursive: true, force: true });
    const repairRoundId = deriveRepairRoundId({
      runId: fixture.runId,
      sourceGateId: fixture.gateId,
      repairPacketId: fixture.repair.repairPacketId
    });
    const repairBinding = {
      loopId: "loop_operator_handoff",
      roundStorageId: deriveRoundStorageId("loop_operator_handoff", 1),
      roundNumber: 1,
      repairRoundId
    } as const;
    const prepared = await prepareHandoff({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      handoffKind: "repair",
      manifestHash: MANIFEST_HASH,
      packetId: fixture.repair.repairPacketId,
      packetHash: hashRepairPacket(fixture.repair),
      packetPath: `repair/${fixture.repair.repairPacketId}.json`,
      repairBinding,
      hostIdentity: "host",
      userIdentity: "user",
      createdAt: "2026-07-12T00:00:01.500Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    const confirmed = await confirmHandoff({
      runRoot: fixture.runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_repair_result",
      hostIdentity: "host",
      userIdentity: "user",
      confirmedAt: "2026-07-12T00:00:02.000Z",
      expectedRunId: fixture.runId,
      expectedManifestHash: MANIFEST_HASH,
      expectedPacketId: fixture.repair.repairPacketId,
      expectedPacketHash: hashRepairPacket(fixture.repair),
      expectedRepairBinding: repairBinding
    });
    expect(confirmed.status).toBe("ok");
    if (confirmed.status !== "ok") return;
    const stored = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      dispatch: {
        kind: "operator_handoff",
        handoffId: prepared.record.handoffId,
        confirmationId: confirmed.record.confirmationId
      },
      expectedRepairBinding: repairBinding,
      result: resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind),
      sourceFileHash: "a".repeat(64),
      receivedAt: "2026-07-12T00:00:03.000Z"
    });
    expect(stored).toMatchObject({ status: "ok", reused: false, proofEvidence: false, proofTruth: false, finalizationAllowed: false });
    if (stored.status !== "ok") return;
    expect(stored.record.meta.sourceDispatch).toEqual({
      kind: "operator_handoff",
      handoffId: prepared.record.handoffId,
      confirmationId: confirmed.record.confirmationId
    });
    expect(stored.record.meta.sourceDeliveryId).toBeNull();
  });

  it("rejects an operator-handoff repair result when packet bytes changed after confirmation", async () => {
    const fixture = await repairFixture();
    await rm(join(fixture.runRoot, "delivery"), { recursive: true, force: true });
    const repairRoundId = deriveRepairRoundId({
      runId: fixture.runId,
      sourceGateId: fixture.gateId,
      repairPacketId: fixture.repair.repairPacketId
    });
    const repairBinding = {
      loopId: "loop_operator_handoff_bytes",
      roundStorageId: deriveRoundStorageId("loop_operator_handoff_bytes", 1),
      roundNumber: 1,
      repairRoundId
    } as const;
    const prepared = await prepareHandoff({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      handoffKind: "repair",
      manifestHash: MANIFEST_HASH,
      packetId: fixture.repair.repairPacketId,
      packetHash: hashRepairPacket(fixture.repair),
      packetPath: `repair/${fixture.repair.repairPacketId}.json`,
      repairBinding,
      hostIdentity: "host",
      userIdentity: "user",
      createdAt: "2026-07-12T00:00:01.500Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    const confirmed = await confirmHandoff({
      runRoot: fixture.runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_repair_result",
      hostIdentity: "host",
      userIdentity: "user",
      expectedRunId: fixture.runId,
      expectedManifestHash: MANIFEST_HASH,
      expectedPacketId: fixture.repair.repairPacketId,
      expectedPacketHash: hashRepairPacket(fixture.repair),
      expectedRepairBinding: repairBinding,
      confirmedAt: "2026-07-12T00:00:02.000Z"
    });
    expect(confirmed.status).toBe("ok");
    if (confirmed.status !== "ok") return;

    const packetPath = join(fixture.runRoot, "repair", `${fixture.repair.repairPacketId}.json`);
    await writeFile(packetPath, `${await readFile(packetPath, "utf8")}\n`, "utf8");

    const stored = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      dispatch: {
        kind: "operator_handoff",
        handoffId: prepared.record.handoffId,
        confirmationId: confirmed.record.confirmationId
      },
      expectedRepairBinding: repairBinding,
      result: resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind),
      sourceFileHash: "a".repeat(64),
      receivedAt: "2026-07-12T00:00:03.000Z"
    });

    expect(stored).toMatchObject({ status: "failed", reason: "repair_handoff_packet_mismatch" });
  });

  it("rejects a malformed expected handoff generation binding without throwing", async () => {
    const fixture = await repairFixture();
    await rm(join(fixture.runRoot, "delivery"), { recursive: true, force: true });
    const repairRoundId = deriveRepairRoundId({
      runId: fixture.runId,
      sourceGateId: fixture.gateId,
      repairPacketId: fixture.repair.repairPacketId
    });
    const repairBinding = {
      loopId: "loop_operator_handoff_malformed_expected",
      roundStorageId: deriveRoundStorageId("loop_operator_handoff_malformed_expected", 1),
      roundNumber: 1,
      repairRoundId
    } as const;
    const prepared = await prepareHandoff({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      handoffKind: "repair",
      manifestHash: MANIFEST_HASH,
      packetId: fixture.repair.repairPacketId,
      packetHash: hashRepairPacket(fixture.repair),
      packetPath: `repair/${fixture.repair.repairPacketId}.json`,
      repairBinding,
      hostIdentity: "host",
      userIdentity: "user",
      createdAt: "2026-07-12T00:00:01.500Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    const confirmed = await confirmHandoff({
      runRoot: fixture.runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: "session_repair_result",
      hostIdentity: "host",
      userIdentity: "user",
      confirmedAt: "2026-07-12T00:00:02.000Z",
      expectedRunId: fixture.runId,
      expectedManifestHash: MANIFEST_HASH,
      expectedPacketId: fixture.repair.repairPacketId,
      expectedPacketHash: hashRepairPacket(fixture.repair),
      expectedRepairBinding: repairBinding
    });
    expect(confirmed.status).toBe("ok");
    if (confirmed.status !== "ok") return;

    const malformedExpectedBinding = {
      ...repairBinding,
      roundNumber: 0
    } as unknown as HandoffRepairBinding;
    await expect(storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      dispatch: {
        kind: "operator_handoff",
        handoffId: prepared.record.handoffId,
        confirmationId: confirmed.record.confirmationId
      },
      expectedRepairBinding: malformedExpectedBinding,
      result: resultFor(
        fixture.repair.repairPacketId,
        fixture.repair.targetCheckpointId,
        fixture.repair.instructions[0]!.kind
      ),
      sourceFileHash: "a".repeat(64),
      receivedAt: "2026-07-12T00:00:03.000Z"
    })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_handoff_generation_mismatch"
    });
  });

  it("rejects failed or unknown delivery before writing an intake record", async () => {
    const fixture = await repairFixture();
    const result = resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind);
    const failed = await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: fixture.delivery, status: "failed", errorCode: "child_input_closed", completedAt: "2026-07-12T00:00:02.000Z" });
    expect(failed.status).toBe("ok");
    expect(await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result, sourceFileHash: "a".repeat(64) })).toMatchObject({ status: "failed", reason: "repair_delivery_not_sent" });
    expect(existsSync(join(fixture.runRoot, "repair-result"))).toBe(false);

    const unknownFixture = await repairFixture();
    const unknownResult = resultFor(
      unknownFixture.repair.repairPacketId,
      unknownFixture.repair.targetCheckpointId,
      unknownFixture.repair.instructions[0]!.kind
    );
    expect(await storeRepairResult({
      runRoot: unknownFixture.runRoot,
      runId: unknownFixture.runId,
      sessionId: "session_repair_result",
      deliveryId: unknownFixture.delivery.deliveryId,
      result: unknownResult,
      sourceFileHash: "a".repeat(64)
    })).toMatchObject({ status: "failed", reason: "repair_delivery_not_sent" });
    expect(existsSync(join(unknownFixture.runRoot, "repair-result"))).toBe(false);
  });

  it("rejects cross-run, repair-packet, and target-checkpoint claim mismatches", async () => {
    const fixture = await repairFixture();
    await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: fixture.delivery, status: "sent", completedAt: "2026-07-12T00:00:02.000Z" });
    const base = resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind);
    const cases: Array<[string, RepairResult, string]> = [
      ["cross run", { ...base, runId: "run_other" }, "repair_result_run_mismatch"],
      ["repair packet", { ...base, repairPacketId: "repair_other" }, "repair_result_binding_mismatch"],
      ["target checkpoint", { ...base, checkpointId: "ckpt_other" }, "repair_result_binding_mismatch"]
    ];
    for (const [, result, reason] of cases) {
      await expect(storeRepairResult({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        sessionId: "session_repair_result",
        deliveryId: fixture.delivery.deliveryId,
        result,
        sourceFileHash: "a".repeat(64)
      })).resolves.toMatchObject({ status: "failed", reason });
    }
    expect(existsSync(join(fixture.runRoot, "repair-result"))).toBe(false);
  });

  it("rejects duplicate or unsupported instruction claims and returns an identical duplicate", async () => {
    const fixture = await repairFixture();
    await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: fixture.delivery, status: "sent", completedAt: "2026-07-12T00:00:02.000Z" });
    const base = resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind);
    const duplicate = await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result: { ...base, completedInstructionKinds: [fixture.repair.instructions[0]!.kind, fixture.repair.instructions[0]!.kind] }, sourceFileHash: "a".repeat(64) });
    expect(duplicate).toMatchObject({ status: "failed", reason: "repair_result_invalid" });
    const unsupportedKind = fixture.repair.instructions[0]!.kind === "run_verification_command"
      ? "fix_failed_test"
      : "run_verification_command";
    const unsupported = await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result: { ...base, completedInstructionKinds: [unsupportedKind] }, sourceFileHash: "a".repeat(64) });
    expect(unsupported).toMatchObject({ status: "failed", reason: "repair_result_instruction_mismatch" });
    const first = await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result: base, sourceFileHash: "a".repeat(64) });
    expect(first).toMatchObject({ status: "ok", reused: false });
    const again = await storeRepairResult({ runRoot: fixture.runRoot, runId: fixture.runId, sessionId: "session_repair_result", deliveryId: fixture.delivery.deliveryId, result: base, sourceFileHash: "a".repeat(64) });
    expect(again).toMatchObject({ status: "ok", reused: true });
    const conflicting = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      deliveryId: fixture.delivery.deliveryId,
      result: { ...base, status: "partial" },
      sourceFileHash: "a".repeat(64)
    });
    expect(conflicting).toMatchObject({ status: "failed", reason: "repair_result_conflict" });
  });

  it("runs one controlled reconciliation and returns the stored result on repeat", async () => {
    const fixture = await repairFixture();
    await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: fixture.delivery, status: "sent", completedAt: "2026-07-12T00:00:02.000Z" });
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(fixture.repair.repairPacketId, fixture.repair.targetCheckpointId, fixture.repair.instructions[0]!.kind),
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
    expect(reconciled).toMatchObject({ status: "ok", reused: false });
    if (reconciled.status !== "ok") return;
    expect(reconciled.record.status).toBe("needs_repair");
    expect(reconciled.record.postRepairCheckpointId).not.toBe(fixture.repair.targetCheckpointId);
    expect(reconciled.record.postRepairCheckpointId).not.toBeNull();
    expect(reconciled.record.resultingGateId).not.toBeNull();
    expect(reconciled.record.verificationRecordIds).toHaveLength(1);
    expect(reconciled.record.verificationPlanHash).toMatch(/^[a-f0-9]{64}$/);
    expect(reconciled.record.resultRecordId).toBe(intake.record.meta.resultRecordId);
    expect(existsSync(join(fixture.runRoot, "repair", `${fixture.repair.repairPacketId}.json`))).toBe(true);
    const repeated = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.root,
      runId: fixture.runId,
      resultRecordId: intake.record.meta.resultRecordId,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(1)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(repeated).toMatchObject({ status: "ok", reused: true });
  });

  it("rejects task delivery as an intake source", async () => {
    const fixture = await repairFixture();
    const taskDelivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      childProcessId: process.pid,
      packetType: "task",
      packetId: fixture.runId,
      packetHash: "1".repeat(64),
      projectionHash: "2".repeat(64),
      projectionByteSize: 32,
      deliveryId: "delivery_task_not_repair",
      attemptedAt: "2026-07-12T00:00:04.000Z"
    });
    expect(taskDelivery.status).toBe("ok");
    if (taskDelivery.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: taskDelivery.attempt,
      status: "sent",
      completedAt: "2026-07-12T00:00:05.000Z"
    });
    const result = resultFor(
      fixture.repair.repairPacketId,
      fixture.repair.targetCheckpointId,
      fixture.repair.instructions[0]!.kind
    );
    const rejected = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      deliveryId: "delivery_task_not_repair",
      result,
      sourceFileHash: "a".repeat(64)
    });
    // Task deliveries never authorize repair intake; fail closed before writing.
    expect(rejected.status).toBe("failed");
    if (rejected.status !== "failed") return;
    expect([
      "repair_delivery_missing",
      "delivery_canonical_missing",
      "delivery_packet_hash_mismatch"
    ]).toContain(rejected.reason);
    expect(existsSync(join(fixture.runRoot, "repair-result"))).toBe(false);
  });

  it("returns accepted_for_next_decision when post-repair verification continues", async () => {
    const fixture = await repairFixture();
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: fixture.delivery,
      status: "sent",
      completedAt: "2026-07-12T00:00:02.000Z"
    });
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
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
      allowlist: { commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(reconciled).toMatchObject({ status: "ok", reused: false });
    if (reconciled.status !== "ok") return;
    expect(reconciled.record.status).toBe("accepted_for_next_decision");
    expect(reconciled.record.resultingGateStatus).toBe("continue_allowed");
    expect(reconciled.record.proofEvidence).toBe(false);
    expect(reconciled.record.finalizationAllowed).toBe(false);
  });

  it("blocks when required verification is not allowlisted", async () => {
    const fixture = await repairFixture();
    await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: fixture.delivery,
      status: "sent",
      completedAt: "2026-07-12T00:00:02.000Z"
    });
    const intake = await storeRepairResult({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_repair_result",
      deliveryId: fixture.delivery.deliveryId,
      result: resultFor(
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
      allowlist: { commands: [{ commandId: "other_command", argv: ["node", "-e", "process.exit(0)"] }] },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(blocked).toMatchObject({ status: "ok", reused: false });
    if (blocked.status !== "ok") return;
    expect(blocked.record.status).toBe("blocked");
    expect(blocked.record.failureReason).toBe("verification_mapping_missing");
    expect(blocked.record.resultingGateId).toBeNull();
    expect(blocked.record.postRepairCheckpointId).toBeNull();
  });
});
