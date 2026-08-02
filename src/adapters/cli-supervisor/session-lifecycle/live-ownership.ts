import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import {
  confirmChildBoundSessionOwnership,
  confirmSessionLeaseOwnership
} from "./lease.js";

export type LiveOwnershipFailure = {
  reason: string;
  message: string;
};

export type OwnershipConfirmResult =
  | { status: "ok" }
  | { status: "failed"; failure: LiveOwnershipFailure };

/**
 * Session ownership: lease validity without requiring a child process identity.
 * Used for control-only recovery, post-settlement publication, durability
 * confirmation, final authorization after child absence, and control-only exit.
 */
export async function confirmSessionOwnership(input: {
  runRoot: string | null;
  ownership: DeliveryOwnershipState | undefined;
  /** Test-only bypass. Must never be set on the production attach path. */
  allowMissingOwnershipForTests?: boolean;
}): Promise<OwnershipConfirmResult> {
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
  const confirmed = await confirmSessionLeaseOwnership({
    runRoot: input.runRoot,
    expected: {
      leaseToken: input.ownership.leaseToken,
      runId: input.ownership.runId,
      sessionId: input.ownership.sessionId
    }
  });
  if (confirmed.status === "ok") return { status: "ok" };
  return { status: "failed", failure: { reason: confirmed.reason, message: confirmed.message } };
}

/**
 * Child-bound ownership: session ownership plus lease child-possible and matching child id.
 * Used when an operation still controls or writes to a live Agent session.
 */
export async function confirmChildBoundOwnership(input: {
  runRoot: string | null;
  ownership: DeliveryOwnershipState | undefined;
  /** Test-only bypass. Must never be set on the production attach path. */
  allowMissingOwnershipForTests?: boolean;
}): Promise<OwnershipConfirmResult> {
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
  const confirmed = await confirmChildBoundSessionOwnership({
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

/**
 * Legacy name for child-bound ownership used by delivery and ordinary child-dependent mutations.
 * Production paths must supply ownership. Ownership-free behavior is test-only.
 */
export async function confirmControlOwnership(input: {
  runRoot: string | null;
  ownership: DeliveryOwnershipState | undefined;
  allowMissingOwnershipForTests?: boolean;
}): Promise<OwnershipConfirmResult> {
  return confirmChildBoundOwnership(input);
}
