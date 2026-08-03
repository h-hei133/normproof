import type { SupervisorSession } from "../session.js";
import { buildDurableProcessProjection } from "../session-lifecycle/durable-projection.js";
import {
  replaySupervisorAdmission,
  type SupervisorAdmissionSource
} from "../../../runtime/supervisor-evidence-admission/index.js";
import { storeSupervisorAdmissionRecord } from "../../../runtime/supervisor-evidence-admission/store.js";
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import { captureWorkspaceRevision } from "../../../runtime/checkpoint/workspace-revision.js";
import { relative } from "node:path";

export type SupervisorAdmissionExecutionResult = {
  operation: "supervisor_admission";
  status: "stored" | "reused" | "blocked" | "failed";
  reason?: string;
  message: string;
  attemptId: string | null;
  decision: "admitted" | "partial" | "rejected" | "ineligible" | null;
  eligibility: "eligible" | "ineligible" | null;
  admittedCount: number;
  rejectedCount: number;
  auditStatus: "passed" | "failed" | null;
  mutationPerformed: boolean;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

function failed(reason: string, message: string, status: "failed" | "blocked" = "failed"): SupervisorAdmissionExecutionResult {
  return {
    operation: "supervisor_admission",
    status,
    reason,
    message,
    attemptId: null,
    decision: null,
    eligibility: null,
    admittedCount: 0,
    rejectedCount: 0,
    auditStatus: null,
    mutationPerformed: reason === "supervisor_admission_write_unknown",
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export async function executeSupervisorAdmission(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
}): Promise<SupervisorAdmissionExecutionResult> {
  if (input.session.runRoot === null || input.session.workspaceRoot === null
      || input.session.activeRunBinding === null
      || input.session.profileResourceRoot === null) {
    return failed("supervisor_admission_not_configured", "Supervisor admission requires an active durable run binding");
  }
  if (input.ownership === null) return failed("ownership_missing", "Supervisor admission requires current session ownership", "blocked");
  if (input.ownership.runId !== input.session.runId
      || input.ownership.sessionId !== input.session.sessionId) {
    return failed("ownership_mismatch", "Supervisor admission ownership belongs to another session", "blocked");
  }
  if (!input.session.durableStateValid || input.session.mutationsBlocked) {
    return failed("durable_state_invalid", "Supervisor admission is blocked by invalid durable state", "blocked");
  }
  const initialWorkspace = await captureWorkspaceRevision(input.session.workspaceRoot, {
    ignoredPathPrefixes: [relative(input.session.workspaceRoot, input.session.runRoot).replaceAll("\\", "/")]
  });
  if (initialWorkspace.status !== "ok") {
    return failed("supervisor_admission_workspace_unavailable", "current workspace revision could not be confirmed");
  }
  const sourceHolder: { value: SupervisorAdmissionSource | null } = { value: null };
  const projection = await buildDurableProcessProjection({
    runRoot: input.session.runRoot,
    workspaceRoot: input.session.workspaceRoot,
    confirmedWorkspaceRevision: initialWorkspace.revision,
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    durableStateRestored: false,
    activeRunBinding: input.session.activeRunBinding,
    profileResourceRoot: input.session.profileResourceRoot,
    onCanonicalAdmissionSource: (value) => { sourceHolder.value = value; }
  });
  if (projection.status !== "ok") return failed(projection.reason, projection.message);
  const source = sourceHolder.value;
  if (source === null) return failed("supervisor_admission_source_missing", "canonical Supervisor admission source was not built");
  const stored = await storeSupervisorAdmissionRecord({
    runRoot: input.session.runRoot,
    source,
    beforePublish: async (recordId) => {
      const finalSourceHolder: { value: SupervisorAdmissionSource | null } = { value: null };
      const confirmed = await buildDurableProcessProjection({
        runRoot: input.session.runRoot!,
        workspaceRoot: input.session.workspaceRoot!,
        runId: input.session.runId,
        sessionId: input.session.sessionId,
        durableStateRestored: false,
        activeRunBinding: input.session.activeRunBinding!,
        profileResourceRoot: input.session.profileResourceRoot!,
        ignoredAdmissionStagingRecordId: recordId,
        onCanonicalAdmissionSource: (value) => { finalSourceHolder.value = value; }
      });
      if (confirmed.status !== "ok") return confirmed;
      return finalSourceHolder.value?.sourceId === source.sourceId
        ? { status: "ok" as const }
        : {
            status: "failed" as const,
            reason: "supervisor_admission_source_changed",
            message: "workspace or canonical durable source changed before publication"
          };
    },
    afterPublish: async () => {
      const confirmedSource: { value: SupervisorAdmissionSource | null } = { value: null };
      const confirmed = await buildDurableProcessProjection({
        runRoot: input.session.runRoot!,
        workspaceRoot: input.session.workspaceRoot!,
        runId: input.session.runId,
        sessionId: input.session.sessionId,
        durableStateRestored: false,
        activeRunBinding: input.session.activeRunBinding!,
        profileResourceRoot: input.session.profileResourceRoot!,
        onCanonicalAdmissionSource: (value) => { confirmedSource.value = value; }
      });
      if (confirmed.status !== "ok") return confirmed;
      if (confirmedSource.value?.sourceId !== source.sourceId
          || !confirmed.projection.supervisorAdmissionPresent
          || confirmed.projection.supervisorAdmissionAttemptId !== replaySupervisorAdmission(source).attempt.attemptId) {
        return {
          status: "failed" as const,
          reason: "supervisor_admission_current_record_mismatch",
          message: "published Supervisor admission is not the current record"
        };
      }
      return { status: "ok" as const };
    }
  });
  if (stored.status !== "ok") return failed(stored.reason, stored.message);
  return {
    operation: "supervisor_admission",
    status: stored.reused ? "reused" : "stored",
    message: stored.reused
      ? "Supervisor admission record reused"
      : "Supervisor admission record stored",
    attemptId: stored.record.attempt.attemptId,
    decision: stored.record.result.decision,
    eligibility: stored.record.eligibility.eligible ? "eligible" : "ineligible",
    admittedCount: stored.record.result.admittedEvidencePointers.length,
    rejectedCount: stored.record.result.rejectedEvidenceItems.length,
    auditStatus: stored.record.audit.status,
    mutationPerformed: !stored.reused,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}
