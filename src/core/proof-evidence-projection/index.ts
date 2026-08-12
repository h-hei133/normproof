import { createHash } from "node:crypto";
import { posix } from "node:path";
import { EVIDENCE_ADMISSION_MAX_BYTE_SIZE } from "../../contracts/proof/evidence-admission/constants.js";
import type { AdmittedEvidencePointer } from "../../contracts/proof/evidence-admission/types.js";
import type { EvidenceAuthority } from "../../contracts/base/types.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

export type ProofProjectedEvidence = Readonly<{
  targetEvidenceId: string;
  normalizedPath: string;
  authority: EvidenceAuthority;
  byteSize: number;
  hashStrategy: "sha256";
  hashValue: string;
  sourceCandidateId: string;
  admittedEvidencePointerId: string;
  sourceAdmissionId: string;
}>;

export type ProofEvidenceProjection = Readonly<{
  projectionId: string;
  sourceAdmissionId: string;
  items: readonly ProofProjectedEvidence[];
}>;

export type BuildProofEvidenceProjectionInput = {
  sourceAdmissionId: string;
  requiredEvidenceTargets: readonly {
    evidenceId: string;
    requiredAuthority: EvidenceAuthority;
  }[];
  admittedEvidencePointers: readonly AdmittedEvidencePointer[];
};

function requireIdentity(value: string, label: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,255}$/u.test(value)) {
    throw new Error(`${label} must be a bounded identity`);
  }
  return value;
}

function requireContainedRelativePath(value: string | null): string {
  if (value === null || value.length === 0 || value.includes("\0") || value.includes("\\")) {
    throw new Error("admitted evidence path metadata is incomplete");
  }
  if (value.startsWith("/") || /^[a-zA-Z]:/u.test(value)) {
    throw new Error("admitted evidence path must be relative");
  }
  if (posix.normalize(value) !== value
      || value.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new Error("admitted evidence path is not normalized");
  }
  return value;
}

function requireByteSize(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value > EVIDENCE_ADMISSION_MAX_BYTE_SIZE) {
    throw new Error("admitted evidence byte size is invalid");
  }
  return value;
}

function requireHash(value: string): string {
  if (!/^[a-f0-9]{64}$/u.test(value)) {
    throw new Error("admitted evidence hash metadata is invalid");
  }
  return value;
}

export function buildProofEvidenceProjection(
  input: BuildProofEvidenceProjectionInput,
  identityPrefix = "proof_evidence"
): ProofEvidenceProjection {
  const sourceAdmissionId = requireIdentity(input.sourceAdmissionId, "sourceAdmissionId");
  const targetAuthorities = new Map<string, EvidenceAuthority>();
  for (const target of input.requiredEvidenceTargets) {
    requireIdentity(target.evidenceId, "required evidence target");
    if (targetAuthorities.has(target.evidenceId)) {
      throw new Error(`duplicate required evidence target: ${target.evidenceId}`);
    }
    targetAuthorities.set(target.evidenceId, target.requiredAuthority);
  }
  const seenTargets = new Set<string>();
  const items = [...input.admittedEvidencePointers]
    .sort((left, right) => compareUnicodeCodeUnits(left.targetEvidenceId, right.targetEvidenceId))
    .map((pointer): ProofProjectedEvidence => {
      const targetEvidenceId = requireIdentity(pointer.targetEvidenceId, "targetEvidenceId");
      const requiredAuthority = targetAuthorities.get(targetEvidenceId);
      if (requiredAuthority === undefined) throw new Error(`unknown evidence target: ${targetEvidenceId}`);
      if (seenTargets.has(targetEvidenceId)) throw new Error(`duplicate evidence target: ${targetEvidenceId}`);
      seenTargets.add(targetEvidenceId);
      if (pointer.authority !== requiredAuthority) throw new Error(`evidence authority mismatch: ${targetEvidenceId}`);
      if (pointer.hashStrategy !== "sha256") throw new Error(`evidence hash strategy mismatch: ${targetEvidenceId}`);
      return Object.freeze({
        targetEvidenceId,
        normalizedPath: requireContainedRelativePath(pointer.normalizedPath),
        authority: pointer.authority,
        byteSize: requireByteSize(pointer.byteSize),
        hashStrategy: pointer.hashStrategy,
        hashValue: requireHash(pointer.hashValue),
        sourceCandidateId: requireIdentity(pointer.sourceCandidateId, "sourceCandidateId"),
        admittedEvidencePointerId: requireIdentity(
          pointer.admittedEvidencePointerId,
          "admittedEvidencePointerId"
        ),
        sourceAdmissionId
      });
    });
  if (items.length === 0) throw new Error("admitted evidence pointer set is empty");
  if (!/^[a-z][a-z0-9_]{0,63}$/u.test(identityPrefix)) throw new Error("projection identity prefix is invalid");
  const semantic = { sourceAdmissionId, items };
  return Object.freeze({
    projectionId: `${identityPrefix}_${createHash("sha256")
      .update(JSON.stringify(semantic))
      .digest("hex")}`,
    sourceAdmissionId,
    items: Object.freeze(items)
  });
}
