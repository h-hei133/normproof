import { createHash } from "node:crypto";
import {
  canonicalEvidenceAdmissionCandidates,
  evidenceAdmissionAttemptIdentity,
  evidenceAdmissionCandidateSetFingerprint,
  evidenceAdmissionCanonicalResultHash,
  evidenceAdmissionEligibilityFingerprint,
  evidenceAdmissionPointerIdentity,
  evidenceAdmissionPolicyFingerprint,
  evidenceAdmissionPolicyIdentity,
  evidenceAdmissionProofBoundary,
  evidenceAdmissionRejectionIdentity,
  evidenceAdmissionResultIdentity
} from "./builders.js";
import { EVIDENCE_ADMISSION_MAX_BYTE_SIZE } from "./constants.js";
import type {
  AdmittedEvidencePointer,
  EvidenceAdmissionAttempt,
  EvidenceAdmissionAudit,
  EvidenceAdmissionOutput,
  EvidenceAdmissionPolicy,
  EvidenceAdmissionReasonCode,
  EvidenceAdmissionResult,
  EvidenceCandidate,
  RejectedEvidenceItem
} from "./types.js";
import {
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionResult
} from "./validators.js";

const COMPACT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const SOURCE_IDENTITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const SHA256 = /^[a-f0-9]{64}$/;

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sameOrder<T>(actual: readonly T[], expected: readonly T[]): boolean {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

function normalizedContainedPath(path: string): boolean {
  if (path.length === 0 || path.startsWith("/") || path.startsWith("\\")) return false;
  if (/^[A-Za-z]:[\\/]/.test(path) || path.includes("\\")) return false;
  return path.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

function admittedIdentityIsValid(pointer: AdmittedEvidencePointer): boolean {
  const sourceParts = pointer.sourceIdentity.split("/");
  return COMPACT_ID.test(pointer.sourceCandidateId)
    && COMPACT_ID.test(pointer.targetEvidenceId)
    && SOURCE_IDENTITY.test(pointer.sourceIdentity)
    && sourceParts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

function admittedPathIsValid(pointer: AdmittedEvidencePointer): boolean {
  return pointer.sourceKind === "filesystem"
    ? pointer.normalizedPath !== null && normalizedContainedPath(pointer.normalizedPath)
    : pointer.normalizedPath === null;
}

function candidateIdentityIsValid(candidate: EvidenceCandidate): boolean {
  const sourceParts = candidate.sourceIdentity.split("/");
  return COMPACT_ID.test(candidate.candidateId)
    && COMPACT_ID.test(candidate.targetEvidenceId)
    && SOURCE_IDENTITY.test(candidate.sourceIdentity)
    && sourceParts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

function candidatePathIsValid(candidate: EvidenceCandidate): boolean {
  return candidate.sourceKind === "filesystem"
    ? candidate.normalizedPath !== null && normalizedContainedPath(candidate.normalizedPath)
    : candidate.normalizedPath === null;
}

function expectedCandidateReasons(
  candidate: EvidenceCandidate,
  policy: EvidenceAdmissionPolicy,
  eligible: boolean,
  targetCount: number
): EvidenceAdmissionReasonCode[] {
  if (!eligible) return ["admission_ineligible"];
  const reasons: EvidenceAdmissionReasonCode[] = [];
  if (!candidateIdentityIsValid(candidate)) reasons.push("identity_invalid");
  if (!policy.allowedAuthorities.includes(candidate.authority as "A0" | "A1")) {
    reasons.push("authority_not_allowed");
  }
  if (candidate.sourceKind === "claim_metadata"
      || candidate.sourceKind === "process_metadata"
      || candidate.sourceKind === "human_approval") {
    reasons.push("source_kind_not_admissible");
  }
  if (candidate.hashStrategy === "none" || candidate.hashValue.length === 0) {
    reasons.push("hash_metadata_missing");
  } else if (!SHA256.test(candidate.hashValue)) {
    reasons.push("hash_value_invalid");
  }
  if (!Number.isSafeInteger(candidate.byteSize)
      || candidate.byteSize < 0
      || candidate.byteSize > policy.maximumDeclaredEvidenceByteSize) {
    reasons.push("byte_size_invalid");
  }
  if (!candidatePathIsValid(candidate)) reasons.push("path_invalid");
  if (targetCount > 1) reasons.push("target_evidence_conflict");
  return [...new Set(reasons)].sort();
}

function admittedMatchesCandidate(
  pointer: AdmittedEvidencePointer,
  candidate: EvidenceCandidate
): boolean {
  return pointer.disposition === "admitted"
    && pointer.sourceCandidateId === candidate.candidateId
    && pointer.targetEvidenceId === candidate.targetEvidenceId
    && pointer.sourceIdentity === candidate.sourceIdentity
    && pointer.normalizedPath === candidate.normalizedPath
    && pointer.authority === candidate.authority
    && pointer.byteSize === candidate.byteSize
    && pointer.hashStrategy === candidate.hashStrategy
    && pointer.hashValue === candidate.hashValue
    && pointer.sourceKind === candidate.sourceKind;
}

function rejectionMatchesCandidate(
  item: RejectedEvidenceItem,
  candidate: EvidenceCandidate,
  expectedReasons: readonly EvidenceAdmissionReasonCode[]
): boolean {
  return item.disposition === "rejected"
    && item.candidateId === candidate.candidateId
    && item.targetEvidenceId === candidate.targetEvidenceId
    && item.sourceIdentity === candidate.sourceIdentity
    && sameOrder(item.reasonCodes, expectedReasons);
}

function boundaryIsInvalid(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return true;
  const expected = evidenceAdmissionProofBoundary();
  const actual = value as Record<string, unknown>;
  return !sameOrder(Object.keys(actual).sort(), Object.keys(expected).sort())
    || Object.keys(expected).some((key) => actual[key] !== false);
}

function withSafeBoundary(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  return {
    ...(value as Record<string, unknown>),
    proofBoundary: evidenceAdmissionProofBoundary()
  };
}

function expectedDecision(
  attempt: EvidenceAdmissionAttempt,
  result: EvidenceAdmissionResult
): EvidenceAdmissionResult["decision"] | null {
  if (!attempt.eligibility.eligible) return "ineligible";
  if (attempt.candidateCount === 0) return "rejected";
  const admittedCount = result.admittedEvidencePointers.length;
  const rejectedCount = result.rejectedEvidenceItems.length;
  if (admittedCount > 0 && rejectedCount === 0) return "admitted";
  if (admittedCount > 0 && rejectedCount > 0) return "partial";
  if (rejectedCount > 0) {
    return "rejected";
  }
  return null;
}

function expectedResultIssueIds(
  attempt: EvidenceAdmissionAttempt
): EvidenceAdmissionResult["issueIds"] {
  return attempt.eligibility.eligible && attempt.candidateCount === 0
    ? ["no_candidates"]
    : [];
}

function addAdmittedIssues(pointer: AdmittedEvidencePointer, issues: Set<string>): void {
  if (pointer.admittedEvidencePointerId !== evidenceAdmissionPointerIdentity(pointer)) {
    issues.add("admitted_pointer_identity_mismatch");
  }
  if (!admittedIdentityIsValid(pointer)) issues.add("admitted_identity_invalid");
  if (pointer.authority !== "A0" && pointer.authority !== "A1") {
    issues.add("admitted_authority_invalid");
  }
  if (pointer.sourceKind === "claim_metadata"
      || pointer.sourceKind === "process_metadata"
      || pointer.sourceKind === "human_approval") {
    issues.add("admitted_source_kind_invalid");
  }
  if (!SHA256.test(pointer.hashValue)) issues.add("admitted_hash_invalid");
  if (!Number.isSafeInteger(pointer.byteSize)
      || pointer.byteSize < 0
      || pointer.byteSize > EVIDENCE_ADMISSION_MAX_BYTE_SIZE) {
    issues.add("admitted_byte_size_invalid");
  }
  if (!admittedPathIsValid(pointer)) issues.add("admitted_path_invalid");
}

function addRejectedIssues(item: RejectedEvidenceItem, issues: Set<string>): void {
  if (item.rejectionId !== evidenceAdmissionRejectionIdentity(item)) {
    issues.add("rejection_identity_mismatch");
  }
  if (!sameOrder(item.reasonCodes, [...item.reasonCodes].sort())) {
    issues.add("rejection_reason_order_invalid");
  }
}

function buildAudit(
  attemptId: string,
  result: EvidenceAdmissionResult,
  inconsistencies: ReadonlySet<string>
): EvidenceAdmissionAudit {
  const canonicalResultHash = evidenceAdmissionCanonicalResultHash(result);
  const admittedPointerIds = [...new Set(
    result.admittedEvidencePointers.map((item) => item.admittedEvidencePointerId)
  )];
  const rejectedItemIds = [...new Set(
    result.rejectedEvidenceItems.map((item) => item.rejectionId)
  )];
  const issueIds = [...new Set([...result.issueIds, ...inconsistencies])].sort();
  return validateEvidenceAdmissionAudit({
    auditId: `evidence_admission_audit_${sha256({
      attemptId,
      resultId: result.resultId,
      canonicalResultHash,
      admittedPointerIds,
      rejectedItemIds,
      issueIds
    })}`,
    attemptId,
    resultId: result.resultId,
    status: inconsistencies.size === 0 ? "passed" : "failed",
    canonicalResultHash,
    admittedPointerIds,
    rejectedItemIds,
    issueIds,
    proofBoundary: evidenceAdmissionProofBoundary()
  });
}

function collectEvidenceAdmissionResultIssues(
  value: unknown,
  attempt: EvidenceAdmissionAttempt
): Set<string> {
  const rawBoundary = typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>).proofBoundary
    : undefined;
  const result = validateEvidenceAdmissionResult(withSafeBoundary(value));
  const inconsistencies = new Set<string>();

  if (boundaryIsInvalid(rawBoundary)) inconsistencies.add("proof_boundary_invalid");
  const { resultId: _resultId, ...resultBody } = result;
  if (result.resultId !== evidenceAdmissionResultIdentity(resultBody)) {
    inconsistencies.add("result_identity_mismatch");
  }

  for (const pointer of result.admittedEvidencePointers) addAdmittedIssues(pointer, inconsistencies);
  for (const item of result.rejectedEvidenceItems) addRejectedIssues(item, inconsistencies);

  const sortedAdmitted = [...result.admittedEvidencePointers].sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.sourceCandidateId, right.sourceCandidateId)
  );
  if (!sameOrder(result.admittedEvidencePointers, sortedAdmitted)) {
    inconsistencies.add("admitted_pointer_order_invalid");
  }
  const sortedRejected = [...result.rejectedEvidenceItems].sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.candidateId, right.candidateId)
      || compareText(left.rejectionId, right.rejectionId)
  );
  if (!sameOrder(result.rejectedEvidenceItems, sortedRejected)) {
    inconsistencies.add("rejected_item_order_invalid");
  }

  const rawAdmittedPointerIds = result.admittedEvidencePointers.map((item) => item.admittedEvidencePointerId);
  const rawRejectedItemIds = result.rejectedEvidenceItems.map((item) => item.rejectionId);
  const candidateIds = [
    ...result.admittedEvidencePointers.map((item) => item.sourceCandidateId),
    ...result.rejectedEvidenceItems.map((item) => item.candidateId)
  ];
  const admittedTargetIds = result.admittedEvidencePointers.map((item) => item.targetEvidenceId);
  const rejectedTargetIds = result.rejectedEvidenceItems.map((item) => item.targetEvidenceId);
  if (hasDuplicates(rawAdmittedPointerIds)) inconsistencies.add("admitted_pointer_identity_duplicate");
  if (hasDuplicates(rawRejectedItemIds)) inconsistencies.add("rejection_identity_duplicate");
  if (hasDuplicates(candidateIds)) inconsistencies.add("candidate_identity_duplicate");
  const admittedTargetSet = new Set(admittedTargetIds);
  const rejectedTargetConflictIsInvalid = [...new Set(rejectedTargetIds)].some((targetId) => {
    const matching = result.rejectedEvidenceItems.filter((item) => item.targetEvidenceId === targetId);
    return matching.length > 1
      && matching.some((item) => !item.reasonCodes.includes("target_evidence_conflict"));
  });
  if (hasDuplicates(admittedTargetIds)
      || rejectedTargetIds.some((targetId) => admittedTargetSet.has(targetId))
      || rejectedTargetConflictIsInvalid) {
    inconsistencies.add("target_identity_duplicate");
  }

  if (result.decision !== expectedDecision(attempt, result)) inconsistencies.add("decision_bucket_mismatch");
  const ineligibleReasonsAreConsistent = !attempt.eligibility.eligible
    ? result.decision === "ineligible"
      && result.admittedEvidencePointers.length === 0
      && result.rejectedEvidenceItems.every((item) => sameOrder(item.reasonCodes, ["admission_ineligible"]))
    : result.decision !== "ineligible"
      && result.rejectedEvidenceItems.every((item) => !item.reasonCodes.includes("admission_ineligible"));
  if (!ineligibleReasonsAreConsistent) inconsistencies.add("eligibility_bucket_mismatch");

  const expectedIssues = expectedResultIssueIds(attempt);
  if (!sameOrder(result.issueIds, expectedIssues)) inconsistencies.add("result_issue_mismatch");

  return inconsistencies;
}

export function auditEvidenceAdmissionAttempt(
  attemptValue: unknown,
  resultValue: unknown
): EvidenceAdmissionAudit {
  const attempt = validateEvidenceAdmissionAttempt(attemptValue);
  const result = validateEvidenceAdmissionResult(withSafeBoundary(resultValue));
  const inconsistencies = collectEvidenceAdmissionResultIssues(resultValue, attempt);

  const { attemptId: _attemptId, ...attemptBody } = attempt;
  if (attempt.attemptId !== evidenceAdmissionAttemptIdentity(attemptBody)) {
    inconsistencies.add("attempt_identity_mismatch");
  }
  const { policyId: _policyId, ...policyBody } = attempt.policy;
  if (attempt.policy.policyId !== evidenceAdmissionPolicyIdentity(policyBody)) {
    inconsistencies.add("policy_identity_mismatch");
  }
  if (attempt.policyFingerprint !== evidenceAdmissionPolicyFingerprint(attempt.policy)) {
    inconsistencies.add("policy_fingerprint_mismatch");
  }
  if (attempt.eligibilityFingerprint !== evidenceAdmissionEligibilityFingerprint(attempt.eligibility)) {
    inconsistencies.add("eligibility_fingerprint_mismatch");
  }
  if (attempt.candidateSetFingerprint !== evidenceAdmissionCandidateSetFingerprint(attempt.candidates)) {
    inconsistencies.add("candidate_set_fingerprint_mismatch");
  }
  if (attempt.candidateCount !== attempt.candidates.length) {
    inconsistencies.add("candidate_count_mismatch");
  }
  if (!sameOrder(attempt.candidates, canonicalEvidenceAdmissionCandidates(attempt.candidates))) {
    inconsistencies.add("candidate_order_invalid");
  }

  if (result.attemptId !== attempt.attemptId) inconsistencies.add("result_attempt_mismatch");
  if (result.policyFingerprint !== attempt.policyFingerprint) {
    inconsistencies.add("policy_fingerprint_mismatch");
  }
  if (result.eligibilityId !== attempt.eligibility.eligibilityId
      || result.eligibilityStatus !== (attempt.eligibility.eligible ? "eligible" : "ineligible")) {
    inconsistencies.add("eligibility_status_mismatch");
  }
  if (result.eligibilityFingerprint !== attempt.eligibilityFingerprint) {
    inconsistencies.add("eligibility_fingerprint_mismatch");
  }
  if (result.candidateSetFingerprint !== attempt.candidateSetFingerprint) {
    inconsistencies.add("candidate_set_fingerprint_mismatch");
  }
  if (result.candidateCount !== attempt.candidateCount) {
    inconsistencies.add("candidate_count_mismatch");
  }

  const attemptCandidateIds = new Set(attempt.candidates.map((candidate) => candidate.candidateId));
  const bucketCandidateIds = [
    ...result.admittedEvidencePointers.map((item) => item.sourceCandidateId),
    ...result.rejectedEvidenceItems.map((item) => item.candidateId)
  ];
  if (bucketCandidateIds.some((candidateId) => !attemptCandidateIds.has(candidateId))) {
    inconsistencies.add("unknown_bucket_candidate");
  }
  if (hasDuplicates(bucketCandidateIds)) {
    inconsistencies.add("candidate_disposition_duplicate");
  }
  if (bucketCandidateIds.length !== attempt.candidateCount
      || attempt.candidates.some((candidate) => !bucketCandidateIds.includes(candidate.candidateId))) {
    inconsistencies.add("candidate_coverage_incomplete");
  }

  const targetCounts = new Map<string, number>();
  for (const candidate of attempt.candidates) {
    targetCounts.set(candidate.targetEvidenceId, (targetCounts.get(candidate.targetEvidenceId) ?? 0) + 1);
  }
  for (const candidate of attempt.candidates) {
    const admitted = result.admittedEvidencePointers.filter(
      (item) => item.sourceCandidateId === candidate.candidateId
    );
    const rejected = result.rejectedEvidenceItems.filter(
      (item) => item.candidateId === candidate.candidateId
    );
    const expectedReasons = expectedCandidateReasons(
      candidate,
      attempt.policy,
      attempt.eligibility.eligible,
      targetCounts.get(candidate.targetEvidenceId) ?? 0
    );
    if (expectedReasons.length === 0) {
      if (admitted.length !== 1 || rejected.length !== 0) {
        inconsistencies.add("candidate_disposition_mismatch");
      } else if (!admittedMatchesCandidate(admitted[0]!, candidate)) {
        inconsistencies.add("candidate_semantic_mismatch");
      }
    } else if (rejected.length !== 1 || admitted.length !== 0
        || !rejectionMatchesCandidate(rejected[0]!, candidate, expectedReasons)) {
      inconsistencies.add("candidate_disposition_mismatch");
    }
  }

  return buildAudit(attempt.attemptId, result, inconsistencies);
}

export function validateEvidenceAdmissionOutputPair(
  attemptValue: unknown,
  resultValue: unknown,
  auditValue: unknown
): EvidenceAdmissionOutput {
  const attempt = validateEvidenceAdmissionAttempt(attemptValue);
  const result = validateEvidenceAdmissionResult(resultValue);
  const audit = validateEvidenceAdmissionAudit(auditValue);
  const expectedAudit = auditEvidenceAdmissionAttempt(attempt, result);
  if (JSON.stringify(audit) !== JSON.stringify(expectedAudit)) {
    throw new Error("EvidenceAdmissionOutput supplied audit does not match semantic audit");
  }
  return { attempt, result, audit };
}
