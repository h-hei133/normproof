import { readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceRepairControlAt,
  approveRepairControlAt,
  stopRepairControlAt
} from "../../../src/runtime/repair-control/advancement/advance.js";
import {
  observeRepairControlReadiness
} from "../../../src/runtime/repair-control/index.js";
import type { RepairControlPolicy } from "../../../src/runtime/repair-control/policy.js";
import { initializeRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { restoreRepairControlLoop } from "../../../src/runtime/repair-control/restoration.js";
import { deriveRepairControlDecisionAt } from "../../../src/runtime/repair-control/readiness/derive.js";
import {
  reconcileRepairResult,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  completeDeliveryAttempt
} from "../../../src/runtime/agent-delivery/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { hashRepairPacket } from "../../../src/runtime/agent-repair/repair-packet-builder.js";
import { buildAndStoreRepairFromLatestGate, loadStoredRepairRecords } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  confirmHandoff,
  prepareHandoff,
  type HandoffRepairBinding
} from "../../../src/runtime/operator-handoff/index.js";
import {
  createActiveSecondRoundRepairControlLoop,
  createBoundRepairControlFixture,
  createEquivalentGateDecision,
  createInitializedRepairControlLoop,
  createReconciledRepairControlFixture
} from "./fixture.js";
import { deriveRoundStorageId } from "../../../src/runtime/repair-control/identity.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 604_800_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-07-12T04:01:00.000Z"));
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function snapshotOwnedFiles(runRoot: string, loopId: string) {
  const loopRoot = join(runRoot, "repair-control", loopId);
  const paths: string[] = [];
  async function collect(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await collect(path);
      else paths.push(path);
    }
  }
  await collect(loopRoot);
  return Promise.all(paths.sort().map(async (path) => ({
    path: relative(loopRoot, path),
    bytes: await readFile(path, "utf8")
  })));
}

async function initializeRecordedFixture(
  fixture: Awaited<ReturnType<typeof createBoundRepairControlFixture>>,
  selectedPolicy: RepairControlPolicy = policy
) {
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    initialGateId: fixture.decision.gateId,
    policy: selectedPolicy,
    createdAt: "2026-07-12T04:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  return initialized.record;
}

async function advanceTimes(runRoot: string, runId: string, count: number) {
  const results = [];
  for (let index = 1; index <= count; index += 1) {
    results.push(await advanceRepairControlAt(
      { runRoot, runId },
      `2026-07-12T04:00:${String(index).padStart(2, "0")}.000Z`
    ));
  }
  return results;
}

async function createDeliveryReadyFixture(runId: string) {
  const fixture = await createInitializedRepairControlLoop(runId, policy);
  roots.push(fixture.workspace);
  expect(await advanceRepairControlAt(
    { runRoot: fixture.runRoot, runId: fixture.runId },
    "2026-07-12T04:00:01.000Z"
  )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
  const repair = await buildAndStoreRepairFromLatestGate({
    runId: fixture.runId,
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace
  });
  if (repair.status !== "ok") throw new Error(repair.message);
  expect(await advanceRepairControlAt(
    { runRoot: fixture.runRoot, runId: fixture.runId },
    "2026-07-12T04:00:02.000Z"
  )).toMatchObject({ status: "committed", nextStateKind: "delivery_ready" });
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error(projection.message);
  return { ...fixture, repair: repair.packet, projection };
}

async function addDelivery(
  fixture: Awaited<ReturnType<typeof createDeliveryReadyFixture>>,
  input: {
    deliveryId: string;
    attemptedAt: string;
    outcome: "sent" | "failed" | "unknown";
  }
) {
  const delivery = await beginDeliveryAttempt({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    sessionId: `session_${input.deliveryId}`,
    childProcessId: process.pid,
    packetType: "repair",
    packetId: fixture.projection.packetId,
    packetHash: fixture.projection.packetHash,
    projectionHash: fixture.projection.projectionHash,
    projectionByteSize: fixture.projection.projectionByteSize,
    deliveryId: input.deliveryId,
    attemptedAt: input.attemptedAt
  });
  if (delivery.status !== "ok") throw new Error(delivery.message);
  if (input.outcome === "sent" || input.outcome === "failed") {
    const settled = await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: delivery.attempt,
      status: input.outcome,
      ...(input.outcome === "failed" ? { errorCode: "child_input_closed" } : {}),
      completedAt: "2026-07-12T04:00:10.000Z"
    });
    if (settled.status !== "ok") throw new Error(settled.message);
  }
  return delivery.attempt;
}

async function addCurrentRoundResult(
  fixture: Awaited<ReturnType<typeof createBoundRepairControlFixture>>,
  suffix: string
) {
  const projection = buildRepairProjection(fixture.repair);
  if (projection.status !== "ok") throw new Error(projection.message);
  const delivery = await beginDeliveryAttempt({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    sessionId: `session_${suffix}`,
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: `delivery_${suffix}`,
    attemptedAt: "2026-07-12T00:03:00.000Z"
  });
  if (delivery.status !== "ok") throw new Error(delivery.message);
  const settled = await completeDeliveryAttempt({
    runRoot: fixture.runRoot,
    attempt: delivery.attempt,
    status: "sent",
    completedAt: "2026-07-12T00:03:01.000Z"
  });
  if (settled.status !== "ok") throw new Error(settled.message);
  const result = await storeRepairResult({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    sessionId: delivery.attempt.sessionId,
    deliveryId: delivery.attempt.deliveryId,
    result: {
      type: "normproof.repair_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: fixture.runId,
      repairPacketId: fixture.repair.repairPacketId,
      checkpointId: fixture.repair.targetCheckpointId,
      status: "applied",
      completedInstructionKinds: [fixture.repair.instructions[0]!.kind]
    },
    sourceFileHash: "e".repeat(64),
    receivedAt: "2026-07-12T00:03:02.000Z"
  });
  if (result.status !== "ok") throw new Error(result.message);
  return result.record;
}

async function prepareCurrentRepairHandoff(
  fixture: Awaited<ReturnType<typeof createDeliveryReadyFixture>>,
  input: {
    sessionId: string;
    repairBinding?: HandoffRepairBinding;
  }
) {
  const repairs = await loadStoredRepairRecords(fixture.runRoot, fixture.runId);
  if (repairs.status !== "ok" || repairs.records.length !== 1) {
    throw new Error("current repair packet fixture is not unique");
  }
  const restored = await restoreRepairControlLoop({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    loopId: fixture.definition.loopId
  });
  if (restored.status !== "ok") throw new Error(restored.message);
  const round = restored.restored.rounds.find(
    (entry) => entry.roundStorageId === restored.restored.state.roundStorageId
  );
  if (round?.repairRoundId === null || round?.repairRoundId === undefined) {
    throw new Error("current repair round fixture has no repair identity");
  }
  const repair = repairs.records[0]!;
  const repairBinding = input.repairBinding ?? {
    loopId: round.loopId,
    roundStorageId: round.roundStorageId,
    roundNumber: round.roundNumber,
    repairRoundId: round.repairRoundId
  };
  const packetHash = hashRepairPacket(repair.packet);
  const prepared = await prepareHandoff({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    sessionId: input.sessionId,
    handoffKind: "repair",
    manifestHash: "a".repeat(64),
    normContextIdentity: null,
    packetId: repair.packet.repairPacketId,
    packetHash,
    packetPath: repair.meta.resultPath,
    repairBinding,
    hostIdentity: "test-host",
    userIdentity: "test-user",
    createdAt: "2026-07-12T04:00:03.000Z"
  });
  if (prepared.status !== "ok") throw new Error(prepared.message);
  return { prepared: prepared.record, repair, packetHash, repairBinding };
}

async function confirmPreparedRepairHandoff(
  fixture: Awaited<ReturnType<typeof createDeliveryReadyFixture>>,
  input: {
    sessionId: string;
    repairBinding?: HandoffRepairBinding;
  }
) {
  const prepared = await prepareCurrentRepairHandoff(fixture, input);
  const confirmed = await confirmHandoff({
    runRoot: fixture.runRoot,
    handoffId: prepared.prepared.handoffId,
    sessionId: input.sessionId,
    hostIdentity: "test-host",
    userIdentity: "test-user",
    confirmedAt: "2026-07-12T04:00:04.000Z",
    expectedRunId: fixture.runId,
    expectedManifestHash: "a".repeat(64),
    expectedNormContextIdentity: null,
    expectedPacketId: prepared.repair.packet.repairPacketId,
    expectedPacketHash: prepared.packetHash,
    expectedRepairBinding: prepared.repairBinding
  });
  if (confirmed.status !== "ok") throw new Error(confirmed.message);
  return { ...prepared, confirmed: confirmed.record };
}

describe("repair control readiness", () => {
  it("projects sequence-zero initialization without inventing an intent", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_initialized", policy);
    roots.push(fixture.workspace);

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });

    expect(readiness).toEqual({
      status: "ok",
      loopId: fixture.definition.loopId,
      committedSequence: 0,
      currentStateKind: "initialized",
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: null,
      requiredCanonicalIdentity: null,
      reason: "canonical_event_ready",
      message: "canonical repair-control event is ready for one generation-bound transition",
      mutationPerformed: false,
      executionPerformed: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  });

  it("projects a missing repair packet as controlled execution readiness", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_prepare", policy);
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    }, "2026-07-12T04:00:01.000Z")).toMatchObject({
      status: "committed",
      nextStateKind: "needs_repair"
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });

    expect(readiness).toMatchObject({
      status: "ok",
      committedSequence: 1,
      currentStateKind: "needs_repair",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "prepare_repair",
      requiredCanonicalIdentity: {
        kind: "repair_packet",
        gateId: fixture.decision.gateId
      },
      mutationPerformed: false,
      executionPerformed: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  });

  it("does not treat a prepared repair handoff as dispatch", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_handoff_prepared");
    roots.push(fixture.workspace);
    const prepared = await prepareCurrentRepairHandoff(fixture, {
      sessionId: "session_handoff_prepared"
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_handoff_prepared"
    });

    expect(prepared.prepared.handoffId).toMatch(/^handoff_[a-f0-9]{64}$/u);
    expect(readiness).toMatchObject({
      status: "ok",
      currentStateKind: "delivery_ready",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "send_repair",
      reason: "delivery_attempt_missing",
      requiredCanonicalIdentity: {
        kind: "repair_delivery",
        repairPacketId: fixture.repair.repairPacketId
      }
    });
  });

  it("projects a current confirmed repair handoff as dispatch readiness", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_handoff_confirmed");
    roots.push(fixture.workspace);
    const confirmed = await confirmPreparedRepairHandoff(fixture, {
      sessionId: "session_handoff_confirmed"
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_handoff_confirmed"
    });

    expect(readiness).toMatchObject({
      status: "ok",
      currentStateKind: "delivery_ready",
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: "wait_for_result",
      requiredCanonicalIdentity: {
        kind: "repair_dispatch",
        repairPacketId: fixture.repair.repairPacketId,
        dispatch: {
          kind: "operator_handoff",
          handoffId: confirmed.prepared.handoffId,
          confirmationId: confirmed.confirmed.confirmationId
        }
      }
    });
  });

  it.each([
    {
      name: "foreign session",
      handoffSessionId: "session_handoff_foreign",
      activeSessionId: "session_handoff_current",
      repairBinding: undefined
    },
    {
      name: "old repair generation",
      handoffSessionId: "session_handoff_old_generation",
      activeSessionId: "session_handoff_old_current",
      repairBinding: {
        loopId: "repair_loop_old_generation",
        roundStorageId: deriveRoundStorageId("repair_loop_old_generation", 1),
        roundNumber: 1,
        repairRoundId: "repair_round_id_old_generation"
      }
    }
  ])("does not use a $name handoff as current dispatch", async (input) => {
    const fixture = await createDeliveryReadyFixture(`run_readiness_handoff_${input.name.replaceAll(" ", "_")}`);
    roots.push(fixture.workspace);
    await confirmPreparedRepairHandoff(fixture, {
      sessionId: input.handoffSessionId,
      repairBinding: input.repairBinding
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: input.activeSessionId
    });

    expect(readiness).toMatchObject({
      status: "ok",
      currentStateKind: "delivery_ready",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "send_repair",
      reason: "delivery_attempt_missing"
    });
  });

  it("allows a current operator handoff to supersede a failed delivery", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_handoff_failed_delivery");
    roots.push(fixture.workspace);
    await addDelivery(fixture, {
      deliveryId: "delivery_handoff_failed",
      attemptedAt: "2026-07-12T04:00:05.000Z",
      outcome: "failed"
    });
    const confirmed = await confirmPreparedRepairHandoff(fixture, {
      sessionId: "session_handoff_after_failure"
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_handoff_after_failure"
    });

    expect(readiness).toMatchObject({
      status: "ok",
      currentStateKind: "delivery_ready",
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      requiredCanonicalIdentity: {
        kind: "repair_dispatch",
        repairPacketId: fixture.repair.repairPacketId,
        dispatch: {
          kind: "operator_handoff",
          handoffId: confirmed.prepared.handoffId,
          confirmationId: confirmed.confirmed.confirmationId
        }
      }
    });
  });

  it("does not use a confirmed handoff after the packet bytes change", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_handoff_changed_bytes");
    roots.push(fixture.workspace);
    const confirmed = await confirmPreparedRepairHandoff(fixture, {
      sessionId: "session_handoff_changed_bytes"
    });
    const packetPath = join(fixture.runRoot, confirmed.prepared.packetPath);
    await writeFile(packetPath, `${await readFile(packetPath, "utf8")} \n`, "utf8");

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_handoff_changed_bytes"
    });

    expect(readiness).toMatchObject({
      status: "ok",
      currentStateKind: "delivery_ready",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "send_repair",
      reason: "delivery_attempt_missing",
      requiredCanonicalIdentity: {
        kind: "repair_delivery",
        repairPacketId: fixture.repair.repairPacketId
      }
    });
  });

  it("fails closed when confirmed handoff conflicts with a sent delivery", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_handoff_conflict");
    roots.push(fixture.workspace);
    await addDelivery(fixture, {
      deliveryId: "delivery_handoff_conflict",
      attemptedAt: "2026-07-12T04:00:05.000Z",
      outcome: "sent"
    });
    await confirmPreparedRepairHandoff(fixture, {
      sessionId: "session_handoff_conflict"
    });

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_handoff_conflict"
    });

    expect(readiness).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "repair_dispatch_conflict",
      currentStateKind: "delivery_ready"
    });
  });

  it("leaves every owned durable byte unchanged and repeats deterministically", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_immutable", policy);
    roots.push(fixture.workspace);
    const before = await snapshotOwnedFiles(fixture.runRoot, fixture.definition.loopId);

    const first = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });
    const second = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });

    expect(second).toEqual(first);
    expect(await snapshotOwnedFiles(fixture.runRoot, fixture.definition.loopId)).toEqual(before);
  });

  it("projects every canonical lifecycle prerequisite without consuming it", async () => {
    const fixture = await createReconciledRepairControlFixture("run_readiness_lifecycle");
    roots.push(fixture.workspace);
    await initializeRecordedFixture(fixture);

    const expected = [
      ["initialized", "advance_ready", "advance", null],
      ["needs_repair", "advance_ready", "advance", "prepare_repair"],
      ["delivery_ready", "advance_ready", "advance", "send_repair"],
      ["waiting_for_result", "advance_ready", "advance", "wait_for_result"],
      ["reconciliation_required", "advance_ready", "advance", "reconcile_result"]
    ] as const;
    for (let sequence = 0; sequence < expected.length; sequence += 1) {
      const [currentStateKind, readinessKind, nextControlKind, intentKind] = expected[sequence]!;
      const readiness = await observeRepairControlReadiness({
        runRoot: fixture.runRoot,
        runId: fixture.runId
      });
      expect(readiness).toMatchObject({
        status: "ok",
        committedSequence: sequence,
        currentStateKind,
        readinessKind,
        nextControlKind,
        intentKind,
        mutationPerformed: false,
        executionPerformed: false
      });
      if (sequence < expected.length - 1) {
        expect(await advanceRepairControlAt(
          { runRoot: fixture.runRoot, runId: fixture.runId },
          `2026-07-12T04:00:${String(sequence + 1).padStart(2, "0")}.000Z`
        )).toMatchObject({ status: "committed", committedSequence: sequence + 1 });
      }
    }
  }, 20_000);

  it("distinguishes missing delivery, external result, and reconciliation work", async () => {
    const missingResult = await createBoundRepairControlFixture("run_readiness_missing_result");
    roots.push(missingResult.workspace);
    await unlink(join(
      missingResult.runRoot,
      "repair-result",
      `${missingResult.result.meta.resultRecordId}.json`
    ));
    await unlink(join(
      missingResult.runRoot,
      "repair-result",
      `${missingResult.result.meta.resultRecordId}.meta.json`
    ));
    await initializeRecordedFixture(missingResult);
    await advanceTimes(missingResult.runRoot, missingResult.runId, 3);
    expect(await observeRepairControlReadiness({
      runRoot: missingResult.runRoot,
      runId: missingResult.runId
    })).toMatchObject({
      currentStateKind: "waiting_for_result",
      readinessKind: "waiting_external",
      nextControlKind: "wait",
      intentKind: "wait_for_result",
      requiredCanonicalIdentity: {
        kind: "repair_result",
        deliveryId: missingResult.delivery.deliveryId,
        repairPacketId: missingResult.repair.repairPacketId,
        roundNumber: 1
      }
    });

    const missingReconciliation = await createBoundRepairControlFixture(
      "run_readiness_missing_reconciliation"
    );
    roots.push(missingReconciliation.workspace);
    await initializeRecordedFixture(missingReconciliation);
    await advanceTimes(missingReconciliation.runRoot, missingReconciliation.runId, 4);
    expect(await observeRepairControlReadiness({
      runRoot: missingReconciliation.runRoot,
      runId: missingReconciliation.runId
    })).toMatchObject({
      currentStateKind: "reconciliation_required",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "reconcile_result",
      requiredCanonicalIdentity: {
        kind: "reconciliation",
        repairResultRecordId: missingReconciliation.result.meta.resultRecordId
      }
    });
  }, 20_000);

  it("projects missing and settled repair delivery states without consuming delivery", async () => {
    const missing = await createBoundRepairControlFixture("run_readiness_missing_delivery");
    roots.push(missing.workspace);
    await rm(join(missing.runRoot, "delivery", missing.delivery.deliveryId), {
      recursive: true,
      force: true
    });
    await initializeRecordedFixture(missing);
    await advanceTimes(missing.runRoot, missing.runId, 2);
    expect(await observeRepairControlReadiness({
      runRoot: missing.runRoot,
      runId: missing.runId
    })).toMatchObject({
      currentStateKind: "delivery_ready",
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "send_repair",
      requiredCanonicalIdentity: {
        kind: "repair_delivery",
        repairPacketId: missing.repair.repairPacketId
      }
    });

    for (const outcome of ["sent", "failed", "unknown", "partially_persisted"] as const) {
      const fixture = await createBoundRepairControlFixture(`run_readiness_delivery_${outcome}`);
      roots.push(fixture.workspace);
      const resultPath = join(
        fixture.runRoot,
        "delivery",
        fixture.delivery.deliveryId,
        "result.json"
      );
      if (outcome !== "sent") await unlink(resultPath);
      if (outcome === "failed") {
        expect(await completeDeliveryAttempt({
          runRoot: fixture.runRoot,
          attempt: fixture.delivery,
          status: "failed",
          errorCode: "child_input_closed",
          completedAt: "2026-07-12T00:02:03.000Z"
        })).toMatchObject({ status: "ok" });
      }
      if (outcome === "partially_persisted") {
        await writeFile(resultPath, "{\"status\":", "utf8");
      }
      await initializeRecordedFixture(fixture);
      await advanceTimes(fixture.runRoot, fixture.runId, 2);
      const decision = await deriveRepairControlDecisionAt(
        { runRoot: fixture.runRoot, runId: fixture.runId },
        "2026-07-12T04:00:03.000Z"
      );
      expect(decision).toMatchObject({
        readinessKind: "advance_ready",
        nextControlKind: "advance",
        event: {
          type: "delivery_settled",
          outcome: outcome === "sent" ? "succeeded" : outcome
        }
      });
      if (outcome === "partially_persisted") {
        const advanced = await advanceRepairControlAt(
          { runRoot: fixture.runRoot, runId: fixture.runId },
          "2026-07-12T04:00:03.000Z"
        );
        expect(advanced).toMatchObject({
          status: "committed",
          committedSequence: 3,
          previousStateKind: "delivery_ready",
          nextStateKind: "stopped"
        });
      }
    }
  }, 30_000);

  it("uses later-round approval history and never makes approval executable", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_readiness_approval", {
      ...policy,
      approvalBoundary: "before_repair"
    });
    roots.push(fixture.workspace);

    const beforeRequest = await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:20.000Z"
    );
    expect(beforeRequest).toMatchObject({
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: "request_approval",
      event: { type: "approval_requested", boundary: "before_repair" }
    });
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:20.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "approval_required" });
    expect(await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-19T04:00:00.000Z"
    )).toMatchObject({
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: null,
      event: { type: "elapsed_limit_reached" }
    });
    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      readinessKind: "approval_required",
      nextControlKind: "approve",
      intentKind: "request_approval",
      executionPerformed: false
    });
    expect(await approveRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:21.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      readinessKind: "execute_ready",
      nextControlKind: "execute",
      intentKind: "prepare_repair"
    });
  }, 30_000);

  it("preserves the first-round before-repair approval transition", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_first_approval", {
      ...policy,
      approvalBoundary: "before_repair"
    });
    roots.push(fixture.workspace);
    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      currentStateKind: "initialized",
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: null
    });
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({
      status: "committed",
      previousStateKind: "initialized",
      nextStateKind: "approval_required"
    });
    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      readinessKind: "approval_required",
      nextControlKind: "approve",
      intentKind: "request_approval"
    });
  });

  it("gives the elapsed boundary priority and keeps stop terminal without pending intent", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_elapsed", {
      ...policy,
      maximumElapsedMs: 1
    });
    roots.push(fixture.workspace);
    const elapsed = await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    );
    expect(elapsed).toMatchObject({
      readinessKind: "advance_ready",
      nextControlKind: "advance",
      intentKind: null,
      event: { type: "elapsed_limit_reached" }
    });

    const stopped = await createInitializedRepairControlLoop("run_readiness_stopped", policy);
    roots.push(stopped.workspace);
    expect(await stopRepairControlAt(
      { runRoot: stopped.runRoot, runId: stopped.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "stopped" });
    expect(await observeRepairControlReadiness({
      runRoot: stopped.runRoot,
      runId: stopped.runId
    })).toMatchObject({
      currentStateKind: "stopped",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      requiredCanonicalIdentity: null
    });
  });

  it("projects a completion candidate as terminal process metadata", async () => {
    const fixture = await createBoundRepairControlFixture("run_readiness_completion_candidate");
    roots.push(fixture.workspace);
    const reconciliation = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      runId: fixture.runId,
      resultRecordId: fixture.result.meta.resultRecordId,
      taskManifestHash: "a".repeat(64),
      allowlist: {
        commands: ["check_a", "check_b"].map((commandId) => ({
          commandId,
          argv: ["node", "-e", "process.exit(0)"]
        }))
      },
      requiredEvidenceIds: ["check_a", "check_b"]
    });
    expect(reconciliation).toMatchObject({
      status: "ok",
      record: { status: "accepted_for_next_decision" }
    });
    await initializeRecordedFixture(fixture);
    await advanceTimes(fixture.runRoot, fixture.runId, 5);

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      currentStateKind: "completion_candidate",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      mutationPerformed: false,
      executionPerformed: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  }, 20_000);

  it("fails closed for a partial canonical result instead of waiting", async () => {
    const fixture = await createBoundRepairControlFixture("run_readiness_partial_result");
    roots.push(fixture.workspace);
    await initializeRecordedFixture(fixture);
    await advanceTimes(fixture.runRoot, fixture.runId, 3);
    await unlink(join(
      fixture.runRoot,
      "repair-result",
      `${fixture.result.meta.resultRecordId}.meta.json`
    ));

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      mutationPerformed: false,
      executionPerformed: false
    });
  }, 20_000);

  it("fails closed when multiple repair packets bind to the active Gate", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_ambiguous_repair", policy);
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    for (let index = 0; index < 2; index += 1) {
      expect(await buildAndStoreRepairFromLatestGate({
        runId: fixture.runId,
        runRoot: fixture.runRoot,
        workspaceRoot: fixture.workspace
      })).toMatchObject({ status: "ok" });
    }

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "repair_packet_binding_ambiguous",
      mutationPerformed: false,
      executionPerformed: false
    });
  });

  it("fails closed when an active repair packet coexists with an unrelated packet", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_conflicting_repair", policy);
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    expect(await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    })).toMatchObject({ status: "ok" });
    await createEquivalentGateDecision({
      workspace: fixture.workspace,
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: "gate_readiness_conflicting_repair"
    });
    expect(await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    })).toMatchObject({ status: "ok" });

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "repair_packet_binding_invalid"
    });
  });

  it.each([
    ["partial_before_sent", "partially_persisted", "sent"],
    ["sent_before_partial", "sent", "partially_persisted"],
    ["partial_before_failed", "partially_persisted", "failed"],
    ["failed_before_partial", "failed", "partially_persisted"],
    ["partial_before_unknown", "partially_persisted", "unknown"]
  ] as const)("fails closed for active delivery coexistence %s", async (suffix, first, second) => {
    const fixture = await createDeliveryReadyFixture(`run_readiness_${suffix}`);
    const firstAttempt = await addDelivery(fixture, {
      deliveryId: `delivery_${suffix}_first`,
      attemptedAt: "2026-07-12T04:00:03.000Z",
      outcome: first === "partially_persisted" ? "unknown" : first
    });
    await addDelivery(fixture, {
      deliveryId: `delivery_${suffix}_second`,
      attemptedAt: "2026-07-12T04:00:04.000Z",
      outcome: second === "partially_persisted" ? "unknown" : second
    });
    const partialId = first === "partially_persisted"
      ? firstAttempt.deliveryId
      : `delivery_${suffix}_second`;
    await writeFile(
      join(fixture.runRoot, "delivery", partialId, "result.json"),
      "{\"status\":",
      "utf8"
    );

    const readiness = await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });
    expect(readiness).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "delivery_attempt_binding_ambiguous",
      mutationPerformed: false,
      executionPerformed: false
    });
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:05.000Z"
    )).toMatchObject({
      status: "failed",
      reason: "delivery_attempt_binding_ambiguous",
      durableMutation: "not_committed"
    });
  });

  it("keeps the latest nonpartial active delivery as the canonical candidate", async () => {
    const fixture = await createDeliveryReadyFixture("run_readiness_multiple_nonpartial_delivery");
    await addDelivery(fixture, {
      deliveryId: "delivery_multiple_nonpartial_sent",
      attemptedAt: "2026-07-12T04:00:03.000Z",
      outcome: "sent"
    });
    const failed = await addDelivery(fixture, {
      deliveryId: "delivery_multiple_nonpartial_failed",
      attemptedAt: "2026-07-12T04:00:04.000Z",
      outcome: "failed"
    });
    expect(await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:05.000Z"
    )).toMatchObject({
      readinessKind: "advance_ready",
      event: {
        type: "delivery_settled",
        deliveryId: failed.deliveryId,
        outcome: "failed"
      }
    });
  });

  it("fails closed when an active RepairResult coexists with a current nonactive result", async () => {
    const fixture = await createBoundRepairControlFixture("run_readiness_result_coexistence");
    roots.push(fixture.workspace);
    await initializeRecordedFixture(fixture);
    await advanceTimes(fixture.runRoot, fixture.runId, 3);
    await addCurrentRoundResult(fixture, "result_coexistence_extra");

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "repair_result_binding_invalid"
    });
  }, 20_000);

  it("fails closed when an extra current RepairResult appears after reconciliation becomes required", async () => {
    const fixture = await createBoundRepairControlFixture("run_readiness_late_result_coexistence");
    roots.push(fixture.workspace);
    await initializeRecordedFixture(fixture);
    await advanceTimes(fixture.runRoot, fixture.runId, 4);
    await addCurrentRoundResult(fixture, "late_result_coexistence_extra");

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "repair_result_binding_invalid"
    });
  }, 20_000);

  it("fails closed when a current reconciliation coexists with a nonhistorical reconciliation", async () => {
    const fixture = await createReconciledRepairControlFixture("run_readiness_reconciliation_coexistence");
    roots.push(fixture.workspace);
    await initializeRecordedFixture(fixture);
    await advanceTimes(fixture.runRoot, fixture.runId, 4);
    const extraResult = await addCurrentRoundResult(fixture, "reconciliation_coexistence_extra");
    const extraReconciliation = await reconcileRepairResult({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      runId: fixture.runId,
      resultRecordId: extraResult.meta.resultRecordId,
      taskManifestHash: "a".repeat(64),
      allowlist: {
        commands: ["check_a", "check_b"].map((commandId) => ({
          commandId,
          argv: ["node", "-e", "process.exit(1)"]
        }))
      },
      requiredEvidenceIds: ["check_a", "check_b"]
    });
    expect(extraReconciliation).toMatchObject({ status: "ok" });

    expect(await observeRepairControlReadiness({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    })).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      nextControlKind: "none",
      reason: "reconciliation_binding_invalid"
    });
  }, 30_000);

  it("uses the same internal candidate event for observation and advancement", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_parity", policy);
    roots.push(fixture.workspace);
    const decision = await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    );
    expect(decision).toMatchObject({
      readinessKind: "advance_ready",
      event: { type: "loop_started" }
    });

    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    );
    expect(advanced).toMatchObject({ status: "committed", committedSequence: 1 });
    const restored = await restoreRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      loopId: fixture.definition.loopId
    });
    expect(restored).toMatchObject({
      status: "ok",
      restored: { transitions: [{ event: decision.event }] }
    });
  });

  it("fails closed when the committed snapshot changes after candidate selection", async () => {
    const fixture = await createInitializedRepairControlLoop("run_readiness_snapshot_change", policy);
    roots.push(fixture.workspace);

    const decision = await deriveRepairControlDecisionAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z",
      {
        onBoundary: async () => {
          expect(await stopRepairControlAt(
            { runRoot: fixture.runRoot, runId: fixture.runId },
            "2026-07-12T04:00:01.000Z"
          )).toMatchObject({ status: "committed", committedSequence: 1 });
        }
      }
    );

    expect(decision).toMatchObject({
      status: "failed",
      readinessKind: "failed",
      reason: "repair_control_snapshot_changed",
      event: null
    });
  });
});
