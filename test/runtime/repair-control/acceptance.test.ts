import { mkdir, readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { beginDeliveryAttempt, buildRepairProjection, completeDeliveryAttempt } from "../../../src/runtime/agent-delivery/index.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { storeRepairResult } from "../../../src/runtime/agent-reconciliation/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  advanceRepairControlAt,
  stopRepairControlAt
} from "../../../src/runtime/repair-control/advancement/advance.js";
import { startRepairControlAt } from "../../../src/runtime/repair-control/advancement/start.js";
import type { RepairControlPolicy } from "../../../src/runtime/repair-control/policy.js";
import { initializeRepairControlLoop, restoreRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import {
  createActiveSecondRoundRepairControlLoop,
  createBoundRepairControlFixture,
  createEquivalentGateDecision,
  createReconciledRepairControlFixture,
  createRepairControlFixture
} from "./fixture.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 4,
  maximumElapsedMs: 600_000,
  maximumVerificationDurationMs: 600_000,
  maximumRepeatedGateDecisions: 10,
  maximumConsecutiveNoProgressRounds: 10,
  maximumStorageBytes: 2_000_000,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createState(
  runId: string,
  advances: number,
  selectedPolicy: RepairControlPolicy = policy
) {
  const fixture = await createReconciledRepairControlFixture(runId);
  roots.push(fixture.workspace);
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId,
    initialGateId: fixture.decision.gateId,
    policy: selectedPolicy,
    createdAt: "2026-07-12T04:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  for (let index = 0; index < advances; index += 1) {
    const result = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId },
      `2026-07-12T04:00:0${index + 1}.000Z`
    );
    if (result.status !== "committed") throw new Error(`${result.reason}: ${result.message}`);
  }
  return { fixture, loopId: initialized.record.definition.loopId };
}

describe("repair control operation acceptance", () => {
  it.each([
    ["initialized", 0, policy],
    ["needs_repair", 1, policy],
    ["approval_required", 2, { ...policy, approvalBoundary: "before_delivery" as const }],
    ["delivery_ready", 2, policy],
    ["waiting_for_result", 3, policy],
    ["reconciliation_required", 4, policy]
  ] as const)("stops %s with one generation and preserves its active round", async (kind, advances, selectedPolicy) => {
    const { fixture, loopId } = await createState(`run_stop_${kind}`, advances, selectedPolicy);
    const before = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId });
    if (before.status !== "ok") throw new Error(before.message);
    expect(before.restored.state.kind).toBe(kind);
    if (kind === "waiting_for_result" || kind === "reconciliation_required") {
      expect(before.restored.transitions.find((entry) => entry.event.type === "delivery_settled"))
        .toMatchObject({ event: { outcome: "succeeded" } });
    }

    const stopped = await stopRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:20.000Z"
    );
    expect(stopped).toMatchObject({
      status: "committed",
      committedSequence: before.restored.committedSequence + 1,
      previousStateKind: kind,
      nextStateKind: "stopped"
    });
    const restored = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId });
    expect(restored).toMatchObject({
      status: "ok",
      restored: {
        state: { kind: "stopped", reason: "operator_stopped", roundNumber: before.restored.state.roundNumber },
        rounds: { length: before.restored.rounds.length }
      }
    });
    expect(await stopRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:21.000Z"
    )).toMatchObject({ status: "terminal", committedSequence: before.restored.committedSequence + 1 });
  }, 30_000);

  it("pauses approval advancement with zero mutation and no execution facts", async () => {
    const selectedPolicy = { ...policy, approvalBoundary: "before_delivery" as const };
    const { fixture, loopId } = await createState("run_approval_pause", 2, selectedPolicy);
    const before = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId });
    if (before.status !== "ok") throw new Error(before.message);
    const paused = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:10.000Z"
    );
    expect(paused).toMatchObject({
      status: "approval_required",
      committedSequence: before.restored.committedSequence,
      durableMutation: "not_committed",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(paused).not.toHaveProperty("intentKinds");
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId }))
      .toMatchObject({ status: "ok", restored: { committedSequence: before.restored.committedSequence } });
  }, 30_000);

  it("maps a failed canonical delivery through the high-level operation", async () => {
    const fixture = await createRepairControlFixture("run_failed_delivery_operation");
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_failed_delivery_operation",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_failed_operation",
      attemptedAt: "2026-07-12T04:00:00.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    const failed = await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: delivery.attempt,
      status: "failed",
      errorCode: "child_input_closed",
      completedAt: "2026-07-12T04:00:01.000Z"
    });
    if (failed.status !== "ok") throw new Error(failed.message);
    expect((await startRepairControlAt({ runRoot: fixture.runRoot, runId: fixture.runId, policy }, "2026-07-12T04:00:00.000Z")).status).toBe("committed");
    expect((await advanceRepairControlAt({ runRoot: fixture.runRoot, runId: fixture.runId }, "2026-07-12T04:00:02.000Z")).status).toBe("committed");
    expect((await advanceRepairControlAt({ runRoot: fixture.runRoot, runId: fixture.runId }, "2026-07-12T04:00:03.000Z")).status).toBe("committed");
    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:04.000Z"
    );
    expect(advanced).toMatchObject({ status: "committed", previousStateKind: "delivery_ready", nextStateKind: "stopped" });
    expect(await restoreRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      loopId: advanced.status === "committed" ? advanced.loopId : "unreachable"
    })).toMatchObject({
      status: "ok",
      restored: { transitions: [expect.anything(), expect.anything(), { event: { outcome: "failed" } }] }
    });
  });

  it("allows only one concurrent start generation", async () => {
    const fixture = await createRepairControlFixture("run_concurrent_start");
    roots.push(fixture.workspace);
    const results = await Promise.all([
      startRepairControlAt({ runRoot: fixture.runRoot, runId: fixture.runId, policy }, "2026-07-12T04:00:00.000Z"),
      startRepairControlAt({ runRoot: fixture.runRoot, runId: fixture.runId, policy }, "2026-07-12T04:00:00.000Z")
    ]);
    expect(results.filter((result) => result.status === "committed")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    expect(results.filter((result) => result.status === "committed"))
      .toEqual([expect.objectContaining({ durableMutation: "committed", committedSequence: 0 })]);
    expect(results.filter((result) => result.status === "failed"))
      .toEqual([expect.objectContaining({
        durableMutation: "not_committed",
        releaseSettlement: expect.stringMatching(/^(?:not_acquired|confirmed)$/),
        recoveryRequired: false
      })]);
    const loops = await readdir(`${fixture.runRoot}/repair-control`);
    expect(loops).toHaveLength(1);
    const restored = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: loops[0]! });
    expect(restored).toMatchObject({ status: "ok", restored: { committedSequence: 0, transitions: [] } });
  });

  it("fails closed for invalid canonical layouts without committing", async () => {
    const repairLayout = await createState("run_invalid_repair_layout", 1);
    await mkdir(`${repairLayout.fixture.runRoot}/repair/invalid`, { recursive: true });
    expect(await advanceRepairControlAt(
      { runRoot: repairLayout.fixture.runRoot, runId: repairLayout.fixture.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({ status: "failed", durableMutation: "not_committed", committedSequence: 1 });

    const partialResult = await createBoundRepairControlFixture("run_partial_result_layout");
    roots.push(partialResult.workspace);
    const initialized = await initializeRepairControlLoop({
      runRoot: partialResult.runRoot,
      runId: partialResult.runId,
      initialGateId: partialResult.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    for (let index = 0; index < 3; index += 1) {
      const advanced = await advanceRepairControlAt(
        { runRoot: partialResult.runRoot, runId: partialResult.runId },
        `2026-07-12T04:00:0${index + 1}.000Z`
      );
      if (advanced.status !== "committed") throw new Error(advanced.message);
    }
    await unlink(`${partialResult.runRoot}/repair-result/${partialResult.result.meta.resultRecordId}.meta.json`);
    expect(await advanceRepairControlAt(
      { runRoot: partialResult.runRoot, runId: partialResult.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({ status: "failed", durableMutation: "not_committed", committedSequence: 3 });
  }, 30_000);

  it("fails instead of waiting when canonical records target another active binding", async () => {
    const repairMismatch = await createRepairControlFixture("run_repair_binding_mismatch");
    roots.push(repairMismatch.workspace);
    const initialized = await initializeRepairControlLoop({
      runRoot: repairMismatch.runRoot,
      runId: repairMismatch.runId,
      initialGateId: repairMismatch.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    expect((await advanceRepairControlAt(
      { runRoot: repairMismatch.runRoot, runId: repairMismatch.runId },
      "2026-07-12T04:00:01.000Z"
    )).status).toBe("committed");
    await createEquivalentGateDecision({
      workspace: repairMismatch.workspace,
      runRoot: repairMismatch.runRoot,
      runId: repairMismatch.runId,
      gateId: "gate_repair_binding_mismatch"
    });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: repairMismatch.runId,
      runRoot: repairMismatch.runRoot,
      workspaceRoot: repairMismatch.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    expect(await advanceRepairControlAt(
      { runRoot: repairMismatch.runRoot, runId: repairMismatch.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({
      status: "failed",
      reason: "repair_packet_binding_invalid",
      durableMutation: "not_committed",
      committedSequence: 1
    });
  }, 30_000);

  it("fails closed when delivery and result records target different active identities", async () => {
    const deliveryMismatch = await createRepairControlFixture("run_delivery_binding_mismatch");
    roots.push(deliveryMismatch.workspace);
    const firstRepair = await buildAndStoreRepairFromLatestGate({
      runId: deliveryMismatch.runId,
      runRoot: deliveryMismatch.runRoot,
      workspaceRoot: deliveryMismatch.workspace
    });
    if (firstRepair.status !== "ok") throw new Error(firstRepair.message);
    const initialized = await initializeRepairControlLoop({
      runRoot: deliveryMismatch.runRoot,
      runId: deliveryMismatch.runId,
      initialGateId: deliveryMismatch.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    for (let index = 0; index < 2; index += 1) {
      expect((await advanceRepairControlAt(
        { runRoot: deliveryMismatch.runRoot, runId: deliveryMismatch.runId },
        `2026-07-12T04:00:0${index + 1}.000Z`
      )).status).toBe("committed");
    }
    await createEquivalentGateDecision({
      workspace: deliveryMismatch.workspace,
      runRoot: deliveryMismatch.runRoot,
      runId: deliveryMismatch.runId,
      gateId: "gate_delivery_binding_mismatch"
    });
    const secondRepair = await buildAndStoreRepairFromLatestGate({
      runId: deliveryMismatch.runId,
      runRoot: deliveryMismatch.runRoot,
      workspaceRoot: deliveryMismatch.workspace
    });
    if (secondRepair.status !== "ok") throw new Error(secondRepair.message);
    const secondProjection = buildRepairProjection(secondRepair.packet);
    if (secondProjection.status !== "ok") throw new Error(secondProjection.message);
    const secondDelivery = await beginDeliveryAttempt({
      runRoot: deliveryMismatch.runRoot,
      runId: deliveryMismatch.runId,
      sessionId: "session_delivery_binding_mismatch",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: secondProjection.packetId,
      packetHash: secondProjection.packetHash,
      projectionHash: secondProjection.projectionHash,
      projectionByteSize: secondProjection.projectionByteSize,
      deliveryId: "delivery_binding_mismatch",
      attemptedAt: "2026-07-12T04:00:05.000Z"
    });
    if (secondDelivery.status !== "ok") throw new Error(secondDelivery.message);
    expect(await advanceRepairControlAt(
      { runRoot: deliveryMismatch.runRoot, runId: deliveryMismatch.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({ status: "failed", reason: "delivery_attempt_binding_invalid", committedSequence: 2 });

    const resultMismatch = await createBoundRepairControlFixture("run_result_binding_mismatch");
    roots.push(resultMismatch.workspace);
    const resultLoop = await initializeRepairControlLoop({
      runRoot: resultMismatch.runRoot,
      runId: resultMismatch.runId,
      initialGateId: resultMismatch.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (resultLoop.status !== "ok") throw new Error(resultLoop.message);
    for (let index = 0; index < 3; index += 1) {
      expect((await advanceRepairControlAt(
        { runRoot: resultMismatch.runRoot, runId: resultMismatch.runId },
        `2026-07-12T04:00:0${index + 1}.000Z`
      )).status).toBe("committed");
    }
    await unlink(`${resultMismatch.runRoot}/repair-result/${resultMismatch.result.meta.resultRecordId}.json`);
    await unlink(`${resultMismatch.runRoot}/repair-result/${resultMismatch.result.meta.resultRecordId}.meta.json`);
    const repeatedProjection = buildRepairProjection(resultMismatch.repair);
    if (repeatedProjection.status !== "ok") throw new Error(repeatedProjection.message);
    const repeatedDelivery = await beginDeliveryAttempt({
      runRoot: resultMismatch.runRoot,
      runId: resultMismatch.runId,
      sessionId: "session_result_binding_mismatch",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: repeatedProjection.packetId,
      packetHash: repeatedProjection.packetHash,
      projectionHash: repeatedProjection.projectionHash,
      projectionByteSize: repeatedProjection.projectionByteSize,
      deliveryId: "delivery_result_binding_mismatch",
      attemptedAt: "2026-07-12T04:00:18.000Z"
    });
    if (repeatedDelivery.status !== "ok") throw new Error(repeatedDelivery.message);
    const repeatedSettlement = await completeDeliveryAttempt({
      runRoot: resultMismatch.runRoot,
      attempt: repeatedDelivery.attempt,
      status: "sent",
      completedAt: "2026-07-12T04:00:19.000Z"
    });
    if (repeatedSettlement.status !== "ok") throw new Error(repeatedSettlement.message);
    const wrongResult = await storeRepairResult({
      runRoot: resultMismatch.runRoot,
      runId: resultMismatch.runId,
      sessionId: "session_result_binding_mismatch",
      deliveryId: repeatedDelivery.attempt.deliveryId,
      result: {
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: resultMismatch.runId,
        repairPacketId: resultMismatch.repair.repairPacketId,
        checkpointId: resultMismatch.repair.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [resultMismatch.repair.instructions[0]!.kind]
      },
      sourceFileHash: "e".repeat(64),
      receivedAt: "2026-07-12T04:00:20.000Z"
    });
    if (wrongResult.status !== "ok") throw new Error(wrongResult.message);
    expect(await advanceRepairControlAt(
      { runRoot: resultMismatch.runRoot, runId: resultMismatch.runId },
      "2026-07-12T04:00:21.000Z"
    )).toMatchObject({ status: "failed", durableMutation: "not_committed", committedSequence: 3 });
  }, 30_000);

  it.each([
    ["result binding", (record: Record<string, unknown>) => ({ ...record, resultRecordId: "result_record_unbound" })],
    ["verification accounting", (record: Record<string, unknown>) => ({ ...record, verificationRecordIds: ["verification_record_missing"] })]
  ] as const)("fails closed for invalid reconciliation %s", async (_case, change) => {
    const { fixture } = await createState(`run_reconciliation_${_case.replace(" ", "_")}`, 4);
    const record = JSON.parse(await readFile(fixture.reconciliationPath, "utf8")) as Record<string, unknown>;
    await writeFile(fixture.reconciliationPath, `${JSON.stringify(change(record))}\n`);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({ status: "failed", durableMutation: "not_committed", committedSequence: 4 });
  }, 30_000);

  it("treats absent later-round prerequisites as not ready despite canonical history", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_later_round_missing", policy);
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:10.000Z"
    )).toMatchObject({ status: "not_ready", reason: "repair_packet_missing", committedSequence: fixture.sequence });
    const historicalProjection = buildRepairProjection(fixture.repair);
    if (historicalProjection.status !== "ok") throw new Error(historicalProjection.message);
    const historicalAttempt = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_historical_attempt",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: historicalProjection.packetId,
      packetHash: historicalProjection.packetHash,
      projectionHash: historicalProjection.projectionHash,
      projectionByteSize: historicalProjection.projectionByteSize,
      deliveryId: "delivery_historical_attempt",
      attemptedAt: "2026-07-12T04:00:10.500Z"
    });
    if (historicalAttempt.status !== "ok") throw new Error(historicalAttempt.message);
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    expect((await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:11.000Z"
    )).status).toBe("committed");
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:12.000Z"
    )).toMatchObject({ status: "not_ready", reason: "delivery_attempt_missing", committedSequence: fixture.sequence + 1 });

    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_later_round_missing",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_later_round_missing",
      attemptedAt: "2026-07-12T04:00:13.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    const settled = await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: delivery.attempt,
      status: "sent",
      completedAt: "2026-07-12T04:00:14.000Z"
    });
    if (settled.status !== "ok") throw new Error(settled.message);
    expect((await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:15.000Z"
    )).status).toBe("committed");
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:16.000Z"
    )).toMatchObject({ status: "not_ready", reason: "repair_result_missing", committedSequence: fixture.sequence + 2 });
  }, 30_000);
});
