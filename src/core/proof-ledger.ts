import type { EvidenceEnvelope } from "../contracts/sidecar/evidence-envelope.js";
import {
  bindEvidenceToCompiledObligations,
  type EvidenceBindingRecord
} from "./evidence-binding.js";
import {
  createArtifactContractMetadata,
  type ArtifactContractMetadata
} from "../contracts/artifacts/artifact-contracts.js";
import {
  buildEvidenceRegistry,
  type EvidenceRegistry
} from "./evidence-registry.js";
import type { ClaimBindingRecord } from "./claim-binding.js";
import type { ProofGap, ProofGapKind } from "./proof-gaps.js";
import type { RunInputs, EvidenceAuthority, Verdict, EvidenceContentReader, EvidencePointer } from "../contracts/base/types.js";
import type { TaskMode } from "../contracts/base/contract-dto.js";
import type {
  ProofInputCompiledObligationDocument,
  ProofInputVerificationCommandMatch
} from "./proof/proof-inputs.js";
import { deriveVerdict, type VerdictDerivationSummary } from "./verdict-aggregator.js";

export type LedgerStatus = "open" | "satisfied" | "failed" | "not_proven" | "waived";

export type LedgerEvidenceBinding = EvidenceBindingRecord;

export type LedgerClaimBindingRecord = ClaimBindingRecord & {
  linkedObligationIds: string[];
};

export type LedgerObligation = {
  id: string;
  title: string;
  status: LedgerStatus;
  blocking: boolean;
  requiredAuthority: EvidenceAuthority;
  providedAuthorities: EvidenceAuthority[];
  evidenceIds: string[];
  reason: string;
};

export type ProofObligationLedger = {
  version: "0.8" | "0.9";
  evidenceEnvelope?: EvidenceEnvelope;
  runId: string;
  generatedAt: string;
  manifest?: {
    taskId: string;
    mode: TaskMode;
    allowsMutation: boolean;
  };
  normProfile?: {
    id: string;
    version: string;
  };
  verificationCommandMatch?: ProofInputVerificationCommandMatch;
  compiledObligations?: ProofInputCompiledObligationDocument;
  obligationSourceSummary?: Record<string, number>;
  schemaContracts: ArtifactContractMetadata;
  evidenceRegistry: EvidenceRegistry;
  obligations: LedgerObligation[];
  evidenceBindings: LedgerEvidenceBinding[];
  claimBindings?: LedgerClaimBindingRecord[];
  proofGaps: ProofGap[];
  summary: {
    statusCounts: Record<LedgerStatus, number>;
    openCount: number;
    failedCount: number;
    proofGapCount: number;
    /**
     * Per-obligation firing counts: 1 when the obligation applied and did not hold, 0 when it
     * applied and held. An obligation that did not apply to this task is absent rather than 0.
     *
     * Decision D5 in `docs/product-direction/decisions.md` makes this mandatory instrumentation
     * rather than telemetry. Its three-arm experiment cannot distinguish "the gate works and the
     * norms are wrong" — a cheap content failure — from "the thesis is wrong" without knowing how
     * often obligations fired, and the two responses to those readings are opposite. The absent
     * case matters for the same reason: a norm that never applied is not a norm that never caught
     * anything, and summing them would hide an inapplicable rule set behind a clean result.
     *
     * Counts are per run and sum across runs.
     */
    obligationFirings: Record<string, number>;
  };
  derivation: VerdictDerivationSummary & {
    ledgerStatus: LedgerStatus;
    inputVerdictStatus: Verdict["status"];
  };
};

export type BuildProofLedgerOptions = {
  evidenceEnvelope?: EvidenceEnvelope;
  generatedAt?: string;
  taskManifest?: {
    taskId: string;
    mode: TaskMode;
    allowsMutation: boolean;
  };
  inputs?: RunInputs;
  compiledObligations?: ProofInputCompiledObligationDocument;
  runMetadata?: unknown;
};

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4
};

function ledgerStatusFor(obligationStatus: "satisfied" | "missing" | "failed"): LedgerStatus {
  if (obligationStatus === "satisfied") return "satisfied";
  if (obligationStatus === "failed") return "failed";
  return "open";
}

function ledgerStatusForVerdict(status: Verdict["status"]): LedgerStatus {
  if (status === "proven") return "satisfied";
  if (status === "failed") return "failed";
  if (status === "not_proven") return "not_proven";
  return "open";
}

function legacyRequiredAuthorityFor(obligationId: string): EvidenceAuthority {
  return obligationId === "final_answer_exists" ? "A4" : "A0";
}

function legacyRequiredAuthorityForEvidence(obligationId: string, evidenceId: string): EvidenceAuthority {
  return evidenceId === "final_answer" ? "A4" : legacyRequiredAuthorityFor(obligationId);
}

function uniqueAuthorities(authorities: EvidenceAuthority[]): EvidenceAuthority[] {
  return [...new Set(authorities)].sort((left, right) => AUTHORITY_RANK[left] - AUTHORITY_RANK[right]);
}

function hasWeakEvidence(requiredAuthority: EvidenceAuthority, providedAuthorities: EvidenceAuthority[]): boolean {
  if (providedAuthorities.length === 0) return false;

  return providedAuthorities.every((authority) => AUTHORITY_RANK[authority] > AUTHORITY_RANK[requiredAuthority]);
}

function gapForFailedObligation(obligationId: string, reason: string): ProofGap {
  return {
    obligationId,
    kind: obligationId === "verification_passed" ? "verification_failed" : "contradictory_evidence",
    reason
  };
}

function ledgerObligationIdFor(compiledObligationId: string): string {
  return compiledObligationId === "verification_passed_if_required"
    ? "verification_passed"
    : compiledObligationId;
}

function compiledProofGapsByObligation(
  compiledObligations: ProofInputCompiledObligationDocument | undefined
): Map<string, ProofGap[]> {
  const gaps = new Map<string, ProofGap[]>();

  for (const obligation of compiledObligations?.obligations ?? []) {
    const compiledGaps = obligation.proofGaps ?? (obligation.proofGap ? [obligation.proofGap] : []);
    if (compiledGaps.length === 0) continue;

    const obligationId = ledgerObligationIdFor(obligation.id);
    const existing = gaps.get(obligationId) ?? [];
    for (const proofGap of compiledGaps) {
      const requiredEvidenceIds = proofGap.requiredEvidenceIds ??
        (proofGap.requiredEvidenceId ? [proofGap.requiredEvidenceId] : []);
      const proofGaps = requiredEvidenceIds.length > 0
        ? requiredEvidenceIds.map((requiredEvidenceId) => ({
            obligationId,
            kind: proofGap.kind,
            reason: proofGap.reason,
            ...(proofGap.claimId ? { claimId: proofGap.claimId } : {}),
            requiredEvidenceId,
            ...(proofGap.capturedEvidenceId ? { evidenceId: proofGap.capturedEvidenceId } : {})
          }))
        : [{
            obligationId,
            kind: proofGap.kind,
            reason: proofGap.reason,
            ...(proofGap.claimId ? { claimId: proofGap.claimId } : {}),
            ...(proofGap.capturedEvidenceId ? { evidenceId: proofGap.capturedEvidenceId } : {})
          }];
      existing.push(...proofGaps);
    }
    gaps.set(obligationId, existing);
  }

  return gaps;
}

function compiledClaimBindings(
  compiledObligations: ProofInputCompiledObligationDocument | undefined
): LedgerClaimBindingRecord[] {
  const records: LedgerClaimBindingRecord[] = [];

  for (const obligation of compiledObligations?.obligations ?? []) {
    const linkedObligationId = ledgerObligationIdFor(obligation.id);
    for (const binding of obligation.claimBindings ?? []) {
      records.push({
        ...binding,
        linkedObligationIds: [linkedObligationId]
      });
    }
  }

  return records;
}

function addProofGapOnce(proofGaps: ProofGap[], proofGap: ProofGap): void {
  if (
    proofGaps.some(
      (candidate) =>
        candidate.obligationId === proofGap.obligationId &&
        candidate.kind === proofGap.kind &&
        candidate.reason === proofGap.reason &&
        candidate.evidenceId === proofGap.evidenceId &&
        candidate.claimId === proofGap.claimId &&
        candidate.requiredEvidenceId === proofGap.requiredEvidenceId &&
        JSON.stringify(candidate.requiredEvidenceIds) === JSON.stringify(proofGap.requiredEvidenceIds) &&
        candidate.requiredEvidenceKind === proofGap.requiredEvidenceKind &&
        candidate.declaredCommand === proofGap.declaredCommand
    )
  ) {
    return;
  }

  proofGaps.push(proofGap);
}

function translateProofGapToLedgerId(proofGap: ProofGap): ProofGap {
  return {
    ...proofGap,
    obligationId: ledgerObligationIdFor(proofGap.obligationId)
  };
}

function translateBindingToLedgerId(binding: LedgerEvidenceBinding): LedgerEvidenceBinding {
  return {
    ...binding,
    obligationId: ledgerObligationIdFor(binding.obligationId)
  };
}

function fallbackInputsFromVerdict(verdict: Verdict): RunInputs {
  const evidences: Record<string, EvidencePointer> = {};

  for (const ev of verdict.evidence) {
    evidences[ev.id] = {
      id: ev.id,
      path: ev.path,
      present: true,
      byteSize: 100,
      contentLoaded: false
    };
  }

  const hasTask = verdict.evidence.some((e) => e.id === "task");

  return {
    runId: verdict.runId,
    taskText: hasTask ? "captured" : "",
    evidences
  };
}

function legacyEvidenceBindings(
  verdict: Verdict,
  evidenceById: Map<string, Verdict["evidence"][number]>,
  proofGaps: ProofGap[]
): LedgerEvidenceBinding[] {
  const bindings: LedgerEvidenceBinding[] = [];

  for (const obligation of verdict.obligations) {
    for (const evidenceId of obligation.evidenceIds) {
      const evidence = evidenceById.get(evidenceId);
      const requiredAuthority = legacyRequiredAuthorityForEvidence(obligation.id, evidenceId);

      if (!evidence) {
        addProofGapOnce(proofGaps, {
          obligationId: obligation.id,
          kind: "artifact_unbound",
          reason: `Evidence ${evidenceId} is referenced but not present in the verdict evidence list.`,
          evidenceId
        });
        continue;
      }

      const trusted = AUTHORITY_RANK[evidence.authority] <= AUTHORITY_RANK[requiredAuthority];
      const reason = trusted
        ? `Bound ${evidence.kind} to ${evidence.id}.`
        : `Required ${requiredAuthority} evidence but received ${evidence.authority}.`;
      const proofGap = trusted
        ? undefined
        : {
            obligationId: obligation.id,
            kind: "untrusted_evidence" as ProofGapKind,
            reason,
            evidenceId: evidence.id,
            requiredEvidenceKind: evidence.kind
          };

      if (proofGap) addProofGapOnce(proofGaps, proofGap);

      bindings.push({
        obligationId: obligation.id,
        requiredEvidenceKind: evidence.kind,
        evidenceId: evidence.id,
        bindingStatus: trusted ? "bound" : "untrusted",
        authority: evidence.authority,
        requiredAuthority,
        ...(proofGap ? { proofGap } : {}),
        reason
      });
    }
  }

  return bindings;
}

export async function buildProofLedger(
  verdict: Verdict,
  reader: EvidenceContentReader,
  options: BuildProofLedgerOptions = {}
): Promise<ProofObligationLedger> {
  const evidenceById = new Map(verdict.evidence.map((evidence) => [evidence.id, evidence]));
  const evidenceRegistry = await buildEvidenceRegistry(options.inputs ?? fallbackInputsFromVerdict(verdict), {
    compiledObligations: options.compiledObligations,
    runMetadata: options.runMetadata
  });
  const verificationRunsPresent = evidenceRegistry.items.some(
    (item) => item.id === "verification_runs" && item.present
  );
  const proofGaps: ProofGap[] = [];
  const compiledProofGaps = compiledProofGapsByObligation(options.compiledObligations);
  const bindingResult = options.compiledObligations
    ? bindEvidenceToCompiledObligations(options.compiledObligations.obligations, evidenceRegistry, {
        verificationCommandMatch: options.compiledObligations.verificationCommandMatch
      })
    : undefined;
  const evidenceBindings = bindingResult
    ? bindingResult.bindings.map(translateBindingToLedgerId)
    : legacyEvidenceBindings(verdict, evidenceById, proofGaps);
  const claimBindings = compiledClaimBindings(options.compiledObligations);

  if (bindingResult) {
    for (const gap of bindingResult.proofGaps.map(translateProofGapToLedgerId)) {
      addProofGapOnce(proofGaps, gap);
    }
  }

  const obligations = verdict.obligations.map((obligation): LedgerObligation => {
    let requiredAuthority: EvidenceAuthority;
    if (options.compiledObligations) {
      const compiledOb = options.compiledObligations.obligations.find(
        (co) => co.id === obligation.id || (co.id === "verification_passed_if_required" && obligation.id === "verification_passed")
      );
      if (!compiledOb) {
        throw new Error(`Contract error: No matching compiled obligation found for verdict obligation ID: ${obligation.id}`);
      }
      requiredAuthority = compiledOb.requiredAuthority;
    } else {
      requiredAuthority = legacyRequiredAuthorityFor(obligation.id);
    }
    const providedAuthorities = uniqueAuthorities(
      evidenceBindings
        .filter((binding) => binding.obligationId === obligation.id && binding.authority !== undefined)
        .map((binding) => binding.authority as EvidenceAuthority)
    );

    const specificProofGaps = compiledProofGaps.get(obligation.id);

    if (obligation.status === "missing") {
      for (const gap of specificProofGaps ?? [
        {
          obligationId: obligation.id,
          kind: "missing_evidence" as const,
          reason: obligation.reason
        }
      ]) {
        addProofGapOnce(proofGaps, gap);
      }
    }

    if (obligation.status === "failed") {
      for (const gap of specificProofGaps ?? [gapForFailedObligation(obligation.id, obligation.reason)]) {
        addProofGapOnce(proofGaps, gap);
      }
    }

    if (hasWeakEvidence(requiredAuthority, providedAuthorities)) {
      addProofGapOnce(proofGaps, {
        obligationId: obligation.id,
        kind: "untrusted_evidence",
        reason: `Required ${requiredAuthority} evidence but received weaker authority.`
      });
    }

    return {
      id: obligation.id,
      title: obligation.title,
      status: ledgerStatusFor(obligation.status),
      blocking: obligation.blocking,
      requiredAuthority,
      providedAuthorities,
      evidenceIds: obligation.evidenceIds,
      reason: obligation.reason
    };
  });

  const statusCounts: Record<LedgerStatus, number> = {
    open: 0,
    satisfied: 0,
    failed: 0,
    not_proven: 0,
    waived: 0
  };

  const obligationFirings: Record<string, number> = {};
  for (const obligation of obligations) {
    statusCounts[obligation.status] += 1;
    // Only obligations that applied appear here, so an inapplicable rule reads as absent rather
    // than as a rule that fired zero times.
    obligationFirings[obligation.id] = obligation.status === "satisfied" ? 0 : 1;
  }

  const derivation = await deriveVerdict(verdict.obligations, proofGaps);

  return {
    version: options.evidenceEnvelope ? "0.9" : "0.8",
    ...(options.evidenceEnvelope ? { evidenceEnvelope: options.evidenceEnvelope } : {}),
    runId: verdict.runId,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    ...(options.taskManifest
      ? {
          manifest: {
            taskId: options.taskManifest.taskId,
            mode: options.taskManifest.mode,
            allowsMutation: options.taskManifest.allowsMutation
          }
        }
      : {}),
    ...(options.compiledObligations
      ? {
          normProfile: options.compiledObligations.profile,
          ...(options.compiledObligations.verificationCommandMatch
            ? { verificationCommandMatch: options.compiledObligations.verificationCommandMatch }
            : {}),
          compiledObligations: options.compiledObligations,
          obligationSourceSummary: options.compiledObligations.sourceSummary
        }
      : {}),
    schemaContracts: createArtifactContractMetadata({ verificationRunsPresent, ledgerVersion: options.evidenceEnvelope ? "0.9" : "0.8" }),
    evidenceRegistry,
    obligations,
    evidenceBindings,
    ...(claimBindings.length > 0 ? { claimBindings } : {}),
    proofGaps,
    summary: {
      statusCounts,
      openCount: statusCounts.open,
      failedCount: statusCounts.failed,
      proofGapCount: proofGaps.length,
      obligationFirings
    },
    derivation: {
      ...derivation,
      ledgerStatus: ledgerStatusForVerdict(derivation.verdictStatus),
      inputVerdictStatus: verdict.status
    }
  };
}
