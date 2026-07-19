import { createHash } from "node:crypto";
import type {
  EvidenceContentReader,
  RunInputs,
  Verdict
} from "../../contracts/base/types.js";
import type {
  BuildProofLedgerOptions,
  ProofObligationLedger
} from "../../core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../engine/proof/compiled-obligations.js";
import type {
  EvaluateCompiledRunOptions,
  EvaluatedCompiledRun
} from "../../engine/proof/norm-engine.js";
import { buildCompiledEvidenceList } from "../../engine/proof/norm-engine.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { fingerprintRunNormValue } from "../run-norm-context/model.js";

const STABLE_PREVIEW_TIMESTAMP = "1970-01-01T00:00:00.000Z";
const MAX_PREVIEW_IDENTITY_COUNT = 64;
const MAX_AUDIT_ISSUE_COUNT = 32;

export type ProofPreviewDelta = Readonly<{
  newlySatisfiedObligationIds: readonly string[];
  stillOpenObligationIds: readonly string[];
  regressedObligationIds: readonly string[];
}>;

export type ProofPreviewPair = Readonly<{
  pairId: string;
  baselineRunInputsFingerprint: string;
  integratedRunInputsFingerprint: string;
  compiledObligationsFingerprint: string;
  taskFingerprint: string;
  baselineProof: EvaluatedCompiledRun;
  integratedProof: EvaluatedCompiledRun;
  baselineLedgerPreview: ProofObligationLedger;
  integratedLedgerPreview: ProofObligationLedger;
  delta: ProofPreviewDelta;
}>;

export type EvaluateProofPreviewPairInput = {
  baselineRunInputs: RunInputs;
  integratedRunInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  taskFingerprint?: string;
  compiledObligationsFingerprint?: string;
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
  ledgerGeneratedAt?: string;
};

export type AuditProofPreviewPairInput = {
  pair: unknown;
  baselineRunInputs: RunInputs;
  integratedRunInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  compiledObligationsFingerprint?: string;
  task: TaskManifest;
  taskManifestHash: string;
  taskFingerprint: string;
  reader: EvidenceContentReader;
  evaluateProof: EvaluateProofPreviewPairInput["evaluateProof"];
  buildLedger: EvaluateProofPreviewPairInput["buildLedger"];
  ledgerGeneratedAt?: string;
};

export type ValidatedProofPreviewSummary = Readonly<{
  pairId: string;
  baselineVerdictStatus: Verdict["status"];
  integratedVerdictStatus: Verdict["status"];
  delta: ProofPreviewDelta;
}>;

export type ProofPreviewPairAudit = Readonly<{
  status: "passed";
  issueIds: readonly string[];
  validated: ValidatedProofPreviewSummary;
}> | Readonly<{
  status: "failed";
  issueIds: readonly string[];
}>;

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value).sort(([left], [right]) => left.localeCompare(right))) {
      if (item !== undefined) result[key] = canonicalValue(item);
    }
    return result;
  }
  return value;
}

function canonicalBytes(value: unknown): string {
  return JSON.stringify(canonicalValue(value)) ?? "undefined";
}

function sha256(value: unknown): string {
  return createHash("sha256").update(canonicalBytes(value)).digest("hex");
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) deepFreeze(item);
    Object.freeze(value);
  }
  return value;
}

function validatedSummary(pair: ProofPreviewPair): ValidatedProofPreviewSummary {
  return deepFreeze(canonicalValue({
    pairId: pair.pairId,
    baselineVerdictStatus: pair.baselineProof.verdict.status,
    integratedVerdictStatus: pair.integratedProof.verdict.status,
    delta: pair.delta
  }) as ValidatedProofPreviewSummary);
}

export function buildProofPreviewTask(task: TaskManifest): Readonly<TaskManifest> {
  return deepFreeze(canonicalValue(task) as TaskManifest);
}

export function proofPreviewTaskFingerprint(task: TaskManifest, manifestHash: string): string {
  return `proof_preview_task_${sha256({ manifestHash, task })}`;
}

function runInputsFingerprint(inputs: RunInputs): string {
  return `proof_preview_inputs_${sha256(inputs)}`;
}

function compiledFingerprint(compiled: CompiledObligationDocument): string {
  return fingerprintRunNormValue(compiled);
}

function boundedSorted(values: Iterable<string>): readonly string[] {
  return Object.freeze([...new Set(values)]
    .sort((left, right) => left.localeCompare(right))
    .slice(0, MAX_PREVIEW_IDENTITY_COUNT));
}

function obligationStatuses(verdict: Verdict): Map<string, Verdict["obligations"][number]["status"]> {
  return new Map(verdict.obligations.map((obligation) => [obligation.id, obligation.status]));
}

function buildDelta(baseline: Verdict, integrated: Verdict): ProofPreviewDelta {
  const baselineStatuses = obligationStatuses(baseline);
  const integratedStatuses = obligationStatuses(integrated);
  return Object.freeze({
    newlySatisfiedObligationIds: boundedSorted(
      [...integratedStatuses]
        .filter(([id, status]) => status === "satisfied" && baselineStatuses.get(id) !== "satisfied")
        .map(([id]) => id)
    ),
    stillOpenObligationIds: boundedSorted(
      [...integratedStatuses]
        .filter(([, status]) => status !== "satisfied")
        .map(([id]) => id)
    ),
    regressedObligationIds: boundedSorted(
      [...baselineStatuses]
        .filter(([id, status]) => status === "satisfied" && integratedStatuses.get(id) !== "satisfied")
        .map(([id]) => id)
    )
  });
}

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalBytes(left) === canonicalBytes(right);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIdentified(value: unknown): value is Record<string, unknown> & { id: string } {
  return isRecord(value) && typeof value.id === "string";
}

function isObligationStatus(value: unknown): value is "satisfied" | "missing" | "failed" {
  return value === "satisfied" || value === "missing" || value === "failed";
}

function isVerdictStatus(value: unknown): value is Verdict["status"] {
  return value === "proven"
    || value === "partial"
    || value === "not_proven"
    || value === "failed";
}

function isCompiledObligationDocument(value: unknown): value is CompiledObligationDocument {
  if (!isRecord(value)
      || !isRecord(value.profile)
      || !Array.isArray(value.obligations)
      || !isRecord(value.sourceSummary)) {
    return false;
  }
  return value.obligations.every((obligation) =>
    isIdentified(obligation)
    && isObligationStatus(obligation.status)
  );
}

function isEvaluatedCompiledRun(value: unknown): value is EvaluatedCompiledRun {
  if (!isRecord(value) || !isRecord(value.verdict) || !isRecord(value.compiledObligations)) {
    return false;
  }
  return typeof value.verdict.runId === "string"
    && isVerdictStatus(value.verdict.status)
    && Array.isArray(value.verdict.obligations)
    && value.verdict.obligations.every((obligation) =>
      isIdentified(obligation)
      && isObligationStatus(obligation.status)
    )
    && isRecord(value.compiledObligations.profile)
    && Array.isArray(value.compiledObligations.obligations)
    && value.compiledObligations.obligations.every((obligation) =>
      isIdentified(obligation)
      && isObligationStatus(obligation.status)
    );
}

function isProofPreviewPair(value: unknown): value is ProofPreviewPair {
  if (!isRecord(value)) return false;
  return typeof value.pairId === "string"
    && typeof value.baselineRunInputsFingerprint === "string"
    && typeof value.integratedRunInputsFingerprint === "string"
    && typeof value.compiledObligationsFingerprint === "string"
    && typeof value.taskFingerprint === "string"
    && isEvaluatedCompiledRun(value.baselineProof)
    && isEvaluatedCompiledRun(value.integratedProof)
    && isRecord(value.baselineLedgerPreview)
    && isRecord(value.integratedLedgerPreview)
    && isRecord(value.delta);
}

function compiledObligationIdentity(value: CompiledObligationDocument["obligations"][number]): unknown {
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

function proofMatchesCompiledInput(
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

function ledgerOptions(input: {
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

function proofPreviewPairIdentity(input: {
  baselineRunInputsFingerprint: string;
  integratedRunInputsFingerprint: string;
  compiledObligationsFingerprint: string;
  taskFingerprint: string;
  baselineProof: EvaluatedCompiledRun;
  integratedProof: EvaluatedCompiledRun;
  baselineLedgerPreview: ProofObligationLedger;
  integratedLedgerPreview: ProofObligationLedger;
  delta: ProofPreviewDelta;
}): string {
  return `proof_preview_pair_${sha256(input)}`;
}

async function auditProofPreviewPairUnsafe(
  input: AuditProofPreviewPairInput
): Promise<ProofPreviewPairAudit> {
  const issueIds = new Set<string>();
  if (!isProofPreviewPair(input.pair)) {
    return Object.freeze({ status: "failed", issueIds: Object.freeze(["pair_shape_invalid"]) });
  }
  if (!isCompiledObligationDocument(input.compiledObligations)) {
    return Object.freeze({
      status: "failed",
      issueIds: Object.freeze(["compiled_obligation_mismatch"])
    });
  }
  const pair = input.pair;
  const expectedBaselineFingerprint = runInputsFingerprint(input.baselineRunInputs);
  const expectedIntegratedFingerprint = runInputsFingerprint(input.integratedRunInputs);
  const expectedCompiledFingerprint = compiledFingerprint(input.compiledObligations);
  if (input.compiledObligationsFingerprint !== undefined
      && input.compiledObligationsFingerprint !== expectedCompiledFingerprint) {
    issueIds.add("compiled_obligation_mismatch");
  }
  const expectedTaskFingerprint = proofPreviewTaskFingerprint(input.task, input.taskManifestHash);
  if (input.taskFingerprint !== expectedTaskFingerprint
      || pair.taskFingerprint !== expectedTaskFingerprint) {
    issueIds.add("task_binding_mismatch");
  }
  if (pair.baselineRunInputsFingerprint !== expectedBaselineFingerprint
      || pair.integratedRunInputsFingerprint !== expectedIntegratedFingerprint
      || input.baselineRunInputs.runId !== input.task.taskId
      || input.integratedRunInputs.runId !== input.task.taskId
      || input.baselineRunInputs.taskText !== input.task.goal
      || input.integratedRunInputs.taskText !== input.task.goal
      || input.baselineRunInputs.taskAllowsMutation !== input.task.allowsMutation
      || input.integratedRunInputs.taskAllowsMutation !== input.task.allowsMutation) {
    issueIds.add("run_inputs_binding_mismatch");
  }
  if (pair.compiledObligationsFingerprint !== expectedCompiledFingerprint) {
    issueIds.add("compiled_obligation_mismatch");
  }

  let expectedPair: ProofPreviewPair | null = null;
  try {
    expectedPair = await evaluateProofPreviewPair({
      baselineRunInputs: input.baselineRunInputs,
      integratedRunInputs: input.integratedRunInputs,
      compiledObligations: input.compiledObligations,
      compiledObligationsFingerprint: expectedCompiledFingerprint,
      task: input.task,
      taskFingerprint: expectedTaskFingerprint,
      reader: input.reader,
      evaluateProof: input.evaluateProof,
      buildLedger: input.buildLedger,
      ledgerGeneratedAt: input.ledgerGeneratedAt
    });
  } catch (error) {
    void error;
    issueIds.add("obligation_semantic_mismatch");
  }

  const baselineProofAudit = proofMatchesCompiledInput(
    pair.baselineProof,
    input.baselineRunInputs,
    input.compiledObligations
  );
  const integratedProofAudit = proofMatchesCompiledInput(
    pair.integratedProof,
    input.integratedRunInputs,
    input.compiledObligations
  );
  if (!baselineProofAudit.compiledMatches || !integratedProofAudit.compiledMatches) {
    issueIds.add("compiled_obligation_mismatch");
  }
  if (!baselineProofAudit.verdictMatches || !integratedProofAudit.verdictMatches) {
    issueIds.add("verdict_obligation_mismatch");
  }
  if (!baselineProofAudit.inputsMatch || !integratedProofAudit.inputsMatch) {
    issueIds.add("run_inputs_binding_mismatch");
  }

  const expectedDelta = buildDelta(
    pair.baselineProof.verdict,
    pair.integratedProof.verdict
  );
  if (!sameValue(pair.delta, expectedDelta)) issueIds.add("delta_mismatch");

  if (expectedPair !== null) {
    if (!sameValue(pair.baselineProof, expectedPair.baselineProof)
        || !sameValue(pair.integratedProof, expectedPair.integratedProof)) {
      issueIds.add("obligation_semantic_mismatch");
    }
    if (!sameValue(pair.baselineLedgerPreview, expectedPair.baselineLedgerPreview)
        || !sameValue(pair.integratedLedgerPreview, expectedPair.integratedLedgerPreview)) {
      issueIds.add("ledger_binding_mismatch");
    }
    if (expectedPair.baselineLedgerPreview.derivation.verdictStatus !== pair.baselineProof.verdict.status
        || expectedPair.integratedLedgerPreview.derivation.verdictStatus !== pair.integratedProof.verdict.status) {
      issueIds.add("verdict_status_mismatch");
    }
    if (expectedPair.baselineProof.verdict.status !== pair.baselineProof.verdict.status
        || expectedPair.integratedProof.verdict.status !== pair.integratedProof.verdict.status) {
      issueIds.add("verdict_status_mismatch");
    }
  }

  const expectedPairId = proofPreviewPairIdentity({
    baselineRunInputsFingerprint: expectedBaselineFingerprint,
    integratedRunInputsFingerprint: expectedIntegratedFingerprint,
    compiledObligationsFingerprint: expectedCompiledFingerprint,
    taskFingerprint: expectedTaskFingerprint,
    baselineProof: pair.baselineProof,
    integratedProof: pair.integratedProof,
    baselineLedgerPreview: pair.baselineLedgerPreview,
    integratedLedgerPreview: pair.integratedLedgerPreview,
    delta: expectedDelta
  });
  if (pair.pairId !== expectedPairId) issueIds.add("pair_identity_mismatch");

  const boundedIssues = Object.freeze([...issueIds]
    .sort((left, right) => left.localeCompare(right))
    .slice(0, MAX_AUDIT_ISSUE_COUNT));
  if (boundedIssues.length > 0 || expectedPair === null) {
    return Object.freeze({ status: "failed", issueIds: boundedIssues });
  }
  return Object.freeze({
    status: "passed",
    issueIds: boundedIssues,
    validated: validatedSummary(expectedPair)
  });
}

export async function auditProofPreviewPair(
  input: AuditProofPreviewPairInput
): Promise<ProofPreviewPairAudit> {
  try {
    return await auditProofPreviewPairUnsafe(input);
  } catch (error) {
    void error;
    return Object.freeze({
      status: "failed",
      issueIds: Object.freeze(["pair_shape_invalid"])
    });
  }
}

export async function evaluateProofPreviewPair(
  input: EvaluateProofPreviewPairInput
): Promise<ProofPreviewPair> {
  const baselineProof = await input.evaluateProof(
    input.baselineRunInputs,
    input.compiledObligations,
    input.task,
    input.reader,
    input.evaluateOptions
  );
  const integratedProof = await input.evaluateProof(
    input.integratedRunInputs,
    input.compiledObligations,
    input.task,
    input.reader,
    input.evaluateOptions
  );
  const generatedAt = input.ledgerGeneratedAt ?? STABLE_PREVIEW_TIMESTAMP;
  const baselineLedgerPreview = await input.buildLedger(
    baselineProof.verdict,
    input.reader,
    ledgerOptions({
      generatedAt,
      runInputs: input.baselineRunInputs,
      proof: baselineProof,
      task: input.task
    })
  );
  const integratedLedgerPreview = await input.buildLedger(
    integratedProof.verdict,
    input.reader,
    ledgerOptions({
      generatedAt,
      runInputs: input.integratedRunInputs,
      proof: integratedProof,
      task: input.task
    })
  );
  const delta = buildDelta(baselineProof.verdict, integratedProof.verdict);
  const baselineRunInputsFingerprint = runInputsFingerprint(input.baselineRunInputs);
  const integratedRunInputsFingerprint = runInputsFingerprint(input.integratedRunInputs);
  const compiledObligationsFingerprint = input.compiledObligationsFingerprint
    ?? compiledFingerprint(input.compiledObligations);
  const taskFingerprint = input.taskFingerprint ?? proofPreviewTaskFingerprint(input.task, "");
  const pairId = proofPreviewPairIdentity({
    baselineRunInputsFingerprint,
    integratedRunInputsFingerprint,
    compiledObligationsFingerprint,
    taskFingerprint,
    baselineProof,
    integratedProof,
    baselineLedgerPreview,
    integratedLedgerPreview,
    delta
  });
  return Object.freeze({
    pairId,
    baselineRunInputsFingerprint,
    integratedRunInputsFingerprint,
    compiledObligationsFingerprint,
    taskFingerprint,
    baselineProof,
    integratedProof,
    baselineLedgerPreview,
    integratedLedgerPreview,
    delta
  });
}
