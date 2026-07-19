import type { EvidenceContentReader, RunInputs } from "../../../contracts/base/types.js";
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import { revisionsEqual } from "../../../runtime/checkpoint/workspace-revision.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import { fingerprintRunNormValue } from "../../../runtime/run-norm-context/model.js";
import { buildSupervisorEvidenceTargetPlan } from "../../../runtime/supervisor-evidence-admission/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { buildProofEvidenceProjection } from "../../../core/proof-evidence-projection/index.js";
import { buildImmutableRunInputs, integrateImmutableRunInputs } from "../../../core/run-inputs/index.js";
import { canonicalJsonText, identityFromCanonicalValue } from "../../../core/canonical-json.js";
import { buildProofLedger } from "../../../core/proof-ledger.js";
import { evaluateCompiledRun } from "../../../engine/proof/norm-engine.js";
import {
  constructAuditedProofPublicationCandidate,
  type AuditedProofPublicationCandidateResult
} from "../../../runtime/proof-publication-candidate/index.js";
import { validateProofPublicationCandidateResult } from "../../../contracts/proof-publication-candidate/validators.js";
import type { SupervisorSession } from "../session.js";
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
import {
  canonicalProofTaskFingerprint,
  readCanonicalProofTask
} from "../proof-evaluation/canonical-task.js";
import {
  captureCurrentProofEvaluationState,
  type CaptureCurrentProofEvaluationStateResult,
  type CurrentProofEvaluationState
} from "../proof-evaluation/current-state.js";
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

type ProofPublicationCandidateServices = {
  confirmOwnership: typeof confirmControlOwnership;
  captureCurrentState: (input: {
    session: SupervisorSession;
    taskManifestHash: string;
    runNormContext: Readonly<RunNormContext>;
  }) => Promise<CaptureCurrentProofEvaluationStateResult>;
  createReader: typeof createRestrictedProofEvidenceReader;
  readCanonicalTask: typeof readCanonicalProofTask;
  evaluateProof: typeof evaluateCompiledRun;
  buildLedger: typeof buildProofLedger;
};

function boundedReason(reason: string): string {
  return /^[a-z][a-z0-9_:-]{0,159}$/u.test(reason)
    ? reason
    : "canonical_failure_reason_invalid";
}

function nonReady(
  status: "blocked" | "stale" | "failed",
  reason: string,
  issueIds: readonly string[] = []
): AuditedProofPublicationCandidateResult {
  return validateProofPublicationCandidateResult({
    status,
    reason: boundedReason(reason),
    issueIds,
    durableMutationPerformed: false,
    proofArtifactsWritten: false
  }) as AuditedProofPublicationCandidateResult;
}

function currentStateFailure(
  result: Exclude<CaptureCurrentProofEvaluationStateResult, { status: "ok" }>
): AuditedProofPublicationCandidateResult {
  if (result.canonicalDurableStateInvalid) {
    return nonReady("failed", result.reason, ["canonical_durable_state_invalid"]);
  }
  if (result.reason === "current_admission_absent") {
    return nonReady("blocked", "current_admission_absent");
  }
  return nonReady("stale", "canonical_state_changed");
}

function stateIdentity(state: CurrentProofEvaluationState): string {
  const record = state.admissionRecord;
  return identityFromCanonicalValue("current-proof-evaluation-state", {
    workspaceRevision: state.workspaceRevision,
    sourceId: state.source.sourceId,
    sourceStateFingerprint: state.source.sourceStateFingerprint,
    durableSourceFingerprint: state.source.durableSourceFingerprint,
    manifestHash: state.source.manifestHash,
    normContextIdentity: state.source.normContextIdentity,
    profileSourceIdentity: state.source.profileSourceIdentity,
    profileSourceFingerprint: state.source.profileSourceFingerprint,
    activeRunBinding: state.source.activeRunBinding,
    completionClaim: state.source.completionClaim,
    completionCandidate: state.source.completionCandidate,
    finalObservation: state.source.finalObservation,
    finalCheckpoint: state.source.finalCheckpoint,
    finalGate: state.source.finalGate,
    evidenceTargetPlanFingerprint: state.source.evidenceTargetPlan.fingerprint,
    admissionAttemptIdentity: record?.attempt.attemptId ?? null,
    admissionResultIdentity: record?.result.resultId ?? null,
    admissionAuditIdentity: record?.audit.auditId ?? null,
    finalCheckpointCreatedAt: state.finalCheckpointRecord?.createdAt ?? null
  });
}

function canonicalFinalBindingIssues(input: {
  state: CurrentProofEvaluationState;
  session: SupervisorSession;
  manifestHash: string;
  normContext: Readonly<RunNormContext>;
}): string[] {
  const { state, session } = input;
  const { source, finalCheckpointRecord: checkpoint } = state;
  const claim = source.completionClaim;
  const candidate = source.completionCandidate;
  const observation = source.finalObservation;
  const finalCheckpoint = source.finalCheckpoint;
  const gate = source.finalGate;
  if (session.activeRunBinding === null || claim === null || candidate === null
      || observation === null || finalCheckpoint === null || checkpoint === null || gate === null) {
    return ["canonical_final_component_missing"];
  }
  const issues: string[] = [];
  if (source.runId !== session.runId || source.manifestHash !== input.manifestHash
      || source.normContextIdentity !== input.normContext.normContextIdentity
      || source.profileSourceIdentity !== session.activeRunBinding.profileSourceIdentity
      || source.profileSourceFingerprint !== session.activeRunBinding.profileSourceFingerprint
      || !source.profileSourceConfirmed) issues.push("canonical_source_binding_mismatch");
  if (canonicalJsonText(source.activeRunBinding) !== canonicalJsonText(session.activeRunBinding)) {
    issues.push("active_run_binding_mismatch");
  }
  if (!revisionsEqual(source.confirmedWorkspaceRevision, state.workspaceRevision)) {
    issues.push("workspace_revision_mismatch");
  }
  if (claim.runId !== session.runId || candidate.runId !== session.runId
      || claim.candidateIdentity !== observation.candidateIdentity
      || claim.recordId !== observation.completionClaimRecordId) {
    issues.push("completion_candidate_binding_mismatch");
  }
  if (observation.finalCheckpointId !== finalCheckpoint.checkpointId
      || observation.finalCheckpointId !== checkpoint.checkpointId
      || finalCheckpoint.runId !== session.runId
      || finalCheckpoint.kind !== checkpoint.kind
      || finalCheckpoint.taskManifestHash !== checkpoint.taskManifestHash
      || finalCheckpoint.taskManifestHash !== input.manifestHash
      || !revisionsEqual(finalCheckpoint.workspaceRevision, checkpoint.workspaceRevision)
      || !revisionsEqual(finalCheckpoint.workspaceRevision, state.workspaceRevision)) {
    issues.push("final_checkpoint_binding_mismatch");
  }
  if (observation.finalGateId !== gate.gateId) issues.push("final_gate_binding_mismatch");
  if (observation.runId !== session.runId || observation.manifestHash !== input.manifestHash
      || observation.normContextIdentity !== input.normContext.normContextIdentity
      || observation.eligibility !== "eligible"
      || !revisionsEqual(observation.finalWorkspaceRevision, state.workspaceRevision)) {
    issues.push("final_observation_binding_mismatch");
  }
  return issues;
}

async function validateEvidenceSources(
  reader: EvidenceContentReader,
  inputs: RunInputs,
  targetIds: readonly string[]
): Promise<boolean> {
  for (const targetId of targetIds) {
    const pointer = inputs.evidences?.[targetId];
    if (pointer === undefined) return false;
    try {
      const read = await reader(pointer);
      if (read.content === null) return false;
    } catch (error) {
      void error;
      return false;
    }
  }
  return true;
}

export async function executeSupervisorProofPublicationCandidate(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  services?: Partial<ProofPublicationCandidateServices>;
}): Promise<AuditedProofPublicationCandidateResult> {
  const { session } = input;
  if (session.workspaceRoot === null || session.runRoot === null
      || session.activeRunBinding === null || session.profileResourceRoot === null) {
    return nonReady("blocked", "not_configured");
  }
  if (input.ownership === null) return nonReady("blocked", "ownership_missing");
  if (input.ownership.runId !== session.runId || input.ownership.sessionId !== session.sessionId) {
    return nonReady("blocked", "ownership_mismatch");
  }
  const services: ProofPublicationCandidateServices = {
    confirmOwnership: input.services?.confirmOwnership ?? confirmControlOwnership,
    captureCurrentState: input.services?.captureCurrentState ?? captureCurrentProofEvaluationState,
    createReader: input.services?.createReader ?? createRestrictedProofEvidenceReader,
    readCanonicalTask: input.services?.readCanonicalTask ?? readCanonicalProofTask,
    evaluateProof: input.services?.evaluateProof ?? evaluateCompiledRun,
    buildLedger: input.services?.buildLedger ?? buildProofLedger
  };
  const ownership = await services.confirmOwnership({ runRoot: session.runRoot, ownership: input.ownership });
  if (ownership.status !== "ok") {
    return nonReady("blocked", ownership.failure.reason === "ownership_missing"
      ? "ownership_missing"
      : "ownership_mismatch");
  }
  if (!session.durableStateValid || session.mutationsBlocked) {
    return nonReady("failed", "durable_state_invalid", ["session_durable_state_invalid"]);
  }
  if (input.manifestPath === undefined || input.taskManifest === undefined
      || input.taskManifestHash === undefined || input.runNormContext === undefined) {
    return nonReady("blocked", "not_configured");
  }
  const normContext = input.runNormContext;
  const initialTask = await services.readCanonicalTask({
    manifestPath: input.manifestPath,
    workspaceRoot: session.workspaceRoot
  });
  if (initialTask.status !== "ok") return nonReady("failed", initialTask.reason, ["canonical_task_invalid"]);
  const recomputedTaskFingerprint = canonicalProofTaskFingerprint(initialTask.task, initialTask.manifestHash);
  if (initialTask.manifestHash !== input.taskManifestHash
      || initialTask.taskFingerprint !== recomputedTaskFingerprint) {
    return nonReady("failed", "canonical_task_binding_invalid", ["canonical_task_fingerprint_mismatch"]);
  }
  if (canonicalProofTaskFingerprint(input.taskManifest, input.taskManifestHash)
      !== initialTask.taskFingerprint) {
    return nonReady("blocked", "supplied_task_mismatch");
  }
  const task = initialTask.task;
  if (task.taskId !== session.runId
      || normContext.runId !== session.runId
      || normContext.manifestHash !== input.taskManifestHash
      || session.activeRunBinding.runId !== session.runId
      || session.activeRunBinding.manifestHash !== input.taskManifestHash
      || session.activeRunBinding.normContextIdentity !== normContext.normContextIdentity
      || fingerprintRunNormValue(normContext.compiledObligations)
        !== normContext.compiledObligationsFingerprint) {
    return nonReady("failed", "canonical_binding_invalid", ["canonical_input_binding_mismatch"]);
  }
  const initial = await services.captureCurrentState({
    session,
    taskManifestHash: input.taskManifestHash,
    runNormContext: normContext
  });
  if (initial.status !== "ok") return currentStateFailure(initial);
  const state = initial.state;
  const source = state.source;
  const record = state.admissionRecord;
  const expectedPlan = buildSupervisorEvidenceTargetPlan(normContext);
  const finalBindingIssues = canonicalFinalBindingIssues({
    state,
    session,
    manifestHash: input.taskManifestHash,
    normContext
  });
  if (finalBindingIssues.length > 0) {
    return nonReady("failed", "canonical_final_binding_invalid", finalBindingIssues);
  }
  if (source.sourceId !== record?.source.sourceId
      || source.evidenceTargetPlan.fingerprint !== expectedPlan.fingerprint) {
    return nonReady("blocked", "current_admission_mismatch");
  }
  if (source.completionClaim === null || source.completionCandidate === null
      || source.finalObservation === null || source.finalObservation.eligibility !== "eligible"
      || source.finalCheckpoint === null || state.finalCheckpointRecord === null
      || source.finalGate === null) {
    return nonReady("blocked", "final_candidate_ineligible");
  }
  if (!record.eligibility.eligible) return nonReady("blocked", "admission_not_eligible");
  if (record.result.decision !== "admitted" || record.result.rejectedEvidenceItems.length !== 0) {
    return nonReady("blocked", "admission_not_fully_admitted");
  }
  if (record.audit.status !== "passed") return nonReady("blocked", "admission_audit_invalid");
  if (record.result.admittedEvidencePointers.length === 0
      || record.result.admittedEvidencePointers.some((pointer) =>
        PROCESS_EVIDENCE_IDS.has(pointer.targetEvidenceId))) {
    return nonReady("blocked", "admission_projection_invalid");
  }
  let projection;
  try {
    projection = buildProofEvidenceProjection({
      sourceAdmissionId: source.sourceId,
      requiredEvidenceTargets: source.evidenceTargetPlan.requiredEvidenceTargets,
      admittedEvidencePointers: record.result.admittedEvidencePointers
    });
  } catch (error) {
    void error;
    return nonReady("blocked", "admission_projection_invalid");
  }
  const baseline = buildImmutableRunInputs({
    runId: session.runId,
    taskText: task.goal,
    taskAllowsMutation: task.allowsMutation,
    evidences: {}
  });
  const integratedRunInputs = integrateImmutableRunInputs(baseline, projection);
  const reader = services.createReader({ runRoot: session.runRoot, projection });
  const targetIds = projection.items.map((item) => item.targetEvidenceId);
  if (!await validateEvidenceSources(reader, integratedRunInputs, targetIds)) {
    return nonReady("failed", "evidence_source_invalid", ["admitted_evidence_unavailable"]);
  }
  const checkpoint = state.finalCheckpointRecord;
  const candidate = await constructAuditedProofPublicationCandidate({
    identityFields: {
      runId: session.runId,
      manifestHash: input.taskManifestHash,
      canonicalTaskFingerprint: initialTask.taskFingerprint,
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
    },
    runInputs: integratedRunInputs,
    compiledObligations: normContext.compiledObligations,
    task,
    reader,
    evaluateProof: services.evaluateProof,
    buildLedger: services.buildLedger,
    finalCheckpoint: { checkpointId: checkpoint.checkpointId, createdAt: checkpoint.createdAt }
  });
  if (candidate.status !== "ready") return candidate;
  if (!await validateEvidenceSources(reader, integratedRunInputs, targetIds)) {
    return nonReady("stale", "evidence_source_changed");
  }
  const finalTask = await services.readCanonicalTask({
    manifestPath: input.manifestPath,
    workspaceRoot: session.workspaceRoot
  });
  if (finalTask.status !== "ok") return nonReady("failed", finalTask.reason, ["canonical_task_invalid"]);
  if (finalTask.manifestHash !== initialTask.manifestHash
      || finalTask.taskFingerprint !== initialTask.taskFingerprint
      || canonicalJsonText(finalTask.task) !== canonicalJsonText(initialTask.task)) {
    return nonReady("stale", "canonical_task_changed");
  }
  const final = await services.captureCurrentState({
    session,
    taskManifestHash: input.taskManifestHash,
    runNormContext: normContext
  });
  if (final.status !== "ok") return currentStateFailure(final);
  if (!revisionsEqual(state.workspaceRevision, final.state.workspaceRevision)
      || stateIdentity(state) !== stateIdentity(final.state)) {
    return nonReady("stale", "canonical_state_changed");
  }
  return candidate;
}
