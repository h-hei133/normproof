import { createHash } from "node:crypto";
import {
  auditEvidenceAdmissionResult,
  evidenceAdmissionProofBoundary,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionInput,
  validateEvidenceAdmissionResult,
  type AdmittedEvidencePointer,
  type EvidenceAdmissionDecision,
  type EvidenceAdmissionOutput,
  type EvidenceAdmissionReasonCode,
  type EvidenceCandidate,
  type RejectedEvidenceItem
} from "../../contracts/proof/evidence-admission/index.js";

const COMPACT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const SOURCE_IDENTITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const SHA256 = /^[a-f0-9]{64}$/;

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function canonicalCandidate(candidate: EvidenceCandidate): string {
  return JSON.stringify(candidate);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function candidateOrder(left: EvidenceCandidate, right: EvidenceCandidate): number {
  return compareText(left.candidateId, right.candidateId)
    || compareText(left.targetEvidenceId, right.targetEvidenceId)
    || compareText(left.sourceIdentity, right.sourceIdentity)
    || compareText(canonicalCandidate(left), canonicalCandidate(right));
}

function normalizedContainedPath(path: string): boolean {
  if (path.length === 0 || path.startsWith("/") || path.startsWith("\\")) return false;
  if (/^[A-Za-z]:[\\/]/.test(path) || path.includes("\\")) return false;
  const parts = path.split("/");
  return parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

function validIdentity(candidate: EvidenceCandidate): boolean {
  const sourceParts = candidate.sourceIdentity.split("/");
  return COMPACT_ID.test(candidate.candidateId)
    && COMPACT_ID.test(candidate.targetEvidenceId)
    && SOURCE_IDENTITY.test(candidate.sourceIdentity)
    && sourceParts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

function semanticReasons(candidate: EvidenceCandidate): EvidenceAdmissionReasonCode[] {
  const reasons: EvidenceAdmissionReasonCode[] = [];
  if (!validIdentity(candidate)) reasons.push("identity_invalid");
  if (candidate.authority !== "A0" && candidate.authority !== "A1") {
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
  if (!Number.isSafeInteger(candidate.byteSize) || candidate.byteSize < 0) {
    reasons.push("byte_size_invalid");
  }
  if (candidate.sourceKind === "filesystem") {
    if (candidate.normalizedPath === null || !normalizedContainedPath(candidate.normalizedPath)) {
      reasons.push("path_invalid");
    }
  } else if (candidate.normalizedPath !== null) {
    reasons.push("path_invalid");
  }
  return [...new Set(reasons)].sort();
}

function pointer(candidate: EvidenceCandidate): AdmittedEvidencePointer {
  return {
    admittedEvidencePointerId: `evidence_pointer_${hash(candidate)}`,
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

function rejection(
  candidate: EvidenceCandidate,
  reasonCodes: EvidenceAdmissionReasonCode[]
): RejectedEvidenceItem {
  const sortedReasons = [...new Set(reasonCodes)].sort();
  return {
    rejectionId: `evidence_rejection_${hash({ candidate, reasonCodes: sortedReasons })}`,
    candidateId: candidate.candidateId,
    targetEvidenceId: candidate.targetEvidenceId,
    sourceIdentity: candidate.sourceIdentity,
    reasonCodes: sortedReasons
  };
}

function decision(
  eligible: boolean,
  admitted: AdmittedEvidencePointer[],
  rejected: RejectedEvidenceItem[]
): EvidenceAdmissionDecision {
  if (!eligible) return "ineligible";
  if (admitted.length > 0 && rejected.length === 0) return "admitted";
  if (admitted.length > 0) return "partial";
  return "rejected";
}

function freezeOutput(output: EvidenceAdmissionOutput): Readonly<EvidenceAdmissionOutput> {
  for (const item of output.result.admittedEvidencePointers) Object.freeze(item);
  for (const item of output.result.rejectedEvidenceItems) {
    Object.freeze(item.reasonCodes);
    Object.freeze(item);
  }
  Object.freeze(output.result.admittedEvidencePointers);
  Object.freeze(output.result.rejectedEvidenceItems);
  Object.freeze(output.result.proofBoundary);
  Object.freeze(output.result);
  Object.freeze(output.audit.admittedPointerIds);
  Object.freeze(output.audit.rejectedItemIds);
  Object.freeze(output.audit.issueIds);
  Object.freeze(output.audit.proofBoundary);
  Object.freeze(output.audit);
  return Object.freeze(output);
}

export function admitEvidence(value: unknown): Readonly<EvidenceAdmissionOutput> {
  const input = validateEvidenceAdmissionInput(value);
  const sorted = [...input.candidates].sort(candidateOrder);
  const candidateGroups = new Map<string, EvidenceCandidate[]>();
  for (const candidate of sorted) {
    const group = candidateGroups.get(candidate.candidateId) ?? [];
    group.push(candidate);
    candidateGroups.set(candidate.candidateId, group);
  }

  const unique: EvidenceCandidate[] = [];
  const conflictReasons = new Map<string, EvidenceAdmissionReasonCode[]>();
  for (const group of candidateGroups.values()) {
    const distinct = [...new Map(group.map((candidate) => [canonicalCandidate(candidate), candidate])).values()];
    if (distinct.length === 1) {
      unique.push(distinct[0]!);
    } else {
      for (const candidate of distinct) {
        unique.push(candidate);
        conflictReasons.set(canonicalCandidate(candidate), ["duplicate_candidate_conflict"]);
      }
    }
  }

  const targetGroups = new Map<string, EvidenceCandidate[]>();
  for (const candidate of unique) {
    if (conflictReasons.has(canonicalCandidate(candidate))) continue;
    const group = targetGroups.get(candidate.targetEvidenceId) ?? [];
    group.push(candidate);
    targetGroups.set(candidate.targetEvidenceId, group);
  }
  for (const group of targetGroups.values()) {
    if (group.length < 2) continue;
    for (const candidate of group) {
      conflictReasons.set(canonicalCandidate(candidate), ["target_evidence_conflict"]);
    }
  }

  const admittedEvidencePointers: AdmittedEvidencePointer[] = [];
  const rejectedEvidenceItems: RejectedEvidenceItem[] = [];
  for (const candidate of unique.sort(candidateOrder)) {
    const reasonCodes = input.eligibility.eligible
      ? conflictReasons.get(canonicalCandidate(candidate)) ?? semanticReasons(candidate)
      : ["admission_ineligible" as const];
    if (reasonCodes.length === 0) admittedEvidencePointers.push(pointer(candidate));
    else rejectedEvidenceItems.push(rejection(candidate, [...reasonCodes]));
  }
  admittedEvidencePointers.sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.sourceCandidateId, right.sourceCandidateId)
  );
  rejectedEvidenceItems.sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.candidateId, right.candidateId)
      || compareText(left.rejectionId, right.rejectionId)
  );

  const resultBody = {
    eligibilityId: input.eligibility.eligibilityId,
    decision: decision(input.eligibility.eligible, admittedEvidencePointers, rejectedEvidenceItems),
    admittedEvidencePointers,
    rejectedEvidenceItems,
    proofBoundary: evidenceAdmissionProofBoundary()
  };
  const result = validateEvidenceAdmissionResult({
    resultId: `evidence_admission_${hash(resultBody)}`,
    ...resultBody
  });
  const audit = validateEvidenceAdmissionAudit(auditEvidenceAdmissionResult(result));
  return freezeOutput({ result, audit });
}
