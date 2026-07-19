import type { EvidenceContentReader, RunInputs } from "../../../contracts/base/types.js";
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import { fingerprintRunNormValue } from "../../../runtime/run-norm-context/model.js";
import { buildSupervisorEvidenceTargetPlan } from "../../../runtime/supervisor-evidence-admission/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { buildProofEvidenceProjection } from "../../../core/proof-evidence-projection/index.js";
import { buildImmutableRunInputs, integrateImmutableRunInputs } from "../../../core/run-inputs/index.js";
import type { PublicationInputIdentityFields } from "../../../core/proof-publication-candidate/index.js";
import type { CompiledObligationDocument } from "../../../engine/proof/compiled-obligations.js";
import type { SupervisorSession } from "../session.js";
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
import {
  canonicalProofTaskFingerprint,
  readCanonicalProofTask
} from "../proof-evaluation/canonical-task.js";
import { captureCurrentProofEvaluationState } from "../proof-evaluation/current-state.js";
import { createRestrictedProofEvidenceReader } from "../proof-evaluation/evidence-reader.js";

const PROCESS_EVIDENCE_IDS = new Set([
  "completion_claim",
  "completion_candidate",
  "checkpoint",
  "gate",
  "final_candidate_observation",
  "active_run_binding",
  "admission_eligibility",
  "admission_attempt",
  "admission_result",
  "admission_audit",
  "proof_preview"
]);

export type CapturedPublicationFields = Readonly<{
  identityFields: PublicationInputIdentityFields;
  runInputs: import("../../../contracts/base/types.js").RunInputs;
  compiledObligations: import("../../../engine/proof/compiled-obligations.js").CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  finalCheckpoint: Readonly<{ checkpointId: string; createdAt: string }>;
}>;

export type CapturePublicationInputsResult =
  | { status: "ok"; inputs: CapturedPublicationFields }
  | { status: "failed"; reason: string };

/**
 * Capture Supervisor-owned canonical inputs for sealed production publication.
 * Does not accept injectable evaluators, ledger builders, or FS mutation ops.
 */
export async function capturePublicationInputs(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState;
  manifestPath: string;
  taskManifest: TaskManifest;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}): Promise<CapturePublicationInputsResult> {
  const { session } = input;
  if (session.workspaceRoot === null || session.runRoot === null
      || session.activeRunBinding === null) {
    return { status: "failed", reason: "not_configured" };
  }
  const ownership = await confirmControlOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (ownership.status !== "ok") return { status: "failed", reason: "ownership_unconfirmed" };
  if (!session.durableStateValid || session.mutationsBlocked) {
    return { status: "failed", reason: "session_restricted" };
  }

  const taskRead = await readCanonicalProofTask({
    manifestPath: input.manifestPath,
    workspaceRoot: session.workspaceRoot
  });
  if (taskRead.status !== "ok") return { status: "failed", reason: "canonical_task_invalid" };
  if (taskRead.manifestHash !== input.taskManifestHash
      || canonicalProofTaskFingerprint(input.taskManifest, input.taskManifestHash)
        !== taskRead.taskFingerprint) {
    return { status: "failed", reason: "canonical_task_mismatch" };
  }
  const task = taskRead.task;
  const normContext = input.runNormContext;
  if (task.taskId !== session.runId
      || normContext.runId !== session.runId
      || normContext.manifestHash !== input.taskManifestHash) {
    return { status: "failed", reason: "canonical_binding_invalid" };
  }

  const stateResult = await captureCurrentProofEvaluationState({
    session,
    taskManifestHash: input.taskManifestHash,
    runNormContext: normContext
  });
  if (stateResult.status !== "ok") {
    return { status: "failed", reason: stateResult.reason };
  }
  const state = stateResult.state;
  const source = state.source;
  const record = state.admissionRecord;
  if (record === null || source.completionClaim === null || source.completionCandidate === null
      || source.finalObservation === null || source.finalObservation.eligibility !== "eligible"
      || source.finalCheckpoint === null || state.finalCheckpointRecord === null
      || source.finalGate === null) {
    return { status: "failed", reason: "final_candidate_ineligible" };
  }
  if (!record.eligibility.eligible || record.result.decision !== "admitted"
      || record.result.rejectedEvidenceItems.length !== 0 || record.audit.status !== "passed") {
    return { status: "failed", reason: "admission_not_ready" };
  }
  if (record.result.admittedEvidencePointers.length === 0
      || record.result.admittedEvidencePointers.some((pointer) =>
        PROCESS_EVIDENCE_IDS.has(pointer.targetEvidenceId))) {
    return { status: "failed", reason: "admission_projection_invalid" };
  }

  let projection;
  try {
    projection = buildProofEvidenceProjection({
      sourceAdmissionId: source.sourceId,
      requiredEvidenceTargets: source.evidenceTargetPlan.requiredEvidenceTargets,
      admittedEvidencePointers: record.result.admittedEvidencePointers
    });
  } catch {
    return { status: "failed", reason: "admission_projection_invalid" };
  }

  const baseline = buildImmutableRunInputs({
    runId: session.runId,
    taskText: task.goal,
    taskAllowsMutation: task.allowsMutation,
    evidences: {}
  });
  const integratedRunInputs = integrateImmutableRunInputs(baseline, projection);
  const reader: EvidenceContentReader = createRestrictedProofEvidenceReader({
    runRoot: session.runRoot,
    projection
  });
  const checkpoint = state.finalCheckpointRecord;
  const expectedPlan = buildSupervisorEvidenceTargetPlan(normContext);
  if (source.evidenceTargetPlan.fingerprint !== expectedPlan.fingerprint) {
    return { status: "failed", reason: "evidence_target_plan_mismatch" };
  }

  const identityFields: PublicationInputIdentityFields = {
    runId: session.runId,
    manifestHash: input.taskManifestHash,
    canonicalTaskFingerprint: taskRead.taskFingerprint,
    normContextIdentity: normContext.normContextIdentity,
    compiledObligationsFingerprint: normContext.compiledObligationsFingerprint,
    profileSourceIdentity: source.profileSourceIdentity,
    profileSourceFingerprint: source.profileSourceFingerprint,
    workspaceRevision: state.workspaceRevision,
    completionClaimIdentity: source.completionClaim.recordId,
    completionCandidateIdentity: source.completionClaim.candidateIdentity,
    finalObservationIdentity: source.finalObservation.observationId,
    finalCheckpointIdentity: source.finalCheckpoint.checkpointId,
    finalCheckpointCreatedAt: checkpoint.createdAt,
    finalGateIdentity: source.finalGate.gateId,
    finalDecisionIdentity: source.finalGate.decisionId,
    admissionSourceIdentity: source.sourceId,
    admissionAttemptIdentity: record.attempt.attemptId,
    admissionResultIdentity: record.result.resultId,
    admissionAuditIdentity: record.audit.auditId,
    evidenceTargetPlanFingerprint: source.evidenceTargetPlan.fingerprint,
    integratedRunInputsFingerprint: fingerprintRunNormValue(integratedRunInputs)
  };

  const compiledObligations = normContext.compiledObligations as CompiledObligationDocument;
  const runInputs = integratedRunInputs as RunInputs;

  return {
    status: "ok",
    inputs: {
      identityFields,
      runInputs,
      compiledObligations,
      task,
      reader,
      finalCheckpoint: {
        checkpointId: checkpoint.checkpointId,
        createdAt: checkpoint.createdAt
      }
    }
  };
}
