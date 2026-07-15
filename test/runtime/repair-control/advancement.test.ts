import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startRepairControlAt } from "../../../src/runtime/repair-control/advancement/start.js";
import {
  advanceRepairControlAt,
  approveRepairControlAt,
  stopRepairControlAt
} from "../../../src/runtime/repair-control/advancement/advance.js";
import type { RepairControlPolicy } from "../../../src/runtime/repair-control/policy.js";
import {
  createActiveSecondRoundRepairControlLoop,
  createRepairControlFixture,
  createReconciledRepairControlFixture
} from "./fixture.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  buildTaskProjection,
  completeDeliveryAttempt
} from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/task-store.js";
import { initializeRepairControlLoop, restoreRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

const DEFAULT_OPERATION_TIME = "2026-07-12T04:00:00.000Z";
type TimedOperationInput = { runRoot: string; runId: string; createdAt?: string };

function startRepairControl(input: TimedOperationInput & { policy?: Readonly<RepairControlPolicy> }) {
  const { createdAt = DEFAULT_OPERATION_TIME, ...operation } = input;
  return startRepairControlAt(operation, createdAt);
}

function advanceRepairControl(input: TimedOperationInput) {
  const { createdAt = DEFAULT_OPERATION_TIME, ...operation } = input;
  return advanceRepairControlAt(operation, createdAt);
}

function approveRepairControl(input: TimedOperationInput) {
  const { createdAt = DEFAULT_OPERATION_TIME, ...operation } = input;
  return approveRepairControlAt(operation, createdAt);
}

function stopRepairControl(input: TimedOperationInput) {
  const { createdAt = DEFAULT_OPERATION_TIME, ...operation } = input;
  return stopRepairControlAt(operation, createdAt);
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("repair control advancement", () => {
  it("fails closed when policy or a stable trusted Gate is unavailable", async () => {
    const empty = await mkdtemp(join(tmpdir(), "np-advancement-empty-"));
    roots.push(empty);
    expect(await startRepairControl({ runRoot: empty, runId: "run_gate_missing", policy })).toMatchObject({
      status: "failed",
      reason: "gate_missing",
      durableMutation: "not_committed"
    });

    const fixture = await createRepairControlFixture("run_policy_missing");
    roots.push(fixture.workspace);
    expect(await startRepairControl({ runRoot: fixture.runRoot, runId: fixture.runId })).toMatchObject({
      status: "failed",
      reason: "repair_control_policy_missing"
    });

    const ambiguous = await createRepairControlFixture("run_loop_ambiguous");
    roots.push(ambiguous.workspace);
    await mkdir(join(ambiguous.runRoot, "repair-control", "loop_a"), { recursive: true });
    await mkdir(join(ambiguous.runRoot, "repair-control", "loop_b"), { recursive: true });
    expect(await startRepairControl({
      runRoot: ambiguous.runRoot,
      runId: ambiguous.runId,
      policy
    })).toMatchObject({ status: "failed", durableMutation: "not_committed" });
  });

  it("rejects an unsuitable latest trusted Gate", async () => {
    const fixture = await createRepairControlFixture("run_gate_unsuitable");
    roots.push(fixture.workspace);
    const checkpoint = await createStoredCheckpoint({
      runId: fixture.runId,
      workspaceRoot: fixture.workspace,
      runRoot: fixture.runRoot,
      taskManifestHash: "a".repeat(64)
    });
    if (checkpoint.status !== "ok") throw new Error(checkpoint.message);
    for (const [index, commandId] of ["check_a", "check_b"].entries()) {
      const stored = await runAndStoreVerification({
        runId: fixture.runId,
        workspaceRoot: fixture.workspace,
        runRoot: fixture.runRoot,
        checkpointId: checkpoint.record.checkpointId,
        commandId,
        recordId: `verification_allowed_${index}`,
        createdAt: `2026-07-12T00:05:0${index}.000Z`,
        taskManifestHash: "a".repeat(64),
        allowlist: { commands: [{ commandId, argv: ["node", "-e", "process.exit(0)"] }] },
        runner: async () => ({
          exitCode: 0,
          stdout: Buffer.alloc(0),
          stderr: Buffer.alloc(0),
          durationMs: 1
        })
      });
      if (stored.status !== "ok") throw new Error(stored.message);
    }
    const gate = await buildAndStoreGateResult({
      runId: fixture.runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["check_a", "check_b"],
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      gateId: "gate_continue_allowed",
      createdAt: "2026-07-12T00:06:00.000Z"
    });
    if (gate.status !== "ok") throw new Error(gate.message);

    expect(await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy
    })).toMatchObject({ status: "failed", reason: "gate_not_repair_required" });
  });

  it("starts from the latest trusted repair-required Gate without accepting a Gate id", async () => {
    const fixture = await createRepairControlFixture("run_advancement_start");
    roots.push(fixture.workspace);

    const result = await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });

    expect(result).toMatchObject({
      status: "committed",
      committedSequence: 0,
      previousStateKind: null,
      nextStateKind: "initialized",
      durableMutation: "committed",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(result).not.toHaveProperty("record");
    expect(result).not.toHaveProperty("state");
  });

  it("advances one generation and returns intents without executing them", async () => {
    const fixture = await createRepairControlFixture("run_advancement_once");
    roots.push(fixture.workspace);
    const started = await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(started.status).toBe("committed");

    const result = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:01.000Z"
    });

    expect(result).toMatchObject({
      status: "committed",
      committedSequence: 1,
      previousStateKind: "initialized",
      nextStateKind: "needs_repair",
      intentKinds: ["prepare_repair"],
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  });

  it("consumes canonical repair, delivery, result, and reconciliation records one generation at a time", async () => {
    const fixture = await createReconciledRepairControlFixture("run_advancement_lifecycle");
    roots.push(fixture.workspace);
    const started = await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(started.status).toBe("ok");

    const expected = [
      ["initialized", "needs_repair"],
      ["needs_repair", "delivery_ready"],
      ["delivery_ready", "waiting_for_result"],
      ["waiting_for_result", "reconciliation_required"],
      ["reconciliation_required", "needs_repair"]
    ] as const;
    for (const [index, [previousStateKind, nextStateKind]] of expected.entries()) {
      const advanced = await advanceRepairControl({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        createdAt: `2026-07-12T04:00:0${index + 1}.000Z`
      });
      expect(advanced).toMatchObject({
        status: "committed",
        committedSequence: index + 1,
        previousStateKind,
        nextStateKind
      });
    }
  }, 20_000);

  it("ignores a canonical task delivery while waiting for the active repair delivery", async () => {
    const fixture = await createRepairControlFixture("run_task_delivery_ignored");
    roots.push(fixture.workspace);
    const task = await initializeStoredTaskRecord({
      runRoot: fixture.runRoot,
      manifest: {
        version: "0.5",
        taskId: fixture.runId,
        mode: "software-dev",
        goal: "Exercise repair delivery classification.",
        workspace: ".",
        allowsMutation: true,
        verification: { required: true, commands: [["npm", "test"]] },
        constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
      },
      manifestHash: "a".repeat(64),
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(task.status).toBe("ok");
    if (task.status !== "ok") return;
    const taskProjection = buildTaskProjection(task.packet);
    expect(taskProjection.status).toBe("ok");
    if (taskProjection.status !== "ok") return;
    const taskAttempt = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_task_delivery_ignored",
      childProcessId: process.pid,
      packetType: "task",
      packetId: taskProjection.packetId,
      packetHash: taskProjection.packetHash,
      projectionHash: taskProjection.projectionHash,
      projectionByteSize: taskProjection.projectionByteSize,
      deliveryId: "delivery_task_existing",
      attemptedAt: "2026-07-12T04:00:01.000Z"
    });
    expect(taskAttempt.status).toBe("ok");
    if (taskAttempt.status !== "ok") return;
    expect(await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: taskAttempt.attempt,
      status: "sent",
      completedAt: "2026-07-12T04:00:02.000Z"
    })).toMatchObject({ status: "ok" });

    const started = await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:03.000Z"
    });
    expect(started.status).toBe("committed");
    expect(await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:04.000Z"
    })).toMatchObject({ status: "committed", nextStateKind: "needs_repair", committedSequence: 1 });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    expect(await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:05.000Z"
    })).toMatchObject({ status: "committed", nextStateKind: "delivery_ready", committedSequence: 2 });

    const missing = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:06.000Z"
    });
    expect(missing).toMatchObject({
      status: "not_ready",
      reason: "delivery_attempt_missing",
      committedSequence: 2,
      durableMutation: "not_committed"
    });

    const repairProjection = buildRepairProjection(repair.packet);
    expect(repairProjection.status).toBe("ok");
    if (repairProjection.status !== "ok") return;
    const repairAttempt = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_task_delivery_ignored",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: repairProjection.packetId,
      packetHash: repairProjection.packetHash,
      projectionHash: repairProjection.projectionHash,
      projectionByteSize: repairProjection.projectionByteSize,
      deliveryId: "delivery_repair_active",
      attemptedAt: "2026-07-12T04:00:07.000Z"
    });
    expect(repairAttempt.status).toBe("ok");
    if (repairAttempt.status !== "ok") return;
    expect(await completeDeliveryAttempt({
      runRoot: fixture.runRoot,
      attempt: repairAttempt.attempt,
      status: "sent",
      completedAt: "2026-07-12T04:00:08.000Z"
    })).toMatchObject({ status: "ok" });
    expect(await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:09.000Z"
    })).toMatchObject({
      status: "committed",
      previousStateKind: "delivery_ready",
      nextStateKind: "waiting_for_result",
      committedSequence: 3
    });
  });

  it("returns not ready without mutation when the active canonical prerequisite is missing", async () => {
    const fixture = await createRepairControlFixture("run_advancement_not_ready");
    roots.push(fixture.workspace);
    expect((await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).status).toBe("committed");
    expect((await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:01.000Z"
    })).status).toBe("committed");

    const first = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:02.000Z"
    });
    const second = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:03.000Z"
    });

    expect(first).toMatchObject({
      status: "not_ready",
      reason: "repair_packet_missing",
      committedSequence: 1,
      durableMutation: "not_committed"
    });
    expect(second).toMatchObject({ status: "not_ready", committedSequence: 1 });
  });

  it("maps an attempt-only delivery to unknown instead of not ready", async () => {
    const fixture = await createRepairControlFixture("run_advancement_attempt_only");
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      runId: fixture.runId
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    expect((await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).status).toBe("committed");
    for (const second of [1, 2]) {
      expect((await advanceRepairControl({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        createdAt: `2026-07-12T04:00:0${second}.000Z`
      })).status).toBe("committed");
    }
    const attempt = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_attempt_only",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_attempt_only",
      attemptedAt: "2026-07-12T04:00:03.000Z"
    });
    expect(attempt.status).toBe("ok");

    const advanced = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:04.000Z"
    });

    expect(advanced).toMatchObject({
      status: "committed",
      previousStateKind: "delivery_ready",
      nextStateKind: "stopped",
      committedSequence: 3
    });
    expect(await restoreRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      loopId: advanced.status === "committed" ? advanced.loopId : "unreachable"
    })).toMatchObject({
      status: "ok",
      restored: { transitions: [expect.anything(), expect.anything(), { event: { outcome: "unknown" } }] }
    });
  });

  it("uses later-round transition history to request and then grant before-repair approval", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_advancement_approval", {
      ...policy,
      approvalBoundary: "before_repair"
    });
    roots.push(fixture.workspace);

    const requested = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:20.000Z"
    });
    expect(requested).toMatchObject({
      status: "committed",
      previousStateKind: "needs_repair",
      nextStateKind: "approval_required",
      committedSequence: fixture.sequence + 1
    });

    const approved = await approveRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:21.000Z"
    });
    expect(approved).toMatchObject({
      status: "committed",
      previousStateKind: "approval_required",
      nextStateKind: "needs_repair",
      committedSequence: fixture.sequence + 2
    });
  }, 20_000);

  it("uses the existing before-delivery approval transition without combining generations", async () => {
    const fixture = await createRepairControlFixture("run_before_delivery");
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      runId: fixture.runId
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    expect((await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy: { ...policy, approvalBoundary: "before_delivery" },
      createdAt: "2026-07-12T04:00:00.000Z"
    })).status).toBe("committed");
    expect((await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:01.000Z"
    })).status).toBe("committed");

    const prepared = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:02.000Z"
    });
    expect(prepared).toMatchObject({
      status: "committed",
      previousStateKind: "needs_repair",
      nextStateKind: "approval_required",
      committedSequence: 2
    });
    expect(await approveRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:03.000Z"
    })).toMatchObject({
      status: "committed",
      previousStateKind: "approval_required",
      nextStateKind: "delivery_ready",
      committedSequence: 3
    });
  });

  it("does not retry a stale generation and keeps terminal loops immutable", async () => {
    const fixture = await createRepairControlFixture("run_stale_advancement");
    roots.push(fixture.workspace);
    expect((await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).status).toBe("committed");

    const concurrent = await Promise.all([
      advanceRepairControl({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        createdAt: "2026-07-12T04:00:01.000Z"
      }),
      advanceRepairControl({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        createdAt: "2026-07-12T04:00:01.000Z"
      })
    ]);
    expect(concurrent.filter((result) => result.status === "committed")).toHaveLength(1);
    expect(concurrent.filter((result) => result.status === "failed")).toHaveLength(1);
    expect(concurrent.find((result) => result.status === "failed")).toEqual(
      expect.objectContaining({
        durableMutation: "not_committed",
        releaseSettlement: expect.any(String),
        recoveryRequired: false
      })
    );
    expect(concurrent.every((result) => result.committedSequence === 0 || result.committedSequence === 1)).toBe(true);

    const stopped = await stopRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:02.000Z"
    });
    expect(stopped).toMatchObject({ status: "committed", committedSequence: 2 });
    expect(await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:03.000Z"
    })).toMatchObject({ status: "terminal", committedSequence: 2 });
    expect(await stopRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:04.000Z"
    })).toMatchObject({ status: "terminal", committedSequence: 2 });
  });

  it("rejects starting a second loop without another durable generation", async () => {
    const fixture = await createRepairControlFixture("run_existing_loop");
    roots.push(fixture.workspace);
    expect((await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).status).toBe("committed");
    expect(await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:01.000Z"
    })).toMatchObject({ status: "failed", reason: "repair_control_exists" });
  });

  it("gives the elapsed boundary priority over approval", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_advancement_elapsed", {
      ...policy,
      approvalBoundary: "before_repair"
    });
    roots.push(fixture.workspace);
    const requested = await advanceRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:20.000Z"
    });
    expect(requested.status).toBe("committed");

    const result = await approveRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:01:00.000Z"
    });

    expect(result).toMatchObject({
      status: "committed",
      previousStateKind: "approval_required",
      nextStateKind: "stopped"
    });
  }, 20_000);

  it("stops a non-terminal loop with one generation", async () => {
    const fixture = await createRepairControlFixture("run_advancement_stop");
    roots.push(fixture.workspace);
    const started = await startRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(started.status).toBe("committed");

    const result = await stopRepairControl({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      createdAt: "2026-07-12T04:00:01.000Z"
    });

    expect(result).toMatchObject({
      status: "committed",
      previousStateKind: "initialized",
      nextStateKind: "stopped",
      committedSequence: 1
    });
  });
});
