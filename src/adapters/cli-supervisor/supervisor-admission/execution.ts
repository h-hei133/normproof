import type { SupervisorSession } from "../session.js";
import { buildDurableProcessProjection } from "../session-lifecycle/durable-projection.js";
import {
  buildSupervisorAdmission,
  type SupervisorAdmissionSource
} from "../../../runtime/supervisor-evidence-admission/index.js";
import { deriveCompletionCandidateIdentity } from "../../../runtime/agent-completion/candidate.js";
import { storeSupervisorAdmissionRecord } from "../../../runtime/supervisor-evidence-admission/store.js";
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";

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
    mutationPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export async function executeSupervisorAdmission(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
}): Promise<SupervisorAdmissionExecutionResult> {
  if (input.session.runRoot === null || input.session.activeRunBinding === null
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
  const sourceHolder: { value: SupervisorAdmissionSource | null } = { value: null };
  const projection = await buildDurableProcessProjection({
    runRoot: input.session.runRoot,
    runId: input.session.runId,
    durableStateRestored: false,
    activeRunBinding: input.session.activeRunBinding,
    profileResourceRoot: input.session.profileResourceRoot,
    onCanonicalAdmissionSource: (value) => { sourceHolder.value = value; }
  });
  if (projection.status !== "ok") return failed(projection.reason, projection.message);
  const source = sourceHolder.value;
  if (source === null) return failed("supervisor_admission_source_missing", "canonical Supervisor admission source was not built");
  const built = buildSupervisorAdmission(source);
  const binding = {
    runId: source.runId,
    manifestHash: source.manifestHash,
    normContextIdentity: source.normContextIdentity,
    profileSourceFingerprint: source.profileSourceFingerprint,
    completionClaimRecordId: source.completionClaim?.meta.recordId ?? null,
    completionCandidateIdentity: source.completionCandidate === null
      ? null
      : deriveCompletionCandidateIdentity(source.completionCandidate),
    finalCheckpointId: source.finalCheckpoint?.checkpointId ?? null,
    finalGateId: source.finalGate?.gateId ?? null,
    finalGateDecisionId: source.finalGate?.decisionId ?? null,
    finalObservationId: source.finalObservation?.observationId ?? null,
    requiredVerificationRecordIds: built.eligibility.requiredVerificationRecordIds,
    sourceStateFingerprint: source.sourceStateFingerprint,
    attemptId: built.output.attempt.attemptId,
    resultId: built.output.result.resultId,
    auditId: built.output.audit.auditId,
    proofEvidence: false as const,
    proofTruth: false as const
  };
  const stored = await storeSupervisorAdmissionRecord({
    runRoot: input.session.runRoot,
    eligibility: built.eligibility,
    attempt: built.output.attempt,
    result: built.output.result,
    audit: built.output.audit,
    binding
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
