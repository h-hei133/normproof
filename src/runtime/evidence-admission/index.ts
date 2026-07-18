import {
  auditEvidenceAdmissionAttempt,
  canonicalEvidenceAdmissionCandidates,
  evidenceAdmissionAttemptIdentity,
  evidenceAdmissionCandidateSetFingerprint,
  evidenceAdmissionEligibilityFingerprint,
  evidenceAdmissionPointerIdentity,
  evidenceAdmissionPolicyFingerprint,
  evidenceAdmissionProofBoundary,
  evidenceAdmissionRejectionIdentity,
  evidenceAdmissionResultIdentity,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionInput,
  validateEvidenceAdmissionResult,
  type AdmittedEvidencePointer,
  type EvidenceAdmissionAttempt,
  type EvidenceAdmissionDecision,
  type EvidenceAdmissionOutput,
  type EvidenceAdmissionPolicy,
  type EvidenceAdmissionReasonCode,
  type EvidenceCandidate,
  type RejectedEvidenceItem
} from "../../contracts/proof/evidence-admission/index.js";

const COMPACT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const SOURCE_IDENTITY = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const SHA256 = /^[a-f0-9]{64}$/;

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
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

function semanticReasons(
  candidate: EvidenceCandidate,
  policy: EvidenceAdmissionPolicy
): EvidenceAdmissionReasonCode[] {
  const reasons: EvidenceAdmissionReasonCode[] = [];
  if (!validIdentity(candidate)) reasons.push("identity_invalid");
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
  const content: Omit<AdmittedEvidencePointer, "admittedEvidencePointerId"> = {
    disposition: "admitted",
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
  const { disposition, ...details } = content;
  return {
    disposition,
    admittedEvidencePointerId: evidenceAdmissionPointerIdentity(content),
    ...details
  };
}

function rejection(
  candidate: EvidenceCandidate,
  reasonCodes: EvidenceAdmissionReasonCode[]
): RejectedEvidenceItem {
  const sortedReasons = [...new Set(reasonCodes)].sort();
  const content: Omit<RejectedEvidenceItem, "rejectionId"> = {
    disposition: "rejected",
    candidateId: candidate.candidateId,
    targetEvidenceId: candidate.targetEvidenceId,
    sourceIdentity: candidate.sourceIdentity,
    reasonCodes: sortedReasons
  };
  const { disposition, ...details } = content;
  return {
    disposition,
    rejectionId: evidenceAdmissionRejectionIdentity(content),
    ...details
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
  Object.freeze(output.attempt.policy.allowedAuthorities);
  Object.freeze(output.attempt.policy);
  Object.freeze(output.attempt.eligibility.reasonIds);
  Object.freeze(output.attempt.eligibility);
  for (const item of output.attempt.candidates) Object.freeze(item);
  Object.freeze(output.attempt.candidates);
  Object.freeze(output.attempt);
  for (const item of output.result.admittedEvidencePointers) Object.freeze(item);
  for (const item of output.result.rejectedEvidenceItems) {
    Object.freeze(item.reasonCodes);
    Object.freeze(item);
  }
  Object.freeze(output.result.admittedEvidencePointers);
  Object.freeze(output.result.rejectedEvidenceItems);
  Object.freeze(output.result.issueIds);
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
  const sorted = canonicalEvidenceAdmissionCandidates(input.candidates);
  const attemptBody: Omit<EvidenceAdmissionAttempt, "attemptId"> = {
    policy: input.policy,
    eligibility: input.eligibility,
    candidates: sorted,
    policyFingerprint: evidenceAdmissionPolicyFingerprint(input.policy),
    eligibilityFingerprint: evidenceAdmissionEligibilityFingerprint(input.eligibility),
    candidateSetFingerprint: evidenceAdmissionCandidateSetFingerprint(sorted),
    candidateCount: sorted.length
  };
  const attempt = validateEvidenceAdmissionAttempt({
    attemptId: evidenceAdmissionAttemptIdentity(attemptBody),
    ...attemptBody
  });
  const targetGroups = new Map<string, EvidenceCandidate[]>();
  for (const candidate of sorted) {
    const group = targetGroups.get(candidate.targetEvidenceId) ?? [];
    group.push(candidate);
    targetGroups.set(candidate.targetEvidenceId, group);
  }

  const admittedEvidencePointers: AdmittedEvidencePointer[] = [];
  const rejectedEvidenceItems: RejectedEvidenceItem[] = [];
  for (const candidate of sorted) {
    const reasonCodes = input.eligibility.eligible
      ? [
          ...semanticReasons(candidate, input.policy),
          ...(targetGroups.get(candidate.targetEvidenceId)!.length > 1
            ? ["target_evidence_conflict" as const]
            : [])
        ]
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

  const resultBody: Omit<ReturnType<typeof validateEvidenceAdmissionResult>, "resultId"> = {
    attemptId: attempt.attemptId,
    policyFingerprint: attempt.policyFingerprint,
    eligibilityId: input.eligibility.eligibilityId,
    eligibilityStatus: input.eligibility.eligible ? "eligible" : "ineligible",
    eligibilityFingerprint: attempt.eligibilityFingerprint,
    candidateSetFingerprint: attempt.candidateSetFingerprint,
    candidateCount: attempt.candidateCount,
    decision: decision(input.eligibility.eligible, admittedEvidencePointers, rejectedEvidenceItems),
    admittedEvidencePointers,
    rejectedEvidenceItems,
    issueIds: input.eligibility.eligible
      && admittedEvidencePointers.length === 0
      && rejectedEvidenceItems.length === 0
      ? ["no_candidates"]
      : [],
    proofBoundary: evidenceAdmissionProofBoundary()
  };
  const result = validateEvidenceAdmissionResult({
    resultId: evidenceAdmissionResultIdentity(resultBody),
    ...resultBody
  });
  const audit = validateEvidenceAdmissionAudit(auditEvidenceAdmissionAttempt(attempt, result));
  return freezeOutput({ attempt, result, audit });
}
