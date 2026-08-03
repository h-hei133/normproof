import { relative } from "node:path";
import type { WorkspaceRevision } from "../../../contracts/v2/common.js";
import type {
  SupervisorAdmissionRecord,
  SupervisorAdmissionSource
} from "../../../contracts/v2/supervisor-admission/types.js";
import type { CheckpointRecord } from "../../../contracts/v2/checkpoint/types.js";
import { canonicalJsonText } from "../../../core/canonical-json.js";
import { captureWorkspaceRevision } from "../../../runtime/checkpoint/workspace-revision.js";
import { loadCheckpointRecord } from "../../../runtime/checkpoint/checkpoint-store.js";
import { replaySupervisorAdmission } from "../../../runtime/supervisor-evidence-admission/index.js";
import {
  loadSupervisorAdmissionRecords,
  selectCurrentSupervisorAdmission
} from "../../../runtime/supervisor-evidence-admission/store.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { SupervisorSession } from "../session.js";
import { buildDurableProcessProjection } from "../session-lifecycle/durable-projection.js";

const TRANSIENT_DURABLE_FAILURE_REASONS = new Set([
  "repair_control_snapshot_changed",
  "supervisor_admission_workspace_changed",
  "supervisor_admission_workspace_unavailable"
]);

export type CurrentProofEvaluationState = Readonly<{
  workspaceRevision: WorkspaceRevision;
  source: SupervisorAdmissionSource;
  admissionRecord: SupervisorAdmissionRecord | null;
  finalCheckpointRecord: CheckpointRecord | null;
}>;

export type CaptureCurrentProofEvaluationStateResult =
  | Readonly<{ status: "ok"; state: CurrentProofEvaluationState }>
  | Readonly<{
      status: "failed";
      reason: string;
      message: string;
      canonicalDurableStateInvalid: boolean;
    }>;

export function canonicalDurableFailureRequiresQuarantine(reason: string): boolean {
  return !TRANSIENT_DURABLE_FAILURE_REASONS.has(reason);
}

export async function captureCurrentProofEvaluationState(input: {
  session: SupervisorSession;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}): Promise<CaptureCurrentProofEvaluationStateResult> {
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
    ignoredPathPrefixes: [relative(session.workspaceRoot, session.runRoot).replaceAll("\\", "/")]
  });
  if (workspace.status !== "ok") {
    return {
      status: "failed",
      reason: workspace.reason,
      message: workspace.message,
      canonicalDurableStateInvalid: false
    };
  }
  const sourceHolder: { value: SupervisorAdmissionSource | null } = { value: null };
  const projection = await buildDurableProcessProjection({
    runRoot: session.runRoot,
    workspaceRoot: session.workspaceRoot,
    confirmedWorkspaceRevision: workspace.revision,
    runId: session.runId,
    sessionId: session.sessionId,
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
      canonicalDurableStateInvalid: canonicalDurableFailureRequiresQuarantine(projection.reason)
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
  const loaded = await loadSupervisorAdmissionRecords(session.runRoot, session.runId, source);
  if (loaded.status !== "ok") {
    return { ...loaded, canonicalDurableStateInvalid: true };
  }
  const selected = selectCurrentSupervisorAdmission(loaded.records, source);
  if (selected.status !== "ok") {
    return { ...selected, canonicalDurableStateInvalid: true };
  }
  const admissionRecord = selected.record;
  if (admissionRecord !== null) {
    const replayed = replaySupervisorAdmission(source);
    if (canonicalJsonText(replayed.attempt) !== canonicalJsonText(admissionRecord.attempt)
        || canonicalJsonText(replayed.result) !== canonicalJsonText(admissionRecord.result)
        || canonicalJsonText(replayed.audit) !== canonicalJsonText(admissionRecord.audit)
        || canonicalJsonText(replayed.binding) !== canonicalJsonText(admissionRecord.binding)) {
      return {
        status: "failed",
        reason: "supervisor_admission_replay_mismatch",
        message: "current admission does not match canonical replay",
        canonicalDurableStateInvalid: true
      };
    }
  }
  let finalCheckpointRecord: CheckpointRecord | null = null;
  if (source.finalCheckpoint !== null) {
    const loadedCheckpoint = await loadCheckpointRecord(
      session.runRoot,
      source.finalCheckpoint.checkpointId,
      session.runId
    );
    if (loadedCheckpoint.status !== "ok") {
      return { ...loadedCheckpoint, canonicalDurableStateInvalid: true };
    }
    finalCheckpointRecord = loadedCheckpoint.record;
    if (finalCheckpointRecord.kind !== source.finalCheckpoint.kind
        || finalCheckpointRecord.taskManifestHash !== source.finalCheckpoint.taskManifestHash
        || canonicalJsonText(finalCheckpointRecord.workspaceRevision)
          !== canonicalJsonText(source.finalCheckpoint.workspaceRevision)) {
      return {
        status: "failed",
        reason: "final_checkpoint_binding_mismatch",
        message: "canonical final checkpoint does not match admission source",
        canonicalDurableStateInvalid: true
      };
    }
  }
  return {
    status: "ok",
    state: { workspaceRevision: workspace.revision, source, admissionRecord, finalCheckpointRecord }
  };
}
