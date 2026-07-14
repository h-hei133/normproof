import { describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { classifyInputLine } from "../../../src/adapters/cli-supervisor/input-classifier.js";
import {
  createSession,
  markAttached,
  markDurableStateInvalid
} from "../../../src/adapters/cli-supervisor/session.js";
import { renderDurableMutationsBlocked } from "../../../src/adapters/cli-supervisor/control-output.js";
import {
  diffDurableProjections,
  type DurableProcessProjection
} from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";

function control(line: string) {
  const classified = classifyInputLine(line);
  if (classified.kind !== "control") throw new Error("expected control");
  return classified;
}

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function sessionWithInvalidProjection(runId: string) {
  const runRoot = await mkdtemp(join(tmpdir(), "np-durable-output-"));
  roots.push(runRoot);
  await mkdir(join(runRoot, "gate"), { recursive: true });
  await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
  return markAttached(
    createSession({ sessionId: `session_${runId}`, runId, agentCommand: ["node", "echo.js"], runRoot })
  );
}

describe("durable finalizer and mutation block", () => {
  it("blocks later mutations when durable state is invalid while status and exit remain available", async () => {
    let session = markAttached(
      createSession({
        sessionId: "session_dur_invalid",
        runId: "run_dur_invalid",
        agentCommand: ["node", "echo.js"],
        runRoot: "/tmp/np-dur-invalid-run"
      })
    );
    session = markDurableStateInvalid(session, "reconciliation_store_invalid");
    expect(session.durableStateValid).toBe(false);
    expect(session.mutationsBlocked).toBe(true);
    expect(session.proofArtifactsWritten).toBe(false);

    const blockedMsg = renderDurableMutationsBlocked(session);
    expect(blockedMsg).toContain("reason=durable_state_invalid");
    expect(blockedMsg).toContain("mutationsBlocked=true");
    expect(blockedMsg).toContain("not child-input quarantine");
    expect(blockedMsg).not.toMatch(/child input is quarantined/);

    // Status and exit still work through the command handler.
    const status = await handleControlCommand(session, control("/np status"));
    expect(status.messages.join("\n")).toContain("durableStateValid=false");
    expect(status.messages.join("\n")).toContain("mutationsBlocked=true");
    expect(status.messages.join("\n")).toContain("proofArtifactsWritten=false");
    expect(status.shouldStopInput).toBe(false);

    const exit = await handleControlCommand(session, control("/np exit"));
    expect(exit.shouldStopInput).toBe(true);
    expect(exit.session.status).toBe("exiting");
  });

  it("includes checkpoint record path in durable projection equality", () => {
    const base: DurableProcessProjection = {
      durableStateRestored: false,
      checkpointCount: 1,
      lastCheckpoint: {
        id: "ckpt_a",
        createdAt: "2026-07-12T00:00:00.000Z",
        stored: true,
        recordPath: "checkpoints/ckpt_a.json"
      },
      lastVerificationCommandId: null,
      lastVerificationRecordId: null,
      lastGateStatus: null,
      lastGateId: null,
      lastRepairPacketId: null,
      lastRepairResultRecordId: null,
      lastReconciliationResultRecordId: null,
      lastReconciliationStatus: null,
      lastReconciliationCheckpointId: null,
      lastReconciliationGateStatus: null,
      lastReconciliationAttemptStatus: null,
      lastReconciliationAttemptReason: null,
      lastReconciliationAttemptId: null,
      currentRepairRoundId: null,
      repairRoundAwaitingReconciliation: false,
      repairRoundStoppedBeforeReconciliation: false,
      lastDeliveryId: null,
      lastDeliveryPacketType: null,
      lastDeliveryStatus: null,
      repairControlLoopId: null,
      repairControlCommittedSequence: null,
      repairControlActiveRoundNumber: null,
      repairControlStateKind: null,
      repairControlStopReason: null,
      repairControlCounters: null,
      repairControlPolicy: null,
      repairControlAdmissionState: "absent",
      repairControlRestorationStatus: "absent",
      proofArtifactsWritten: false
    };
    const pathMismatch: DurableProcessProjection = {
      ...base,
      lastCheckpoint: {
        ...base.lastCheckpoint!,
        recordPath: "/abs/path/checkpoints/ckpt_a.json"
      }
    };
    expect(diffDurableProjections(base, pathMismatch)).toContain("lastCheckpoint");
    const same = { ...base };
    expect(diffDurableProjections(base, same)).toEqual([]);
  });

  it("does not erase last durable fields when marking invalid", () => {
    const session = markDurableStateInvalid(
      markAttached(
        createSession({
          sessionId: "session_keep",
          runId: "run_keep",
          agentCommand: ["node", "echo.js"],
          processProjection: {
            durableStateRestored: false,
            checkpointCount: 2,
            lastCheckpoint: {
              id: "ckpt_keep",
              createdAt: "2026-07-12T01:00:00.000Z",
              stored: true,
              recordPath: "checkpoints/ckpt_keep.json"
            },
            lastVerificationCommandId: "typecheck",
            lastVerificationRecordId: "verification_1",
            lastVerificationId: "typecheck",
            lastGateStatus: "repair_required",
            lastGateId: "gate_1",
            lastRepairPacketId: null,
            lastDeliveryId: null,
            lastDeliveryPacketType: null,
            lastDeliveryStatus: null,
            proofArtifactsWritten: false
          }
        })
      ),
      "gate_verification_mismatch"
    );
    expect(session.lastCheckpoint?.id).toBe("ckpt_keep");
    expect(session.lastCheckpoint?.recordPath).toBe("checkpoints/ckpt_keep.json");
    expect(session.lastVerificationCommandId).toBe("typecheck");
    expect(session.durableStateValid).toBe(false);
    expect(session.mutationsBlocked).toBe(true);
  });

  it("keeps failed checkpoint, intake, and reconciliation outcomes before the durable diagnostic", async () => {
    const checkpoint = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_checkpoint"),
      control("/np checkpoint"),
      {
        checkpointResult: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    expect(checkpoint.messages[0]).toContain("normproof checkpoint failed");
    expect(checkpoint.messages[0]).toContain("reason=checkpoint_write_failed");
    expect(checkpoint.messages[0]).toContain("operationOutcome=failed");
    expect(checkpoint.messages[0]).toContain("durableStateInvalidReason=gate_meta_invalid");
    expect(checkpoint.messages[0]).not.toContain("control completed");

    const intake = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_intake"),
      control("/np intake repair delivery_input result.json"),
      {
        repairIntakeResult: {
          status: "failed",
          reason: "repair_delivery_missing",
          message: "repair delivery is missing",
          proofEvidence: false
        }
      }
    );
    expect(intake.messages[0]).toContain("normproof repair result intake failed");
    expect(intake.messages[0]).toContain("reason=repair_delivery_missing");
    expect(intake.messages[0]).toContain("operationOutcome=failed");

    const reconciliation = await handleControlCommand(
      await sessionWithInvalidProjection("run_blocked_reconciliation"),
      control("/np reconcile repair result_input"),
      {
        reconciliationResult: {
          status: "blocked",
          reason: "repair_source_stale",
          message: "repair source is stale",
          proofEvidence: false
        }
      }
    );
    expect(reconciliation.messages[0]).toContain("normproof repair reconciliation failed");
    expect(reconciliation.messages[0]).toContain("reason=repair_source_stale");
    expect(reconciliation.messages[0]).toContain("operationOutcome=blocked");
  });

  it("keeps unknown and failed delivery categories in deterministic combined output", async () => {
    for (const packetType of ["task", "repair"] as const) {
      const unknown = await handleControlCommand(
        await sessionWithInvalidProjection(`run_unknown_${packetType}`),
        control(`/np send ${packetType}`),
        {
          deliveryResult: {
            status: "failed",
            reason: "write_outcome_unknown",
            message: "partial child input cannot be ruled out",
            delivery: {
              deliveryId: `delivery_unknown_${packetType}`,
              packetType,
              deliveryStatus: "unknown"
            },
            proofEvidence: false
          }
        }
      );
      expect(unknown.messages[0]).toContain("normproof packet delivery unknown");
      expect(unknown.messages[0]).toContain("reason=write_outcome_unknown");
      expect(unknown.messages[0]).toContain(`packetType=${packetType}`);
      expect(unknown.messages[0]).toContain("deliveryStatus=unknown");
      expect(unknown.messages[0]).toContain("operationOutcome=unknown");
      expect(unknown.messages[0]).toContain("durableStateInvalidReason=gate_meta_invalid");
    }

    const failed = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_delivery"),
      control("/np send task"),
      {
        deliveryResult: {
          status: "failed",
          reason: "child_input_closed",
          message: "child input is unavailable",
          delivery: {
            deliveryId: "delivery_failed_task",
            packetType: "task",
            deliveryStatus: "failed"
          },
          proofEvidence: false
        }
      }
    );
    expect(failed.messages[0]).toContain("normproof packet delivery failed");
    expect(failed.messages[0]).toContain("operationOutcome=failed");
    expect(failed.messages[0]).not.toContain("control completed");

    const first = await handleControlCommand(
      await sessionWithInvalidProjection("run_deterministic_a"),
      control("/np checkpoint"),
      {
        checkpointResult: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    const second = await handleControlCommand(
      await sessionWithInvalidProjection("run_deterministic_b"),
      control("/np checkpoint"),
      {
        checkpointResult: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    expect(first.messages).toEqual(second.messages);
  });
});
