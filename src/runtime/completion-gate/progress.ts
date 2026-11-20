import { createHash } from "node:crypto";
import type { Verdict } from "../../contracts/base/types.js";
import {
  COMPLETION_GATE_MAX_BLOCKS, COMPLETION_GATE_REPAIR_VERSION, type CompletionGateRepair
} from "../../contracts/hooks/completion-gate-contracts.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import { canonicalJsonText } from "../../utils/canonical-json.js";

export { COMPLETION_GATE_MAX_BLOCKS };
export const COMPLETION_GATE_MAX_GAPS = 1_024;

export type CompletionProgress = { scope: string; gaps: readonly string[] };

function digest(value: unknown): string {
  return createHash("sha256").update(canonicalJsonText(value)).digest("hex");
}

export function describeCompletionRepair(generation: string, round: number, progress: CompletionProgress): CompletionGateRepair {
  return {
    version: COMPLETION_GATE_REPAIR_VERSION,
    chainId: digest(generation),
    round,
    maxRounds: COMPLETION_GATE_MAX_BLOCKS,
    progressDigest: digest([progress.scope, progress.gaps])
  };
}

/** The complete blocking set, including member identities when the kernel has them. */
export function completionProgress(
  verdict: Verdict,
  ledger: ProofObligationLedger,
  inputHash: string
): CompletionProgress | undefined {
  const envelope = ledger.evidenceEnvelope;
  const compiled = ledger.compiledObligations;
  if (!envelope || !compiled || verdict.runId !== ledger.runId || envelope.verdictStatus !== verdict.status) return undefined;
  const open = new Map(verdict.obligations.filter(item => item.blocking && item.status !== "satisfied")
    .map(item => [item.id, item.status]));
  if (open.size > COMPLETION_GATE_MAX_GAPS) return undefined;
  const gaps = new Set([...open].map(([id, status]) => digest(["obligation", id, status])));
  const generic = new Map<string, Set<string>>();
  const structured = new Set<string>();
  for (const gap of ledger.proofGaps) {
    if (!open.has(gap.obligationId)) continue;
    if (gap.claimId === undefined && gap.evidenceId === undefined && gap.requiredEvidenceId === undefined &&
      gap.requiredEvidenceIds === undefined && gap.requiredEvidenceKind === undefined && gap.declaredCommand === undefined) {
      const known = generic.get(gap.obligationId);
      if (known) known.add(gap.kind);
      else generic.set(gap.obligationId, new Set([gap.kind]));
      continue;
    }
    structured.add(gap.obligationId);
    gaps.add(digest(["gap", gap.obligationId, gap.kind, gap.claimId ?? null, gap.evidenceId ?? null,
      gap.requiredEvidenceId ?? null, [...(gap.requiredEvidenceIds ?? [])].sort(),
      gap.requiredEvidenceKind ?? null, gap.declaredCommand ?? null]));
    if (gaps.size > COMPLETION_GATE_MAX_GAPS) return undefined;
  }
  for (const [id, kinds] of generic) {
    // An aggregate contradiction can appear or disappear with per-member evidence.
    if (!structured.has(id)) for (const kind of kinds) gaps.add(digest(["gap", id, kind]));
  }
  if (gaps.size > COMPLETION_GATE_MAX_GAPS) return undefined;
  return {
    scope: digest([verdict.runId, inputHash, envelope.workspace, envelope.manifestHash, envelope.profile.hash]),
    gaps: [...gaps].sort()
  };
}

export function hasCompletionProgress(before: CompletionProgress, after: CompletionProgress): boolean {
  if (before.scope !== after.scope || after.gaps.length >= before.gaps.length) return false;
  const previous = new Set(before.gaps);
  return after.gaps.every(gap => previous.has(gap));
}
