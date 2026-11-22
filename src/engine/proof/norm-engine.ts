import type {
  CompiledObligation,
  CompiledObligationDocument,
  CompiledProofGap,
  EvaluatedObligation
} from "./compiled-obligations.js";
import type { NormObligationTemplate, NormProfile } from "../../manifest/norm-profile.js";
import type { ProofGap } from "../../core/proof-gaps.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import type { EvidenceLimitObserver, Evidence, EvidenceAuthority, Obligation, ObligationStatus, Verdict, RunInputs, EvidenceContentReader } from "../../contracts/base/types.js";
import type { GraphBudgets } from "../../contracts/sidecar/graph-budget.js";
import { deriveVerdict } from "../../core/verdict-aggregator.js";
import { CLOSURE_EVALUATORS, verificationCommandMatch } from "./registry.js";
import { evaluateObligationExpression } from "./expression/evaluate.js";
import type { GraphReadCache } from "./expression/graph.js";
import { obligationApplies } from "./expression/applicability.js";
import { getEvidenceErrorGap, lookupEvidencePointer } from "../../core/evidence-helpers.js";

export type EvaluatedCompiledRun = {
  verdict: Verdict;
  compiledObligations: CompiledObligationDocument;
};

export type EvaluateCompiledRunOptions = {
  observeLimit?: EvidenceLimitObserver;
  graphBudgets?: GraphBudgets;
  /** Authority per evidence id, established by the collector, for expression evaluation. */
  authorities?: Readonly<Record<string, EvidenceAuthority>>;
};

type EvaluationOptions = EvaluateCompiledRunOptions & { graphCache: GraphReadCache };

/**
 * Whether an obligation applies to the task.
 *
 * Applicability is decided at compile time, before any evidence is collected, and the applicability
 * grammar forbids reading evidence — otherwise a run could switch a rule off by failing to produce
 * the evidence the rule asserts over. The profile parser already validated the expression through
 * `validateApplicabilityExpression`, so nothing here has to re-check the restriction.
 */
export function requiredWhenApplies(template: NormObligationTemplate, task: TaskManifest): boolean {
  return obligationApplies(template.requiredWhen, task);
}

function proofGapFor(status: ObligationStatus, reason: string): CompiledObligation["proofGap"] {
  if (status === "satisfied") return undefined;

  return {
    kind: status === "failed" ? "contradictory_evidence" : "missing_evidence",
    reason
  };
}

export function compileNormProfile(profile: NormProfile, task: TaskManifest): CompiledObligationDocument {
  const obligations = profile.obligationTemplates
    .filter((template) => requiredWhenApplies(template, task))
    .map(
      (template): CompiledObligation => ({
        id: template.id,
        templateId: template.id,
        title: template.title,
        source: "norm-profile",
        severity: template.severity,
        status: "missing",
        reason: "Compiled obligation has not been evaluated yet.",
        requiredWhen: template.requiredWhen,
        requiredEvidence: template.requiredEvidence,
        evidenceRefs: [],
        requiredAuthority: template.requiredAuthority,
        profile: {
          id: profile.id,
          version: profile.version
        },
        ...(template.closureId !== undefined ? { closureId: template.closureId } : {}),
        ...(template.expression !== undefined ? { expression: template.expression } : {})
      })
    );

  return {
    profile: {
      id: profile.id,
      version: profile.version
    },
    obligations,
    sourceSummary: {
      "norm-profile": obligations.length
    }
  };
}

async function evaluateCompiledObligation(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader,
  options: EvaluationOptions
): Promise<EvaluatedObligation> {
  const result = await evaluateCompiledObligationInternal(compiled, inputs, task, reader, options);
  const errorGap = getEvidenceErrorGap(inputs, compiled.requiredEvidence);
  if (errorGap) {
    return {
      ...result,
      status: errorGap.status,
      reason: errorGap.reason,
      proofGap: errorGap.proofGap
    };
  }
  return result;
}

async function evaluateCompiledObligationInternal(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader,
  options: EvaluationOptions
): Promise<EvaluatedObligation> {
  // A declarative rule evaluates through the expression evaluator; a compiled rule through its
  // closure. The profile parser already guaranteed exactly one is set.
  if (compiled.expression !== undefined) {
    const result = await evaluateObligationExpression(compiled.expression, {
      inputs,
      reader,
      observeLimit: options.observeLimit,
      graphBudgets: options.graphBudgets,
      graphCache: options.graphCache,
      ...(options.authorities !== undefined ? { authorities: options.authorities } : {})
    });
    if (result.satisfied) {
      return {
        status: "satisfied",
        evidenceIds: [...result.consultedEvidenceIds],
        reason: `Obligation ${compiled.id} holds.`,
        ...(result.claimBindings ? { claimBindings: [...result.claimBindings] } : {})
      };
    }
    const reason = `Obligation ${compiled.id} does not hold: ${result.reason ?? "expression was not satisfied"}`;

    let proofGaps: CompiledProofGap[] | undefined;
    if (result.offendingMembers && result.offendingMembers.length > 0) {
      proofGaps = result.offendingMembers.map((offender) => {
        const missing = offender.missingReferences ?? [];
        const gapReason = offender.reason ?? (missing.length > 0
          ? `Claim ${offender.id} is not supported by required evidence [${missing.join(", ")}].`
          : `Record ${offender.id} does not satisfy ${compiled.id}.`);
        return {
          // An offender with no missing references is not asking for evidence — the facts are all
          // present and the member itself violates the declared shape. That is a refutation
          // attributed to the offending member, not a request, and it must not read as "missing".
          kind: missing.length > 0 ? ("missing_evidence" as const) : ("contradictory_evidence" as const),
          reason: gapReason,
          claimId: offender.id,
          ...(missing.length === 1 ? { requiredEvidenceId: missing[0] } : {}),
          ...(missing.length > 1 ? { requiredEvidenceIds: [...missing] } : {})
        };
      });
    }

    // Undecidable and refuted are different outcomes and must not share a status. When every fact the
    // rule names was collected, the rule was decided and the answer was no — the evidence contradicts
    // the obligation, and asking for evidence that is already there is not a repair path. When a fact
    // is absent the rule could not be decided at all, which is missing evidence and names what to
    // produce. Read failures are corrected to `missing` by the caller's error gap, so presence is the
    // only distinction this branch has to draw.
    const absent = compiled.requiredEvidence.filter((evidenceId) => {
      const pointer = lookupEvidencePointer(inputs, evidenceId);
      return pointer === undefined || !pointer.present;
    });

    const refutationOnly = proofGaps !== undefined && proofGaps.every((gap) => gap.kind === "contradictory_evidence");
    if (absent.length === 0 && (!proofGaps || refutationOnly)) {
      return {
        status: "failed",
        evidenceIds: [...result.consultedEvidenceIds],
        reason,
        proofGap: { kind: "contradictory_evidence", reason },
        ...(proofGaps && proofGaps.length > 0 ? { proofGaps } : {}),
        ...(result.claimBindings ? { claimBindings: [...result.claimBindings] } : {})
      };
    }

    return {
      status: "missing",
      evidenceIds: [...result.consultedEvidenceIds],
      reason,
      proofGap: proofGaps?.[0] ?? {
        kind: "missing_evidence",
        reason,
        requiredEvidenceIds: absent
      },
      ...(proofGaps !== undefined && proofGaps.length > 0 ? { proofGaps } : {}),
      ...(result.claimBindings ? { claimBindings: [...result.claimBindings] } : {})
    };
  }

  const closureId = compiled.closureId;
  const evaluator = closureId !== undefined ? CLOSURE_EVALUATORS[closureId] : undefined;
  if (!evaluator) {
    const reason = `Unknown closure id: ${String(closureId)}`;
    return {
      status: "missing",
      evidenceIds: [],
      reason,
      proofGap: {
        kind: "missing_evidence",
        reason
      }
    };
  }
  return await evaluator(compiled, inputs, task, reader);
}

function obligationIdForVerdict(compiledObligationId: string): string {
  return compiledObligationId === "verification_passed_if_required"
    ? "verification_passed"
    : compiledObligationId;
}

function compiledProofGaps(compiled: CompiledObligation): NonNullable<CompiledObligation["proofGap"]>[] {
  if (compiled.proofGaps !== undefined) return compiled.proofGaps;
  return compiled.proofGap ? [compiled.proofGap] : [];
}

function proofGapsForCompiledObligations(compiledObligations: CompiledObligation[]): ProofGap[] {
  return compiledObligations.flatMap((compiled): ProofGap[] =>
    compiledProofGaps(compiled).map((proofGap) => ({
      obligationId: obligationIdForVerdict(compiled.id),
      kind: proofGap.kind,
      reason: proofGap.reason,
      ...(proofGap.claimId ? { claimId: proofGap.claimId } : {}),
      ...(proofGap.requiredEvidenceId ? { requiredEvidenceId: proofGap.requiredEvidenceId } : {}),
      ...(proofGap.requiredEvidenceIds ? { requiredEvidenceIds: proofGap.requiredEvidenceIds } : {}),
      ...(proofGap.capturedEvidenceId ? { evidenceId: proofGap.capturedEvidenceId } : {})
    }))
  );
}

export function buildCompiledEvidenceList(inputs: RunInputs): Evidence[] {
  const list: Evidence[] = [
    {
      id: "task",
      kind: "task",
      path: "task.md",
      authority: "A1",
      summary: "Original user task."
    }
  ];

  if (!inputs.evidences) return list;

  for (const [key, ptr] of Object.entries(inputs.evidences)) {
    if (key === "task" || key === "task_manifest" || key === "run_metadata") continue;
    if (!ptr.present) continue;

    const itemId = key.replace(/-/g, "_");
    const itemKind =
      itemId === "pi_final_answer" || itemId === "final_answer"
        ? "host_final_answer"
        : itemId;
    const authority = (itemKind === "host_final_answer") ? "A4" : "A0";

    list.push({
      id: itemId,
      kind: itemKind,
      path: ptr.path,
      authority,
      summary: `Registered ${itemId} evidence.`
    });
  }

  return list;
}

export async function evaluateCompiledRun(
  inputs: RunInputs,
  compiledDocument: CompiledObligationDocument,
  task: TaskManifest,
  reader: EvidenceContentReader,
  options?: EvaluateCompiledRunOptions
): Promise<EvaluatedCompiledRun> {
  const commandMatch = await verificationCommandMatch(inputs, task, reader);
  const evaluatedCompiled: CompiledObligation[] = [];
  const evaluationOptions: EvaluationOptions = { ...options, graphCache: {} };

  for (const compiled of compiledDocument.obligations) {
    const evaluated = await evaluateCompiledObligation(compiled, inputs, task, reader, evaluationOptions);
    const fallbackProofGap =
      evaluated.proofGaps?.[0] ??
      evaluated.proofGap ??
      (compiled.id === "verification_passed_if_required" && evaluated.status === "failed"
        ? { kind: "verification_failed" as const, reason: evaluated.reason }
        : proofGapFor(evaluated.status, evaluated.reason));

    evaluatedCompiled.push({
      ...compiled,
      status: evaluated.status,
      reason: evaluated.reason,
      evidenceRefs: evaluated.evidenceIds,
      ...(fallbackProofGap ? { proofGap: fallbackProofGap } : {}),
      ...(evaluated.proofGaps !== undefined && evaluated.proofGaps.length > 0 ? { proofGaps: evaluated.proofGaps } : {}),
      ...(evaluated.claimBindings ? { claimBindings: evaluated.claimBindings } : {})
    });
  }

  const obligations: Obligation[] = evaluatedCompiled.map((compiled) => ({
    id: obligationIdForVerdict(compiled.id),
    title: compiled.title,
    blocking: compiled.severity === "blocking",
    status: compiled.status,
    evidenceIds: compiled.evidenceRefs,
    reason: compiled.reason
  }));

  const derivation = await deriveVerdict(obligations, proofGapsForCompiledObligations(evaluatedCompiled));
  const status = derivation.verdictStatus;
  const evidence: Evidence[] = buildCompiledEvidenceList(inputs);

  return {
    verdict: {
      runId: inputs.runId,
      status,
      obligations,
      evidence,
      summary:
        status === "proven"
          ? "All blocking obligations are satisfied by compiled norm obligations."
          : derivation.summary
    },
    compiledObligations: {
      ...compiledDocument,
      obligations: evaluatedCompiled,
      sourceSummary: {
        "norm-profile": evaluatedCompiled.length
      },
      ...(commandMatch ? { verificationCommandMatch: commandMatch } : {})
    }
  };
}
