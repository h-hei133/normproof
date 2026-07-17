import {
  CONTEXT_BUNDLE_CONTRACT,
  CONTEXT_BUNDLE_TEXT_LIMITS,
  sanitizeContextBundleText,
  validateContextBundleOutput,
  type ContextBundleMode,
  type ContextBundleClaimCard,
  type ContextBundleCostTelemetrySummary,
  type ContextBundleEvidenceCard,
  type ContextBundleNextActionRequest,
  type ContextBundleObligationCard,
  type ContextBundleOmittedContextNote,
  type ContextBundleOutput,
  type ContextBundleProofGapCard
} from "../contracts/artifacts/context-bundle-contracts.js";
import type { SidecarCheckInput } from "../contracts/sidecar/sidecar-contracts.js";
import type { EvidencePointer } from "../contracts/base/types.js";
import type { EvidenceRegistryItem } from "../core/evidence-registry.js";
import type { LedgerClaimBindingRecord, LedgerEvidenceBinding, LedgerObligation } from "../core/proof-ledger.js";
import type { ProofGap } from "../core/proof-gaps.js";
import type { CompiledObligation } from "../engine/proof/compiled-obligations.js";
import type { SidecarRuntimeOutput } from "./sidecar-check-run.js";

export { validateContextBundleOutput } from "../contracts/artifacts/context-bundle-contracts.js";

export type BuildContextBundleInputs = {
  sidecar: SidecarRuntimeOutput;
  sidecarInput: SidecarCheckInput;
  bundleMode?: ContextBundleMode;
};

function shortText(value: string | undefined, fallback: string, maxLength: number = 180): string {
  return sanitizeContextBundleText(value, fallback, maxLength);
}

function pointerMetadataBytes(pointer: EvidencePointer): number {
  const metadata = {
    id: pointer.id,
    path: pointer.path,
    present: pointer.present,
    byteSize: pointer.byteSize,
    contentLoaded: pointer.contentLoaded,
    ...(pointer.hash !== undefined ? { hash: pointer.hash } : {}),
    ...(pointer.modifiedTime !== undefined ? { modifiedTime: pointer.modifiedTime } : {}),
    ...(pointer.error !== undefined ? { error: pointer.error } : {})
  };
  return Buffer.byteLength(JSON.stringify(metadata), "utf8");
}

function requiredEvidenceFor(
  obligation: LedgerObligation,
  compiledById: Map<string, CompiledObligation>,
  bindingsByObligation: Map<string, LedgerEvidenceBinding[]>
): string[] {
  const compiled = compiledById.get(obligation.id);
  if (compiled) return compiled.requiredEvidence;
  return [...new Set((bindingsByObligation.get(obligation.id) ?? []).map((binding) => binding.requiredEvidenceKind))];
}

function obligationCard(
  obligation: LedgerObligation,
  compiledById: Map<string, CompiledObligation>,
  bindingsByObligation: Map<string, LedgerEvidenceBinding[]>
): ContextBundleObligationCard {
  const compiled = compiledById.get(obligation.id);
  return {
    obligationId: obligation.id,
    status: obligation.status,
    severity: obligation.blocking ? "blocking" : "diagnostic",
    ...(compiled?.closureId ? { closureId: compiled.closureId } : {}),
    requiredEvidence: requiredEvidenceFor(obligation, compiledById, bindingsByObligation),
    ...(obligation.reason ? { reason: shortText(obligation.reason, "No reason recorded.") } : {})
  };
}

function requiredEvidenceFromGap(gap: ProofGap): string | undefined {
  return gap.requiredEvidenceId ?? gap.requiredEvidenceIds?.[0] ?? gap.requiredEvidenceKind ?? gap.evidenceId;
}

function gapNextEvidenceText(gap: ProofGap): string {
  const required = requiredEvidenceFromGap(gap);
  if (gap.kind === "verification_failed") {
    return "Fix the failing verification condition and provide passing verification evidence.";
  }
  if (required) {
    return `Provide ${required} evidence.`;
  }
  return shortText(gap.reason, "Provide the missing deterministic evidence.");
}

function gapCard(gap: ProofGap, terminalBlockingIds: Set<string>): ContextBundleProofGapCard {
  const terminalBlocking = terminalBlockingIds.has(gap.obligationId);
  return {
    ...(gap.obligationId ? { obligationId: gap.obligationId } : {}),
    ...(gap.claimId ? { claimId: gap.claimId } : {}),
    kind: gap.kind,
    severityClass: terminalBlocking ? "terminal-blocking" : "diagnostic",
    terminalBlocking,
    ...(requiredEvidenceFromGap(gap) ? { requiredEvidence: requiredEvidenceFromGap(gap) } : {}),
    nextEvidenceText: gapNextEvidenceText(gap)
  };
}

function claimCards(
  bindings: LedgerClaimBindingRecord[] | undefined,
  terminalBlockingIds: Set<string>
): ContextBundleClaimCard[] {
  return (bindings ?? []).map((binding) => ({
    claimId: binding.claimId,
    claimType: binding.claimType,
    domain: binding.domain,
    supportStatus: binding.supportStatus,
    requiredEvidence: binding.requiredEvidenceIds,
    missingEvidence: binding.missingEvidenceIds,
    linkedObligationIds: binding.linkedObligationIds,
    terminalBlocking: binding.linkedObligationIds.some((obligationId) => terminalBlockingIds.has(obligationId))
  }));
}

function gapCards(gap: ProofGap, terminalBlockingIds: Set<string>): ContextBundleProofGapCard[] {
  if (gap.requiredEvidenceId === undefined && gap.requiredEvidenceIds !== undefined && gap.requiredEvidenceIds.length > 1) {
    return gap.requiredEvidenceIds.map((requiredEvidenceId) =>
      gapCard({ ...gap, requiredEvidenceId, requiredEvidenceIds: undefined }, terminalBlockingIds)
    );
  }

  return [gapCard(gap, terminalBlockingIds)];
}

function registryById(items: EvidenceRegistryItem[]): Map<string, EvidenceRegistryItem> {
  const map = new Map<string, EvidenceRegistryItem>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return map;
}

function bindingSupportMap(bindings: LedgerEvidenceBinding[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const binding of bindings) {
    if (!binding.evidenceId) continue;
    const current = map.get(binding.evidenceId) ?? [];
    current.push(binding.obligationId);
    map.set(binding.evidenceId, [...new Set(current)]);
  }
  return map;
}

function evidenceCards(sidecar: SidecarRuntimeOutput, sidecarInput: SidecarCheckInput): ContextBundleEvidenceCard[] {
  const registry = registryById(sidecar.ledger.evidenceRegistry.items);
  const supports = bindingSupportMap(sidecar.ledger.evidenceBindings);
  const pointerEntries = Object.entries(sidecarInput.evidences);
  const ids = new Set<string>([
    ...sidecar.ledger.evidenceRegistry.items.map((item) => item.id),
    ...pointerEntries.map(([id, pointer]) => pointer.id || id)
  ]);

  return [...ids].sort().map((id) => {
    const pointerEntry = pointerEntries.find(([key, pointer]) => key === id || pointer.id === id);
    const pointer = pointerEntry?.[1];
    const registryItem = registry.get(id);
    const path = pointer?.path ?? registryItem?.path ?? `evidence/${id}.txt`;
    const present = pointer?.present ?? registryItem?.present ?? false;

    return {
      evidenceId: id,
      path,
      present,
      declaredContentBytes: pointer?.byteSize ?? 0,
      pointerMetadataBytes: pointer ? pointerMetadataBytes(pointer) : 0,
      ...(registryItem?.authority ? { authority: registryItem.authority } : {}),
      ...(pointer?.hash ? { hash: pointer.hash } : {}),
      ...(pointer?.error ?? registryItem?.error ? { error: pointer?.error ?? registryItem?.error } : {}),
      ...(registryItem?.summary ? { summary: shortText(registryItem.summary, "Evidence pointer metadata.") } : {}),
      closesOrSupportsIds: supports.get(id) ?? []
    };
  });
}

function evidenceCardsForMode(inputs: {
  bundleMode: ContextBundleMode;
  allEvidenceCards: ContextBundleEvidenceCard[];
  terminalCards: ContextBundleProofGapCard[];
  openObligationCards: ContextBundleObligationCard[];
  failedObligationCards: ContextBundleObligationCard[];
  nextAction: ContextBundleNextActionRequest;
  claimCards: ContextBundleClaimCard[];
  terminalBlockingIds: Set<string>;
}): ContextBundleEvidenceCard[] {
  if (inputs.bundleMode === "full-cards") {
    return inputs.allEvidenceCards;
  }

  const relatedEvidenceIds = new Set<string>([
    ...inputs.terminalCards.map((card) => card.requiredEvidence).filter((entry): entry is string => !!entry),
    ...inputs.nextAction.requestedEvidence,
    ...inputs.claimCards.flatMap((card) => [...card.requiredEvidence, ...card.missingEvidence]),
    ...inputs.openObligationCards.flatMap((card) => card.requiredEvidence),
    ...inputs.failedObligationCards.flatMap((card) => card.requiredEvidence)
  ]);

  return inputs.allEvidenceCards.filter(
    (card) =>
      relatedEvidenceIds.has(card.evidenceId) ||
      card.closesOrSupportsIds.some((obligationId) => inputs.terminalBlockingIds.has(obligationId))
  );
}

function costTelemetrySummary(sidecar: SidecarRuntimeOutput): ContextBundleCostTelemetrySummary {
  const telemetry = sidecar.contextCostTelemetry;
  return {
    taskTextBytes: telemetry.taskTextBytes,
    evidencePointerCount: telemetry.evidencePointerCount,
    evidencePointerMetadataBytes: telemetry.evidencePointerMetadataBytes,
    declaredEvidenceContentBytes: telemetry.declaredEvidenceContentBytes,
    fullContextEstimatedBytes: telemetry.fullContextEstimatedBytes,
    minimalContextEstimatedBytes: telemetry.minimalContextEstimatedBytes,
    omittedEstimatedBytes: telemetry.omittedEstimatedBytes,
    proofGapCount: telemetry.proofGapCount
  };
}

function requestedEvidenceFromCards(cards: ContextBundleProofGapCard[], fallback: string[]): string[] {
  const fromCards = cards.map((card) => card.requiredEvidence).filter((entry): entry is string => !!entry);
  return [...new Set([...fromCards, ...fallback])].filter((entry) => entry !== "final_answer");
}

function requestedClaimIdsFromCards(
  proofGapCards: ContextBundleProofGapCard[],
  claimCards: ContextBundleClaimCard[]
): string[] {
  return [...new Set([
    ...proofGapCards.map((card) => card.claimId).filter((entry): entry is string => !!entry),
    ...claimCards.filter((card) => card.terminalBlocking).map((card) => card.claimId)
  ])];
}

function nextActionRequest(
  status: string,
  terminalCards: ContextBundleProofGapCard[],
  openSummaryEvidence: string[],
  allClaimCards: ContextBundleClaimCard[]
): ContextBundleNextActionRequest {
  if (terminalCards.length === 0 && status === "proven") {
    return {
      kind: "none",
      message: "The terminal verdict is proven; no blocking proof repair is required.",
      requestedEvidence: [],
      requestedClaimIds: []
    };
  }

  const requestedEvidence = requestedEvidenceFromCards(terminalCards, openSummaryEvidence);
  const requestedClaimIds = requestedClaimIdsFromCards(terminalCards, allClaimCards);
  if (terminalCards.some((card) => card.kind === "verification_failed")) {
    return {
      kind: "rerun-verification",
      message: "Verification failed. Fix the failing condition, rerun verification, and provide passing verification evidence.",
      requestedEvidence: requestedEvidence.length > 0
        ? requestedEvidence
        : ["verification_command", "verification_exit_code", "verification_output"],
      requestedClaimIds
    };
  }

  return {
    kind: "provide-evidence",
    message: requestedEvidence.length > 0
      ? `Provide deterministic evidence for: ${requestedEvidence.join(", ")}.`
      : "Provide the missing deterministic evidence required by the open blocking obligations.",
    requestedEvidence,
    requestedClaimIds
  };
}

function omittedContextNotes(sidecar: SidecarRuntimeOutput, sidecarInput: SidecarCheckInput): ContextBundleOmittedContextNote[] {
  const evidencePath = (id: string): string | undefined => sidecarInput.evidences[id]?.path;
  return [
    {
      group: "full-ledger",
      reason: "The bundle includes compact ledger cards instead of the full ledger artifact.",
      sourceArtifactPath: sidecar.artifactPaths.ledger
    },
    {
      group: "full-report",
      reason: "The report is a human projection and is omitted from the action bundle.",
      sourceArtifactPath: sidecar.artifactPaths.report
    },
    {
      group: "full-trace",
      reason: "Trace diagnostics are omitted by default to keep the bundle compact.",
      sourceArtifactPath: sidecar.artifactPaths.runTrace
    },
    {
      group: "full-diff",
      reason: "Diff content is omitted; evidence cards keep only pointer metadata.",
      sourceArtifactPath: evidencePath("git_diff") ?? evidencePath("git_diff_after")
    },
    {
      group: "full-verification-output",
      reason: "Verification output content is omitted; rerun status is represented through proof gaps and evidence cards.",
      sourceArtifactPath: evidencePath("verification_output")
    },
    {
      group: "full-norm-profile",
      reason: "The full norm profile is omitted; obligation cards keep compact rule metadata.",
      sourceArtifactPath: sidecar.ledger.normProfile?.id
        ? `norm-packs/${
            sidecarInput.taskManifest?.normProfile ?? sidecar.ledger.normProfile.id
          }/profile.json`
        : undefined
    },
    {
      group: "full-host-final-answer",
      reason: "Host final answer content is not proof and is omitted from the action bundle.",
      sourceArtifactPath: evidencePath("host_final_answer") ?? evidencePath("final_answer")
    }
  ];
}

export function buildContextBundleFromSidecarResult(inputs: BuildContextBundleInputs): ContextBundleOutput {
  const { sidecar, sidecarInput } = inputs;
  const bundleMode = inputs.bundleMode ?? "blocking-only";
  const compiledById = new Map<string, CompiledObligation>(
    (sidecar.ledger.compiledObligations?.obligations ?? []).map((obligation) => [obligation.id, obligation])
  );
  const bindingsByObligation = new Map<string, LedgerEvidenceBinding[]>();
  for (const binding of sidecar.ledger.evidenceBindings) {
    const current = bindingsByObligation.get(binding.obligationId) ?? [];
    current.push(binding);
    bindingsByObligation.set(binding.obligationId, current);
  }

  const openBlockingObligations = sidecar.ledger.obligations.filter(
    (obligation) => obligation.blocking && obligation.status !== "satisfied" && obligation.status !== "failed"
  );
  const failedBlockingObligations = sidecar.ledger.obligations.filter(
    (obligation) => obligation.blocking && obligation.status === "failed"
  );
  const terminalBlockingIds = new Set(
    [...openBlockingObligations, ...failedBlockingObligations].map((obligation) => obligation.id)
  );
  const allProofGapCards = sidecar.ledger.proofGaps.flatMap((gap) => gapCards(gap, terminalBlockingIds));
  const terminalCards = allProofGapCards.filter((card) => card.terminalBlocking);
  const diagnosticCards = allProofGapCards.filter((card) => !card.terminalBlocking);
  const proofGapCards = bundleMode === "full-cards" ? allProofGapCards : terminalCards;
  const allClaimCards = claimCards(sidecar.ledger.claimBindings, terminalBlockingIds);
  const compactClaimCards = bundleMode === "full-cards"
    ? allClaimCards
    : allClaimCards.filter((card) => card.terminalBlocking);
  const openObligationCards = openBlockingObligations.map((obligation) =>
    obligationCard(obligation, compiledById, bindingsByObligation)
  );
  const failedObligationCards = failedBlockingObligations.map((obligation) =>
    obligationCard(obligation, compiledById, bindingsByObligation)
  );
  const nextAction = nextActionRequest(
    sidecar.verdict.status,
    terminalCards,
    sidecar.openObligationsSummary.nextEvidenceNeeded,
    allClaimCards
  );
  const allEvidenceCards = evidenceCards(sidecar, sidecarInput);
  const compactEvidenceCards = evidenceCardsForMode({
    bundleMode,
    allEvidenceCards,
    terminalCards,
    openObligationCards,
    failedObligationCards,
    claimCards: compactClaimCards,
    nextAction,
    terminalBlockingIds
  });

  const bundle: ContextBundleOutput = {
    contract: CONTEXT_BUNDLE_CONTRACT,
    runId: sidecar.verdict.runId,
    taskSummary: shortText(sidecarInput.taskText, "No task text recorded.", CONTEXT_BUNDLE_TEXT_LIMITS.taskSummary),
    terminalVerdictStatus: sidecar.verdict.status,
    ...(sidecar.ledger.normProfile?.id ? { normProfileId: sidecar.ledger.normProfile.id } : {}),
    ...(sidecar.ledger.manifest?.mode ? { mode: sidecar.ledger.manifest.mode } : {}),
    bundleMode,
    terminalBlockingGapCount: terminalCards.length,
    diagnosticGapCount: diagnosticCards.length,
    openObligationCards,
    failedObligationCards,
    claimCards: compactClaimCards,
    proofGapCards,
    evidenceCards: compactEvidenceCards,
    nextActionRequest: nextAction,
    omittedContextNotes: omittedContextNotes(sidecar, sidecarInput),
    costTelemetrySummary: costTelemetrySummary(sidecar),
    sourceArtifactPaths: sidecar.artifactPaths
  };

  return validateContextBundleOutput(bundle);
}
