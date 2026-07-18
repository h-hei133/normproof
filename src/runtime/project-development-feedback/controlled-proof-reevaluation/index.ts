import type { EvidenceContentReader, RunInputs, Verdict } from "../../../contracts/base/types.js";
import {
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
  auditControlledProofReevaluation,
  buildControlledProofReevaluationDelta,
  buildControlledRunInputsAugmentation,
  controlledProofReevaluationBoundaryFlags,
  defaultControlledProofReevaluationPolicy,
  validateControlledProofReevaluationInput,
  validateControlledProofReevaluationResult,
  type ControlledProofReevaluationAudit,
  type ControlledProofReevaluationPolicy,
  type ControlledProofReevaluationResult
} from "../../../contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.js";
import type { ProofOwnedEvidenceAdmissionSet } from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import type { BuildProofLedgerOptions, ProofObligationLedger } from "../../../core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../../engine/proof/compiled-obligations.js";
import type { EvaluatedCompiledRun, EvaluateCompiledRunOptions } from "../../../engine/proof/norm-engine.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { evaluateProofPreviewPair } from "../../proof-preview/index.js";

export type ProjectDevelopmentControlledProofReevaluationRuntimeInput = {
  admissionSet: ProofOwnedEvidenceAdmissionSet;
  baselineRunInputs: RunInputs;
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
    options?: BuildProofLedgerOptions
  ) => Promise<ProofObligationLedger>;
  policy?: ControlledProofReevaluationPolicy;
  resultId: string;
  augmentationId: string;
  createdAt: string;
  evaluateOptions?: EvaluateCompiledRunOptions;
};

export type ProjectDevelopmentControlledProofReevaluationRuntimeOutput = {
  result: ControlledProofReevaluationResult;
  audit: ControlledProofReevaluationAudit;
};

function blockedResult(input: {
  resultId: string;
  admissionSetId: string;
  baselineRunId: string;
  augmentation: ControlledProofReevaluationResult["augmentation"];
  createdAt: string;
  notes: string[];
}): ControlledProofReevaluationResult {
  return validateControlledProofReevaluationResult({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    resultId: input.resultId,
    admissionSetId: input.admissionSetId,
    baselineRunId: input.baselineRunId,
    status: "blocked",
    augmentation: input.augmentation,
    baselineVerdictPreview: null,
    integratedVerdictPreview: null,
    baselineLedgerPreview: null,
    integratedLedgerPreview: null,
    delta: buildControlledProofReevaluationDelta({
      baselineVerdictPreview: null,
      integratedVerdictPreview: null,
      augmentation: input.augmentation,
      notes: input.notes
    }),
    createdAt: input.createdAt,
    proofBoundary: controlledProofReevaluationBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true
  });
}

function buildIntegratedRunInputs(baseline: RunInputs, augmentation: ControlledProofReevaluationResult["augmentation"]): RunInputs {
  const projectedEvidencePointers = augmentation.projectedEvidenceInputs.filter((item) => item.projectionStatus === "projected");
  const evidences = { ...(baseline.evidences ?? {}) };
  for (const projected of projectedEvidencePointers) {
    evidences[projected.targetEvidenceId] = {
      id: projected.targetEvidenceId,
      path: projected.normalizedPath,
      present: true,
      byteSize: projected.byteSize,
      contentLoaded: false,
      hash: projected.hashValue
    };
  }

  return {
    runId: baseline.runId,
    taskText: baseline.taskText,
    ...(baseline.taskAllowsMutation !== undefined ? { taskAllowsMutation: baseline.taskAllowsMutation } : {}),
    evidences
  };
}

function resultStatusFor(delta: ControlledProofReevaluationResult["delta"]): ControlledProofReevaluationResult["status"] {
  return delta.verdictChanged || delta.newlySatisfiedObligationIds.length > 0 ? "integrated" : "no_change";
}

export async function runProjectDevelopmentControlledProofReevaluation(
  input: ProjectDevelopmentControlledProofReevaluationRuntimeInput
): Promise<ProjectDevelopmentControlledProofReevaluationRuntimeOutput> {
  const policy = input.policy ?? defaultControlledProofReevaluationPolicy();
  const contractInput = validateControlledProofReevaluationInput({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    inputId: `${input.resultId}_input`,
    policy,
    admissionSet: input.admissionSet,
    baselineRunInputs: input.baselineRunInputs,
    resultId: input.resultId,
    augmentationId: input.augmentationId,
    createdAt: input.createdAt
  });

  const augmentation = buildControlledRunInputsAugmentation({
    augmentationId: contractInput.augmentationId,
    admissionSet: contractInput.admissionSet,
    baselineRunInputs: contractInput.baselineRunInputs,
    createdAt: contractInput.createdAt
  });

  if (contractInput.admissionSet.admissionDecision !== "admitted") {
    const result = blockedResult({
      resultId: contractInput.resultId,
      admissionSetId: contractInput.admissionSet.admissionSetId,
      baselineRunId: contractInput.baselineRunInputs.runId,
      augmentation,
      createdAt: contractInput.createdAt,
      notes: ["admission_set_not_admitted"]
    });
    return { result, audit: auditControlledProofReevaluation(result, policy) };
  }

  if (!augmentation.projectedEvidenceInputs.some((item) => item.projectionStatus === "projected")) {
    const result = blockedResult({
      resultId: contractInput.resultId,
      admissionSetId: contractInput.admissionSet.admissionSetId,
      baselineRunId: contractInput.baselineRunInputs.runId,
      augmentation,
      createdAt: contractInput.createdAt,
      notes: ["no_projected_evidence_inputs"]
    });
    return { result, audit: auditControlledProofReevaluation(result, policy) };
  }

  const integratedRunInputs = buildIntegratedRunInputs(contractInput.baselineRunInputs, augmentation);
  const pair = await evaluateProofPreviewPair({
    baselineRunInputs: contractInput.baselineRunInputs,
    integratedRunInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    reader: input.reader,
    evaluateProof: input.evaluateProof,
    buildLedger: input.buildLedger,
    evaluateOptions: input.evaluateOptions,
    ledgerGeneratedAt: contractInput.createdAt
  });
  const baselineProof = pair.baselineProof;
  const integratedProof = pair.integratedProof;
  const baselineLedgerPreview = pair.baselineLedgerPreview;
  const integratedLedgerPreview = pair.integratedLedgerPreview;
  const delta = buildControlledProofReevaluationDelta({
    baselineVerdictPreview: baselineProof.verdict,
    integratedVerdictPreview: integratedProof.verdict,
    augmentation
  });

  const result = validateControlledProofReevaluationResult({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    resultId: contractInput.resultId,
    admissionSetId: contractInput.admissionSet.admissionSetId,
    baselineRunId: contractInput.baselineRunInputs.runId,
    status: resultStatusFor(delta),
    augmentation,
    baselineVerdictPreview: baselineProof.verdict,
    integratedVerdictPreview: integratedProof.verdict,
    baselineLedgerPreview,
    integratedLedgerPreview,
    delta,
    createdAt: contractInput.createdAt,
    proofBoundary: controlledProofReevaluationBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true
  });

  return { result, audit: auditControlledProofReevaluation(result, policy) };
}
