import { inspectProcessPresence, isProcessDefinitelyAbsent } from "./lease.js";
import {
  confirmedProcessAbsence,
  processInspectionFailed,
  settlementFromShutdownOutcome,
  unconfirmedTermination,
  type SessionSettlement
} from "./agent-session/settlement.js";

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
  settleControlOperation?: () => Promise<boolean>;
  onOutcome: (outcome: ShutdownOutcome, settlement: SessionSettlement) => void;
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
  let childExitObserved = false;
  let publicationSettlementExpected = false;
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
    input.onOutcome(
      next,
      settlementFromShutdownOutcome(next, input.isChildDefinitelyAbsent())
    );
    resolveOutcome(next);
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
    void reason;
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
          finishConfirmed("normal", null, null);
        }
        return outcomePromise;
      }
      if (childExitObserved) return outcomePromise;
      if ((await waitForOutcome(graceMs)) !== null) return outcomePromise;
      sendSignal("SIGTERM");
      if ((await waitForOutcome(terminateMs)) !== null) return outcomePromise;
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
      childExitObserved = true;
      // Publication owns the exit observation; do not settle the Supervisor session.
      if (publicationSettlementExpected) return;
      if (forced) finishConfirmed("forced", null, "SIGKILL");
      else if (signal !== null) finishConfirmed("signal", null, signal);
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

export type DirectChildSettlement = SessionSettlement;

/**
 * Settle the owned direct child before final proof work.
 * Reuses the existing shutdown controller lifecycle; does not invent a second process controller.
 */
export async function settleDirectChildForPublication(input: {
  childProcessId?: number;
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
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
}): Promise<DirectChildSettlement> {
  // Positive absence short-circuits before any control wait.
  if (input.childProcessId === undefined) return confirmedProcessAbsence();
  const initialPresence = inspectProcessPresence(input.childProcessId);
  if (initialPresence.status === "absent") return confirmedProcessAbsence();
  if (initialPresence.status === "inspection_failed") return processInspectionFailed();

  if (input.settleControlOperation !== undefined) {
    const operationSettled = await input.settleControlOperation();
    if (!operationSettled) return unconfirmedTermination();
  }
  // Re-check after control settlement in case the child exited meanwhile.
  const presenceAfterControl = inspectProcessPresence(input.childProcessId);
  if (presenceAfterControl.status === "absent") return confirmedProcessAbsence();
  if (presenceAfterControl.status === "inspection_failed") return processInspectionFailed();

  let outcome: ShutdownOutcome | null = null;
  const controller = createShutdownController({
    closeInput: input.closeInput,
    sendSignal: input.sendSignal,
    isChildDefinitelyAbsent: () => isProcessDefinitelyAbsent(input.childProcessId!),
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
      return unconfirmedTermination();
    }
    const finalPresence = inspectProcessPresence(input.childProcessId);
    if (finalPresence.status === "inspection_failed") return processInspectionFailed();
    const processAbsent = finalPresence.status === "absent";
    return settlementFromShutdownOutcome(finalOutcome, processAbsent);
  } catch {
    return unconfirmedTermination();
  } finally {
    detach?.();
    controller.dispose();
  }
}
