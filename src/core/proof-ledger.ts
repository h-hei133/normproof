import {
  bindEvidenceToCompiledObligations,
  type EvidenceBindingRecord
} from "./evidence-binding.js";
import {
  createArtifactContractMetadata,
  type ArtifactContractMetadata
} from "../contracts/artifact-contracts.js";
import {
  buildEvidenceRegistry,
  type EvidenceRegistry
} from "./evidence-registry.js";
import type { ProofGap, ProofGapKind } from "./proof-gaps.js";
import type { RunInputs } from "../legacy/truth-kernel.js";
import type { EvidenceAuthority, Verdict } from "../contracts/types.js";
import type { TaskManifest, TaskMode } from "../manifest/task-manifest.js";
import type {
  CompiledObligationDocument,
  VerificationCommandMatch
} from "../engine/compiled-obligations.js";
import { deriveVerdict, type VerdictDerivationSummary } from "./verdict-aggregator.js";

export type LedgerStatus = "open" | "satisfied" | "failed" | "not_proven" | "waived";

export type LedgerEvidenceBinding = EvidenceBindingRecord;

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
  version: "0.8";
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
  verificationCommandMatch?: VerificationCommandMatch;
  compiledObligations?: CompiledObligationDocument;
  obligationSourceSummary?: Record<string, number>;
  schemaContracts: ArtifactContractMetadata;
  evidenceRegistry: EvidenceRegistry;
  obligations: LedgerObligation[];
  evidenceBindings: LedgerEvidenceBinding[];
  proofGaps: ProofGap[];
  summary: {
    statusCounts: Record<LedgerStatus, number>;
    openCount: number;
    failedCount: number;
    proofGapCount: number;
  };
  derivation: VerdictDerivationSummary & {
    ledgerStatus: LedgerStatus;
    inputVerdictStatus: Verdict["status"];
  };
};

export type BuildProofLedgerOptions = {
  generatedAt?: string;
  taskManifest?: TaskManifest;
  inputs?: RunInputs;
  compiledObligations?: CompiledObligationDocument;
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

function requiredAuthorityFor(obligationId: string): EvidenceAuthority {
  return obligationId === "final_answer_exists" ? "A4" : "A0";
}

function requiredAuthorityForEvidence(obligationId: string, evidenceId: string): EvidenceAuthority {
  return evidenceId === "final_answer" ? "A4" : requiredAuthorityFor(obligationId);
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
  compiledObligations: CompiledObligationDocument | undefined
): Map<string, ProofGap[]> {
  const gaps = new Map<string, ProofGap[]>();

  for (const obligation of compiledObligations?.obligations ?? []) {
    if (!obligation.proofGap) continue;

    const obligationId = ledgerObligationIdFor(obligation.id);
    const existing = gaps.get(obligationId) ?? [];
    existing.push({
      obligationId,
      kind: obligation.proofGap.kind,
      reason: obligation.proofGap.reason
    });
    gaps.set(obligationId, existing);
  }

  return gaps;
}

function addProofGapOnce(proofGaps: ProofGap[], proofGap: ProofGap): void {
  if (
    proofGaps.some(
      (candidate) =>
        candidate.obligationId === proofGap.obligationId &&
        candidate.kind === proofGap.kind &&
        candidate.reason === proofGap.reason &&
        candidate.evidenceId === proofGap.evidenceId &&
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
  const evidenceIds = new Set(verdict.evidence.map((evidence) => evidence.id));

  return {
    runId: verdict.runId,
    taskText: evidenceIds.has("task") ? "captured" : "",
    finalAnswer: evidenceIds.has("final_answer") ? "captured" : "",
    gitStatus: "",
    gitDiff: "",
    gitStatusBeforePorcelain: evidenceIds.has("git_status_before") ? "" : undefined,
    gitStatusAfterPorcelain: evidenceIds.has("git_status_after") ? "" : undefined,
    gitDiffBefore: evidenceIds.has("git_diff_before") ? "" : undefined,
    gitDiffAfter: evidenceIds.has("git_diff_after") ? "" : undefined,
    packageScriptsJson: evidenceIds.has("package_scripts") ? "{}" : undefined,
    changedFilesText: evidenceIds.has("changed_files") ? "captured\n" : undefined,
    verificationCommand: evidenceIds.has("verification_command") ? "captured\n" : undefined,
    verificationOutput: evidenceIds.has("verification_output") ? "captured\n" : undefined,
    verificationExitCode: evidenceIds.has("verification_exit_code") ? "0\n" : undefined,
    verificationRunsJson: evidenceIds.has("verification_runs") ? "{\"version\":\"0.8\",\"runs\":[]}\n" : undefined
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
      const requiredAuthority = requiredAuthorityForEvidence(obligation.id, evidenceId);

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
  options: BuildProofLedgerOptions = {}
): Promise<ProofObligationLedger> {
  const evidenceById = new Map(verdict.evidence.map((evidence) => [evidence.id, evidence]));
  const evidenceRegistry = await buildEvidenceRegistry(options.inputs ?? fallbackInputsFromVerdict(verdict), {
    taskManifest: options.taskManifest
  });
  const verificationRunsPresent = evidenceRegistry.items.some(
    (item) => item.id === "verification_runs" && item.present
  );
  const proofGaps: ProofGap[] = [];
  const compiledProofGaps = compiledProofGapsByObligation(options.compiledObligations);
  const bindingResult = options.compiledObligations
    ? bindEvidenceToCompiledObligations(options.compiledObligations.obligations, evidenceRegistry, {
        verificationCommandMatch: options.compiledObligations.verificationCommandMatch,
        taskManifest: options.taskManifest
      })
    : undefined;
  const evidenceBindings = bindingResult
    ? bindingResult.bindings.map(translateBindingToLedgerId)
    : legacyEvidenceBindings(verdict, evidenceById, proofGaps);

  if (bindingResult) {
    for (const gap of bindingResult.proofGaps.map(translateProofGapToLedgerId)) {
      addProofGapOnce(proofGaps, gap);
    }
  }

  const obligations = verdict.obligations.map((obligation): LedgerObligation => {
    const requiredAuthority = requiredAuthorityFor(obligation.id);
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

  for (const obligation of obligations) {
    statusCounts[obligation.status] += 1;
  }

  const derivation = await deriveVerdict(verdict.obligations, proofGaps);

  return {
    version: "0.8",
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
    schemaContracts: createArtifactContractMetadata({ verificationRunsPresent }),
    evidenceRegistry,
    obligations,
    evidenceBindings,
    proofGaps,
    summary: {
      statusCounts,
      openCount: statusCounts.open,
      failedCount: statusCounts.failed,
      proofGapCount: proofGaps.length
    },
    derivation: {
      ...derivation,
      ledgerStatus: ledgerStatusForVerdict(derivation.verdictStatus),
      inputVerdictStatus: verdict.status
    }
  };
}
