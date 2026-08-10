/**
 * Completion gate contract: the wire shape a host agent's `Stop` hook expects back.
 *
 * The gate decides whether an agent may finish. `AGENTS.md` places this on the Host Adapter Surface,
 * so the decision projects a proof verdict outward and never produces one — the Proof Kernel remains
 * the only owner of obligation closure.
 *
 * The wire format is shared across hosts rather than owned by one. Codex and Claude Code accept the
 * same fields for the events this design needs, so the gate targets the contract and a host adapter
 * only maps configuration and payload locations. See `docs/product-direction/checkpoint-architecture.md`.
 */

/**
 * A hook payload as delivered on stdin.
 *
 * Only the fields the gate reads are declared. Hosts add their own, so unknown fields are ignored
 * rather than rejected: a host that grows a field must not break the gate.
 *
 * Every field here is host-reported and therefore adapter-collected evidence at best. None of it may
 * become proof input.
 */
export type CompletionGateHookPayload = {
  hook_event_name?: unknown;
  cwd?: unknown;
  /**
   * Whether this Stop is itself the result of a previous block.
   *
   * The host owns this flag, which is why the gate does not keep a loop counter of its own. Blocking
   * again while it is set would trap an agent that cannot close the remaining gap.
   */
  stop_hook_active?: unknown;
};

export type ParsedCompletionGateHookPayload = {
  cwd: string | undefined;
  stopHookActive: boolean;
};

/**
 * Reads the fields the gate needs from an untyped hook payload.
 *
 * A malformed payload is not an error: `stop_hook_active` is treated as false only when the host
 * explicitly reports false, and a missing or non-boolean value is treated as active. That direction
 * is deliberate — mistaking a re-entrant Stop for a first one risks an agent that cannot stop, which
 * is worse than one unenforced gap that continuous integration still catches.
 */
export function parseCompletionGateHookPayload(value: unknown): ParsedCompletionGateHookPayload {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { cwd: undefined, stopHookActive: true };
  }
  const payload = value as CompletionGateHookPayload;
  return {
    cwd: typeof payload.cwd === "string" && payload.cwd.length > 0 ? payload.cwd : undefined,
    stopHookActive: payload.stop_hook_active !== false
  };
}

/**
 * What the gate decided.
 *
 * - `allow`: the agent may finish. Either the run is proven, or the gate declined to act.
 * - `block`: blocking obligations remain open; the reason carries the gap list back into the
 *   agent's loop.
 */
export type CompletionGateDecision =
  | { decision: "allow"; reasonCode: CompletionGateAllowReason }
  | { decision: "block"; reason: string };

/**
 * Why the gate allowed completion. Every non-blocking outcome is named, so "the gate did nothing"
 * is never indistinguishable from "the gate approved".
 */
export type CompletionGateAllowReason =
  /** Every blocking obligation holds. */
  | "proven"
  /** Only advisory obligations are open; an advisory obligation must not block. */
  | "advisory_only"
  /** This Stop follows a previous block. Blocking again would trap the agent. */
  | "already_blocked_once"
  /** No gate configuration was found for this workspace. */
  | "not_configured"
  /** The judge could not reach a verdict. Reported, not enforced. */
  | "could_not_judge";

/**
 * The wire body written to stdout.
 *
 * `decision: "block"` with a `reason` is what both supported hosts accept to prevent an agent from
 * finishing and to feed the reason back into its loop. An allow decision emits nothing, so the host
 * falls through to its normal flow rather than being told to approve.
 */
export type CompletionGateHookOutput = {
  decision: "block";
  reason: string;
};

export function buildCompletionGateHookOutput(
  decision: CompletionGateDecision
): CompletionGateHookOutput | undefined {
  return decision.decision === "block" ? { decision: "block", reason: decision.reason } : undefined;
}
