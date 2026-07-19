import { createHash } from "node:crypto";
import { relative } from "node:path";
import type { EvidenceContentReader, Verdict } from "../../../contracts/base/types.js";
import type { AdmittedEvidencePointer } from "../../../contracts/proof/evidence-admission/types.js";
import type { WorkspaceRevision } from "../../../contracts/v2/common.js";
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import {
  captureWorkspaceRevision,
  revisionsEqual
} from "../../../runtime/checkpoint/workspace-revision.js";
import {
  buildSupervisorEvidenceTargetPlan,
  replaySupervisorAdmission
} from "../../../runtime/supervisor-evidence-admission/index.js";
import {
  loadSupervisorAdmissionRecords,
  selectCurrentSupervisorAdmission
} from "../../../runtime/supervisor-evidence-admission/store.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import { fingerprintRunNormValue } from "../../../runtime/run-norm-context/model.js";
import {
  auditProofPreviewPair,
  evaluateProofPreviewPair,
  proofPreviewTaskFingerprint,
  type ProofPreviewPair
} from "../../../runtime/proof-preview/index.js";
import { evaluateCompiledRun } from "../../../engine/proof/norm-engine.js";
import { buildProofLedger } from "../../../core/proof-ledger.js";
import {
  buildImmutableRunInputs,
  integrateImmutableRunInputs
} from "../../../core/run-inputs/index.js";
import { buildProofPreviewProjection } from "../../../core/proof-preview/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { SupervisorSession } from "../session.js";
import { buildDurableProcessProjection } from "../session-lifecycle/durable-projection.js";
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
import { createProofPreviewEvidenceReader } from "./evidence-reader.js";
import { readCanonicalProofPreviewTask } from "./canonical-task.js";

export type SupervisorProofPreviewFailureReason =
  | "not_configured"
  | "ownership_missing"
  | "ownership_mismatch"
  | "durable_state_invalid"
  | "current_admission_absent"
  | "admission_not_eligible"
  | "admission_not_fully_admitted"
  | "admission_audit_invalid"
  | "projection_invalid"
  | "evidence_source_invalid"
  | "proof_evaluation_failed"
  | "preview_became_stale";

export type SupervisorProofPreviewResult = {
  operation: "proof_preview";
  status: "evaluated" | "blocked" | "failed" | "stale";
  reason: SupervisorProofPreviewFailureReason | null;
  message: string;
  previewId: string | null;
  runId: string | null;
  admissionSourceId: string | null;
  admissionAttemptId: string | null;
  projectedEvidenceCount: number;
  blockedEvidenceCount: number;
  baselineVerdictStatus: Verdict["status"] | null;
  integratedVerdictStatus: Verdict["status"] | null;
  newlySatisfiedObligationIds: string[];
  stillOpenObligationIds: string[];
  regressedObligationIds: string[];
  previewAuditStatus: "passed" | "failed" | "not_run";
  canonicalDurableFailureReason: string | null;
  mutationPerformed: false;
  proofArtifactsWritten: false;
  finalizationAllowed: false;
  quarantineRequired: boolean;
};

type CurrentAdmission = {
  sourceId: string;
  eligibility: "eligible" | "ineligible";
  decision: "admitted" | "partial" | "rejected" | "ineligible";
  auditStatus: "passed" | "failed";
  attemptId: string;
  resultId: string;
  auditId: string;
  admittedEvidencePointers: readonly AdmittedEvidencePointer[];
  rejectedEvidenceCount: number;
};

export type CurrentProofPreviewState = {
  workspaceRevision: WorkspaceRevision;
  sourceId: string;
  evidenceTargetPlanFingerprint: string;
  requiredEvidenceTargets: readonly {
    evidenceId: string;
    requiredAuthority: "A0" | "A1" | "A2" | "A3" | "A4";
  }[];
  admission: CurrentAdmission | null;
};

type CaptureCurrentProofPreviewStateResult =
  | { status: "ok"; state: CurrentProofPreviewState }
  | {
      status: "failed";
      reason: string;
      message: string;
      canonicalDurableStateInvalid: boolean;
    };

type ProofPreviewServices = {
  confirmOwnership: typeof confirmControlOwnership;
  captureCurrentState: (input: {
    session: SupervisorSession;
    taskManifestHash: string;
    runNormContext: Readonly<RunNormContext>;
  }) => Promise<CaptureCurrentProofPreviewStateResult>;
  createReader: typeof createProofPreviewEvidenceReader;
  evaluatePair: typeof evaluateProofPreviewPair;
  readCanonicalTask: typeof readCanonicalProofPreviewTask;
};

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

const TRANSIENT_DURABLE_FAILURE_REASONS = new Set([
  "repair_control_snapshot_changed",
  "supervisor_admission_workspace_changed",
  "supervisor_admission_workspace_unavailable"
]);

export function proofPreviewDurableFailureRequiresQuarantine(reason: string): boolean {
  return !TRANSIENT_DURABLE_FAILURE_REASONS.has(reason);
}

function failed(input: {
  status?: SupervisorProofPreviewResult["status"];
  reason: SupervisorProofPreviewFailureReason;
  runId?: string | null;
  sourceId?: string | null;
  attemptId?: string | null;
  projectedEvidenceCount?: number;
  blockedEvidenceCount?: number;
  auditStatus?: SupervisorProofPreviewResult["previewAuditStatus"];
  quarantineRequired?: boolean;
  canonicalDurableFailureReason?: string | null;
}): SupervisorProofPreviewResult {
  return {
    operation: "proof_preview",
    status: input.status ?? "blocked",
    reason: input.reason,
    message: `proof preview ${input.reason.replaceAll("_", " ")}`,
    previewId: null,
    runId: input.runId ?? null,
    admissionSourceId: input.sourceId ?? null,
    admissionAttemptId: input.attemptId ?? null,
    projectedEvidenceCount: input.projectedEvidenceCount ?? 0,
    blockedEvidenceCount: input.blockedEvidenceCount ?? 0,
    baselineVerdictStatus: null,
    integratedVerdictStatus: null,
    newlySatisfiedObligationIds: [],
    stillOpenObligationIds: [],
    regressedObligationIds: [],
    previewAuditStatus: input.auditStatus ?? "not_run",
    canonicalDurableFailureReason: input.canonicalDurableFailureReason ?? null,
    mutationPerformed: false,
    proofArtifactsWritten: false,
    finalizationAllowed: false,
    quarantineRequired: input.quarantineRequired ?? false
  };
}

function boundedCanonicalFailureReason(reason: string): string {
  return /^[a-z0-9_:-]{1,160}$/u.test(reason)
    ? reason
    : "canonical_failure_reason_invalid";
}

function recomputeCanonicalTaskFingerprint(
  task: TaskManifest,
  manifestHash: string
): string | null {
  try {
    return proofPreviewTaskFingerprint(task, manifestHash);
  } catch (error) {
    void error;
    return null;
  }
}

export async function captureCurrentProofPreviewState(input: {
  session: SupervisorSession;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}): Promise<CaptureCurrentProofPreviewStateResult> {
  const { session } = input;
  if (session.workspaceRoot === null || session.runRoot === null
      || session.activeRunBinding === null || session.profileResourceRoot === null) {
    return {
      status: "failed",
      reason: "not_configured",
      message: "active run is not configured",
      canonicalDurableStateInvalid: false
    };
  }
  const workspace = await captureWorkspaceRevision(session.workspaceRoot, {
    ignoredPathPrefixes: [
      relative(session.workspaceRoot, session.runRoot).replaceAll("\\", "/")
    ]
  });
  if (workspace.status !== "ok") {
    return {
      status: "failed",
      reason: workspace.reason,
      message: workspace.message,
      canonicalDurableStateInvalid: false
    };
  }
  const sourceHolder: { value: import("../../../contracts/v2/supervisor-admission/types.js").SupervisorAdmissionSource | null } = {
    value: null
  };
  const projection = await buildDurableProcessProjection({
    runRoot: session.runRoot,
    workspaceRoot: session.workspaceRoot,
    confirmedWorkspaceRevision: workspace.revision,
    runId: session.runId,
    durableStateRestored: false,
    expectedNormContext: input.runNormContext,
    expectedManifestHash: input.taskManifestHash,
    activeRunBinding: session.activeRunBinding,
    profileResourceRoot: session.profileResourceRoot,
    onCanonicalAdmissionSource: (source) => { sourceHolder.value = source; }
  });
  if (projection.status !== "ok") {
    return {
      status: "failed",
      reason: projection.reason,
      message: projection.message,
      canonicalDurableStateInvalid: proofPreviewDurableFailureRequiresQuarantine(
        projection.reason
      )
    };
  }
  const source = sourceHolder.value;
  if (source === null) {
    return {
      status: "failed",
      reason: "current_admission_absent",
      message: "canonical admission source is unavailable",
      canonicalDurableStateInvalid: false
    };
  }
  const loaded = await loadSupervisorAdmissionRecords(
    session.runRoot,
    session.runId,
    source
  );
  if (loaded.status !== "ok") {
    return {
      status: "failed",
      reason: loaded.reason,
      message: loaded.message,
      canonicalDurableStateInvalid: true
    };
  }
  const selected = selectCurrentSupervisorAdmission(loaded.records, source);
  if (selected.status !== "ok") {
    return {
      status: "failed",
      reason: selected.reason,
      message: selected.message,
      canonicalDurableStateInvalid: true
    };
  }
  const record = selected.record;
  if (record !== null) {
    const replayed = replaySupervisorAdmission(source);
    if (JSON.stringify(replayed.attempt) !== JSON.stringify(record.attempt)
        || JSON.stringify(replayed.result) !== JSON.stringify(record.result)
        || JSON.stringify(replayed.audit) !== JSON.stringify(record.audit)
        || JSON.stringify(replayed.binding) !== JSON.stringify(record.binding)) {
      return {
        status: "failed",
        reason: "supervisor_admission_replay_mismatch",
        message: "current admission does not match canonical replay",
        canonicalDurableStateInvalid: true
      };
    }
  }
  return {
    status: "ok",
    state: {
      workspaceRevision: workspace.revision,
      sourceId: source.sourceId,
      evidenceTargetPlanFingerprint: source.evidenceTargetPlan.fingerprint,
      requiredEvidenceTargets: source.evidenceTargetPlan.requiredEvidenceTargets,
      admission: record === null ? null : {
        sourceId: record.source.sourceId,
        eligibility: record.eligibility.eligible ? "eligible" : "ineligible",
        decision: record.result.decision,
        auditStatus: record.audit.status,
        attemptId: record.attempt.attemptId,
        resultId: record.result.resultId,
        auditId: record.audit.auditId,
        admittedEvidencePointers: record.result.admittedEvidencePointers,
        rejectedEvidenceCount: record.result.rejectedEvidenceItems.length
      }
    }
  };
}

function freshnessIdentity(state: CurrentProofPreviewState): string {
  return JSON.stringify({
    workspaceRevision: state.workspaceRevision,
    sourceId: state.sourceId,
    evidenceTargetPlanFingerprint: state.evidenceTargetPlanFingerprint,
    attemptId: state.admission?.attemptId ?? null,
    resultId: state.admission?.resultId ?? null,
    auditId: state.admission?.auditId ?? null
  });
}

export function proofPreviewIdentity(input: {
  projectionId: string;
  pairId: string;
  sourceId: string;
  attemptId: string;
  resultId: string;
  auditId: string;
  normContextIdentity: string;
  compiledObligationsFingerprint: string;
  taskFingerprint: string;
  workspaceRevision: WorkspaceRevision;
}): string {
  return `proof_preview_${createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex")}`;
}

async function validateEvidenceSources(
  reader: EvidenceContentReader,
  pairInputs: ReturnType<typeof integrateImmutableRunInputs>,
  projection: ReturnType<typeof buildProofPreviewProjection>
): Promise<boolean> {
  for (const item of projection.items) {
    const pointer = pairInputs.evidences?.[item.targetEvidenceId];
    if (pointer === undefined) return false;
    const read = await reader(pointer);
    if (read.content === null) return false;
  }
  return true;
}

export async function executeSupervisorProofPreview(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  services?: Partial<ProofPreviewServices>;
}): Promise<SupervisorProofPreviewResult> {
  const { session } = input;
  if (session.workspaceRoot === null || session.runRoot === null
      || session.activeRunBinding === null || session.profileResourceRoot === null) {
    return failed({ reason: "not_configured" });
  }
  if (input.ownership === null) {
    return failed({ reason: "ownership_missing", runId: session.runId });
  }
  if (input.ownership.runId !== session.runId
      || input.ownership.sessionId !== session.sessionId) {
    return failed({ reason: "ownership_mismatch", runId: session.runId });
  }
  const services: ProofPreviewServices = {
    confirmOwnership: input.services?.confirmOwnership ?? confirmControlOwnership,
    captureCurrentState: input.services?.captureCurrentState ?? captureCurrentProofPreviewState,
    createReader: input.services?.createReader ?? createProofPreviewEvidenceReader,
    evaluatePair: input.services?.evaluatePair ?? evaluateProofPreviewPair,
    readCanonicalTask: input.services?.readCanonicalTask ?? readCanonicalProofPreviewTask
  };
  const ownership = await services.confirmOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (ownership.status !== "ok") {
    return failed({
      reason: ownership.failure.reason === "ownership_missing"
        ? "ownership_missing"
        : "ownership_mismatch",
      runId: session.runId
    });
  }
  if (!session.durableStateValid || session.mutationsBlocked) {
    return failed({ reason: "durable_state_invalid", runId: session.runId });
  }
  if (input.manifestPath === undefined || input.taskManifest === undefined || input.taskManifestHash === undefined
      || input.runNormContext === undefined) {
    return failed({ reason: "not_configured", runId: session.runId });
  }
  const normContext = input.runNormContext;
  const initialTaskRead = await services.readCanonicalTask({
    manifestPath: input.manifestPath,
    workspaceRoot: session.workspaceRoot
  });
  if (initialTaskRead.status !== "ok") {
    const canonicalReason = boundedCanonicalFailureReason(initialTaskRead.reason);
    return failed({
      status: "failed",
      reason: "durable_state_invalid",
      runId: session.runId,
      quarantineRequired: true,
      canonicalDurableFailureReason: canonicalReason
    });
  }
  if (initialTaskRead.manifestHash !== input.taskManifestHash) {
    return failed({
      status: "failed",
      reason: "durable_state_invalid",
      runId: session.runId,
      quarantineRequired: true,
      canonicalDurableFailureReason: "manifest_changed"
    });
  }
  const initialTaskFingerprint = recomputeCanonicalTaskFingerprint(
    initialTaskRead.task,
    initialTaskRead.manifestHash
  );
  if (initialTaskFingerprint === null
      || initialTaskFingerprint !== initialTaskRead.taskFingerprint) {
    return failed({
      status: "failed",
      reason: "durable_state_invalid",
      runId: session.runId,
      quarantineRequired: true,
      canonicalDurableFailureReason: "canonical_task_fingerprint_mismatch"
    });
  }
  const suppliedTaskFingerprint = recomputeCanonicalTaskFingerprint(
    input.taskManifest,
    input.taskManifestHash
  );
  if (suppliedTaskFingerprint === null || suppliedTaskFingerprint !== initialTaskFingerprint) {
    return failed({ reason: "projection_invalid", runId: session.runId });
  }
  const task = initialTaskRead.task;
  const taskFingerprint = initialTaskFingerprint;
  if (task.taskId !== session.runId
      || normContext.runId !== session.runId
      || normContext.manifestHash !== input.taskManifestHash
      || session.activeRunBinding.runId !== session.runId
      || session.activeRunBinding.manifestHash !== input.taskManifestHash
      || session.activeRunBinding.normContextIdentity !== normContext.normContextIdentity
      || fingerprintRunNormValue(normContext.compiledObligations)
        !== normContext.compiledObligationsFingerprint) {
    return failed({ reason: "durable_state_invalid", runId: session.runId });
  }
  const expectedTargetPlan = buildSupervisorEvidenceTargetPlan(normContext);
  const initial = await services.captureCurrentState({
    session,
    taskManifestHash: input.taskManifestHash,
    runNormContext: normContext
  });
  if (initial.status !== "ok") {
    if (!initial.canonicalDurableStateInvalid
        && initial.reason !== "current_admission_absent") {
      return failed({
        status: "stale",
        reason: "preview_became_stale",
        runId: session.runId
      });
    }
    return failed({
      status: "failed",
      reason: initial.reason === "current_admission_absent"
        ? "current_admission_absent"
        : "durable_state_invalid",
      runId: session.runId,
      quarantineRequired: initial.canonicalDurableStateInvalid,
      canonicalDurableFailureReason: initial.canonicalDurableStateInvalid
        ? boundedCanonicalFailureReason(initial.reason)
        : null
    });
  }
  const state = initial.state;
  if (state.evidenceTargetPlanFingerprint !== expectedTargetPlan.fingerprint) {
    return failed({
      reason: "projection_invalid",
      runId: session.runId,
      sourceId: state.sourceId
    });
  }
  const admission = state.admission;
  if (admission === null) {
    return failed({
      reason: "current_admission_absent",
      runId: session.runId,
      sourceId: state.sourceId
    });
  }
  if (admission.sourceId !== state.sourceId) {
    return failed({
      reason: "projection_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId
    });
  }
  if (admission.eligibility !== "eligible") {
    return failed({
      reason: "admission_not_eligible",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId
    });
  }
  if (admission.decision !== "admitted" || admission.rejectedEvidenceCount !== 0) {
    return failed({
      reason: "admission_not_fully_admitted",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      blockedEvidenceCount: admission.rejectedEvidenceCount
    });
  }
  if (admission.auditStatus !== "passed") {
    return failed({
      reason: "admission_audit_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId
    });
  }
  if (admission.admittedEvidencePointers.length === 0
      || admission.admittedEvidencePointers.some((pointer) =>
        PROCESS_EVIDENCE_IDS.has(pointer.targetEvidenceId))) {
    return failed({
      reason: "projection_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      blockedEvidenceCount: admission.admittedEvidencePointers.length
    });
  }
  let projection;
  try {
    projection = buildProofPreviewProjection({
      sourceAdmissionId: state.sourceId,
      requiredEvidenceTargets: state.requiredEvidenceTargets,
      admittedEvidencePointers: admission.admittedEvidencePointers
    });
  } catch {
    return failed({
      reason: "projection_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      blockedEvidenceCount: admission.admittedEvidencePointers.length
    });
  }
  const baselineRunInputs = buildImmutableRunInputs({
    runId: session.runId,
    taskText: task.goal,
    taskAllowsMutation: task.allowsMutation,
    evidences: {}
  });
  const integratedRunInputs = integrateImmutableRunInputs(baselineRunInputs, projection);
  const projectedReader = services.createReader({ runRoot: session.runRoot, projection });
  let evidenceReadFailed = false;
  const reader: EvidenceContentReader = async (pointer) => {
    try {
      const read = await projectedReader(pointer);
      if (read.content === null) evidenceReadFailed = true;
      return read;
    } catch {
      evidenceReadFailed = true;
      return { content: null, error: "evidence_unreadable" };
    }
  };
  if (!await validateEvidenceSources(reader, integratedRunInputs, projection)) {
    return failed({
      reason: "evidence_source_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      blockedEvidenceCount: projection.items.length
    });
  }
  let pair: ProofPreviewPair;
  try {
    pair = await services.evaluatePair({
      baselineRunInputs,
      integratedRunInputs,
      compiledObligations: normContext.compiledObligations,
      compiledObligationsFingerprint: normContext.compiledObligationsFingerprint,
      task,
      taskFingerprint,
      reader,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger
    });
  } catch {
    return failed({
      status: "failed",
      reason: "proof_evaluation_failed",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length
    });
  }
  if (evidenceReadFailed
      || !await validateEvidenceSources(reader, integratedRunInputs, projection)) {
    return failed({
      reason: "evidence_source_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      blockedEvidenceCount: projection.items.length
    });
  }
  let pairAudit;
  try {
    pairAudit = await auditProofPreviewPair({
      pair,
      baselineRunInputs,
      integratedRunInputs,
      compiledObligations: normContext.compiledObligations,
      compiledObligationsFingerprint: normContext.compiledObligationsFingerprint,
      task,
      taskManifestHash: input.taskManifestHash,
      taskFingerprint,
      reader,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger
    });
  } catch (error) {
    void error;
    pairAudit = { status: "failed" as const, issueIds: ["pair_audit_failed"] };
  }
  if (pairAudit.status !== "passed") {
    return failed({
      status: "failed",
      reason: "proof_evaluation_failed",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      auditStatus: "failed"
    });
  }
  if (evidenceReadFailed
      || !await validateEvidenceSources(reader, integratedRunInputs, projection)) {
    return failed({
      reason: "evidence_source_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      blockedEvidenceCount: projection.items.length
    });
  }
  const validated = pairAudit.validated;
  const finalTaskRead = await services.readCanonicalTask({
    manifestPath: input.manifestPath,
    workspaceRoot: session.workspaceRoot
  });
  if (finalTaskRead.status !== "ok") {
    return failed({
      status: "failed",
      reason: "durable_state_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      quarantineRequired: true,
      canonicalDurableFailureReason: boundedCanonicalFailureReason(finalTaskRead.reason)
    });
  }
  const finalTaskFingerprint = recomputeCanonicalTaskFingerprint(
    finalTaskRead.task,
    finalTaskRead.manifestHash
  );
  if (finalTaskFingerprint === null
      || finalTaskFingerprint !== finalTaskRead.taskFingerprint) {
    return failed({
      status: "failed",
      reason: "durable_state_invalid",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length,
      quarantineRequired: true,
      canonicalDurableFailureReason: "canonical_task_fingerprint_mismatch"
    });
  }
  if (finalTaskRead.manifestHash !== initialTaskRead.manifestHash
      || finalTaskFingerprint !== taskFingerprint) {
    return failed({
      status: "stale",
      reason: "preview_became_stale",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length
    });
  }
  const final = await services.captureCurrentState({
    session,
    taskManifestHash: input.taskManifestHash,
    runNormContext: normContext
  });
  if (final.status !== "ok") {
    if (final.canonicalDurableStateInvalid) {
      return failed({
        status: "failed",
        reason: "durable_state_invalid",
        runId: session.runId,
        sourceId: state.sourceId,
        attemptId: admission.attemptId,
        projectedEvidenceCount: projection.items.length,
        quarantineRequired: true,
        canonicalDurableFailureReason: boundedCanonicalFailureReason(final.reason)
      });
    }
    return failed({
      status: "stale",
      reason: "preview_became_stale",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length
    });
  }
  if (!revisionsEqual(state.workspaceRevision, final.state.workspaceRevision)
      || freshnessIdentity(state) !== freshnessIdentity(final.state)) {
    return failed({
      status: "stale",
      reason: "preview_became_stale",
      runId: session.runId,
      sourceId: state.sourceId,
      attemptId: admission.attemptId,
      projectedEvidenceCount: projection.items.length
    });
  }
  const previewId = proofPreviewIdentity({
    projectionId: projection.projectionId,
    pairId: validated.pairId,
    sourceId: state.sourceId,
    attemptId: admission.attemptId,
    resultId: admission.resultId,
    auditId: admission.auditId,
    normContextIdentity: normContext.normContextIdentity,
    compiledObligationsFingerprint: normContext.compiledObligationsFingerprint,
    taskFingerprint,
    workspaceRevision: state.workspaceRevision
  });
  return {
    operation: "proof_preview",
    status: "evaluated",
    reason: null,
    message: "proof preview evaluated in memory",
    previewId,
    runId: session.runId,
    admissionSourceId: state.sourceId,
    admissionAttemptId: admission.attemptId,
    projectedEvidenceCount: projection.items.length,
    blockedEvidenceCount: 0,
    baselineVerdictStatus: validated.baselineVerdictStatus,
    integratedVerdictStatus: validated.integratedVerdictStatus,
    newlySatisfiedObligationIds: [...validated.delta.newlySatisfiedObligationIds],
    stillOpenObligationIds: [...validated.delta.stillOpenObligationIds],
    regressedObligationIds: [...validated.delta.regressedObligationIds],
    previewAuditStatus: "passed",
    canonicalDurableFailureReason: null,
    mutationPerformed: false,
    proofArtifactsWritten: false,
    finalizationAllowed: false,
    quarantineRequired: false
  };
}
