import {
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireInt,
  requireObj,
  requireStringArray,
  requireWorkspaceRevision,
  unique,
  type WorkspaceRevision
} from "../../contracts/v2/common.js";
import type { GateStatus } from "../../contracts/v2/agent-protocol/index.js";
import { fingerprintRunNormValue } from "../run-norm-context/index.js";

const RECORD_KEYS = new Set([
  "observationId", "runId", "manifestHash", "normContextIdentity",
  "completionClaimRecordId", "loopId", "committedSequence", "roundStorageId",
  "roundNumber", "candidateGateId", "candidateGateDecisionId", "candidateIdentity",
  "sourceCandidateCheckpointId", "finalCheckpointId", "finalWorkspaceRevision",
  "finalVerificationRecordIds", "finalGateId", "finalGateStatus", "eligibility",
  "observationFingerprint", "proofEvidence", "proofTruth", "admissionAllowed",
  "proofArtifactsWritten"
]);
const GATE_STATUSES = ["continue_allowed", "repair_required", "blocked", "failed"] as const;

export type FinalCandidateObservation = {
  observationId: string;
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  completionClaimRecordId: string;
  loopId: string;
  committedSequence: number;
  roundStorageId: string;
  roundNumber: number;
  candidateGateId: string;
  candidateGateDecisionId: string;
  candidateIdentity: string;
  sourceCandidateCheckpointId: string;
  finalCheckpointId: string;
  finalWorkspaceRevision: WorkspaceRevision;
  finalVerificationRecordIds: string[];
  finalGateId: string;
  finalGateStatus: GateStatus;
  eligibility: "eligible" | "ineligible";
  observationFingerprint: string;
  proofEvidence: false;
  proofTruth: false;
  admissionAllowed: false;
  proofArtifactsWritten: false;
};

export type BuildFinalCandidateObservationInput = Omit<
  FinalCandidateObservation,
  "observationId" | "eligibility" | "observationFingerprint" | "proofEvidence"
  | "proofTruth" | "admissionAllowed" | "proofArtifactsWritten"
>;

function canonical(input: BuildFinalCandidateObservationInput) {
  return {
    ...input,
    eligibility: input.finalGateStatus === "continue_allowed" ? "eligible" as const : "ineligible" as const,
    proofEvidence: false as const,
    proofTruth: false as const,
    admissionAllowed: false as const,
    proofArtifactsWritten: false as const
  };
}

export function buildFinalCandidateObservation(
  input: BuildFinalCandidateObservationInput
): FinalCandidateObservation {
  const content = canonical(input);
  const observationFingerprint = fingerprintRunNormValue(content);
  return validateFinalCandidateObservation({
    observationId: `final_observation_${observationFingerprint}`,
    ...content,
    observationFingerprint
  });
}

export function validateFinalCandidateObservation(value: unknown): FinalCandidateObservation {
  const obj = requireObj(value, "FinalCandidateObservation");
  rejectUnknown(obj, RECORD_KEYS, "FinalCandidateObservation");
  const finalGateStatus = requireEnum(obj.finalGateStatus, GATE_STATUSES, "FinalCandidateObservation.finalGateStatus");
  const eligibility = requireEnum(obj.eligibility, ["eligible", "ineligible"] as const, "FinalCandidateObservation.eligibility");
  if (eligibility !== (finalGateStatus === "continue_allowed" ? "eligible" : "ineligible")) {
    throw new Error("FinalCandidateObservation eligibility must match final Gate status");
  }
  const record: BuildFinalCandidateObservationInput = {
    runId: requireCompactId(obj.runId, "FinalCandidateObservation.runId"),
    manifestHash: requireHash(obj.manifestHash, "FinalCandidateObservation.manifestHash"),
    normContextIdentity: requireHash(obj.normContextIdentity, "FinalCandidateObservation.normContextIdentity"),
    completionClaimRecordId: requireCompactId(obj.completionClaimRecordId, "FinalCandidateObservation.completionClaimRecordId"),
    loopId: requireCompactId(obj.loopId, "FinalCandidateObservation.loopId"),
    committedSequence: requireInt(obj.committedSequence, "FinalCandidateObservation.committedSequence"),
    roundStorageId: requireCompactId(obj.roundStorageId, "FinalCandidateObservation.roundStorageId"),
    roundNumber: requireInt(obj.roundNumber, "FinalCandidateObservation.roundNumber"),
    candidateGateId: requireCompactId(obj.candidateGateId, "FinalCandidateObservation.candidateGateId"),
    candidateGateDecisionId: requireCompactId(obj.candidateGateDecisionId, "FinalCandidateObservation.candidateGateDecisionId"),
    candidateIdentity: requireHash(obj.candidateIdentity, "FinalCandidateObservation.candidateIdentity"),
    sourceCandidateCheckpointId: requireCompactId(obj.sourceCandidateCheckpointId, "FinalCandidateObservation.sourceCandidateCheckpointId"),
    finalCheckpointId: requireCompactId(obj.finalCheckpointId, "FinalCandidateObservation.finalCheckpointId"),
    finalWorkspaceRevision: requireWorkspaceRevision(obj.finalWorkspaceRevision, "FinalCandidateObservation.finalWorkspaceRevision"),
    finalVerificationRecordIds: unique(requireStringArray(obj.finalVerificationRecordIds, "FinalCandidateObservation.finalVerificationRecordIds"), "FinalCandidateObservation.finalVerificationRecordIds"),
    finalGateId: requireCompactId(obj.finalGateId, "FinalCandidateObservation.finalGateId"),
    finalGateStatus
  };
  for (const id of record.finalVerificationRecordIds) {
    requireCompactId(id, "FinalCandidateObservation.finalVerificationRecordIds[]");
  }
  if (record.committedSequence < 0 || record.roundNumber < 1) {
    throw new Error("FinalCandidateObservation sequence and round must be positive");
  }
  const observationFingerprint = requireHash(obj.observationFingerprint, "FinalCandidateObservation.observationFingerprint");
  const content = canonical(record);
  if (observationFingerprint !== fingerprintRunNormValue(content)) {
    throw new Error("FinalCandidateObservation fingerprint mismatch");
  }
  const observationId = requireCompactId(obj.observationId, "FinalCandidateObservation.observationId");
  if (observationId !== `final_observation_${observationFingerprint}`) {
    throw new Error("FinalCandidateObservation identity mismatch");
  }
  return {
    observationId,
    ...content,
    observationFingerprint,
    proofEvidence: requireFalse(obj.proofEvidence, "FinalCandidateObservation.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "FinalCandidateObservation.proofTruth"),
    admissionAllowed: requireFalse(obj.admissionAllowed, "FinalCandidateObservation.admissionAllowed"),
    proofArtifactsWritten: requireFalse(obj.proofArtifactsWritten, "FinalCandidateObservation.proofArtifactsWritten")
  };
}
