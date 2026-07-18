import {
  EVIDENCE_ADMISSION_MAX_BYTE_SIZE,
  auditEvidenceAdmissionResult,
  evidenceAdmissionPointerIdentity,
  evidenceAdmissionProofBoundary,
  evidenceAdmissionRejectionIdentity,
  evidenceAdmissionResultIdentity,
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
  if (!Number.isSafeInteger(candidate.byteSize)
      || candidate.byteSize < 0
      || candidate.byteSize > EVIDENCE_ADMISSION_MAX_BYTE_SIZE) {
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
  return {
    admittedEvidencePointerId: evidenceAdmissionPointerIdentity(content),
    ...content
  };
}

function rejection(
  candidate: EvidenceCandidate,
  reasonCodes: EvidenceAdmissionReasonCode[]
): RejectedEvidenceItem {
  const sortedReasons = [...new Set(reasonCodes)].sort();
  const content: Omit<RejectedEvidenceItem, "rejectionId"> = {
    candidateId: candidate.candidateId,
    targetEvidenceId: candidate.targetEvidenceId,
    sourceIdentity: candidate.sourceIdentity,
    reasonCodes: sortedReasons
  };
  return {
    rejectionId: evidenceAdmissionRejectionIdentity(content),
    ...content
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
    const distinct = [...new Map(group.map((candidate) => [canonicalCandidate(candidate), candidate])).values()]
      .sort(candidateOrder);
    const representative = distinct[0]!;
    unique.push(representative);
    if (group.length > 1) {
      conflictReasons.set(canonicalCandidate(representative), ["duplicate_candidate_conflict"]);
    }
  }

  const targetGroups = new Map<string, EvidenceCandidate[]>();
  for (const candidate of unique) {
    const group = targetGroups.get(candidate.targetEvidenceId) ?? [];
    group.push(candidate);
    targetGroups.set(candidate.targetEvidenceId, group);
  }
  const omittedCandidates = new Set<string>();
  for (const group of targetGroups.values()) {
    if (group.length < 2) continue;
    const [representative, ...omitted] = [...group].sort(candidateOrder);
    const key = canonicalCandidate(representative!);
    conflictReasons.set(key, [
      ...(conflictReasons.get(key) ?? []),
      "target_evidence_conflict"
    ]);
    for (const candidate of omitted) {
      omittedCandidates.add(canonicalCandidate(candidate));
    }
  }

  const admittedEvidencePointers: AdmittedEvidencePointer[] = [];
  const rejectedEvidenceItems: RejectedEvidenceItem[] = [];
  for (const candidate of unique.filter(
    (item) => !omittedCandidates.has(canonicalCandidate(item))
  ).sort(candidateOrder)) {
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

  const resultBody: Omit<ReturnType<typeof validateEvidenceAdmissionResult>, "resultId"> = {
    eligibilityId: input.eligibility.eligibilityId,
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
  const audit = validateEvidenceAdmissionAudit(auditEvidenceAdmissionResult(result));
  return freezeOutput({ result, audit });
}
