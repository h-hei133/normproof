import { createHash } from "node:crypto";
import {
  evidenceAdmissionCanonicalResultHash,
  evidenceAdmissionPointerIdentity,
  evidenceAdmissionProofBoundary,
  evidenceAdmissionRejectionIdentity,
  evidenceAdmissionResultIdentity
} from "./builders.js";
import { EVIDENCE_ADMISSION_MAX_BYTE_SIZE } from "./constants.js";
import type {
  AdmittedEvidencePointer,
  EvidenceAdmissionAudit,
  EvidenceAdmissionResult,
  RejectedEvidenceItem
} from "./types.js";
import {
  validateEvidenceAdmissionAudit,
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

function expectedDecision(result: EvidenceAdmissionResult): EvidenceAdmissionResult["decision"] | null {
  const admittedCount = result.admittedEvidencePointers.length;
  const rejectedCount = result.rejectedEvidenceItems.length;
  if (admittedCount > 0 && rejectedCount === 0) return "admitted";
  if (admittedCount > 0 && rejectedCount > 0) return "partial";
  if (rejectedCount > 0) {
    return result.rejectedEvidenceItems.every((item) =>
      sameOrder(item.reasonCodes, ["admission_ineligible"])
    ) ? "ineligible" : "rejected";
  }
  return result.decision === "rejected" || result.decision === "ineligible"
    ? result.decision
    : null;
}

function expectedResultIssueIds(result: EvidenceAdmissionResult): EvidenceAdmissionResult["issueIds"] {
  return result.decision !== "ineligible"
    && result.admittedEvidencePointers.length === 0
    && result.rejectedEvidenceItems.length === 0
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

export function auditEvidenceAdmissionResult(value: unknown): EvidenceAdmissionAudit {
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
  const targetIds = [
    ...result.admittedEvidencePointers.map((item) => item.targetEvidenceId),
    ...result.rejectedEvidenceItems.map((item) => item.targetEvidenceId)
  ];
  if (hasDuplicates(rawAdmittedPointerIds)) inconsistencies.add("admitted_pointer_identity_duplicate");
  if (hasDuplicates(rawRejectedItemIds)) inconsistencies.add("rejection_identity_duplicate");
  if (hasDuplicates(candidateIds)) inconsistencies.add("candidate_identity_duplicate");
  if (hasDuplicates(targetIds)) inconsistencies.add("target_identity_duplicate");

  if (result.decision !== expectedDecision(result)) inconsistencies.add("decision_bucket_mismatch");
  const ineligibleReasonsAreConsistent = result.decision === "ineligible"
    ? result.admittedEvidencePointers.length === 0
      && result.rejectedEvidenceItems.every((item) => sameOrder(item.reasonCodes, ["admission_ineligible"]))
    : result.rejectedEvidenceItems.every((item) => !item.reasonCodes.includes("admission_ineligible"));
  if (!ineligibleReasonsAreConsistent) inconsistencies.add("eligibility_bucket_mismatch");

  const expectedIssues = expectedResultIssueIds(result);
  if (!sameOrder(result.issueIds, expectedIssues)) inconsistencies.add("result_issue_mismatch");

  const canonicalResultHash = evidenceAdmissionCanonicalResultHash(result);
  const admittedPointerIds = [...new Set(rawAdmittedPointerIds)];
  const rejectedItemIds = [...new Set(rawRejectedItemIds)];
  const issueIds = [...new Set([...result.issueIds, ...inconsistencies])].sort();
  return validateEvidenceAdmissionAudit({
    auditId: `evidence_admission_audit_${sha256({
      resultId: result.resultId,
      canonicalResultHash,
      admittedPointerIds,
      rejectedItemIds,
      issueIds
    })}`,
    resultId: result.resultId,
    status: inconsistencies.size === 0 ? "passed" : "failed",
    canonicalResultHash,
    admittedPointerIds,
    rejectedItemIds,
    issueIds,
    proofBoundary: evidenceAdmissionProofBoundary()
  });
}
