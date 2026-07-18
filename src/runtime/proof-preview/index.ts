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
import type { TaskManifest } from "../../manifest/task-manifest.js";

const STABLE_PREVIEW_TIMESTAMP = "1970-01-01T00:00:00.000Z";
const MAX_PREVIEW_IDENTITY_COUNT = 64;

export type ProofPreviewDelta = Readonly<{
  newlySatisfiedObligationIds: readonly string[];
  stillOpenObligationIds: readonly string[];
  regressedObligationIds: readonly string[];
}>;

export type ProofPreviewPair = Readonly<{
  pairId: string;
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
  const semantic = {
    baselineRunInputs: input.baselineRunInputs,
    integratedRunInputs: input.integratedRunInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    baselineVerdict: baselineProof.verdict,
    integratedVerdict: integratedProof.verdict,
    delta
  };
  const pairId = `proof_preview_pair_${createHash("sha256")
    .update(JSON.stringify(semantic))
    .digest("hex")}`;
  return Object.freeze({
    pairId,
    baselineProof,
    integratedProof,
    baselineLedgerPreview,
    integratedLedgerPreview,
    delta
  });
}
