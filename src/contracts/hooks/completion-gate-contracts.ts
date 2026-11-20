import type { VerdictStatus } from "../base/types.js";

export const COMPLETION_GATE_CONTRACT_NAME = "normproof.completion-gate.stop";
export const COMPLETION_GATE_CONTRACT_VERSION = "0.1.0";
export const COMPLETION_GATE_REPAIR_VERSION = 1;
export const COMPLETION_GATE_MAX_BLOCKS = 3;

export type CompletionGateRepair = {
  version: typeof COMPLETION_GATE_REPAIR_VERSION;
  chainId: string;
  round: number;
  maxRounds: typeof COMPLETION_GATE_MAX_BLOCKS;
  progressDigest: string;
};

export type CompletionGateContract = {
  name: typeof COMPLETION_GATE_CONTRACT_NAME;
  version: typeof COMPLETION_GATE_CONTRACT_VERSION;
};

export const COMPLETION_GATE_CONTRACT: CompletionGateContract = {
  name: COMPLETION_GATE_CONTRACT_NAME,
  version: COMPLETION_GATE_CONTRACT_VERSION
};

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
   * The host owns this flag. Re-entry without a correlated previous judgement yields.
   */
  stop_hook_active?: unknown;
  session_id?: unknown;
  stop_repair_protocol?: unknown;
};

export type ParsedCompletionGateHookPayload = {
  cwd: string | undefined;
  stopHookActive: boolean;
  sessionId?: string;
  advertiseRepair?: true;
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
  const sessionId = typeof payload.stop_hook_active === "boolean" && typeof payload.session_id === "string" &&
    /^[!-~]{1,128}$/.test(payload.session_id) ? payload.session_id : undefined;
  return {
    cwd: typeof payload.cwd === "string" && payload.cwd.length > 0 ? payload.cwd : undefined,
    stopHookActive: payload.stop_hook_active !== false,
    ...(sessionId === undefined ? {} : { sessionId }),
    ...(sessionId !== undefined && payload.stop_repair_protocol === COMPLETION_GATE_REPAIR_VERSION ? { advertiseRepair: true } : {})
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
  /** This Stop follows a previous block and cannot continue the bounded repair loop. */
  | "already_blocked_once"
  /** No gate configuration was found for this workspace. */
  | "not_configured"
  /** The judge could not reach a verdict. Reported, not enforced. */
  | "could_not_judge";

/** The closed reason set for a block with an actionable gap. */
export type CompletionGateBlockReason = "actionable_gap";

/** The closed reason set for a run that could not be judged. */
export type CompletionGateUnknownReason = "could_not_judge";

/** The closed reason set for input the gate cannot support. */
export type CompletionGateUnsupportedReason = "invalid_input" | "not_configured";

/** The closed reason set for an internal gate failure. */
export type CompletionGateFailedReason = "internal_error";

export type CompletionGateResultDecision =
  | "allow"
  | "block"
  | "unknown"
  | "unsupported"
  | "failed";

export type CompletionGateResultReasonCode =
  | CompletionGateAllowReason
  | CompletionGateBlockReason
  | CompletionGateUnknownReason
  | CompletionGateUnsupportedReason
  | CompletionGateFailedReason;

/** `unknown` is a gate decision, not a proof verdict. */
export type CompletionGateProofVerdict = VerdictStatus | "not_reported";

export type CompletionGateTerminalFailure = {
  decision: "unsupported" | "failed";
  reasonCode: CompletionGateUnsupportedReason | CompletionGateFailedReason;
  reason: string;
};

export type CompletionGateResultInput = {
  decision: CompletionGateDecision | CompletionGateTerminalFailure;
  verdictStatus: VerdictStatus | null;
  runId?: string;
  evidenceIdentity?: readonly string[];
  stopRepair?: CompletionGateRepair;
};

export type CompletionGateResultOutput = {
  contract: CompletionGateContract;
  decision: CompletionGateResultDecision;
  reasonCode: CompletionGateResultReasonCode;
  reason: string;
  runId?: string;
  evidenceIdentity: string[];
  proofVerdict: CompletionGateProofVerdict;
  stopRepair?: CompletionGateRepair;
};

const ALLOW_REASON_TEXT: Readonly<Record<CompletionGateAllowReason, string>> = {
  proven: "Every blocking obligation holds.",
  advisory_only: "Only advisory obligations remain open.",
  already_blocked_once: "The Stop repair loop yielded. Continuous integration judges the remaining obligations.",
  not_configured: "No completion-gate configuration was found for this workspace.",
  could_not_judge: "The completion gate could not reach a verdict."
};

const RESULT_REASON_MAX_BYTES = 4_000;

function truncateResultReason(reason: string): string {
  if (Buffer.byteLength(reason, "utf8") <= RESULT_REASON_MAX_BYTES) return reason;
  const marker = "\n… truncated; run the judge for the full reason.";
  const budget = RESULT_REASON_MAX_BYTES - Buffer.byteLength(marker, "utf8");
  const prefix = Buffer.from(reason, "utf8").subarray(0, Math.max(0, budget));
  return `${prefix.toString("utf8").replace(/�+$/, "")}${marker}`;
}

function normalizeEvidenceIdentity(identity: readonly string[] | undefined): string[] {
  const normalized = [...new Set((identity ?? []).filter((value) => value.length > 0))].sort();
  return normalized.length > 0 ? normalized : ["unspecified"];
}

/**
 * Projects the gate result into the explicit Stop envelope.
 *
 * The existing allow reason `could_not_judge` becomes the envelope's `unknown` decision. Its
 * `proofVerdict` remains `not_reported`: no new proof verdict was produced by that path.
 */
export function buildCompletionGateResultOutput(input: CompletionGateResultInput): CompletionGateResultOutput {
  const terminalFailure = input.decision.decision === "unsupported" || input.decision.decision === "failed"
    ? input.decision
    : null;
  const notConfigured = input.decision.decision === "allow" && input.decision.reasonCode === "not_configured";
  const decision: CompletionGateResultDecision = terminalFailure !== null
    ? terminalFailure.decision
    : notConfigured
    ? "unsupported"
    : input.decision.decision === "block"
    ? "block"
    : input.decision.reasonCode === "could_not_judge"
    ? "unknown"
    : "allow";
  const reasonCode: CompletionGateResultReasonCode = terminalFailure !== null
    ? terminalFailure.reasonCode
    : notConfigured
    ? "not_configured"
    : input.decision.decision === "block"
    ? "actionable_gap"
    : input.decision.reasonCode;
  const proofVerdict: CompletionGateProofVerdict = decision === "block"
    ? input.verdictStatus ?? "not_reported"
    : input.decision.decision === "allow" && input.decision.reasonCode === "proven"
    ? "proven"
    : input.decision.decision === "allow" && input.decision.reasonCode === "advisory_only"
    ? "partial"
    : "not_reported";
  const reason = terminalFailure !== null
    ? terminalFailure.reason
    : input.decision.decision === "block"
    ? input.decision.reason
    : ALLOW_REASON_TEXT[input.decision.reasonCode as CompletionGateAllowReason];

  return {
    contract: COMPLETION_GATE_CONTRACT,
    decision,
    reasonCode,
    reason: truncateResultReason(reason),
    ...(typeof input.runId === "string" && input.runId.length > 0 ? { runId: input.runId } : {}),
    evidenceIdentity: normalizeEvidenceIdentity(input.evidenceIdentity),
    proofVerdict,
    ...(decision === "block" && input.stopRepair ? { stopRepair: input.stopRepair } : {})
  };
}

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
