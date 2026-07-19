import type {
  CompiledObligation,
  CompiledObligationDocument,
  EvaluatedObligation
} from "./compiled-obligations.js";
import type { NormObligationTemplate, NormProfile } from "../../manifest/norm-profile.js";
import type { ProofGap } from "../../core/proof-gaps.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { evaluateRun } from "../../legacy/truth-kernel.js";
import type { Evidence, Obligation, ObligationStatus, Verdict, RunInputs, EvidenceContentReader } from "../../contracts/base/types.js";
import { deriveVerdict } from "../../core/verdict-aggregator.js";
import { CLOSURE_EVALUATORS, verificationCommandMatch } from "./registry.js";
import { getEvidenceErrorGap } from "../../core/evidence-helpers.js";

export type EvaluatedCompiledRun = {
  verdict: Verdict;
  compiledObligations: CompiledObligationDocument;
};

export type EvaluateCompiledRunOptions = {
  enableLegacyCompatibility?: boolean;
};

export function requiredWhenApplies(template: NormObligationTemplate, task: TaskManifest): boolean {
  switch (template.requiredWhen) {
    case "always":
      return true;
    case "task.allowsMutation == true":
      return task.allowsMutation;
    case "task.allowsMutation == false":
      return !task.allowsMutation;
    case "task.verification.commands.length > 0":
      return task.verification.commands.length > 0;
    case "task.mode == read_only":
      return task.mode === "read_only";
    case "task.mode == controlled_mutation":
      return task.mode === "controlled_mutation";
    case "task.goal includes package.json scripts":
      return task.goal.toLowerCase().includes("package.json scripts");
    default:
      throw new Error(`Unknown requiredWhen condition: ${template.requiredWhen}`);
  }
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
        type: template.type,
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
        closureId: template.closureId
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
  legacyById: Map<string, Obligation> | undefined,
  reader: EvidenceContentReader,
  options?: EvaluateCompiledRunOptions
): Promise<EvaluatedObligation> {
  if (options?.enableLegacyCompatibility && legacyById) {
    const legacyId = obligationIdForVerdict(compiled.id);
    const legacyOb = legacyById.get(legacyId);
    if (legacyOb) {
      return {
        status: legacyOb.status,
        evidenceIds: legacyOb.evidenceIds,
        reason: legacyOb.reason
      };
    }
  }

  const result = await evaluateCompiledObligationInternal(compiled, inputs, task, reader);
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
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const closureId = compiled.closureId;
  const evaluator = CLOSURE_EVALUATORS[closureId];
  if (!evaluator) {
    const reason = `Unknown closure id: ${closureId}`;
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
  const enableLegacy = !!options?.enableLegacyCompatibility;
  const legacyVerdict = enableLegacy ? await evaluateRun(inputs, reader) : undefined;
  const legacyById = legacyVerdict
    ? new Map(legacyVerdict.obligations.map((obligation) => [obligation.id, obligation]))
    : undefined;

  const commandMatch = await verificationCommandMatch(inputs, task, reader);
  const evaluatedCompiled: CompiledObligation[] = [];

  for (const compiled of compiledDocument.obligations) {
    const evaluated = await evaluateCompiledObligation(compiled, inputs, task, legacyById, reader, options);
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
  const evidence: Evidence[] = legacyVerdict
    ? legacyVerdict.evidence
    : buildCompiledEvidenceList(inputs);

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
