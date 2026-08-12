import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { VerdictStatus } from "../../contracts/base/types.js";
import type { CompletionGateDecision } from "../../contracts/hooks/completion-gate-contracts.js";

/**
 * Decides whether an agent may finish, and renders the repair path when it may not.
 *
 * This is a projection of a proof verdict, not a source of one. It reads a verdict the Proof Kernel
 * already produced and turns it into a host-facing decision; it never closes an obligation.
 */

/** Bounds the injected feedback so a gate denial cannot flood the agent's context. */
export const COMPLETION_GATE_MAX_REASON_BYTES = 4_000;

/** Bounds how many open obligations the reason enumerates before summarizing the remainder. */
export const COMPLETION_GATE_MAX_LISTED_OBLIGATIONS = 10;

/**
 * Bounds one obligation's own reason.
 *
 * A rule refuted over a large tree can legitimately name many offending paths, and as the entire
 * content of a denial that is unhelpful — the other nine obligations would be truncated away by the
 * first one's detail. Ten obligations at this ceiling plus their identity and evidence lines stay
 * inside the total, so the common case is never truncated at all.
 */
export const COMPLETION_GATE_MAX_OBLIGATION_REASON_BYTES = 200;

export type CompletionGateJudgement = {
  verdictStatus: VerdictStatus | null;
  summary: OpenObligationsSummary | null;
};

function truncateToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const marker = "\n… truncated; run the judge for the full gap list.";
  const budget = maxBytes - Buffer.byteLength(marker, "utf8");
  const buffer = Buffer.from(text, "utf8").subarray(0, Math.max(0, budget));
  // Trim a trailing partial UTF-8 sequence rather than emitting a replacement character.
  return `${buffer.toString("utf8").replace(/�+$/, "")}${marker}`;
}

function truncateReasonToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const buffer = Buffer.from(text, "utf8").subarray(0, Math.max(0, maxBytes - 1));
  return `${buffer.toString("utf8").replace(/�+$/, "")}…`;
}

/**
 * Renders the gap list an agent receives when completion is blocked.
 *
 * The rendering names the obligation, the evidence it still needs, and why it did not hold. A denial
 * that only refuses produces a stuck agent, which is worse than no gate — see
 * `checkpoint-architecture.md`.
 */
export function renderCompletionGateReason(summary: OpenObligationsSummary): string {
  const lines: string[] = [
    "NormProof completion gate: blocking obligations are still open.",
    ""
  ];

  const listed = summary.openBlockingObligations.slice(0, COMPLETION_GATE_MAX_LISTED_OBLIGATIONS);
  for (const obligation of listed) {
    lines.push(`- ${obligation.obligationId}: ${obligation.title}`);
    lines.push(`  status: ${obligation.status}`);
    if (obligation.neededEvidence.length > 0) {
      lines.push(`  needs: ${obligation.neededEvidence.join(", ")}`);
    }
    // Why it did not hold, when the judge said. For a rule that was refuted rather than undecidable
    // this is the only actionable line: the evidence is present, so there is nothing to list under
    // `needs`, and the reason is what names the cycle, the ceiling, or the offending path.
    if (obligation.reason !== "") {
      lines.push(
        `  why: ${truncateReasonToBytes(obligation.reason, COMPLETION_GATE_MAX_OBLIGATION_REASON_BYTES)}`
      );
    }
  }

  const remaining = summary.openBlockingObligations.length - listed.length;
  if (remaining > 0) {
    lines.push(`- … and ${remaining} more open blocking obligation(s).`);
  }

  if (summary.nextEvidenceNeeded.length > 0) {
    lines.push("");
    lines.push(`Evidence still needed: ${summary.nextEvidenceNeeded.join(", ")}`);
  }

  lines.push("");
  lines.push("Close these obligations, then finish. If one cannot be closed, say so and stop rather than working around the gate.");

  return truncateToBytes(lines.join("\n"), COMPLETION_GATE_MAX_REASON_BYTES);
}

/**
 * Turns a judgement into a gate decision.
 *
 * Allowing is the default for every state that is not a clean, actionable block: an unreadable
 * judgement, an unjudgeable run, or a re-entrant Stop all allow. That is not a proof decision and it
 * does not weaken one — the verdict stands either way, and continuous integration re-judges
 * independently. The gate is a fast path, not the authority.
 */
export function decideCompletionGate(input: {
  judgement: CompletionGateJudgement;
  stopHookActive: boolean;
}): CompletionGateDecision {
  // The host reports that this Stop follows a previous block. Blocking again would trap an agent
  // that cannot close the remaining gap, so the gate yields and leaves the gap to CI.
  if (input.stopHookActive) {
    return { decision: "allow", reasonCode: "already_blocked_once" };
  }

  const { verdictStatus, summary } = input.judgement;

  if (verdictStatus === null || summary === null) {
    return { decision: "allow", reasonCode: "could_not_judge" };
  }

  if (verdictStatus === "proven") {
    return { decision: "allow", reasonCode: "proven" };
  }

  // Only advisory obligations are open. An advisory obligation must not block.
  if (verdictStatus === "partial") {
    return { decision: "allow", reasonCode: "advisory_only" };
  }

  if (summary.openBlockingObligations.length === 0) {
    // The verdict blocks but names nothing actionable. Denying without a repair path would strand
    // the agent, so this reports rather than blocks.
    return { decision: "allow", reasonCode: "could_not_judge" };
  }

  return { decision: "block", reason: renderCompletionGateReason(summary) };
}
