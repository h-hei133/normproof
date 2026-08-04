import {
  inspectProcessPresence,
  isProcessDefinitelyAbsent,
  type ProcessPresenceInspection
} from "./lease.js";
import {
  confirmedProcessAbsence,
  processInspectionFailed,
  recordSettlementCleanup,
  settlementFromShutdownOutcome,
  unconfirmedTermination,
  type SessionSettlement
} from "./agent-session/settlement.js";
import type { AgentSessionCleanup } from "./agent-session/session.js";

export type ShutdownReason = "exit" | "input_close" | "dispose" | "SIGINT" | "SIGTERM" | "SIGHUP";

export type ConfirmedSettlementKind = "normal" | "signal" | "forced";

export type ShutdownOutcome =
  | { kind: "normal"; exitCode: number | null; signal: null }
  | { kind: "signal"; exitCode: null; signal: NodeJS.Signals }
  | { kind: "forced"; exitCode: null; signal: "SIGKILL" }
  | {
      kind: "failed";
      exitCode: number | null;
      signal: NodeJS.Signals | null;
      error: string;
      settlementKind: ConfirmedSettlementKind;
    }
  | {
      kind: "termination_unconfirmed";
      exitCode: null;
      signal: null;
      error: string;
    }
  | {
      kind: "operation_settlement_unconfirmed";
      exitCode: null;
      signal: null;
      error: "operation_settlement_unconfirmed";
    };

export type ShutdownController = {
  request: (reason: ShutdownReason) => Promise<ShutdownOutcome>;
  notifyChildExit: (code: number | null, signal: NodeJS.Signals | null) => void;
  notifyChildFailure: (error: string) => void;
  /** When true, child exit is claimed by publication settlement and must not end the session. */
  setPublicationSettlementExpected: (expected: boolean) => void;
  dispose: () => void;
  pendingTimerCount: () => number;
};

export function createShutdownController(input: {
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  isChildDefinitelyAbsent: () => boolean;
  inspectChildPresence?: () => ProcessPresenceInspection;
  exitObservationConfirmsAbsence?: boolean;
  settleControlOperation?: () => Promise<boolean>;
  onOutcome: (
    outcome: ShutdownOutcome,
    settlement: SessionSettlement
  ) => void | Promise<void>;
  graceMs?: number;
  terminateMs?: number;
  forceMs?: number;
}): ShutdownController {
  const graceMs = input.graceMs ?? 1_000;
  const terminateMs = input.terminateMs ?? 1_000;
  const forceMs = input.forceMs ?? 1_000;
  const timers = new Set<NodeJS.Timeout>();
  let outcome: ShutdownOutcome | null = null;
  let requestPromise: Promise<ShutdownOutcome> | null = null;
  let forced = false;
  let inputClosed = false;
  let childError: string | null = null;
  let observedExitCode: number | null = null;
  let observedExitSignal: NodeJS.Signals | null = null;
  let trustedExitObserved = false;
  let publicationSettlementExpected = false;
  let firstShutdownReason: ShutdownReason | null = null;
  let supervisorTerminationSignal: NodeJS.Signals | null = null;
  let finishPromise: Promise<void> | null = null;
  let resolveOutcome!: (value: ShutdownOutcome) => void;
  const outcomePromise = new Promise<ShutdownOutcome>((resolve) => {
    resolveOutcome = resolve;
  });

  const clearTimers = (): void => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  };

  const finish = (next: ShutdownOutcome): void => {
    if (outcome !== null) return;
    outcome = next;
    clearTimers();
    const presence = trustedExitObserved && input.exitObservationConfirmsAbsence !== false
      ? { status: "absent" as const }
      : input.inspectChildPresence?.() ?? (
          input.isChildDefinitelyAbsent()
            ? { status: "absent" as const }
            : { status: "present" as const }
        );
    const settlement = presence.status === "inspection_failed"
      ? processInspectionFailed()
      : settlementFromShutdownOutcome(next, presence.status === "absent");
    let cleanup: void | Promise<void>;
    try {
      cleanup = input.onOutcome(next, settlement);
    } catch {
      cleanup = undefined;
    }
    void Promise.resolve(cleanup).catch(() => undefined).then(() => resolveOutcome(next));
  };

  const waitForOutcome = async (timeoutMs: number): Promise<ShutdownOutcome | null> => {
    if (outcome !== null) return outcome;
    let timer!: NodeJS.Timeout;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        timers.delete(timer);
        resolve(null);
      }, timeoutMs);
      timers.add(timer);
    });
    const result = await Promise.race([outcomePromise, timeout]);
    if (timers.delete(timer)) clearTimeout(timer);
    return result;
  };

  const sendSignal = (signal: "SIGTERM" | "SIGKILL"): boolean => {
    try {
      return input.sendSignal(signal);
    } catch {
      return false;
    }
  };

  const finishConfirmed = (
    settlementKind: ConfirmedSettlementKind,
    exitCode: number | null,
    signal: NodeJS.Signals | null
  ): void => {
    if (outcome !== null || finishPromise !== null) return;
    finishPromise = (async () => {
      const operationSettled = await (input.settleControlOperation?.() ?? true);
      if (!operationSettled) {
        finish({
          kind: "operation_settlement_unconfirmed",
          exitCode: null,
          signal: null,
          error: "operation_settlement_unconfirmed"
        });
        return;
      }
      if (childError !== null) {
        finish({ kind: "failed", exitCode, signal, error: childError, settlementKind });
      } else if (settlementKind === "normal") {
        finish({ kind: "normal", exitCode, signal: null });
      } else if (settlementKind === "signal") {
        finish({ kind: "signal", exitCode: null, signal: signal! });
      } else {
        finish({ kind: "forced", exitCode: null, signal: "SIGKILL" });
      }
    })();
  };

  const request = (reason: ShutdownReason): Promise<ShutdownOutcome> => {
    firstShutdownReason ??= reason;
    requestPromise ??= (async () => {
      if (!inputClosed) {
        inputClosed = true;
        input.closeInput();
      }
      // Control-only / already-settled child: no grace, signals, or force waits.
      if (input.isChildDefinitelyAbsent()) {
        const operationSettled = await (input.settleControlOperation?.() ?? true);
        if (!operationSettled) {
          finish({
            kind: "operation_settlement_unconfirmed",
            exitCode: null,
            signal: null,
            error: "operation_settlement_unconfirmed"
          });
        } else {
          if (observedExitSignal !== null) {
            finishConfirmed("signal", null, observedExitSignal);
          } else {
            finishConfirmed("normal", observedExitCode, null);
          }
        }
        return outcomePromise;
      }
      if ((await waitForOutcome(graceMs)) !== null) return outcomePromise;
      if (input.isChildDefinitelyAbsent()) {
        if (observedExitSignal !== null) finishConfirmed("signal", null, observedExitSignal);
        else finishConfirmed("normal", observedExitCode, null);
        return outcomePromise;
      }
      const terminationSignal: NodeJS.Signals = "SIGTERM";
      if (firstShutdownReason === "exit") supervisorTerminationSignal = terminationSignal;
      const terminationSignalSent = sendSignal(terminationSignal);
      if (!terminationSignalSent && supervisorTerminationSignal === terminationSignal) {
        supervisorTerminationSignal = null;
      }
      if ((await waitForOutcome(terminateMs)) !== null) return outcomePromise;
      if (input.isChildDefinitelyAbsent()) {
        const controlledTermination = supervisorTerminationSignal === terminationSignal;
        finishConfirmed(controlledTermination ? "normal" : "signal", null, controlledTermination ? null : terminationSignal);
        return outcomePromise;
      }
      forced = true;
      const forceSignalSent = sendSignal("SIGKILL");
      if ((await waitForOutcome(forceMs)) === null) {
        if (!forceSignalSent) {
          finish({
            kind: "termination_unconfirmed",
            exitCode: null,
            signal: null,
            error: childError ?? "signal_failed"
          });
        } else if (input.isChildDefinitelyAbsent()) {
          finishConfirmed("forced", null, "SIGKILL");
        } else {
          finish({
            kind: "termination_unconfirmed",
            exitCode: null,
            signal: null,
            error: childError ?? "termination_unconfirmed"
          });
        }
      }
      return outcomePromise;
    })().then((result) => result);
    return requestPromise;
  };

  return {
    request,
    notifyChildExit: (code, signal) => {
      // Publication owns the exit observation; do not settle the Supervisor session.
      if (publicationSettlementExpected) return;
      trustedExitObserved = true;
      observedExitCode = code;
      observedExitSignal = signal;
      if (
        input.exitObservationConfirmsAbsence === false
        && !input.isChildDefinitelyAbsent()
      ) {
        void request("dispose");
        return;
      }
      if (forced) finishConfirmed("forced", null, "SIGKILL");
      else if (signal !== null) {
        const controlledTermination = firstShutdownReason === "exit"
          && supervisorTerminationSignal === signal;
        finishConfirmed(controlledTermination ? "normal" : "signal", null, controlledTermination ? null : signal);
      }
      else finishConfirmed("normal", code, null);
    },
    notifyChildFailure: (error) => {
      childError ??= error;
    },
    setPublicationSettlementExpected: (expected) => {
      publicationSettlementExpected = expected;
    },
    dispose: () => {
      void request("dispose");
    },
    pendingTimerCount: () => timers.size
  };
}

export function installShutdownSignalHandlers(
  request: (reason: "SIGINT" | "SIGTERM" | "SIGHUP") => void
): () => void {
  const onInterrupt = (): void => request("SIGINT");
  const onTerminate = (): void => request("SIGTERM");
  const onHangup = (): void => request("SIGHUP");
  process.on("SIGINT", onInterrupt);
  process.on("SIGTERM", onTerminate);
  process.on("SIGHUP", onHangup);
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    process.off("SIGINT", onInterrupt);
    process.off("SIGTERM", onTerminate);
    process.off("SIGHUP", onHangup);
  };
}

export type AgentSessionSettlement = SessionSettlement;

/**
 * Settle the active Agent session before final proof work.
 * Reuses the existing shutdown controller lifecycle; does not invent a second process controller.
 */
export async function settleAgentSessionForPublication(input: {
  childProcessId?: number;
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  inspectPresence?: () => ProcessPresenceInspection;
  exitObservationConfirmsAbsence?: boolean;
  cleanup?: () => AgentSessionCleanup;
  /**
   * Wait for any *prior* controlled work to finish.
   * Must not await the current /np publish or /np recover publication control
   * (that would self-deadlock under the Supervisor run-mutating gate).
   */
  settleControlOperation?: () => Promise<boolean>;
  /** Wire the live child's exit into the temporary settlement controller. */
  attachExitObserver?: (
    notify: (code: number | null, signal: NodeJS.Signals | null) => void
  ) => () => void;
}): Promise<AgentSessionSettlement> {
  const inspectPresence = input.inspectPresence ?? (() => input.childProcessId === undefined
    ? { status: "absent" as const }
    : inspectProcessPresence(input.childProcessId));
  const finishCleanup = (settlement: SessionSettlement): SessionSettlement => {
    try {
      const cleanup = input.cleanup?.() ?? { status: "confirmed" as const };
      return cleanup.status === "failed"
        ? recordSettlementCleanup(settlement, "failed")
        : settlement;
    } catch {
      return recordSettlementCleanup(settlement, "failed");
    }
  };
  // Positive absence short-circuits before any control wait.
  const initialPresence = inspectPresence();
  if (initialPresence.status === "absent") return finishCleanup(confirmedProcessAbsence());
  if (initialPresence.status === "inspection_failed") return finishCleanup(processInspectionFailed());

  if (input.settleControlOperation !== undefined) {
    const operationSettled = await input.settleControlOperation();
    if (!operationSettled) return finishCleanup(unconfirmedTermination());
  }
  // Re-check after control settlement in case the child exited meanwhile.
  const presenceAfterControl = inspectPresence();
  if (presenceAfterControl.status === "absent") return finishCleanup(confirmedProcessAbsence());
  if (presenceAfterControl.status === "inspection_failed") return finishCleanup(processInspectionFailed());

  let outcome: ShutdownOutcome | null = null;
  const controller = createShutdownController({
    closeInput: input.closeInput,
    sendSignal: input.sendSignal,
    isChildDefinitelyAbsent: () => inspectPresence().status === "absent",
    inspectChildPresence: inspectPresence,
    exitObservationConfirmsAbsence: input.exitObservationConfirmsAbsence,
    onOutcome: (next) => {
      outcome = next;
    }
  });
  const detach = input.attachExitObserver?.(
    (code, signal) => controller.notifyChildExit(code, signal)
  );
  try {
    const result = await controller.request("dispose");
    const finalOutcome = outcome ?? result;
    if (
      finalOutcome.kind === "termination_unconfirmed"
      || finalOutcome.kind === "operation_settlement_unconfirmed"
      || finalOutcome.kind === "failed"
    ) {
      return finishCleanup(unconfirmedTermination());
    }
    const finalPresence = inspectPresence();
    if (finalPresence.status === "inspection_failed") return finishCleanup(processInspectionFailed());
    const processAbsent = finalPresence.status === "absent";
    return finishCleanup(settlementFromShutdownOutcome(finalOutcome, processAbsent));
  } catch {
    return finishCleanup(unconfirmedTermination());
  } finally {
    detach?.();
    controller.dispose();
  }
}
