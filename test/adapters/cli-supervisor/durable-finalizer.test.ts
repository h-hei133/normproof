import { describe, expect, it } from "vitest";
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
});
