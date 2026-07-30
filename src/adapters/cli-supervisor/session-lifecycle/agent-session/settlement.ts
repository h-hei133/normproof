export type SessionExitOutcome = {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
};

export type ConfirmedSessionSettlement = {
  status: "confirmed";
  kind: "normal_exit" | "terminated" | "process_absent";
  cleanup: "confirmed";
  processMayExist: false;
  exitOutcome: SessionExitOutcome | null;
  ownership: "release_allowed";
};

export type UnconfirmedSessionSettlement = {
  status: "unconfirmed";
  kind: "termination_unconfirmed" | "cleanup_failed" | "process_inspection_failed";
  cleanup: "not_confirmed" | "failed";
  processMayExist: boolean;
  exitOutcome: SessionExitOutcome | null;
  ownership: "retain";
};

export type SessionSettlement = ConfirmedSessionSettlement | UnconfirmedSessionSettlement;

export function confirmedProcessAbsence(): ConfirmedSessionSettlement {
  return {
    status: "confirmed",
    kind: "process_absent",
    cleanup: "confirmed",
    processMayExist: false,
    exitOutcome: null,
    ownership: "release_allowed"
  };
}

export function unconfirmedTermination(
  processMayExist = true
): UnconfirmedSessionSettlement {
  return {
    status: "unconfirmed",
    kind: "termination_unconfirmed",
    cleanup: "not_confirmed",
    processMayExist,
    exitOutcome: null,
    ownership: "retain"
  };
}

export function processInspectionFailed(): UnconfirmedSessionSettlement {
  return {
    status: "unconfirmed",
    kind: "process_inspection_failed",
    cleanup: "not_confirmed",
    processMayExist: true,
    exitOutcome: null,
    ownership: "retain"
  };
}

export function recordSettlementCleanup(
  settlement: SessionSettlement,
  cleanup: "released" | "missing" | "failed"
): SessionSettlement {
  if (cleanup !== "failed") return settlement;
  return {
    status: "unconfirmed",
    kind: "cleanup_failed",
    cleanup: "failed",
    processMayExist: settlement.processMayExist,
    exitOutcome: settlement.exitOutcome,
    ownership: "retain"
  };
}

export function settlementFromShutdownOutcome(
  outcome: ShutdownOutcomeLike,
  processAbsent: boolean
): SessionSettlement {
  if (
    outcome.kind === "termination_unconfirmed"
    || outcome.kind === "operation_settlement_unconfirmed"
  ) {
    return unconfirmedTermination(!processAbsent);
  }
  if (!processAbsent) return unconfirmedTermination(true);
  if (processAbsent && outcome.exitCode === null && outcome.signal === null) {
    return confirmedProcessAbsence();
  }
  return {
    status: "confirmed",
    kind: outcome.kind === "normal"
      || (outcome.kind === "failed" && outcome.settlementKind === "normal")
      ? "normal_exit"
      : "terminated",
    cleanup: "confirmed",
    processMayExist: false,
    exitOutcome: {
      exitCode: outcome.exitCode,
      signal: outcome.signal
    },
    ownership: "release_allowed"
  };
}

type ShutdownOutcomeLike =
  | { kind: "normal" | "signal" | "forced"; exitCode: number | null; signal: NodeJS.Signals | null }
  | {
      kind: "failed";
      exitCode: number | null;
      signal: NodeJS.Signals | null;
      settlementKind: "normal" | "signal" | "forced";
    }
  | { kind: "termination_unconfirmed" }
  | { kind: "operation_settlement_unconfirmed" };
