import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import { confirmLiveSessionOwnership } from "./lease.js";

export type LiveOwnershipFailure = {
  reason: string;
  message: string;
};

export function isRunMutatingControl(args: string[]): boolean {
  const command = args[0];
  return (
    command === "checkpoint" ||
    command === "verify" ||
    command === "gate" ||
    command === "repair" ||
    command === "start" ||
    command === "next" ||
    command === "approve" ||
    command === "stop" ||
    command === "execute" ||
    command === "run" ||
    command === "intake" ||
    command === "reconcile" ||
    (command === "send" && (args[1] === "task" || args[1] === "repair"))
  );
}

/**
 * Confirm a durable lease immediately before a run-mutating supervisor control.
 * Production paths must supply ownership. Ownership-free behavior is test-only.
 */
export async function confirmControlOwnership(input: {
  runRoot: string | null;
  ownership: DeliveryOwnershipState | undefined;
  /** Test-only bypass. Must never be set on the production attach path. */
  allowMissingOwnershipForTests?: boolean;
}): Promise<{ status: "ok" } | { status: "failed"; failure: LiveOwnershipFailure }> {
  if (input.ownership === undefined) {
    if (input.allowMissingOwnershipForTests === true) return { status: "ok" };
    return {
      status: "failed",
      failure: {
        reason: "ownership_missing",
        message: "durable ownership is required before run mutation"
      }
    };
  }
  if (input.runRoot === null) {
    return {
      status: "failed",
      failure: { reason: "ownership_missing", message: "run root is required for ownership confirmation" }
    };
  }
  if (input.ownership.childProcessId === undefined) {
    return {
      status: "failed",
      failure: { reason: "child_unavailable", message: "child process id is unavailable" }
    };
  }
  const confirmed = await confirmLiveSessionOwnership({
    runRoot: input.runRoot,
    expected: {
      leaseToken: input.ownership.leaseToken,
      runId: input.ownership.runId,
      sessionId: input.ownership.sessionId,
      childProcessId: input.ownership.childProcessId
    }
  });
  if (confirmed.status === "ok") return { status: "ok" };
  return { status: "failed", failure: { reason: confirmed.reason, message: confirmed.message } };
}
