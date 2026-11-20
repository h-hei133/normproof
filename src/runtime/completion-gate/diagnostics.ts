import type { Verdict } from "../../contracts/base/types.js";
import { isModuleIdentity } from "../../contracts/proof/baseline.js";
import { parseModuleGraphRecord } from "../../contracts/sidecar/module-graph.js";
import type { OpenBlockingObligationSummary, OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import type { ProofGap } from "../../core/proof-gaps.js";
import { repairActionForProofGap, structuralRepair } from "../../policy/repair-actions.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

export type CompletionDiagnostic = OpenBlockingObligationSummary & {
  action?: string;
  locations?: readonly string[];
  order?: number;
};

/** Uses the full, current proof output for priority and keeps the summary's evidence labels. */
export function completionDiagnostics(
  verdict: Verdict,
  ledger: ProofObligationLedger,
  summary: OpenObligationsSummary
): CompletionDiagnostic[] {
  const summarized = new Map(summary.openBlockingObligations.map(item => [item.obligationId, item]));
  const compiled = new Map(ledger.compiledObligations?.obligations.map(item => [item.id, item]));
  const ledgerObligations = new Map(ledger.obligations.map(item => [item.id, item]));
  const gaps = new Map<string, ProofGap[]>();
  for (const gap of ledger.proofGaps) {
    const known = gaps.get(gap.obligationId);
    if (known) known.push(gap);
    else gaps.set(gap.obligationId, [gap]);
  }
  const captures = ledger.evidenceEnvelope?.captures ?? {};
  const diagnostics: CompletionDiagnostic[] = [];
  for (const obligation of verdict.obligations) {
    if (!obligation.blocking || obligation.status === "satisfied") continue;
    const known = summarized.get(obligation.id);
    const ownGaps = gaps.get(obligation.id) ?? [];
    const declaration = compiled.get(obligation.id);
    const evidenceIds = new Set([...obligation.evidenceIds, ...(declaration?.requiredEvidence ?? [])]);
    const affected = [...evidenceIds].flatMap(id => Object.hasOwn(captures, id) ? [captures[id]] : []);
    const oversized = affected.some(capture => capture.status === "oversized") ||
      ownGaps.some(gap => gap.kind === "oversized_file");
    const unresolved = new Set<string>();
    if (declaration?.expression?.kind === "none" && affected.some(capture => capture.sourceKind === "module-graph")) {
      for (const gap of ownGaps) {
        if (gap.claimId === undefined) continue;
        const record = parseModuleGraphRecord(gap.claimId);
        if (record?.kind === "unresolved") unresolved.add(`${record.from} -> ${record.specifier}`);
      }
    }
    const structural = structuralRepair(declaration?.expression, oversized, unresolved.size > 0);
    const missing = obligation.status === "missing";
    const missingInput = missing && (affected.length === 0 || affected.some(capture => capture.status !== "present"));
    const locations = new Set(unresolved);
    for (const capture of affected) {
      if (capture.status !== "present" && isModuleIdentity(capture.path) && !/[*?]/.test(capture.path)) {
        locations.add(capture.path);
      }
    }
    for (const gap of ownGaps) {
      if (structural && unresolved.size === 0 && gap.claimId !== undefined) locations.add(gap.claimId);
    }
    const gap = ownGaps[0];
    const action = oversized || !missingInput ? structural?.action : undefined;
    const evidenceAction = gap ? repairActionForProofGap(gap, { obligation: ledgerObligations.get(obligation.id) }) : undefined;
    diagnostics.push({
      obligationId: obligation.id,
      title: obligation.title,
      status: missing ? "missing" : "failed",
      blocking: true,
      topGapTypes: known?.topGapTypes ?? ownGaps.map(item => item.kind),
      neededEvidence: known?.neededEvidence ?? (missing ? obligation.evidenceIds : []),
      repairItemIds: known?.repairItemIds ?? [],
      reason: obligation.reason,
      locations: [...locations].sort(compareUnicodeCodeUnits).slice(0, 3),
      action: action ?? (missingInput && locations.size > 0 ? "Restore the cited evidence at its declared path." : undefined) ??
        evidenceAction?.recommendedActions[0] ??
        "Inspect the cited evidence and correct the reported condition.",
      order: missingInput ? 0 : structural?.order ?? 5
    });
  }
  return diagnostics.sort((left, right) =>
    (left.order ?? 5) - (right.order ?? 5) || compareUnicodeCodeUnits(left.obligationId, right.obligationId)
  );
}
