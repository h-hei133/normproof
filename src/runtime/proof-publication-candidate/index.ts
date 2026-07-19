import type { ProofPublicationCandidateResult } from "../../contracts/proof-publication-candidate/types.js";
import { validateProofPublicationCandidateResult } from "../../contracts/proof-publication-candidate/validators.js";
import {
  AGENT_PROTOCOL_VERSION,
  type FinalProofSummary
} from "../../contracts/v2/agent-protocol/index.js";
import {
  auditCanonicalProofPublicationCandidate,
  buildCanonicalProofPublicationCandidate,
  buildPublicationInputIdentity,
  type CanonicalProofPublicationCandidate,
  type PublicationInputIdentityFields
} from "../../core/proof-publication-candidate/index.js";
import {
  compareUnicodeCodeUnits,
  identityFromCanonicalValue
} from "../../core/canonical-json.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import {
  auditIntegratedProofResult,
  evaluateIntegratedProofResult,
  type AuditIntegratedProofResultInput,
  type EvaluateIntegratedProofResultInput,
  type IntegratedProofResult
} from "../proof-result/index.js";
import { fingerprintRunNormValue } from "../run-norm-context/model.js";

const MAX_AUDIT_ISSUE_COUNT = 32;

export type AuditedProofPublicationCandidateResult =
  ProofPublicationCandidateResult<ProofObligationLedger>;

export type ProofPublicationCheckpoint = Readonly<{
  checkpointId: string;
  createdAt: string;
}>;

export type ConstructAuditedProofPublicationCandidateInput = Omit<
  EvaluateIntegratedProofResultInput,
  "ledgerGeneratedAt"
> & Readonly<{
  identityFields: PublicationInputIdentityFields;
  finalCheckpoint: ProofPublicationCheckpoint;
}>;

export type AuditProofPublicationCandidateInput = Omit<
  AuditIntegratedProofResultInput,
  "result" | "ledgerGeneratedAt" | "evaluateProof"
> & Readonly<{
  candidate: unknown;
  identityFields: PublicationInputIdentityFields;
  result: IntegratedProofResult;
  finalCheckpoint: ProofPublicationCheckpoint;
  evaluateProof: EvaluateIntegratedProofResultInput["evaluateProof"];
}>;

function failed(reason: string, issueIds: readonly string[]): AuditedProofPublicationCandidateResult {
  return validateProofPublicationCandidateResult({
    status: "failed",
    reason,
    issueIds: [...new Set(issueIds)]
      .sort(compareUnicodeCodeUnits)
      .slice(0, MAX_AUDIT_ISSUE_COUNT),
    durableMutationPerformed: false,
    proofArtifactsWritten: false
  }) as AuditedProofPublicationCandidateResult;
}

function finalProofSummary(
  runId: string,
  checkpointId: string,
  verdictStatus: string
): FinalProofSummary {
  return {
    type: "normproof.final_proof_summary",
    version: AGENT_PROTOCOL_VERSION,
    runId,
    checkpointId,
    verdictPath: "verdict.json",
    ledgerPath: "ledger.json",
    verdictStatus
  };
}

function canonicalInputIssueIds(input: {
  identityFields: PublicationInputIdentityFields;
  finalCheckpoint: ProofPublicationCheckpoint;
  runInputs: AuditIntegratedProofResultInput["runInputs"];
  compiledObligations: AuditIntegratedProofResultInput["compiledObligations"];
  task: AuditIntegratedProofResultInput["task"];
}): string[] {
  const issueIds: string[] = [];
  if (input.identityFields.runId !== input.runInputs.runId) {
    issueIds.push("run_identity_mismatch");
  }
  if (input.identityFields.finalCheckpointIdentity !== input.finalCheckpoint.checkpointId
      || input.identityFields.finalCheckpointCreatedAt !== input.finalCheckpoint.createdAt) {
    issueIds.push("final_checkpoint_binding_mismatch");
  }
  if (input.identityFields.canonicalTaskFingerprint !== identityFromCanonicalValue(
    "canonical-proof-task",
    { manifestHash: input.identityFields.manifestHash, task: input.task }
  )) {
    issueIds.push("canonical_task_fingerprint_mismatch");
  }
  if (input.identityFields.compiledObligationsFingerprint
      !== fingerprintRunNormValue(input.compiledObligations)) {
    issueIds.push("compiled_obligations_fingerprint_mismatch");
  }
  if (input.identityFields.integratedRunInputsFingerprint
      !== fingerprintRunNormValue(input.runInputs)) {
    issueIds.push("integrated_run_inputs_fingerprint_mismatch");
  }
  return issueIds;
}

export async function auditProofPublicationCandidate(
  input: AuditProofPublicationCandidateInput
): Promise<AuditedProofPublicationCandidateResult> {
  const inputIssueIds = canonicalInputIssueIds({
    identityFields: input.identityFields,
    finalCheckpoint: input.finalCheckpoint,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task
  });
  if (inputIssueIds.length > 0) return failed("candidate_input_invalid", inputIssueIds);
  const semanticAudit = await auditIntegratedProofResult({
    result: input.result,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    reader: input.reader,
    evaluateProof: input.evaluateProof,
    buildLedger: input.buildLedger,
    evaluateOptions: input.evaluateOptions,
    ledgerGeneratedAt: input.finalCheckpoint.createdAt
  });
  const summary = finalProofSummary(
    input.runInputs.runId,
    input.finalCheckpoint.checkpointId,
    input.result.proof.verdict.status
  );
  const publicationInputIdentity = buildPublicationInputIdentity(input.identityFields);
  const candidateAudit = auditCanonicalProofPublicationCandidate({
    candidate: input.candidate,
    publicationInputIdentity,
    verdict: input.result.proof.verdict,
    ledger: input.result.ledger,
    finalProofSummary: summary
  });
  const issueIds = [...semanticAudit.issueIds, ...candidateAudit.issueIds];
  if (semanticAudit.status !== "passed" || candidateAudit.status !== "passed") {
    return failed("candidate_audit_failed", issueIds);
  }
  return validateProofPublicationCandidateResult({
    status: "ready",
    candidate: input.candidate as CanonicalProofPublicationCandidate,
    durableMutationPerformed: false,
    proofArtifactsWritten: false
  }) as AuditedProofPublicationCandidateResult;
}

export async function constructAuditedProofPublicationCandidate(
  input: ConstructAuditedProofPublicationCandidateInput
): Promise<AuditedProofPublicationCandidateResult> {
  const inputIssueIds = canonicalInputIssueIds({
    identityFields: input.identityFields,
    finalCheckpoint: input.finalCheckpoint,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task
  });
  if (inputIssueIds.length > 0) return failed("candidate_input_invalid", inputIssueIds);
  let result: IntegratedProofResult;
  let candidate: CanonicalProofPublicationCandidate;
  try {
    result = await evaluateIntegratedProofResult({
      runInputs: input.runInputs,
      compiledObligations: input.compiledObligations,
      task: input.task,
      reader: input.reader,
      evaluateProof: input.evaluateProof,
      buildLedger: input.buildLedger,
      evaluateOptions: input.evaluateOptions,
      ledgerGeneratedAt: input.finalCheckpoint.createdAt
    });
    const semanticAudit = await auditIntegratedProofResult({
      result,
      runInputs: input.runInputs,
      compiledObligations: input.compiledObligations,
      task: input.task,
      reader: input.reader,
      evaluateProof: input.evaluateProof,
      buildLedger: input.buildLedger,
      evaluateOptions: input.evaluateOptions,
      ledgerGeneratedAt: input.finalCheckpoint.createdAt
    });
    if (semanticAudit.status !== "passed") {
      return failed("candidate_audit_failed", semanticAudit.issueIds);
    }
    candidate = buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: buildPublicationInputIdentity(input.identityFields),
      verdict: result.proof.verdict,
      ledger: result.ledger,
      finalProofSummary: finalProofSummary(
        input.runInputs.runId,
        input.finalCheckpoint.checkpointId,
        result.proof.verdict.status
      )
    });
  } catch (error) {
    void error;
    return failed("candidate_evaluation_failed", ["integrated_evaluation_failed"]);
  }
  return validateProofPublicationCandidateResult({
    status: "ready",
    candidate,
    durableMutationPerformed: false,
    proofArtifactsWritten: false
  }) as AuditedProofPublicationCandidateResult;
}
