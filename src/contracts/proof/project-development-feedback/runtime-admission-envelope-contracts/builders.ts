import {
  validateRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopeInput,
  validateRuntimeAdmissionEnvelopePolicy,
  proofBoundaryFlags,
  runtimeBoundaryFlags
} from "./validators.js";
import {
  DENIED_PROOF_SIGNALS,
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
  RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME
} from "./constants.js";
import type {
  RuntimeAdmissionEnvelope,
  RuntimeAdmissionEnvelopeSummary,
  RuntimeAdmissionHostAction,
  RuntimeAdmissionStatus
} from "./types.js";

function admissionStatus(sourceStatus: RuntimeAdmissionEnvelope["sourceGuardedStatus"]): RuntimeAdmissionStatus {
  if (sourceStatus === "guarded_continue") return "continue";
  if (sourceStatus === "guarded_repair") return "repair";
  if (sourceStatus === "guarded_blocked") return "blocked";
  return "failed";
}

function requiredHostActions(status: RuntimeAdmissionStatus): RuntimeAdmissionHostAction[] {
  if (status === "continue") return ["continue_allowed"];
  if (status === "repair") return ["repair_required"];
  if (status === "blocked") return ["stop_required"];
  return ["failure_review_required"];
}

export function buildRuntimeAdmissionEnvelope(policyData: unknown, inputData: unknown): RuntimeAdmissionEnvelope {
  validateRuntimeAdmissionEnvelopePolicy(policyData);
  const input = validateRuntimeAdmissionEnvelopeInput(inputData);
  const guarded = input.guardedCommandEntryOutput;
  const status = admissionStatus(guarded.summary.guardedStatus);
  const hostActions = requiredHostActions(status);
  const repairIds = guarded.repairPacket.reasonIds;
  const blockedIds = guarded.blockedPacket.reasonIds;
  const stageIds = guarded.summary.stageResultIds;
  const allowedHostSignals = {
    admissionStatus: status,
    nextAction: guarded.summary.nextAction,
    repairIds,
    blockedIds,
    stageIds,
    shadowArtifactAvailable: guarded.summary.shadowArtifactAvailable
  };
  const summary: RuntimeAdmissionEnvelopeSummary = {
    summaryId: `${input.envelopeId}_summary`,
    envelopeId: input.envelopeId,
    commandRunId: guarded.commandRunId,
    admissionStatus: status,
    nextAction: guarded.summary.nextAction,
    requiredHostActions: hostActions,
    deniedProofSignals: [...DENIED_PROOF_SIGNALS],
    repairIdCount: repairIds.length,
    blockedIdCount: blockedIds.length,
    stageIdCount: Object.keys(stageIds).length,
    shadowArtifactAvailable: guarded.summary.shadowArtifactAvailable,
    proofEvidence: false
  };
  return validateRuntimeAdmissionEnvelope({
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    envelopeId: input.envelopeId,
    commandRunId: guarded.commandRunId,
    sourceGuardedStatus: guarded.summary.guardedStatus,
    admissionStatus: status,
    nextAction: guarded.summary.nextAction,
    allowedHostSignals,
    requiredHostActions: hostActions,
    deniedProofSignals: [...DENIED_PROOF_SIGNALS],
    repairIds,
    blockedIds,
    stageIds,
    shadowArtifactAvailable: guarded.summary.shadowArtifactAvailable,
    proofBoundary: proofBoundaryFlags(),
    createdAt: input.createdAt,
    ...runtimeBoundaryFlags(),
    summary
  });
}
