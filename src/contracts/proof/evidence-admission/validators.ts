import {
  EVIDENCE_ADMISSION_DECISIONS,
  EVIDENCE_ADMISSION_HASH_STRATEGIES,
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  EVIDENCE_ADMISSION_MAX_CANDIDATES,
  EVIDENCE_ADMISSION_MAX_ID_LENGTH,
  EVIDENCE_ADMISSION_MAX_PATH_LENGTH,
  EVIDENCE_ADMISSION_MAX_SOURCE_IDENTITY_LENGTH,
  EVIDENCE_ADMISSION_REASON_CODES,
  EVIDENCE_ADMISSION_RESULT_ISSUE_IDS,
  EVIDENCE_ADMISSION_SOURCE_KINDS
} from "./constants.js";
import { evidenceAdmissionPolicyIdentity } from "./builders.js";
import { canonicalEvidenceAdmissionEligibility } from "./canonical.js";
import type {
  AdmittedEvidencePointer,
  EvidenceAdmissionAuthority,
  EvidenceAdmissionAttempt,
  EvidenceAdmissionAudit,
  EvidenceAdmissionDecision,
  EvidenceAdmissionEligibility,
  EvidenceAdmissionHashStrategy,
  EvidenceAdmissionInput,
  EvidenceAdmissionPolicy,
  EvidenceAdmissionProofBoundary,
  EvidenceAdmissionReasonCode,
  EvidenceAdmissionResult,
  EvidenceAdmissionResultIssueId,
  EvidenceAdmissionSourceKind,
  EvidenceCandidate,
  RejectedEvidenceItem
} from "./types.js";
import type { EvidenceAuthority } from "../../base/types.js";

const COMPACT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

function obj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function rejectUnknown(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  const allowed = new Set(keys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`${label} contains forbidden field: ${key}`);
  }
}

function str(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new Error(`${label} must be a bounded string`);
  }
  return value;
}

function compactId(value: unknown, label: string): string {
  const result = str(value, label, EVIDENCE_ADMISSION_MAX_ID_LENGTH);
  if (!COMPACT_ID.test(result)) throw new Error(`${label} is invalid`);
  return result;
}

function stringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  const values = value.map((item, index) => str(item, `${label}[${index}]`, EVIDENCE_ADMISSION_MAX_ID_LENGTH));
  if (new Set(values).size !== values.length) throw new Error(`${label} must contain unique values`);
  return values;
}

function fingerprint(value: unknown, label: string): string {
  const result = str(value, label, 64);
  if (!/^[a-f0-9]{64}$/.test(result)) throw new Error(`${label} is invalid`);
  return result;
}

function authority(value: unknown, label: string): EvidenceAuthority {
  if (value !== "A0" && value !== "A1" && value !== "A2" && value !== "A3" && value !== "A4") {
    throw new Error(`${label} is invalid`);
  }
  return value;
}

function admissionAuthority(value: unknown, label: string): EvidenceAdmissionAuthority {
  if (value !== "A0" && value !== "A1") throw new Error(`${label} is invalid`);
  return value;
}

function validateEvidenceAdmissionPolicyShape(value: unknown): EvidenceAdmissionPolicy {
  const input = obj(value, "EvidenceAdmissionPolicy");
  rejectUnknown(input, [
    "policyId",
    "allowedAuthorities",
    "maximumDeclaredEvidenceByteSize"
  ], "EvidenceAdmissionPolicy");
  if (!Array.isArray(input.allowedAuthorities)) {
    throw new Error("EvidenceAdmissionPolicy.allowedAuthorities must be an array");
  }
  const allowedAuthorities = input.allowedAuthorities.map((item, index) =>
    admissionAuthority(item, `EvidenceAdmissionPolicy.allowedAuthorities[${index}]`)
  );
  if (new Set(allowedAuthorities).size !== allowedAuthorities.length) {
    throw new Error("EvidenceAdmissionPolicy.allowedAuthorities must contain unique values");
  }
  allowedAuthorities.sort();
  if (!Number.isSafeInteger(input.maximumDeclaredEvidenceByteSize)
      || (input.maximumDeclaredEvidenceByteSize as number) < 1
      || (input.maximumDeclaredEvidenceByteSize as number) > EVIDENCE_ADMISSION_MAX_BYTE_SIZE) {
    throw new Error("EvidenceAdmissionPolicy.maximumDeclaredEvidenceByteSize is invalid");
  }
  const policy: EvidenceAdmissionPolicy = {
    policyId: compactId(input.policyId, "EvidenceAdmissionPolicy.policyId"),
    allowedAuthorities,
    maximumDeclaredEvidenceByteSize: input.maximumDeclaredEvidenceByteSize as number
  };
  return policy;
}

export function validateEvidenceAdmissionPolicy(value: unknown): EvidenceAdmissionPolicy {
  const policy = validateEvidenceAdmissionPolicyShape(value);
  if (policy.policyId !== evidenceAdmissionPolicyIdentity(policy)) {
    throw new Error("EvidenceAdmissionPolicy.policyId does not match canonical policy content");
  }
  return policy;
}

function proofBoundary(value: unknown): EvidenceAdmissionProofBoundary {
  const input = obj(value, "EvidenceAdmissionProofBoundary");
  const keys = [
    "eligibilityIsEvidence",
    "candidateIsEvidence",
    "admissionResultIsEvidence",
    "automaticProofProjection",
    "canMutateRunInputs",
    "canEvaluateProof",
    "canCloseObligations",
    "canWriteVerdict",
    "canWriteLedger",
    "canPublishArtifacts",
    "canReadFiles",
    "canExecuteCommands"
  ] as const;
  rejectUnknown(input, keys, "EvidenceAdmissionProofBoundary");
  for (const key of keys) {
    if (input[key] !== false) throw new Error(`EvidenceAdmissionProofBoundary.${key} must be false`);
  }
  return Object.fromEntries(keys.map((key) => [key, false])) as EvidenceAdmissionProofBoundary;
}

export function validateEvidenceAdmissionEligibility(value: unknown): EvidenceAdmissionEligibility {
  const input = obj(value, "EvidenceAdmissionEligibility");
  rejectUnknown(input, ["eligibilityId", "eligible", "reasonIds"], "EvidenceAdmissionEligibility");
  if (typeof input.eligible !== "boolean") throw new Error("EvidenceAdmissionEligibility.eligible must be boolean");
  const reasonIds = stringArray(input.reasonIds, "EvidenceAdmissionEligibility.reasonIds").map(
    (reason, index) => compactId(reason, `EvidenceAdmissionEligibility.reasonIds[${index}]`)
  );
  if (input.eligible && reasonIds.length > 0) throw new Error("eligible admission must not carry reasons");
  if (!input.eligible && reasonIds.length === 0) throw new Error("ineligible admission requires a reason");
  return canonicalEvidenceAdmissionEligibility({
    eligibilityId: compactId(input.eligibilityId, "EvidenceAdmissionEligibility.eligibilityId"),
    eligible: input.eligible,
    reasonIds
  });
}

export function validateEvidenceCandidate(value: unknown): EvidenceCandidate {
  const input = obj(value, "EvidenceCandidate");
  rejectUnknown(input, [
    "candidateId",
    "targetEvidenceId",
    "sourceIdentity",
    "normalizedPath",
    "authority",
    "byteSize",
    "hashStrategy",
    "hashValue",
    "sourceKind"
  ], "EvidenceCandidate");
  if (typeof input.byteSize !== "number") throw new Error("EvidenceCandidate.byteSize must be a number");
  if (!EVIDENCE_ADMISSION_HASH_STRATEGIES.has(input.hashStrategy as EvidenceAdmissionHashStrategy)) {
    throw new Error("EvidenceCandidate.hashStrategy is invalid");
  }
  if (!EVIDENCE_ADMISSION_SOURCE_KINDS.has(input.sourceKind as EvidenceAdmissionSourceKind)) {
    throw new Error("EvidenceCandidate.sourceKind is invalid");
  }
  if (input.normalizedPath !== null && typeof input.normalizedPath !== "string") {
    throw new Error("EvidenceCandidate.normalizedPath must be a string or null");
  }
  return {
    candidateId: str(input.candidateId, "EvidenceCandidate.candidateId", EVIDENCE_ADMISSION_MAX_ID_LENGTH),
    targetEvidenceId: str(input.targetEvidenceId, "EvidenceCandidate.targetEvidenceId", EVIDENCE_ADMISSION_MAX_ID_LENGTH),
    sourceIdentity: str(input.sourceIdentity, "EvidenceCandidate.sourceIdentity", EVIDENCE_ADMISSION_MAX_SOURCE_IDENTITY_LENGTH),
    normalizedPath: input.normalizedPath === null
      ? null
      : str(input.normalizedPath, "EvidenceCandidate.normalizedPath", EVIDENCE_ADMISSION_MAX_PATH_LENGTH),
    authority: authority(input.authority, "EvidenceCandidate.authority"),
    byteSize: input.byteSize,
    hashStrategy: input.hashStrategy as EvidenceAdmissionHashStrategy,
    hashValue: str(input.hashValue, "EvidenceCandidate.hashValue", 128),
    sourceKind: input.sourceKind as EvidenceAdmissionSourceKind
  };
}

export function validateEvidenceAdmissionInput(value: unknown): EvidenceAdmissionInput {
  const input = obj(value, "EvidenceAdmissionInput");
  rejectUnknown(input, ["policy", "eligibility", "candidates"], "EvidenceAdmissionInput");
  if (!Array.isArray(input.candidates) || input.candidates.length > EVIDENCE_ADMISSION_MAX_CANDIDATES) {
    throw new Error("EvidenceAdmissionInput.candidates must be a bounded array");
  }
  const candidates = input.candidates.map(validateEvidenceCandidate);
  if (new Set(candidates.map((candidate) => candidate.candidateId)).size !== candidates.length) {
    throw new Error("EvidenceAdmissionInput.candidates must have unique candidate identities");
  }
  return {
    policy: validateEvidenceAdmissionPolicy(input.policy),
    eligibility: validateEvidenceAdmissionEligibility(input.eligibility),
    candidates
  };
}

export function validateEvidenceAdmissionAttempt(value: unknown): EvidenceAdmissionAttempt {
  const input = obj(value, "EvidenceAdmissionAttempt");
  rejectUnknown(input, [
    "attemptId",
    "policy",
    "eligibility",
    "candidates",
    "policyFingerprint",
    "eligibilityFingerprint",
    "candidateSetFingerprint",
    "candidateCount"
  ], "EvidenceAdmissionAttempt");
  if (!Array.isArray(input.candidates) || input.candidates.length > EVIDENCE_ADMISSION_MAX_CANDIDATES) {
    throw new Error("EvidenceAdmissionAttempt.candidates must be a bounded array");
  }
  const candidates = input.candidates.map(validateEvidenceCandidate);
  if (new Set(candidates.map((candidate) => candidate.candidateId)).size !== candidates.length) {
    throw new Error("EvidenceAdmissionAttempt.candidates must have unique candidate identities");
  }
  if (!Number.isSafeInteger(input.candidateCount)
      || (input.candidateCount as number) < 0
      || (input.candidateCount as number) > EVIDENCE_ADMISSION_MAX_CANDIDATES) {
    throw new Error("EvidenceAdmissionAttempt.candidateCount is invalid");
  }
  return {
    attemptId: str(input.attemptId, "EvidenceAdmissionAttempt.attemptId", 96),
    policy: validateEvidenceAdmissionPolicyShape(input.policy),
    eligibility: validateEvidenceAdmissionEligibility(input.eligibility),
    candidates,
    policyFingerprint: fingerprint(input.policyFingerprint, "EvidenceAdmissionAttempt.policyFingerprint"),
    eligibilityFingerprint: fingerprint(input.eligibilityFingerprint, "EvidenceAdmissionAttempt.eligibilityFingerprint"),
    candidateSetFingerprint: fingerprint(input.candidateSetFingerprint, "EvidenceAdmissionAttempt.candidateSetFingerprint"),
    candidateCount: input.candidateCount as number
  };
}

function validateAdmittedEvidencePointer(value: unknown): AdmittedEvidencePointer {
  const input = obj(value, "AdmittedEvidencePointer");
  rejectUnknown(input, [
    "disposition",
    "admittedEvidencePointerId",
    "sourceCandidateId",
    "targetEvidenceId",
    "sourceIdentity",
    "normalizedPath",
    "authority",
    "byteSize",
    "hashStrategy",
    "hashValue",
    "sourceKind"
  ], "AdmittedEvidencePointer");
  if (input.disposition !== "admitted") {
    throw new Error("AdmittedEvidencePointer.disposition must be admitted");
  }
  const candidate = validateEvidenceCandidate({
    candidateId: input.sourceCandidateId,
    targetEvidenceId: input.targetEvidenceId,
    sourceIdentity: input.sourceIdentity,
    normalizedPath: input.normalizedPath,
    authority: input.authority,
    byteSize: input.byteSize,
    hashStrategy: input.hashStrategy,
    hashValue: input.hashValue,
    sourceKind: input.sourceKind
  });
  if (candidate.hashStrategy !== "sha256") throw new Error("AdmittedEvidencePointer hash must be sha256");
  return {
    disposition: "admitted",
    admittedEvidencePointerId: str(input.admittedEvidencePointerId, "AdmittedEvidencePointer.admittedEvidencePointerId", 96),
    sourceCandidateId: candidate.candidateId,
    targetEvidenceId: candidate.targetEvidenceId,
    sourceIdentity: candidate.sourceIdentity,
    normalizedPath: candidate.normalizedPath,
    authority: candidate.authority,
    byteSize: candidate.byteSize,
    hashStrategy: "sha256",
    hashValue: candidate.hashValue,
    sourceKind: candidate.sourceKind
  };
}

function validateRejectedEvidenceItem(value: unknown): RejectedEvidenceItem {
  const input = obj(value, "RejectedEvidenceItem");
  rejectUnknown(input, ["disposition", "rejectionId", "candidateId", "targetEvidenceId", "sourceIdentity", "reasonCodes"], "RejectedEvidenceItem");
  if (input.disposition !== "rejected") {
    throw new Error("RejectedEvidenceItem.disposition must be rejected");
  }
  if (!Array.isArray(input.reasonCodes) || input.reasonCodes.length === 0) {
    throw new Error("RejectedEvidenceItem.reasonCodes must be a non-empty array");
  }
  const reasonCodes = input.reasonCodes.map((reason) => {
    if (!EVIDENCE_ADMISSION_REASON_CODES.has(reason as EvidenceAdmissionReasonCode)) {
      throw new Error("RejectedEvidenceItem reason is invalid");
    }
    return reason as EvidenceAdmissionReasonCode;
  });
  if (new Set(reasonCodes).size !== reasonCodes.length) throw new Error("RejectedEvidenceItem reasons must be unique");
  return {
    disposition: "rejected",
    rejectionId: str(input.rejectionId, "RejectedEvidenceItem.rejectionId", 96),
    candidateId: str(input.candidateId, "RejectedEvidenceItem.candidateId", EVIDENCE_ADMISSION_MAX_ID_LENGTH),
    targetEvidenceId: str(input.targetEvidenceId, "RejectedEvidenceItem.targetEvidenceId", EVIDENCE_ADMISSION_MAX_ID_LENGTH),
    sourceIdentity: str(input.sourceIdentity, "RejectedEvidenceItem.sourceIdentity", EVIDENCE_ADMISSION_MAX_SOURCE_IDENTITY_LENGTH),
    reasonCodes
  };
}

export function validateEvidenceAdmissionResult(value: unknown): EvidenceAdmissionResult {
  const input = obj(value, "EvidenceAdmissionResult");
  rejectUnknown(input, [
    "resultId",
    "attemptId",
    "policyFingerprint",
    "eligibilityId",
    "eligibilityStatus",
    "eligibilityFingerprint",
    "candidateSetFingerprint",
    "candidateCount",
    "decision",
    "admittedEvidencePointers",
    "rejectedEvidenceItems",
    "issueIds",
    "proofBoundary"
  ], "EvidenceAdmissionResult");
  if (!EVIDENCE_ADMISSION_DECISIONS.has(input.decision as EvidenceAdmissionDecision)) {
    throw new Error("EvidenceAdmissionResult.decision is invalid");
  }
  if (input.eligibilityStatus !== "eligible" && input.eligibilityStatus !== "ineligible") {
    throw new Error("EvidenceAdmissionResult.eligibilityStatus is invalid");
  }
  if (!Number.isSafeInteger(input.candidateCount)
      || (input.candidateCount as number) < 0
      || (input.candidateCount as number) > EVIDENCE_ADMISSION_MAX_CANDIDATES) {
    throw new Error("EvidenceAdmissionResult.candidateCount is invalid");
  }
  if (!Array.isArray(input.admittedEvidencePointers) || !Array.isArray(input.rejectedEvidenceItems)) {
    throw new Error("EvidenceAdmissionResult buckets must be arrays");
  }
  const issueIds = stringArray(input.issueIds, "EvidenceAdmissionResult.issueIds").map((issueId) => {
    if (!EVIDENCE_ADMISSION_RESULT_ISSUE_IDS.has(issueId as EvidenceAdmissionResultIssueId)) {
      throw new Error("EvidenceAdmissionResult issue is invalid");
    }
    return issueId as EvidenceAdmissionResultIssueId;
  });
  return {
    resultId: str(input.resultId, "EvidenceAdmissionResult.resultId", 96),
    attemptId: str(input.attemptId, "EvidenceAdmissionResult.attemptId", 96),
    policyFingerprint: fingerprint(input.policyFingerprint, "EvidenceAdmissionResult.policyFingerprint"),
    eligibilityId: str(input.eligibilityId, "EvidenceAdmissionResult.eligibilityId", EVIDENCE_ADMISSION_MAX_ID_LENGTH),
    eligibilityStatus: input.eligibilityStatus,
    eligibilityFingerprint: fingerprint(input.eligibilityFingerprint, "EvidenceAdmissionResult.eligibilityFingerprint"),
    candidateSetFingerprint: fingerprint(input.candidateSetFingerprint, "EvidenceAdmissionResult.candidateSetFingerprint"),
    candidateCount: input.candidateCount as number,
    decision: input.decision as EvidenceAdmissionDecision,
    admittedEvidencePointers: input.admittedEvidencePointers.map(validateAdmittedEvidencePointer),
    rejectedEvidenceItems: input.rejectedEvidenceItems.map(validateRejectedEvidenceItem),
    issueIds,
    proofBoundary: proofBoundary(input.proofBoundary)
  };
}

export function validateEvidenceAdmissionAudit(value: unknown): EvidenceAdmissionAudit {
  const input = obj(value, "EvidenceAdmissionAudit");
  rejectUnknown(input, [
    "auditId",
    "attemptId",
    "resultId",
    "status",
    "canonicalResultHash",
    "admittedPointerIds",
    "rejectedItemIds",
    "issueIds",
    "proofBoundary"
  ], "EvidenceAdmissionAudit");
  if (input.status !== "passed" && input.status !== "failed") {
    throw new Error("EvidenceAdmissionAudit.status is invalid");
  }
  return {
    auditId: str(input.auditId, "EvidenceAdmissionAudit.auditId", 102),
    attemptId: str(input.attemptId, "EvidenceAdmissionAudit.attemptId", 96),
    resultId: str(input.resultId, "EvidenceAdmissionAudit.resultId", 96),
    status: input.status,
    canonicalResultHash: str(input.canonicalResultHash, "EvidenceAdmissionAudit.canonicalResultHash", 64),
    admittedPointerIds: stringArray(input.admittedPointerIds, "EvidenceAdmissionAudit.admittedPointerIds"),
    rejectedItemIds: stringArray(input.rejectedItemIds, "EvidenceAdmissionAudit.rejectedItemIds"),
    issueIds: stringArray(input.issueIds, "EvidenceAdmissionAudit.issueIds"),
    proofBoundary: proofBoundary(input.proofBoundary)
  };
}
