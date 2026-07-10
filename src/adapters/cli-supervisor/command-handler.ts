import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  recordControlMessage,
  recordGateStatus,
  recordRepairPacket,
  recordStoredCheckpoint,
  recordVerification,
  type SupervisorSession
} from "./session.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";
import type { RunVerificationResult } from "../../runtime/verification/index.js";
import type { StoreGateResultResult } from "../../runtime/agent-gate/index.js";
import type { StoreRepairPacketResult } from "../../runtime/agent-repair/index.js";

export type ControlCommandResult = {
  session: SupervisorSession;
  messages: string[];
  /** Control commands are never forwarded to the agent. */
  forwardToAgent: false;
  shouldStopInput: boolean;
};

const SUPPORTED =
  "/np status, /np checkpoint, /np verify <commandId>, /np gate, /np repair, /np exit";

function statusMessage(session: SupervisorSession): string {
  return [
    "normproof supervisor status",
    `sessionId=${session.sessionId}`,
    `runId=${session.runId}`,
    `status=${session.status}`,
    `checkpointCount=${session.checkpointCount}`,
    `lastCheckpoint=${session.lastCheckpoint?.id ?? "none"}`,
    `lastCheckpointStored=${session.lastCheckpoint?.stored ?? false}`,
    `lastVerificationId=${session.lastVerificationId ?? "none"}`,
    `lastGateStatus=${session.lastGateStatus ?? "none"}`,
    `lastRepairPacketId=${session.lastRepairPacketId ?? "none"}`,
    `proofArtifactsWritten=${session.proofArtifactsWritten}`,
    "note=session state, checkpoints, verification, gate, and repair records are process records, not proof truth"
  ].join("\n");
}

/**
 * Handle a classified `/np` control command.
 * Side effects (checkpoint/verify/gate storage) are performed by the caller.
 */
export function handleControlCommand(
  session: SupervisorSession,
  control: ControlInputClass,
  options?: {
    checkpointResult?: CreateStoredCheckpointResult;
    verificationResult?: RunVerificationResult;
    gateResult?: StoreGateResultResult;
    repairResult?: StoreRepairPacketResult;
    verificationConfigured?: boolean;
  }
): ControlCommandResult {
  const commandLine = [control.command, ...control.args].join(" ").trim();

  if (control.command === "/np" && control.args.length === 0) {
    const message = `error: unknown /np command; supported: ${SUPPORTED}`;
    return {
      session: recordControlMessage(session, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "status") {
    const message = statusMessage(session);
    return {
      session: recordControlMessage(session, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "checkpoint") {
    const result = options?.checkpointResult;
    if (!result) {
      const message = "error: checkpoint storage is not configured for this session";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    if (result.status !== "ok") {
      const message = [
        "normproof checkpoint failed",
        `reason=${result.reason}`,
        `message=${result.message}`,
        "note=process metadata only; not proof truth"
      ].join("\n");
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }

    const next = recordStoredCheckpoint(session, {
      id: result.record.checkpointId,
      createdAt: result.record.createdAt,
      recordPath: result.recordPath
    });
    const message = [
      "normproof checkpoint stored",
      `id=${result.record.checkpointId}`,
      `kind=${result.record.kind}`,
      `parent=${result.record.parentCheckpointId}`,
      `changedFiles=${result.record.changedFileSummary.changedCount}`,
      `diffPointer=${result.observation.diffPointer.path}`,
      `diffBytes=${result.observation.diffPointer.byteSize}`,
      `proofEvidence=false`,
      "note=checkpoint and observation are process records, not proof truth"
    ].join("\n");
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "verify") {
    if (!options?.verificationConfigured) {
      const message = "error: verification configuration is not configured for this session";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const commandId = control.args[1];
    if (!commandId) {
      const message = "error: /np verify requires a command id";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const result = options.verificationResult;
    if (!result) {
      const message = "error: verification capture did not return a result";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    if (result.status !== "ok") {
      const message = [
        "normproof verification failed",
        `reason=${result.reason}`,
        `message=${result.message}`,
        "note=process metadata only; not proof truth"
      ].join("\n");
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const next = recordVerification(session, {
      commandId: result.capture.packet.commandId,
      checkpointId: result.checkpoint.record.checkpointId,
      createdAt: result.checkpoint.record.createdAt,
      recordPath: result.checkpoint.recordPath
    });
    const message = [
      "normproof verification stored",
      `commandId=${result.capture.packet.commandId}`,
      `exitCode=${result.capture.packet.exitCode}`,
      `durationMs=${result.capture.packet.durationMs}`,
      `checkpointId=${result.capture.packet.checkpointId}`,
      `stdoutPointer=${result.capture.packet.stdoutPointer}`,
      `stderrPointer=${result.capture.packet.stderrPointer}`,
      `truncated=${result.capture.packet.truncated}`,
      `proofEvidence=false`,
      "note=verification records are process records, not proof truth"
    ].join("\n");
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "gate") {
    if (!options?.verificationConfigured) {
      const message = "error: verification configuration is not configured for this session";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const result = options.gateResult;
    if (!result) {
      const message = "error: gate builder did not return a result";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    if (result.status !== "ok") {
      const message = [
        "normproof gate failed",
        `reason=${result.reason}`,
        `message=${result.message}`,
        "note=process metadata only; not proof truth"
      ].join("\n");
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const next = recordGateStatus(session, result.built.status);
    const message = [
      "normproof gate result stored",
      `status=${result.built.status}`,
      `checkpointId=${result.built.packet.checkpointId}`,
      `missingEvidence=${result.built.packet.missingEvidenceIds.join(",") || "none"}`,
      `openObligations=${result.built.packet.openObligationIds.join(",") || "none"}`,
      `resultPath=${result.resultPath}`,
      `proofEvidence=false`,
      "note=gate results are process records, not proof truth; repair packets are not sent"
    ].join("\n");
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "repair") {
    const result = options?.repairResult;
    if (!result) {
      const message = "error: repair builder did not return a result";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    if (result.status !== "ok") {
      const message = [
        "normproof repair failed",
        `reason=${result.reason}`,
        `message=${result.message}`,
        "note=process metadata only; not proof truth; no agent injection"
      ].join("\n");
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    const next = recordRepairPacket(session, result.packet.repairPacketId);
    const message = [
      "normproof repair packet stored",
      `repairPacketId=${result.packet.repairPacketId}`,
      `targetCheckpointId=${result.packet.targetCheckpointId}`,
      `status=${result.packet.status}`,
      `requiredEvidence=${result.packet.requiredEvidenceIds.join(",") || "none"}`,
      `instructionCount=${result.packet.instructions.length}`,
      `resultPath=${result.resultPath}`,
      `proofEvidence=false`,
      "note=repair packets are process records only; not sent to the agent; not executed"
    ].join("\n");
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "exit") {
    const next = markExiting(session);
    const message = "normproof supervisor exiting";
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: true
    };
  }

  const message = `error: unknown /np command: ${commandLine}; supported: ${SUPPORTED}`;
  return {
    session: recordControlMessage(session, message),
    messages: [message],
    forwardToAgent: false,
    shouldStopInput: false
  };
}
