import type {
  EvidenceContentReader,
  RunInputs,
  Verdict
} from "../../contracts/base/types.js";
import {
  canonicalJsonText,
  compareUnicodeCodeUnits
} from "../../core/canonical-json.js";
import { validateLedgerArtifact } from "../../contracts/artifacts/artifact-contracts.js";
import type {
  BuildProofLedgerOptions,
  ProofObligationLedger
} from "../../core/proof-ledger.js";
import { buildCompiledEvidenceList } from "../../engine/proof/norm-engine.js";
import type { CompiledObligationDocument } from "../../engine/proof/compiled-obligations.js";
import type {
  EvaluateCompiledRunOptions,
  EvaluatedCompiledRun
} from "../../engine/proof/norm-engine.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { deepFreeze } from "../../utils/deep-freeze.js";

const MAX_AUDIT_ISSUE_COUNT = 32;

export type IntegratedProofResult = Readonly<{
  proof: EvaluatedCompiledRun;
  ledger: ProofObligationLedger;
}>;

export type EvaluateIntegratedProofResultInput = {
  runInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  evaluateProof: (
    inputs: RunInputs,
    compiledDocument: CompiledObligationDocument,
    task: TaskManifest,
    reader: EvidenceContentReader,
    options?: EvaluateCompiledRunOptions
  ) => Promise<EvaluatedCompiledRun>;
  buildLedger: (
    verdict: Verdict,
    reader: EvidenceContentReader,
    options: BuildProofLedgerOptions
  ) => Promise<ProofObligationLedger>;
  evaluateOptions?: EvaluateCompiledRunOptions;
  ledgerGeneratedAt: string;
};

export type AuditIntegratedProofResultInput = Omit<
  EvaluateIntegratedProofResultInput,
  "evaluateProof" | "evaluateOptions"
> & Readonly<{
  result: unknown;
  evaluateProof?: EvaluateIntegratedProofResultInput["evaluateProof"];
  evaluateOptions?: EvaluateCompiledRunOptions;
}>;

export type IntegratedProofResultAudit = Readonly<{
  status: "passed" | "failed";
  issueIds: readonly string[];
}>;

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalJsonText(left) === canonicalJsonText(right);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isObligationStatus(value: unknown): value is Verdict["obligations"][number]["status"] {
  return value === "satisfied" || value === "missing" || value === "failed";
}

function isVerdictStatus(value: unknown): value is Verdict["status"] {
  return value === "proven" || value === "partial" || value === "not_proven" || value === "failed";
}

function isIdentified(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value.id === "string";
}

function isCompiledObligationDocument(value: unknown): value is CompiledObligationDocument {
  return isRecord(value)
    && isRecord(value.profile)
    && Array.isArray(value.obligations)
    && isRecord(value.sourceSummary)
    && value.obligations.every((obligation) =>
      isRecord(obligation)
      && typeof obligation.id === "string"
      && isObligationStatus(obligation.status)
    );
}

function isEvaluatedCompiledRun(value: unknown): value is EvaluatedCompiledRun {
  if (!isRecord(value) || !isRecord(value.verdict) || !isCompiledObligationDocument(value.compiledObligations)) {
    return false;
  }
  return typeof value.verdict.runId === "string"
    && isVerdictStatus(value.verdict.status)
    && Array.isArray(value.verdict.obligations)
    && Array.isArray(value.verdict.evidence)
    && typeof value.verdict.summary === "string"
    && value.verdict.obligations.every((obligation) =>
      isRecord(obligation)
      && typeof obligation.id === "string"
      && isObligationStatus(obligation.status)
    );
}

function compiledObligationIdentity(
  value: CompiledObligationDocument["obligations"][number]
): unknown {
  const {
    status: _status,
    reason: _reason,
    evidenceRefs: _evidenceRefs,
    proofGap: _proofGap,
    proofGaps: _proofGaps,
    claimBindings: _claimBindings,
    ...identity
  } = value;
  return identity;
}

function compiledDocumentIdentity(value: CompiledObligationDocument): unknown {
  const {
    obligations: _obligations,
    verificationCommandMatch: _verificationCommandMatch,
    ...identity
  } = value;
  return identity;
}

function verdictObligationId(compiledId: string): string {
  return compiledId === "verification_passed_if_required" ? "verification_passed" : compiledId;
}

function uniqueIdentities(values: readonly { id: string }[]): boolean {
  return new Set(values.map(({ id }) => id)).size === values.length;
}

export function proofMatchesCompiledInput(
  proof: EvaluatedCompiledRun,
  runInputs: RunInputs,
  compiledInput: CompiledObligationDocument
): { compiledMatches: boolean; verdictMatches: boolean; inputsMatch: boolean } {
  const evaluated = proof.compiledObligations;
  const expectedById = new Map(compiledInput.obligations.map((obligation) => [obligation.id, obligation]));
  const evaluatedById = new Map(evaluated.obligations.map((obligation) => [obligation.id, obligation]));
  const verdictById = new Map(proof.verdict.obligations.map((obligation) => [obligation.id, obligation]));
  const expectedIds = [...expectedById.keys()].sort();
  const evaluatedIds = [...evaluatedById.keys()].sort();
  const verdictIds = [...expectedById.keys()].map(verdictObligationId).sort();
  let compiledMatches = proof.verdict.runId === runInputs.runId
    && sameValue(compiledDocumentIdentity(evaluated), compiledDocumentIdentity(compiledInput))
    && uniqueIdentities(compiledInput.obligations)
    && uniqueIdentities(evaluated.obligations)
    && sameValue(evaluatedIds, expectedIds);
  for (const [id, expected] of expectedById) {
    const actual = evaluatedById.get(id);
    if (actual === undefined
        || !sameValue(compiledObligationIdentity(actual), compiledObligationIdentity(expected))) {
      compiledMatches = false;
    }
  }
  let verdictMatches = uniqueIdentities(proof.verdict.obligations)
    && sameValue([...verdictById.keys()].sort(), verdictIds);
  for (const evaluatedObligation of evaluated.obligations) {
    const actual = verdictById.get(verdictObligationId(evaluatedObligation.id));
    if (actual === undefined || !sameValue(actual, {
      id: verdictObligationId(evaluatedObligation.id),
      title: evaluatedObligation.title,
      blocking: evaluatedObligation.severity === "blocking",
      status: evaluatedObligation.status,
      evidenceIds: evaluatedObligation.evidenceRefs,
      reason: evaluatedObligation.reason
    })) {
      verdictMatches = false;
    }
  }
  return {
    compiledMatches,
    verdictMatches,
    inputsMatch: sameValue(proof.verdict.evidence, buildCompiledEvidenceList(runInputs))
  };
}

export function integratedLedgerOptions(input: {
  generatedAt: string;
  runInputs: RunInputs;
  proof: EvaluatedCompiledRun;
  task: TaskManifest;
}): BuildProofLedgerOptions {
  return {
    generatedAt: input.generatedAt,
    taskManifest: input.task,
    inputs: input.runInputs,
    compiledObligations: input.proof.compiledObligations
  };
}

export async function evaluateIntegratedProofResult(
  input: EvaluateIntegratedProofResultInput
): Promise<IntegratedProofResult> {
  const proof = await input.evaluateProof(
    input.runInputs,
    input.compiledObligations,
    input.task,
    input.reader,
    input.evaluateOptions
  );
  const ledger = await input.buildLedger(
    proof.verdict,
    input.reader,
    integratedLedgerOptions({
      generatedAt: input.ledgerGeneratedAt,
      runInputs: input.runInputs,
      proof,
      task: input.task
    })
  );
  return deepFreeze({ proof, ledger });
}

export async function auditIntegratedProofResult(
  input: AuditIntegratedProofResultInput
): Promise<IntegratedProofResultAudit> {
  const issueIds = new Set<string>();
  if (!isRecord(input.result)
      || !isEvaluatedCompiledRun(input.result.proof)
      || !isRecord(input.result.ledger)
      || !isCompiledObligationDocument(input.compiledObligations)) {
    return deepFreeze({ status: "failed", issueIds: ["proof_result_shape_invalid"] });
  }
  const result = input.result as unknown as IntegratedProofResult;
  if (input.runInputs.runId !== input.task.taskId
      || input.runInputs.taskText !== input.task.goal
      || input.runInputs.taskAllowsMutation !== input.task.allowsMutation) {
    issueIds.add("task_binding_mismatch");
  }
  const proofAudit = proofMatchesCompiledInput(
    result.proof,
    input.runInputs,
    input.compiledObligations
  );
  if (!proofAudit.compiledMatches) issueIds.add("compiled_obligation_mismatch");
  if (!proofAudit.verdictMatches) issueIds.add("verdict_obligation_mismatch");
  if (!proofAudit.inputsMatch) issueIds.add("run_inputs_binding_mismatch");

  if (validateLedgerArtifact(result.ledger, "ledger.json").status !== "pass") {
    issueIds.add("ledger_contract_invalid");
  }
  if (result.ledger.derivation?.verdictStatus !== result.proof.verdict.status
      || result.ledger.derivation?.inputVerdictStatus !== result.proof.verdict.status) {
    issueIds.add("verdict_status_mismatch");
  }

  try {
    const independentProof = input.evaluateProof === undefined
      ? result.proof
      : await input.evaluateProof(
        input.runInputs,
        input.compiledObligations,
        input.task,
        input.reader,
        input.evaluateOptions
      );
    const expectedLedger = await input.buildLedger(
      independentProof.verdict,
      input.reader,
      integratedLedgerOptions({
        generatedAt: input.ledgerGeneratedAt,
        runInputs: input.runInputs,
        proof: independentProof,
        task: input.task
      })
    );
    if (input.evaluateProof !== undefined && !sameValue(result.proof, independentProof)) {
      issueIds.add("independent_proof_mismatch");
    }
    if (!sameValue(result.ledger, expectedLedger)) {
      issueIds.add("ledger_binding_mismatch");
      issueIds.add(input.evaluateProof === undefined
        ? "ledger_binding_mismatch"
        : "independent_ledger_mismatch");
    }
    if (validateLedgerArtifact(expectedLedger, "ledger.json").status !== "pass") {
      issueIds.add("ledger_contract_invalid");
    }
    if (expectedLedger.derivation.verdictStatus !== independentProof.verdict.status
        || expectedLedger.derivation.inputVerdictStatus !== independentProof.verdict.status) {
      issueIds.add("verdict_status_mismatch");
    }
  } catch (error) {
    void error;
    issueIds.add("independent_evaluation_failed");
  }

  const bounded = [...issueIds]
    .sort(compareUnicodeCodeUnits)
    .slice(0, MAX_AUDIT_ISSUE_COUNT);
  return deepFreeze({
    status: bounded.length === 0 ? "passed" : "failed",
    issueIds: bounded
  });
}
