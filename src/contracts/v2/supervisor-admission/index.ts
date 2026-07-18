import { createHash } from "node:crypto";
import {
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireFalse,
  requireHash,
  requireObj,
  requireStringArray,
  requireStr,
  requireWorkspaceRevision,
  unique
} from "../common.js";
import {
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionResult,
  type EvidenceAdmissionAudit,
  type EvidenceAdmissionAttempt,
  type EvidenceAdmissionResult
} from "../../proof/evidence-admission/index.js";
import type {
  SupervisorAdmissionBinding,
  SupervisorAdmissionEligibility,
  SupervisorAdmissionRecord
} from "./types.js";

const ELIGIBILITY_KEYS = new Set([
  "eligibilityId", "runId", "manifestHash", "normContextIdentity", "profileSelector",
  "profileSourceIdentity", "profileSourceFingerprint", "completionClaimRecordId",
  "completionCandidateIdentity", "finalCheckpointId", "finalWorkspaceRevision",
  "finalGateId", "finalGateDecisionId", "finalObservationId", "finalObservationEligibility",
  "requiredVerificationRecordIds", "sourceStateFingerprint", "eligible", "reasonIds",
  "proofEvidence", "proofTruth"
]);

const BINDING_KEYS = new Set([
  "runId", "manifestHash", "normContextIdentity", "profileSourceFingerprint",
  "completionClaimRecordId", "completionCandidateIdentity", "finalCheckpointId",
  "finalGateId", "finalGateDecisionId", "finalObservationId", "requiredVerificationRecordIds",
  "sourceStateFingerprint", "attemptId", "resultId", "auditId", "proofEvidence", "proofTruth"
]);

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function sortedUnique(value: unknown, label: string): string[] {
  return [...unique(requireStringArray(value, label), label)].sort();
}

function nullableId(value: unknown, label: string): string | null {
  return value === null ? null : requireCompactId(value, label);
}

function nullableHash(value: unknown, label: string): string | null {
  return value === null ? null : requireHash(value, label);
}

function validateEligibility(value: unknown): SupervisorAdmissionEligibility {
  const obj = requireObj(value, "SupervisorAdmissionEligibility");
  rejectUnknown(obj, ELIGIBILITY_KEYS, "SupervisorAdmissionEligibility");
  const eligibility: Omit<SupervisorAdmissionEligibility, "eligibilityId"> = {
    runId: requireCompactId(obj.runId, "SupervisorAdmissionEligibility.runId"),
    manifestHash: requireHash(obj.manifestHash, "SupervisorAdmissionEligibility.manifestHash"),
    normContextIdentity: requireHash(obj.normContextIdentity, "SupervisorAdmissionEligibility.normContextIdentity"),
    profileSelector: requireCompactId(obj.profileSelector, "SupervisorAdmissionEligibility.profileSelector"),
    profileSourceIdentity: requireStr(obj.profileSourceIdentity, "SupervisorAdmissionEligibility.profileSourceIdentity"),
    profileSourceFingerprint: requireHash(obj.profileSourceFingerprint, "SupervisorAdmissionEligibility.profileSourceFingerprint"),
    completionClaimRecordId: nullableId(obj.completionClaimRecordId, "SupervisorAdmissionEligibility.completionClaimRecordId"),
    completionCandidateIdentity: nullableHash(obj.completionCandidateIdentity, "SupervisorAdmissionEligibility.completionCandidateIdentity"),
    finalCheckpointId: nullableId(obj.finalCheckpointId, "SupervisorAdmissionEligibility.finalCheckpointId"),
    finalWorkspaceRevision: obj.finalWorkspaceRevision === null
      ? null
      : requireWorkspaceRevision(obj.finalWorkspaceRevision, "SupervisorAdmissionEligibility.finalWorkspaceRevision"),
    finalGateId: nullableId(obj.finalGateId, "SupervisorAdmissionEligibility.finalGateId"),
    finalGateDecisionId: nullableId(obj.finalGateDecisionId, "SupervisorAdmissionEligibility.finalGateDecisionId"),
    finalObservationId: nullableId(obj.finalObservationId, "SupervisorAdmissionEligibility.finalObservationId"),
    finalObservationEligibility: obj.finalObservationEligibility === null
      ? null
      : obj.finalObservationEligibility === "eligible" || obj.finalObservationEligibility === "ineligible"
        ? obj.finalObservationEligibility
        : (() => { throw new Error("SupervisorAdmissionEligibility.finalObservationEligibility is invalid"); })(),
    requiredVerificationRecordIds: sortedUnique(obj.requiredVerificationRecordIds, "SupervisorAdmissionEligibility.requiredVerificationRecordIds"),
    sourceStateFingerprint: requireHash(obj.sourceStateFingerprint, "SupervisorAdmissionEligibility.sourceStateFingerprint"),
    eligible: requireBoolean(obj.eligible, "SupervisorAdmissionEligibility.eligible"),
    reasonIds: sortedUnique(obj.reasonIds, "SupervisorAdmissionEligibility.reasonIds"),
    proofEvidence: requireFalse(obj.proofEvidence, "SupervisorAdmissionEligibility.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "SupervisorAdmissionEligibility.proofTruth")
  };
  if (eligibility.eligible && eligibility.reasonIds.length > 0) throw new Error("eligible Supervisor admission must not carry reasons");
  if (!eligibility.eligible && eligibility.reasonIds.length === 0) throw new Error("ineligible Supervisor admission requires a reason");
  const identity = `supervisor_eligibility_${hash({ ...eligibility, reasonIds: eligibility.reasonIds })}`;
  const eligibilityId = requireCompactId(obj.eligibilityId, "SupervisorAdmissionEligibility.eligibilityId");
  if (eligibilityId !== identity) throw new Error("SupervisorAdmissionEligibility identity mismatch");
  return { eligibilityId, ...eligibility };
}

function validateBinding(value: unknown): SupervisorAdmissionBinding {
  const obj = requireObj(value, "SupervisorAdmissionBinding");
  rejectUnknown(obj, BINDING_KEYS, "SupervisorAdmissionBinding");
  return {
    runId: requireCompactId(obj.runId, "SupervisorAdmissionBinding.runId"),
    manifestHash: requireHash(obj.manifestHash, "SupervisorAdmissionBinding.manifestHash"),
    normContextIdentity: requireHash(obj.normContextIdentity, "SupervisorAdmissionBinding.normContextIdentity"),
    profileSourceFingerprint: requireHash(obj.profileSourceFingerprint, "SupervisorAdmissionBinding.profileSourceFingerprint"),
    completionClaimRecordId: nullableId(obj.completionClaimRecordId, "SupervisorAdmissionBinding.completionClaimRecordId"),
    completionCandidateIdentity: nullableHash(obj.completionCandidateIdentity, "SupervisorAdmissionBinding.completionCandidateIdentity"),
    finalCheckpointId: nullableId(obj.finalCheckpointId, "SupervisorAdmissionBinding.finalCheckpointId"),
    finalGateId: nullableId(obj.finalGateId, "SupervisorAdmissionBinding.finalGateId"),
    finalGateDecisionId: nullableId(obj.finalGateDecisionId, "SupervisorAdmissionBinding.finalGateDecisionId"),
    finalObservationId: nullableId(obj.finalObservationId, "SupervisorAdmissionBinding.finalObservationId"),
    requiredVerificationRecordIds: sortedUnique(obj.requiredVerificationRecordIds, "SupervisorAdmissionBinding.requiredVerificationRecordIds"),
    sourceStateFingerprint: requireHash(obj.sourceStateFingerprint, "SupervisorAdmissionBinding.sourceStateFingerprint"),
    attemptId: requireCompactId(obj.attemptId, "SupervisorAdmissionBinding.attemptId"),
    resultId: requireCompactId(obj.resultId, "SupervisorAdmissionBinding.resultId"),
    auditId: requireCompactId(obj.auditId, "SupervisorAdmissionBinding.auditId"),
    proofEvidence: requireFalse(obj.proofEvidence, "SupervisorAdmissionBinding.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "SupervisorAdmissionBinding.proofTruth")
  };
}

export function supervisorAdmissionRecordId(attemptId: string): string {
  return `supervisor_admission_${attemptId.replace(/^evidence_admission_attempt_/, "")}`;
}

export function validateSupervisorAdmissionRecord(value: unknown): SupervisorAdmissionRecord {
  const obj = requireObj(value, "SupervisorAdmissionRecord");
  rejectUnknown(obj, new Set([
    "recordId", "eligibility", "attempt", "result", "audit", "binding", "proofEvidence", "proofTruth",
    "canMutateRunInputs", "canEvaluateProof", "canCloseObligations", "canWriteVerdict", "canWriteLedger",
    "canPublishArtifacts", "canEnforcePolicy"
  ]), "SupervisorAdmissionRecord");
  const eligibility = validateEligibility(obj.eligibility);
  const attempt = validateEvidenceAdmissionAttempt(obj.attempt);
  const result = validateEvidenceAdmissionResult(obj.result);
  const audit = validateEvidenceAdmissionAudit(obj.audit);
  const binding = validateBinding(obj.binding);
  if (audit.status !== "passed") throw new Error("Supervisor admission audit must pass");
  if (binding.attemptId !== attempt.attemptId || binding.resultId !== result.resultId || binding.auditId !== audit.auditId) {
    throw new Error("SupervisorAdmissionBinding output identity mismatch");
  }
  if (attempt.eligibility.eligibilityId !== eligibility.eligibilityId
      || attempt.eligibility.eligible !== eligibility.eligible
      || JSON.stringify(attempt.eligibility.reasonIds) !== JSON.stringify(eligibility.reasonIds)) {
    throw new Error("SupervisorAdmissionRecord eligibility mismatch");
  }
  if (binding.runId !== eligibility.runId
      || binding.manifestHash !== eligibility.manifestHash
      || binding.normContextIdentity !== eligibility.normContextIdentity
      || binding.profileSourceFingerprint !== eligibility.profileSourceFingerprint
      || binding.completionClaimRecordId !== eligibility.completionClaimRecordId
      || binding.completionCandidateIdentity !== eligibility.completionCandidateIdentity
      || binding.finalCheckpointId !== eligibility.finalCheckpointId
      || binding.finalGateId !== eligibility.finalGateId
      || binding.finalGateDecisionId !== eligibility.finalGateDecisionId
      || binding.finalObservationId !== eligibility.finalObservationId
      || binding.sourceStateFingerprint !== eligibility.sourceStateFingerprint
      || JSON.stringify(binding.requiredVerificationRecordIds)
        !== JSON.stringify(eligibility.requiredVerificationRecordIds)) {
    throw new Error("SupervisorAdmissionRecord binding mismatch");
  }
  const recordId = supervisorAdmissionRecordId(attempt.attemptId);
  if (obj.recordId !== recordId) throw new Error("SupervisorAdmissionRecord identity mismatch");
  return {
    recordId: requireCompactId(obj.recordId, "SupervisorAdmissionRecord.recordId"),
    eligibility,
    attempt,
    result,
    audit,
    binding,
    proofEvidence: requireFalse(obj.proofEvidence, "SupervisorAdmissionRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "SupervisorAdmissionRecord.proofTruth"),
    canMutateRunInputs: requireFalse(obj.canMutateRunInputs, "SupervisorAdmissionRecord.canMutateRunInputs"),
    canEvaluateProof: requireFalse(obj.canEvaluateProof, "SupervisorAdmissionRecord.canEvaluateProof"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "SupervisorAdmissionRecord.canCloseObligations"),
    canWriteVerdict: requireFalse(obj.canWriteVerdict, "SupervisorAdmissionRecord.canWriteVerdict"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "SupervisorAdmissionRecord.canWriteLedger"),
    canPublishArtifacts: requireFalse(obj.canPublishArtifacts, "SupervisorAdmissionRecord.canPublishArtifacts"),
    canEnforcePolicy: requireFalse(obj.canEnforcePolicy, "SupervisorAdmissionRecord.canEnforcePolicy")
  };
}

export {
  validateEligibility as validateSupervisorAdmissionEligibility,
  validateBinding as validateSupervisorAdmissionBinding
};
export type {
  SupervisorAdmissionBinding,
  SupervisorAdmissionEligibility,
  SupervisorAdmissionRecord
} from "./types.js";
