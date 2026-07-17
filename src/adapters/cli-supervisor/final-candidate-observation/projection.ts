import type { LoadedCompletionClaimRecord } from "../../../runtime/agent-completion/index.js";
import type { CheckpointRecord } from "../../../contracts/v2/checkpoint/index.js";
import type { FinalCandidateObservation } from "../../../runtime/final-candidate-observation/index.js";
import type { StoredVerificationRecord } from "../../../runtime/verification/verification-store.js";

export type FinalObservationProjection = {
  currentFinalObservationId: string | null;
  currentFinalVerificationEligibility: "eligible" | "ineligible" | null;
  currentFinalObservationCheckpointId: string | null;
  currentFinalObservationGateId: string | null;
  currentFinalObservationGateStatus: string | null;
};

const emptyProjection: FinalObservationProjection = {
  currentFinalObservationId: null,
  currentFinalVerificationEligibility: null,
  currentFinalObservationCheckpointId: null,
  currentFinalObservationGateId: null,
  currentFinalObservationGateStatus: null
};

export function projectFinalObservation(input: {
  runId: string;
  manifestHash: string | null;
  normContextIdentity: string | null;
  requiredFinalCommandIds: string[] | null;
  records: FinalCandidateObservation[];
  currentClaim: LoadedCompletionClaimRecord | null;
  checkpoints: CheckpointRecord[];
  verification: StoredVerificationRecord[];
  latestGate:
    | { status: "ok"; record: { packet: { checkpointId: string; status: string }; meta: { gateId: string; selectedVerificationRecordIds: string[] } } }
    | { status: "missing" | "failed" };
}):
  | { status: "ok"; projection: FinalObservationProjection }
  | { status: "failed"; reason: string; message: string } {
  if (input.currentClaim === null) {
    return input.records.length === 0
      ? { status: "ok", projection: emptyProjection }
      : { status: "failed", reason: "final_observation_binding_invalid", message: "final observation has no current CompletionClaim" };
  }
  const current = input.records.filter(
    ({ candidateIdentity }) => candidateIdentity === input.currentClaim!.meta.candidateIdentity
  );
  if (current.length === 0) {
    return input.records.length === 0
      ? { status: "ok", projection: emptyProjection }
      : { status: "failed", reason: "final_observation_binding_invalid", message: "final observation does not bind the current CompletionClaim" };
  }
  if (current.length !== 1 || input.records.length !== 1) {
    return { status: "failed", reason: "final_observation_ambiguous", message: "current completion candidate has multiple final observations" };
  }
  const record = current[0]!;
  const claim = input.currentClaim.meta;
  if (record.runId !== input.runId
      || record.manifestHash !== input.manifestHash
      || record.normContextIdentity !== input.normContextIdentity
      || record.completionClaimRecordId !== claim.recordId
      || record.loopId !== claim.loopId
      || record.committedSequence !== claim.committedSequence
      || record.roundStorageId !== claim.roundStorageId
      || record.roundNumber !== claim.roundNumber
      || record.candidateGateId !== claim.gateId
      || record.candidateGateDecisionId !== claim.gateDecisionId
      || record.sourceCandidateCheckpointId !== claim.checkpointId) {
    return { status: "failed", reason: "final_observation_binding_invalid", message: "final observation does not match the current CompletionClaim" };
  }
  const checkpoint = input.checkpoints.find(
    ({ checkpointId }) => checkpointId === record.finalCheckpointId
  );
  if (!checkpoint
      || checkpoint.kind !== "final"
      || checkpoint.runId !== input.runId
      || checkpoint.taskManifestHash !== input.manifestHash
      || checkpoint.taskManifestHash !== record.manifestHash
      || JSON.stringify(checkpoint.workspaceRevision) !== JSON.stringify(record.finalWorkspaceRevision)) {
    return { status: "failed", reason: "final_observation_checkpoint_invalid", message: "final observation checkpoint binding is invalid" };
  }
  if (input.latestGate.status !== "ok"
      || input.latestGate.record.meta.gateId !== record.finalGateId
      || input.latestGate.record.packet.checkpointId !== record.finalCheckpointId
      || input.latestGate.record.packet.status !== record.finalGateStatus
      || JSON.stringify(input.latestGate.record.meta.selectedVerificationRecordIds)
        !== JSON.stringify(record.finalVerificationRecordIds)) {
    return { status: "failed", reason: "final_observation_gate_invalid", message: "final observation Gate binding is invalid" };
  }
  const selected = record.finalVerificationRecordIds.map((recordId) =>
    input.verification.find(({ meta }) => meta.recordId === recordId)
  );
  if (selected.some((entry) => entry === undefined)
      || selected.some((entry) => entry!.packet.checkpointId !== record.finalCheckpointId)
      || input.requiredFinalCommandIds === null
      || JSON.stringify(selected.map((entry) => entry!.packet.commandId))
        !== JSON.stringify(input.requiredFinalCommandIds)) {
    return { status: "failed", reason: "final_observation_verification_invalid", message: "final observation verification binding is invalid" };
  }
  return {
    status: "ok",
    projection: {
      currentFinalObservationId: record.observationId,
      currentFinalVerificationEligibility: record.eligibility,
      currentFinalObservationCheckpointId: record.finalCheckpointId,
      currentFinalObservationGateId: record.finalGateId,
      currentFinalObservationGateStatus: record.finalGateStatus
    }
  };
}
