import { createHash } from "node:crypto";
import {
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireFalse,
  requireHash,
  requireObj,
  requireStringArray,
  requireInt,
  requireNumber,
  requireEnum,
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
  SupervisorAdmissionEvidenceTargetPlan,
  SupervisorAdmissionSource,
  SupervisorAdmissionRecord
} from "./types.js";

const ELIGIBILITY_KEYS = new Set([
  "eligibilityId", "runId", "manifestHash", "normContextIdentity", "profileSelector",
  "profileSourceIdentity", "profileSourceFingerprint", "completionClaimRecordId",
  "completionCandidateIdentity", "finalCheckpointId", "finalWorkspaceRevision",
  "finalGateId", "finalGateDecisionId", "finalObservationId", "finalObservationEligibility",
  "requiredVerificationRecordIds", "sourceId", "evidenceTargetPlanFingerprint",
  "confirmedWorkspaceRevision", "sourceStateFingerprint", "eligible", "reasonIds",
  "proofEvidence", "proofTruth"
]);

const BINDING_KEYS = new Set([
  "runId", "manifestHash", "normContextIdentity", "profileSourceFingerprint",
  "completionClaimRecordId", "completionCandidateIdentity", "finalCheckpointId",
  "finalGateId", "finalGateDecisionId", "finalObservationId", "requiredVerificationRecordIds",
  "sourceId", "evidenceTargetPlanFingerprint", "confirmedWorkspaceRevision",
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

function optionalStr(value: unknown, label: string): string | undefined {
  return value === undefined ? undefined : requireStr(value, label);
}

function optionalHash(value: unknown, label: string): string | undefined {
  return value === undefined ? undefined : requireHash(value, label);
}

function optionalNumber(value: unknown, label: string): number | undefined {
  return value === undefined ? undefined : requireNumber(value, label);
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
    sourceId: requireCompactId(obj.sourceId, "SupervisorAdmissionEligibility.sourceId"),
    evidenceTargetPlanFingerprint: requireHash(
      obj.evidenceTargetPlanFingerprint,
      "SupervisorAdmissionEligibility.evidenceTargetPlanFingerprint"
    ),
    confirmedWorkspaceRevision: requireWorkspaceRevision(
      obj.confirmedWorkspaceRevision,
      "SupervisorAdmissionEligibility.confirmedWorkspaceRevision"
    ),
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
    sourceId: requireCompactId(obj.sourceId, "SupervisorAdmissionBinding.sourceId"),
    evidenceTargetPlanFingerprint: requireHash(
      obj.evidenceTargetPlanFingerprint,
      "SupervisorAdmissionBinding.evidenceTargetPlanFingerprint"
    ),
    confirmedWorkspaceRevision: requireWorkspaceRevision(
      obj.confirmedWorkspaceRevision,
      "SupervisorAdmissionBinding.confirmedWorkspaceRevision"
    ),
    sourceStateFingerprint: requireHash(obj.sourceStateFingerprint, "SupervisorAdmissionBinding.sourceStateFingerprint"),
    attemptId: requireCompactId(obj.attemptId, "SupervisorAdmissionBinding.attemptId"),
    resultId: requireCompactId(obj.resultId, "SupervisorAdmissionBinding.resultId"),
    auditId: requireCompactId(obj.auditId, "SupervisorAdmissionBinding.auditId"),
    proofEvidence: requireFalse(obj.proofEvidence, "SupervisorAdmissionBinding.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "SupervisorAdmissionBinding.proofTruth")
  };
}

export function supervisorAdmissionRecordId(sourceId: string, attemptId?: string): string {
  const content = attemptId === undefined ? sourceId : hash({ sourceId, attemptId });
  return `supervisor_admission_${content.replace(/^evidence_admission_attempt_/, "")}`;
}

const SOURCE_KEYS = new Set([
  "sourceId", "runId", "manifestHash", "normContextIdentity", "profileSelector",
  "profileSourceIdentity", "profileSourceFingerprint", "profileSourceConfirmed", "activeRunBinding",
  "completionClaim", "completionCandidate", "finalCheckpoint", "finalGate", "finalObservation",
  "evidenceTargetPlan", "finalVerificationRecords", "confirmedWorkspaceRevision",
  "durableSourceFingerprint", "sourceStateFingerprint"
]);

export function validateSupervisorAdmissionSource(value: unknown): SupervisorAdmissionSource {
  const obj = requireObj(value, "SupervisorAdmissionSource");
  rejectUnknown(obj, SOURCE_KEYS, "SupervisorAdmissionSource");
  const sourceId = requireCompactId(obj.sourceId, "SupervisorAdmissionSource.sourceId");
  const sourceStateFingerprint = requireHash(
    obj.sourceStateFingerprint,
    "SupervisorAdmissionSource.sourceStateFingerprint"
  );
  if (sourceId !== `supervisor_admission_source_${sourceStateFingerprint}`) {
    throw new Error("SupervisorAdmissionSource identity mismatch");
  }
  const runId = requireCompactId(obj.runId, "SupervisorAdmissionSource.runId");
  const manifestHash = requireHash(obj.manifestHash, "SupervisorAdmissionSource.manifestHash");
  const normContextIdentity = requireHash(obj.normContextIdentity, "SupervisorAdmissionSource.normContextIdentity");
  const profileSelector = requireCompactId(obj.profileSelector, "SupervisorAdmissionSource.profileSelector");
  const profileSourceIdentity = requireStr(obj.profileSourceIdentity, "SupervisorAdmissionSource.profileSourceIdentity");
  const profileSourceFingerprint = requireHash(obj.profileSourceFingerprint, "SupervisorAdmissionSource.profileSourceFingerprint");
  const profileSourceConfirmed = requireBoolean(obj.profileSourceConfirmed, "SupervisorAdmissionSource.profileSourceConfirmed");
  const binding = requireObj(obj.activeRunBinding, "SupervisorAdmissionSource.activeRunBinding");
  rejectUnknown(binding, new Set([
    "runId", "manifestHash", "normContextIdentity", "profileSelector",
    "profileSourceFingerprint", "profileSourceIdentity", "allowedCommandIds", "requiredFinalCommandIds"
  ]), "SupervisorAdmissionSource.activeRunBinding");
  const activeRunBinding = {
    runId: requireCompactId(binding.runId, "SupervisorAdmissionSource.activeRunBinding.runId"),
    manifestHash: requireHash(binding.manifestHash, "SupervisorAdmissionSource.activeRunBinding.manifestHash"),
    normContextIdentity: requireHash(binding.normContextIdentity, "SupervisorAdmissionSource.activeRunBinding.normContextIdentity"),
    profileSelector: requireCompactId(binding.profileSelector, "SupervisorAdmissionSource.activeRunBinding.profileSelector"),
    profileSourceFingerprint: requireHash(binding.profileSourceFingerprint, "SupervisorAdmissionSource.activeRunBinding.profileSourceFingerprint"),
    profileSourceIdentity: requireStr(binding.profileSourceIdentity, "SupervisorAdmissionSource.activeRunBinding.profileSourceIdentity"),
    allowedCommandIds: unique(requireStringArray(binding.allowedCommandIds, "SupervisorAdmissionSource.activeRunBinding.allowedCommandIds"), "SupervisorAdmissionSource.activeRunBinding.allowedCommandIds").sort(),
    requiredFinalCommandIds: unique(requireStringArray(binding.requiredFinalCommandIds, "SupervisorAdmissionSource.activeRunBinding.requiredFinalCommandIds"), "SupervisorAdmissionSource.activeRunBinding.requiredFinalCommandIds").sort()
  };
  const plan = requireObj(obj.evidenceTargetPlan, "SupervisorAdmissionSource.evidenceTargetPlan");
  rejectUnknown(plan, new Set([
    "requiredEvidenceTargets", "obligationRequirements", "requiredFinalCommandIds", "commandMappings", "fingerprint"
  ]), "SupervisorAdmissionSource.evidenceTargetPlan");
  if (!Array.isArray(plan.requiredEvidenceTargets) || !Array.isArray(plan.obligationRequirements)
      || !Array.isArray(plan.commandMappings)) throw new Error("SupervisorAdmissionSource evidence target plan arrays are required");
  const requiredEvidenceTargets = plan.requiredEvidenceTargets.map((item, index) => {
    const target = requireObj(item, `SupervisorAdmissionSource.evidenceTargetPlan.requiredEvidenceTargets[${index}]`);
    rejectUnknown(target, new Set(["evidenceId", "requiredAuthority"]), "SupervisorAdmissionSource.evidenceTargetPlan.target");
    return {
      evidenceId: requireCompactId(target.evidenceId, "SupervisorAdmissionSource.evidenceTargetPlan.evidenceId"),
      requiredAuthority: requireEnum(target.requiredAuthority, ["A0", "A1", "A2", "A3", "A4"] as const, "SupervisorAdmissionSource.evidenceTargetPlan.requiredAuthority")
    };
  }).sort((left, right) => left.evidenceId.localeCompare(right.evidenceId));
  const obligationRequirements = plan.obligationRequirements.map((item, index) => {
    const requirement = requireObj(item, `SupervisorAdmissionSource.evidenceTargetPlan.obligationRequirements[${index}]`);
    rejectUnknown(requirement, new Set(["obligationId", "requiredEvidenceIds", "requiredAuthority"]), "SupervisorAdmissionSource.evidenceTargetPlan.obligation");
    return {
      obligationId: requireCompactId(requirement.obligationId, "SupervisorAdmissionSource.evidenceTargetPlan.obligationId"),
      requiredEvidenceIds: unique(requireStringArray(requirement.requiredEvidenceIds, "SupervisorAdmissionSource.evidenceTargetPlan.requiredEvidenceIds"), "SupervisorAdmissionSource.evidenceTargetPlan.requiredEvidenceIds").sort(),
      requiredAuthority: requireEnum(requirement.requiredAuthority, ["A0", "A1", "A2", "A3", "A4"] as const, "SupervisorAdmissionSource.evidenceTargetPlan.requiredAuthority")
    };
  }).sort((left, right) => left.obligationId.localeCompare(right.obligationId));
  const requiredFinalCommandIds = unique(requireStringArray(plan.requiredFinalCommandIds, "SupervisorAdmissionSource.evidenceTargetPlan.requiredFinalCommandIds"), "SupervisorAdmissionSource.evidenceTargetPlan.requiredFinalCommandIds").sort();
  const commandMappings = plan.commandMappings.map((item, index) => {
    const mapping = requireObj(item, `SupervisorAdmissionSource.evidenceTargetPlan.commandMappings[${index}]`);
    rejectUnknown(mapping, new Set(["commandId", "argv"]), "SupervisorAdmissionSource.evidenceTargetPlan.commandMapping");
    return {
      commandId: requireCompactId(mapping.commandId, "SupervisorAdmissionSource.evidenceTargetPlan.commandId"),
      argv: requireStringArray(mapping.argv, "SupervisorAdmissionSource.evidenceTargetPlan.argv")
    };
  }).sort((left, right) => left.commandId.localeCompare(right.commandId));
  if (new Set(requiredEvidenceTargets.map(({ evidenceId }) => evidenceId)).size !== requiredEvidenceTargets.length
      || new Set(obligationRequirements.map(({ obligationId }) => obligationId)).size !== obligationRequirements.length
      || new Set(commandMappings.map(({ commandId }) => commandId)).size !== commandMappings.length) {
    throw new Error("SupervisorAdmissionSource evidence target plan identities must be unique");
  }
  const mappedCommandIds = new Set(commandMappings.map(({ commandId }) => commandId));
  if (requiredFinalCommandIds.some((commandId) => !mappedCommandIds.has(commandId))) {
    throw new Error("SupervisorAdmissionSource required command mapping is missing");
  }
  const evidenceTargetPlan = {
    requiredEvidenceTargets,
    obligationRequirements,
    requiredFinalCommandIds,
    commandMappings,
    fingerprint: requireHash(plan.fingerprint, "SupervisorAdmissionSource.evidenceTargetPlan.fingerprint")
  };
  const completionClaim = obj.completionClaim === null ? null : (() => {
    const claim = requireObj(obj.completionClaim, "SupervisorAdmissionSource.completionClaim");
    rejectUnknown(claim, new Set([
      "recordId", "candidateIdentity", "runId", "loopId", "committedSequence", "roundStorageId",
      "roundNumber", "gateId", "gateDecisionId", "checkpointId"
    ]), "SupervisorAdmissionSource.completionClaim");
    return {
      recordId: requireCompactId(claim.recordId, "SupervisorAdmissionSource.completionClaim.recordId"),
      candidateIdentity: requireHash(claim.candidateIdentity, "SupervisorAdmissionSource.completionClaim.candidateIdentity"),
      runId: requireCompactId(claim.runId, "SupervisorAdmissionSource.completionClaim.runId"),
      loopId: requireCompactId(claim.loopId, "SupervisorAdmissionSource.completionClaim.loopId"),
      committedSequence: requireInt(claim.committedSequence, "SupervisorAdmissionSource.completionClaim.committedSequence"),
      roundStorageId: requireCompactId(claim.roundStorageId, "SupervisorAdmissionSource.completionClaim.roundStorageId"),
      roundNumber: requireInt(claim.roundNumber, "SupervisorAdmissionSource.completionClaim.roundNumber"),
      gateId: requireCompactId(claim.gateId, "SupervisorAdmissionSource.completionClaim.gateId"),
      gateDecisionId: requireCompactId(claim.gateDecisionId, "SupervisorAdmissionSource.completionClaim.gateDecisionId"),
      checkpointId: requireCompactId(claim.checkpointId, "SupervisorAdmissionSource.completionClaim.checkpointId")
    };
  })();
  const completionCandidate = obj.completionCandidate === null ? null : (() => {
    const candidate = requireObj(obj.completionCandidate, "SupervisorAdmissionSource.completionCandidate");
    rejectUnknown(candidate, new Set([
      "runId", "loopId", "committedSequence", "roundStorageId", "roundNumber", "gateId",
      "gateDecisionId", "checkpointId"
    ]), "SupervisorAdmissionSource.completionCandidate");
    return {
      runId: requireCompactId(candidate.runId, "SupervisorAdmissionSource.completionCandidate.runId"),
      loopId: requireCompactId(candidate.loopId, "SupervisorAdmissionSource.completionCandidate.loopId"),
      committedSequence: requireInt(candidate.committedSequence, "SupervisorAdmissionSource.completionCandidate.committedSequence"),
      roundStorageId: requireCompactId(candidate.roundStorageId, "SupervisorAdmissionSource.completionCandidate.roundStorageId"),
      roundNumber: requireInt(candidate.roundNumber, "SupervisorAdmissionSource.completionCandidate.roundNumber"),
      gateId: requireCompactId(candidate.gateId, "SupervisorAdmissionSource.completionCandidate.gateId"),
      gateDecisionId: requireCompactId(candidate.gateDecisionId, "SupervisorAdmissionSource.completionCandidate.gateDecisionId"),
      checkpointId: requireCompactId(candidate.checkpointId, "SupervisorAdmissionSource.completionCandidate.checkpointId")
    };
  })();
  const finalCheckpoint = obj.finalCheckpoint === null ? null : (() => {
    const checkpoint = requireObj(obj.finalCheckpoint, "SupervisorAdmissionSource.finalCheckpoint");
    rejectUnknown(checkpoint, new Set([
      "runId", "checkpointId", "kind", "workspaceRevision", "taskManifestHash"
    ]), "SupervisorAdmissionSource.finalCheckpoint");
    return {
      runId: requireCompactId(checkpoint.runId, "SupervisorAdmissionSource.finalCheckpoint.runId"),
      checkpointId: requireCompactId(checkpoint.checkpointId, "SupervisorAdmissionSource.finalCheckpoint.checkpointId"),
      kind: requireEnum(checkpoint.kind, ["before", "turn_end", "verification", "repair", "final"] as const, "SupervisorAdmissionSource.finalCheckpoint.kind"),
      workspaceRevision: requireWorkspaceRevision(checkpoint.workspaceRevision, "SupervisorAdmissionSource.finalCheckpoint.workspaceRevision"),
      taskManifestHash: requireHash(checkpoint.taskManifestHash, "SupervisorAdmissionSource.finalCheckpoint.taskManifestHash")
    };
  })();
  const finalGate = obj.finalGate === null ? null : (() => {
    const gate = requireObj(obj.finalGate, "SupervisorAdmissionSource.finalGate");
    rejectUnknown(gate, new Set([
      "gateId", "decisionId", "checkpointId", "status", "selectedVerificationRecordIds"
    ]), "SupervisorAdmissionSource.finalGate");
    return {
      gateId: requireCompactId(gate.gateId, "SupervisorAdmissionSource.finalGate.gateId"),
      decisionId: requireCompactId(gate.decisionId, "SupervisorAdmissionSource.finalGate.decisionId"),
      checkpointId: requireCompactId(gate.checkpointId, "SupervisorAdmissionSource.finalGate.checkpointId"),
      status: requireEnum(gate.status, ["continue_allowed", "repair_required", "blocked", "failed"] as const, "SupervisorAdmissionSource.finalGate.status"),
      selectedVerificationRecordIds: unique(requireStringArray(gate.selectedVerificationRecordIds, "SupervisorAdmissionSource.finalGate.selectedVerificationRecordIds"), "SupervisorAdmissionSource.finalGate.selectedVerificationRecordIds").sort()
    };
  })();
  const finalObservation = obj.finalObservation === null ? null : (() => {
    const observation = requireObj(obj.finalObservation, "SupervisorAdmissionSource.finalObservation");
    rejectUnknown(observation, new Set([
      "observationId", "runId", "manifestHash", "normContextIdentity", "completionClaimRecordId",
      "candidateIdentity", "finalCheckpointId", "finalWorkspaceRevision", "finalGateId",
      "finalVerificationRecordIds", "eligibility"
    ]), "SupervisorAdmissionSource.finalObservation");
    return {
      observationId: requireCompactId(observation.observationId, "SupervisorAdmissionSource.finalObservation.observationId"),
      runId: requireCompactId(observation.runId, "SupervisorAdmissionSource.finalObservation.runId"),
      manifestHash: requireHash(observation.manifestHash, "SupervisorAdmissionSource.finalObservation.manifestHash"),
      normContextIdentity: requireHash(observation.normContextIdentity, "SupervisorAdmissionSource.finalObservation.normContextIdentity"),
      completionClaimRecordId: requireCompactId(observation.completionClaimRecordId, "SupervisorAdmissionSource.finalObservation.completionClaimRecordId"),
      candidateIdentity: requireHash(observation.candidateIdentity, "SupervisorAdmissionSource.finalObservation.candidateIdentity"),
      finalCheckpointId: requireCompactId(observation.finalCheckpointId, "SupervisorAdmissionSource.finalObservation.finalCheckpointId"),
      finalWorkspaceRevision: requireWorkspaceRevision(observation.finalWorkspaceRevision, "SupervisorAdmissionSource.finalObservation.finalWorkspaceRevision"),
      finalGateId: requireCompactId(observation.finalGateId, "SupervisorAdmissionSource.finalObservation.finalGateId"),
      finalVerificationRecordIds: unique(requireStringArray(observation.finalVerificationRecordIds, "SupervisorAdmissionSource.finalObservation.finalVerificationRecordIds"), "SupervisorAdmissionSource.finalObservation.finalVerificationRecordIds").sort(),
      eligibility: requireEnum(observation.eligibility, ["eligible", "ineligible"] as const, "SupervisorAdmissionSource.finalObservation.eligibility")
    };
  })();
  const confirmedWorkspaceRevision = requireWorkspaceRevision(
    obj.confirmedWorkspaceRevision,
    "SupervisorAdmissionSource.confirmedWorkspaceRevision"
  );
  const finalVerificationRecords = requireObj(obj, "SupervisorAdmissionSource").finalVerificationRecords;
  if (!Array.isArray(finalVerificationRecords)) throw new Error("SupervisorAdmissionSource.finalVerificationRecords must be an array");
  const verificationRecords = finalVerificationRecords.map((item, index) => {
    const record = requireObj(item, `SupervisorAdmissionSource.finalVerificationRecords[${index}]`);
    rejectUnknown(record, new Set([
      "recordId", "commandId", "checkpointId", "checkpointWorkspaceRevision", "postExecutionWorkspaceRevision",
      "exitCode", "stdoutPointer", "stderrPointer", "commandPointer", "exitCodePointer",
      "stdoutHash", "stderrHash", "commandHash", "exitCodeHash", "stdoutByteSize",
      "stderrByteSize", "commandByteSize", "exitCodeByteSize", "stale"
    ]), "SupervisorAdmissionSource.finalVerificationRecord");
    const commandPointer = optionalStr(record.commandPointer, "SupervisorAdmissionSource.finalVerificationRecords.commandPointer");
    const exitCodePointer = optionalStr(record.exitCodePointer, "SupervisorAdmissionSource.finalVerificationRecords.exitCodePointer");
    const commandHash = optionalHash(record.commandHash, "SupervisorAdmissionSource.finalVerificationRecords.commandHash");
    const exitCodeHash = optionalHash(record.exitCodeHash, "SupervisorAdmissionSource.finalVerificationRecords.exitCodeHash");
    const commandByteSize = optionalNumber(record.commandByteSize, "SupervisorAdmissionSource.finalVerificationRecords.commandByteSize");
    const exitCodeByteSize = optionalNumber(record.exitCodeByteSize, "SupervisorAdmissionSource.finalVerificationRecords.exitCodeByteSize");
    const proofLeafValues = [
      commandPointer,
      exitCodePointer,
      commandHash,
      exitCodeHash,
      commandByteSize,
      exitCodeByteSize
    ];
    if (proofLeafValues.some((value) => value !== undefined)
        && proofLeafValues.some((value) => value === undefined)) {
      throw new Error("SupervisorAdmissionSource verification proof leaf metadata must be complete");
    }
    const normalized = {
      recordId: requireCompactId(record.recordId, "SupervisorAdmissionSource.finalVerificationRecords.recordId"),
      commandId: requireCompactId(record.commandId, "SupervisorAdmissionSource.finalVerificationRecords.commandId"),
      checkpointId: requireCompactId(record.checkpointId, "SupervisorAdmissionSource.finalVerificationRecords.checkpointId"),
      checkpointWorkspaceRevision: requireWorkspaceRevision(record.checkpointWorkspaceRevision, "SupervisorAdmissionSource.finalVerificationRecords.checkpointWorkspaceRevision"),
      postExecutionWorkspaceRevision: requireWorkspaceRevision(record.postExecutionWorkspaceRevision, "SupervisorAdmissionSource.finalVerificationRecords.postExecutionWorkspaceRevision"),
      exitCode: requireInt(record.exitCode, "SupervisorAdmissionSource.finalVerificationRecords.exitCode"),
      stdoutPointer: requireStr(record.stdoutPointer, "SupervisorAdmissionSource.finalVerificationRecords.stdoutPointer"),
      stderrPointer: requireStr(record.stderrPointer, "SupervisorAdmissionSource.finalVerificationRecords.stderrPointer"),
      ...(commandPointer !== undefined ? { commandPointer } : {}),
      ...(exitCodePointer !== undefined ? { exitCodePointer } : {}),
      stdoutHash: nullableHash(record.stdoutHash, "SupervisorAdmissionSource.finalVerificationRecords.stdoutHash"),
      stderrHash: nullableHash(record.stderrHash, "SupervisorAdmissionSource.finalVerificationRecords.stderrHash"),
      ...(commandHash !== undefined ? { commandHash } : {}),
      ...(exitCodeHash !== undefined ? { exitCodeHash } : {}),
      stdoutByteSize: record.stdoutByteSize === null ? null : requireNumber(record.stdoutByteSize, "SupervisorAdmissionSource.finalVerificationRecords.stdoutByteSize"),
      stderrByteSize: record.stderrByteSize === null ? null : requireNumber(record.stderrByteSize, "SupervisorAdmissionSource.finalVerificationRecords.stderrByteSize"),
      ...(commandByteSize !== undefined ? { commandByteSize } : {}),
      ...(exitCodeByteSize !== undefined ? { exitCodeByteSize } : {}),
      stale: requireBoolean(record.stale, "SupervisorAdmissionSource.finalVerificationRecords.stale")
    };
    for (const pointer of [
      normalized.stdoutPointer,
      normalized.stderrPointer,
      ...(commandPointer !== undefined ? [commandPointer, exitCodePointer!] : [])
    ]) {
      if (pointer.startsWith("/") || pointer.startsWith("\\")
          || pointer.split(/[\\/]/u).some((part) => part === ".." || part === "")) {
        throw new Error("SupervisorAdmissionSource verification pointer must be a contained relative path");
      }
    }
    for (const byteSize of [
      normalized.stdoutByteSize,
      normalized.stderrByteSize,
      ...(commandByteSize !== undefined ? [commandByteSize, exitCodeByteSize!] : [])
    ]) {
      if (byteSize !== null && (!Number.isSafeInteger(byteSize) || byteSize < 0)) {
        throw new Error("SupervisorAdmissionSource verification byte size is invalid");
      }
    }
    return normalized;
  }).sort((left, right) => left.recordId.localeCompare(right.recordId));
  if (new Set(verificationRecords.map(({ recordId }) => recordId)).size !== verificationRecords.length) {
    throw new Error("SupervisorAdmissionSource verification record identities must be unique");
  }
  const source = {
    sourceId,
    runId,
    manifestHash,
    normContextIdentity,
    profileSelector,
    profileSourceIdentity,
    profileSourceFingerprint,
    profileSourceConfirmed,
    activeRunBinding,
    completionClaim,
    completionCandidate,
    finalCheckpoint,
    finalGate,
    finalObservation,
    evidenceTargetPlan,
    finalVerificationRecords: verificationRecords,
    confirmedWorkspaceRevision,
    durableSourceFingerprint: requireHash(obj.durableSourceFingerprint, "SupervisorAdmissionSource.durableSourceFingerprint"),
    sourceStateFingerprint
  } as SupervisorAdmissionSource;
  const planFingerprint = hash({
    requiredEvidenceTargets: evidenceTargetPlan.requiredEvidenceTargets,
    obligationRequirements: evidenceTargetPlan.obligationRequirements,
    requiredFinalCommandIds: evidenceTargetPlan.requiredFinalCommandIds,
    commandMappings: evidenceTargetPlan.commandMappings
  });
  if (evidenceTargetPlan.fingerprint !== planFingerprint) {
    throw new Error("SupervisorAdmissionSource evidence target plan fingerprint mismatch");
  }
  const {
    sourceId: _sourceId,
    sourceStateFingerprint: _sourceStateFingerprint,
    ...sourceBody
  } = source;
  const expectedSourceFingerprint = hash(sourceBody);
  if (source.sourceStateFingerprint !== expectedSourceFingerprint
      || source.sourceId !== `supervisor_admission_source_${expectedSourceFingerprint}`) {
    throw new Error("SupervisorAdmissionSource fingerprint mismatch");
  }
  return source;
}

export function validateSupervisorAdmissionRecord(
  value: unknown,
  replayed: SupervisorAdmissionRecord
): SupervisorAdmissionRecord {
  const obj = requireObj(value, "SupervisorAdmissionRecord");
  rejectUnknown(obj, new Set([
    "recordId", "source", "eligibility", "attempt", "result", "audit", "binding", "proofEvidence", "proofTruth",
    "canMutateRunInputs", "canEvaluateProof", "canCloseObligations", "canWriteVerdict", "canWriteLedger",
    "canPublishArtifacts", "canEnforcePolicy"
  ]), "SupervisorAdmissionRecord");
  const source = validateSupervisorAdmissionSource(obj.source);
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
      || binding.sourceId !== source.sourceId
      || binding.sourceId !== eligibility.sourceId
      || binding.evidenceTargetPlanFingerprint !== source.evidenceTargetPlan.fingerprint
      || binding.evidenceTargetPlanFingerprint !== eligibility.evidenceTargetPlanFingerprint
      || JSON.stringify(binding.confirmedWorkspaceRevision)
        !== JSON.stringify(source.confirmedWorkspaceRevision)
      || JSON.stringify(binding.confirmedWorkspaceRevision)
        !== JSON.stringify(eligibility.confirmedWorkspaceRevision)
      || binding.sourceStateFingerprint !== eligibility.sourceStateFingerprint
      || JSON.stringify(binding.requiredVerificationRecordIds)
        !== JSON.stringify(eligibility.requiredVerificationRecordIds)) {
    throw new Error("SupervisorAdmissionRecord binding mismatch");
  }
  const recordId = supervisorAdmissionRecordId(source.sourceId, attempt.attemptId);
  if (obj.recordId !== recordId) throw new Error("SupervisorAdmissionRecord identity mismatch");
  const record: SupervisorAdmissionRecord = {
    recordId: requireCompactId(obj.recordId, "SupervisorAdmissionRecord.recordId"),
    source,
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
  if (JSON.stringify(record) !== JSON.stringify(replayed)) {
    throw new Error("SupervisorAdmissionRecord canonical replay mismatch");
  }
  return record;
}

export {
  validateEligibility as validateSupervisorAdmissionEligibility,
  validateBinding as validateSupervisorAdmissionBinding
};
export type {
  SupervisorAdmissionBinding,
  SupervisorAdmissionEligibility,
  SupervisorAdmissionEvidenceTargetPlan,
  SupervisorAdmissionSource,
  SupervisorAdmissionRecord
} from "./types.js";
