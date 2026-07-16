import {
  advanceRepairControl,
  observeRepairControlReadiness,
  type RepairControlOperationResult,
  type RepairControlReadinessResult,
  type RepairControlRequiredCanonicalIdentity,
  type RepairControlStateKind
} from "../../../runtime/repair-control/index.js";
import {
  executeSelectedRepairControlIntent,
  type RepairControlIntentExecution,
  type RepairControlIntentExecutionInput
} from "./execution.js";

const INVOCATION_STEP_CEILING = 16;

export type RepairControlDriverStatus =
  | "paused"
  | "terminal"
  | "failed"
  | "unknown"
  | "limit_reached";

export type RepairControlDriverStopReason =
  | "command_invalid"
  | "not_configured"
  | "start_required"
  | "waiting_external"
  | "approval_required"
  | "terminal"
  | "readiness_failed"
  | "advancement_stopped"
  | "action_blocked"
  | "action_failed"
  | "unknown_delivery"
  | "reconciliation_attempt"
  | "quarantine_required"
  | "recovery_required"
  | "ownership_lost"
  | "settlement_uncertain"
  | "no_progress"
  | "step_ceiling";

export type RepairControlDriverResult = {
  operation: "run";
  status: RepairControlDriverStatus;
  stopReason: RepairControlDriverStopReason;
  message: string;
  stepsPerformed: number;
  generationsCommitted: number;
  actionsExecuted: number;
  actionsReused: number;
  finalReadinessKind: RepairControlReadinessResult["readinessKind"] | null;
  finalStateKind: RepairControlStateKind | null;
  finalCommittedSequence: number | null;
  nextOperatorControl: "/np start" | "/np approve" | null;
  quarantineRequired: boolean;
  recoveryRequired: boolean;
  mutationPerformed: boolean;
  executionPerformed: boolean;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type DeliverySessionUpdate = Extract<
  NonNullable<RepairControlIntentExecution["sessionUpdate"]>,
  { kind: "delivery" }
>;

export type RepairControlDriverExecution = {
  result: RepairControlDriverResult;
  sessionUpdate?: DeliverySessionUpdate;
};

type Totals = {
  stepsPerformed: number;
  generationsCommitted: number;
  actionsExecuted: number;
  actionsReused: number;
  mutationPerformed: boolean;
  executionPerformed: boolean;
};

function boundedResult(input: {
  status: RepairControlDriverStatus;
  stopReason: RepairControlDriverStopReason;
  message: string;
  totals: Totals;
  readiness: RepairControlReadinessResult | null;
  nextOperatorControl?: "/np start" | "/np approve";
  quarantineRequired?: boolean;
  recoveryRequired?: boolean;
}): RepairControlDriverResult {
  return {
    operation: "run",
    status: input.status,
    stopReason: input.stopReason,
    message: input.message,
    ...input.totals,
    finalReadinessKind: input.readiness?.readinessKind ?? null,
    finalStateKind: input.readiness?.currentStateKind ?? null,
    finalCommittedSequence: input.readiness?.committedSequence ?? null,
    nextOperatorControl: input.nextOperatorControl ?? null,
    quarantineRequired: input.quarantineRequired ?? false,
    recoveryRequired: input.recoveryRequired ?? false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

function sameIdentity(
  left: RepairControlRequiredCanonicalIdentity | null,
  right: RepairControlRequiredCanonicalIdentity | null
): boolean {
  if (left === null || right === null || left.kind !== right.kind) return left === right;
  if (left.kind === "repair_packet" && right.kind === "repair_packet") {
    return left.gateId === right.gateId;
  }
  if (left.kind === "repair_delivery" && right.kind === "repair_delivery") {
    return left.repairPacketId === right.repairPacketId && left.deliveryId === right.deliveryId;
  }
  if (left.kind === "reconciliation" && right.kind === "reconciliation") {
    return left.repairResultRecordId === right.repairResultRecordId;
  }
  return false;
}

function isCanonicalReuse(
  mutation: RepairControlIntentExecution["result"]["canonicalMutation"]
): boolean {
  return mutation === "repair_reused"
    || mutation === "repair_delivery_reused_sent"
    || mutation === "repair_delivery_reused_unknown"
    || mutation === "reconciliation_reused"
    || mutation === "reconciliation_attempt_reused";
}

function noProgress(
  totals: Totals,
  readiness: RepairControlReadinessResult,
  message: string
): RepairControlDriverExecution {
  return {
    result: boundedResult({
      status: "failed",
      stopReason: "no_progress",
      message,
      totals,
      readiness
    })
  };
}

function settlementFailure(
  settlement: RepairControlOperationResult["releaseSettlement"]
): "ownership_lost" | "settlement_uncertain" | "recovery_required" | null {
  if (settlement === "confirmed") return null;
  if (settlement === "ownership_lost") return "ownership_lost";
  if (settlement === "unconfirmed" || settlement === "acquisition_recovery_unconfirmed") {
    return "settlement_uncertain";
  }
  if (settlement === "not_acquired") return null;
  return "recovery_required";
}

function readinessFailure(reason: string): {
  stopReason: "readiness_failed" | "ownership_lost" | "settlement_uncertain" | "recovery_required";
  recoveryRequired: boolean;
} {
  if (reason === "repair_control_admission_ownership_lost") {
    return { stopReason: "ownership_lost", recoveryRequired: true };
  }
  if (reason === "repair_control_recovery_retention_unconfirmed") {
    return { stopReason: "settlement_uncertain", recoveryRequired: true };
  }
  if (reason === "repair_control_recovery_required") {
    return { stopReason: "recovery_required", recoveryRequired: true };
  }
  return { stopReason: "readiness_failed", recoveryRequired: false };
}

function stoppedAdvancement(
  result: Exclude<RepairControlOperationResult, { status: "committed" }>,
  totals: Totals,
  readiness: RepairControlReadinessResult
): RepairControlDriverExecution {
  const settlementStop = settlementFailure(result.releaseSettlement);
  if (settlementStop !== null) {
    return {
      result: boundedResult({
        status: "failed",
        stopReason: settlementStop,
        message: result.message,
        totals,
        readiness,
        recoveryRequired: result.recoveryRequired || settlementStop === "recovery_required"
      })
    };
  }
  if (result.recoveryRequired) {
    return {
      result: boundedResult({
        status: "failed",
        stopReason: "recovery_required",
        message: result.message,
        totals,
        readiness,
        recoveryRequired: true
      })
    };
  }
  if (result.status === "approval_required") {
    return {
      result: boundedResult({
        status: "paused",
        stopReason: "approval_required",
        message: result.message,
        totals,
        readiness,
        nextOperatorControl: "/np approve"
      })
    };
  }
  if (result.status === "terminal") {
    return {
      result: boundedResult({
        status: "terminal",
        stopReason: "terminal",
        message: result.message,
        totals,
        readiness
      })
    };
  }
  return {
    result: boundedResult({
      status: result.status === "failed" ? "failed" : "paused",
      stopReason: "advancement_stopped",
      message: result.message,
      totals,
      readiness
    })
  };
}

export async function runRepairControlDriver(
  input: RepairControlIntentExecutionInput
): Promise<RepairControlDriverExecution> {
  const totals: Totals = {
    stepsPerformed: 0,
    generationsCommitted: 0,
    actionsExecuted: 0,
    actionsReused: 0,
    mutationPerformed: false,
    executionPerformed: false
  };
  if (input.control.command !== "/np" || input.control.args[0] !== "run") {
    return {
      result: boundedResult({
        status: "failed",
        stopReason: "command_invalid",
        message: "repair control run command is invalid",
        totals,
        readiness: null
      })
    };
  }
  if (input.control.args.length !== 1) {
    return {
      result: boundedResult({
        status: "failed",
        stopReason: "command_invalid",
        message: "repair control run accepts no additional arguments",
        totals,
        readiness: null
      })
    };
  }
  if (input.runRoot === null) {
    return {
      result: boundedResult({
        status: "failed",
        stopReason: "not_configured",
        message: "repair control requires a current run root",
        totals,
        readiness: null
      })
    };
  }

  const runRoot = input.runRoot;
  const common = { runRoot, runId: input.runId };
  const { control: _control, runRoot: _nullableRunRoot, ...executionInput } = input;
  let readiness = await observeRepairControlReadiness(common);

  while (true) {
    if (readiness.reason === "repair_control_absent") {
      return {
        result: boundedResult({
          status: "paused",
          stopReason: "start_required",
          message: readiness.message,
          totals,
          readiness,
          nextOperatorControl: "/np start"
        })
      };
    }
    if (readiness.status === "failed" || readiness.readinessKind === "failed") {
      const failure = readinessFailure(readiness.reason);
      return {
        result: boundedResult({
          status: "failed",
          stopReason: failure.stopReason,
          message: readiness.message,
          totals,
          readiness,
          recoveryRequired: failure.recoveryRequired
        })
      };
    }
    if (readiness.readinessKind === "waiting_external") {
      return {
        result: boundedResult({
          status: "paused",
          stopReason: "waiting_external",
          message: readiness.message,
          totals,
          readiness
        })
      };
    }
    if (readiness.readinessKind === "approval_required") {
      return {
        result: boundedResult({
          status: "paused",
          stopReason: "approval_required",
          message: readiness.message,
          totals,
          readiness,
          nextOperatorControl: "/np approve"
        })
      };
    }
    if (readiness.readinessKind === "terminal") {
      return {
        result: boundedResult({
          status: "terminal",
          stopReason: "terminal",
          message: readiness.message,
          totals,
          readiness
        })
      };
    }
    if (totals.stepsPerformed >= INVOCATION_STEP_CEILING) {
      return {
        result: boundedResult({
          status: "limit_reached",
          stopReason: "step_ceiling",
          message: "repair control run reached the fixed invocation step ceiling",
          totals,
          readiness
        })
      };
    }

    if (readiness.readinessKind === "advance_ready") {
      const previous = readiness;
      const advanced = await advanceRepairControl(common);
      if (advanced.status !== "committed") return stoppedAdvancement(advanced, totals, previous);
      totals.stepsPerformed += 1;
      totals.generationsCommitted += 1;
      totals.mutationPerformed = true;
      if (
        previous.committedSequence === null
        || advanced.committedSequence !== previous.committedSequence + 1
      ) {
        return noProgress(totals, previous, "committed sequence did not increase by exactly one");
      }
      const settlementStop = advanced.releaseSettlement === "not_acquired"
        ? "settlement_uncertain"
        : settlementFailure(advanced.releaseSettlement);
      if (settlementStop !== null) {
        return {
          result: boundedResult({
            status: "failed",
            stopReason: settlementStop,
            message: "generation committed without confirmed release settlement",
            totals,
            readiness: previous,
            recoveryRequired: advanced.recoveryRequired || settlementStop === "recovery_required"
          })
        };
      }
      if (advanced.recoveryRequired) {
        return {
          result: boundedResult({
            status: "failed",
            stopReason: "recovery_required",
            message: "generation committed with recovery required",
            totals,
            readiness: previous,
            recoveryRequired: true
          })
        };
      }
      const restored = await observeRepairControlReadiness(common);
      if (
        restored.loopId !== previous.loopId
        || restored.committedSequence !== advanced.committedSequence
        || restored.currentStateKind !== advanced.nextStateKind
      ) {
        return noProgress(totals, restored, "fresh readiness does not confirm the committed generation");
      }
      readiness = restored;
      continue;
    }

    if (readiness.readinessKind === "execute_ready") {
      const previous = readiness;
      const executed = await executeSelectedRepairControlIntent({
        ...executionInput,
        runRoot,
        readiness: previous
      });
      totals.stepsPerformed += 1;
      if (executed.result.executionPerformed) {
        totals.actionsExecuted += 1;
        totals.executionPerformed = true;
        totals.mutationPerformed = true;
      }
      if (isCanonicalReuse(executed.result.canonicalMutation)) totals.actionsReused += 1;

      const deliveryUpdate = executed.sessionUpdate?.kind === "delivery"
        ? executed.sessionUpdate
        : undefined;
      const attempt = executed.result.canonicalMutation === "reconciliation_attempt_stored"
        || executed.result.canonicalMutation === "reconciliation_attempt_reused";
      if (attempt) {
        return {
          result: boundedResult({
            status: executed.result.status === "failed" ? "failed" : "paused",
            stopReason: "reconciliation_attempt",
            message: executed.result.message,
            totals,
            readiness: previous
          })
        };
      }
      if (executed.result.status === "unknown") {
        return {
          result: boundedResult({
            status: "unknown",
            stopReason: "unknown_delivery",
            message: executed.result.message,
            totals,
            readiness: previous,
            quarantineRequired: executed.result.quarantineRequired,
            recoveryRequired: executed.result.recoveryRequired
          }),
          ...(deliveryUpdate === undefined ? {} : { sessionUpdate: deliveryUpdate })
        };
      }
      if (executed.result.quarantineRequired) {
        return {
          result: boundedResult({
            status: "failed",
            stopReason: "quarantine_required",
            message: executed.result.message,
            totals,
            readiness: previous,
            quarantineRequired: true,
            recoveryRequired: executed.result.recoveryRequired
          }),
          ...(deliveryUpdate === undefined ? {} : { sessionUpdate: deliveryUpdate })
        };
      }
      if (executed.result.recoveryRequired) {
        return {
          result: boundedResult({
            status: "failed",
            stopReason: "recovery_required",
            message: executed.result.message,
            totals,
            readiness: previous,
            recoveryRequired: true
          })
        };
      }
      if (executed.result.status === "failed") {
        return {
          result: boundedResult({
            status: "failed",
            stopReason: "action_failed",
            message: executed.result.message,
            totals,
            readiness: previous
          })
        };
      }
      if (executed.result.status === "blocked") {
        return {
          result: boundedResult({
            status: "paused",
            stopReason: "action_blocked",
            message: executed.result.message,
            totals,
            readiness: previous
          })
        };
      }

      const restored = await observeRepairControlReadiness(common);
      if (restored.loopId !== previous.loopId || restored.committedSequence !== previous.committedSequence) {
        return noProgress(totals, restored, "controlled action changed the committed generation");
      }
      if (
        restored.readinessKind === "execute_ready"
        && restored.intentKind === previous.intentKind
        && sameIdentity(restored.requiredCanonicalIdentity, previous.requiredCanonicalIdentity)
      ) {
        return noProgress(totals, restored, "controlled action left the same exact identity active");
      }
      readiness = restored;
      continue;
    }

    return {
      result: boundedResult({
        status: "failed",
        stopReason: "readiness_failed",
        message: "fresh readiness does not identify one bounded operation",
        totals,
        readiness
      })
    };
  }
}
