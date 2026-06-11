import type { EvidenceAuthority, Verdict } from "./types.js";
import type { TaskManifest, TaskMode } from "./task-manifest.js";
import type {
  CompiledObligationDocument,
  VerificationCommandMatch
} from "./compiled-obligations.js";

export type LedgerStatus = "open" | "satisfied" | "failed" | "not_proven" | "waived";

export type ProofGapKind =
  | "missing_evidence"
  | "weak_evidence"
  | "stale_evidence"
  | "irrelevant_evidence"
  | "contradictory_evidence"
  | "untrusted_source"
  | "verification_failed"
  | "declared_command_not_executed"
  | "captured_command_mismatch"
  | "missing_verification_command"
  | "missing_verification_output"
  | "missing_verification_exit_code"
  | "artifact_unbound"
  | "human_authority_required";

export type LedgerEvidenceBinding = {
  obligationId: string;
  evidenceId: string;
  requiredAuthority: EvidenceAuthority;
  providedAuthority: EvidenceAuthority;
};

export type ProofGap = {
  obligationId: string;
  kind: ProofGapKind;
  reason: string;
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
  version: "0.6" | "0.7";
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
  obligations: LedgerObligation[];
  evidenceBindings: LedgerEvidenceBinding[];
  proofGaps: ProofGap[];
  summary: {
    statusCounts: Record<LedgerStatus, number>;
    openCount: number;
    failedCount: number;
    proofGapCount: number;
  };
  derivation: {
    verdictStatus: Verdict["status"];
    ledgerStatus: LedgerStatus;
    blockingProblemCount: number;
    summary: string;
  };
};

export type BuildProofLedgerOptions = {
  generatedAt?: string;
  taskManifest?: TaskManifest;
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

export function buildProofLedger(
  verdict: Verdict,
  options: BuildProofLedgerOptions = {}
): ProofObligationLedger {
  const evidenceById = new Map(verdict.evidence.map((evidence) => [evidence.id, evidence]));
  const evidenceBindings: LedgerEvidenceBinding[] = [];
  const proofGaps: ProofGap[] = [];
  const compiledProofGaps = compiledProofGapsByObligation(options.compiledObligations);

  const obligations = verdict.obligations.map((obligation): LedgerObligation => {
    const requiredAuthority = requiredAuthorityFor(obligation.id);
    const boundEvidence = obligation.evidenceIds
      .map((evidenceId) => evidenceById.get(evidenceId))
      .filter((evidence) => evidence !== undefined);
    const providedAuthorities = uniqueAuthorities(boundEvidence.map((evidence) => evidence.authority));

    for (const evidence of boundEvidence) {
      evidenceBindings.push({
        obligationId: obligation.id,
        evidenceId: evidence.id,
        requiredAuthority,
        providedAuthority: evidence.authority
      });
    }

    for (const evidenceId of obligation.evidenceIds) {
      if (!evidenceById.has(evidenceId)) {
        proofGaps.push({
          obligationId: obligation.id,
          kind: "artifact_unbound",
          reason: `Evidence ${evidenceId} is referenced but not present in the verdict evidence list.`
        });
      }
    }

    const specificProofGaps = compiledProofGaps.get(obligation.id);

    if (obligation.status === "missing") {
      proofGaps.push(
        ...(specificProofGaps ?? [
          {
            obligationId: obligation.id,
            kind: "missing_evidence" as const,
            reason: obligation.reason
          }
        ])
      );
    }

    if (obligation.status === "failed") {
      proofGaps.push(...(specificProofGaps ?? [gapForFailedObligation(obligation.id, obligation.reason)]));
    }

    if (hasWeakEvidence(requiredAuthority, providedAuthorities)) {
      proofGaps.push({
        obligationId: obligation.id,
        kind: "weak_evidence",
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

  const blockingProblemCount = obligations.filter(
    (obligation) => obligation.blocking && obligation.status !== "satisfied"
  ).length;

  return {
    version: options.compiledObligations ? "0.7" : "0.6",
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
      verdictStatus: verdict.status,
      ledgerStatus: ledgerStatusForVerdict(verdict.status),
      blockingProblemCount,
      summary:
        blockingProblemCount === 0
          ? "All blocking obligations are satisfied in the ledger."
          : `${blockingProblemCount} blocking obligation(s) remain open or failed in the ledger.`
    }
  };
}
