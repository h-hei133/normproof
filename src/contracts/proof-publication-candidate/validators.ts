import {
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireInt,
  requireObj,
  requireStr
} from "../v2/common.js";
import { validateFinalProofSummary } from "../v2/agent-protocol/validators.js";
import { deepFreeze } from "../../utils/deep-freeze.js";
import type { ProofObligationLedger } from "../base/interface-contracts.js";
import type { Verdict } from "../base/types.js";
import type {
  CanonicalProofEncoding,
  ProofArtifactCandidate,
  ProofPublicationArtifactPath,
  ProofPublicationCandidate,
  ProofPublicationCandidateResult
} from "./types.js";

const READY_KEYS = new Set([
  "status",
  "candidate",
  "durableMutationPerformed",
  "proofArtifactsWritten"
]);
const FAILURE_KEYS = new Set([
  "status",
  "reason",
  "issueIds",
  "durableMutationPerformed",
  "proofArtifactsWritten"
]);
const CANDIDATE_KEYS = new Set([
  "publicationInputIdentity",
  "publicationCandidateIdentity",
  "finalProofSummaryIdentity",
  "verdict",
  "ledger",
  "finalProofSummary",
  "artifacts"
]);
const ARTIFACTS_KEYS = new Set(["verdict", "ledger", "finalProofSummary"]);
const ARTIFACT_KEYS = new Set(["path", "bytes", "sha256", "byteSize"]);
const ENCODING_KEYS = new Set(["bytes", "sha256", "byteSize"]);
const MAX_ISSUE_COUNT = 32;

function requireSha256(value: unknown, label: string): string {
  const hash = requireStr(value, label);
  if (!/^[a-f0-9]{64}$/u.test(hash)) throw new Error(`${label} must be a lowercase SHA-256 hash`);
  return hash;
}

function requireByteSize(value: unknown, label: string): number {
  const size = requireInt(value, label);
  if (size < 0) throw new Error(`${label} must be a non-negative integer`);
  return size;
}

function validateEncoding(data: unknown, label: string): CanonicalProofEncoding {
  const obj = requireObj(data, label);
  rejectUnknown(obj, ENCODING_KEYS, label);
  return {
    bytes: requireStr(obj.bytes, `${label}.bytes`),
    sha256: requireSha256(obj.sha256, `${label}.sha256`),
    byteSize: requireByteSize(obj.byteSize, `${label}.byteSize`)
  };
}

function validateArtifact(
  data: unknown,
  expectedPath: ProofPublicationArtifactPath,
  label: string
): ProofArtifactCandidate {
  const obj = requireObj(data, label);
  rejectUnknown(obj, ARTIFACT_KEYS, label);
  const path = requireStr(obj.path, `${label}.path`);
  if (path !== expectedPath) throw new Error(`${label}.path must be ${expectedPath}`);
  return {
    path: expectedPath,
    bytes: requireStr(obj.bytes, `${label}.bytes`),
    sha256: requireSha256(obj.sha256, `${label}.sha256`),
    byteSize: requireByteSize(obj.byteSize, `${label}.byteSize`)
  };
}

function validateCandidate(data: unknown): ProofPublicationCandidate {
  const obj = requireObj(data, "ProofPublicationCandidate");
  rejectUnknown(obj, CANDIDATE_KEYS, "ProofPublicationCandidate");
  const artifacts = requireObj(obj.artifacts, "ProofPublicationCandidate.artifacts");
  rejectUnknown(artifacts, ARTIFACTS_KEYS, "ProofPublicationCandidate.artifacts");
  const verdict = requireObj(obj.verdict, "ProofPublicationCandidate.verdict") as Verdict;
  const ledger = requireObj(obj.ledger, "ProofPublicationCandidate.ledger") as ProofObligationLedger;
  return {
    publicationInputIdentity: requireSha256(
      obj.publicationInputIdentity,
      "ProofPublicationCandidate.publicationInputIdentity"
    ),
    publicationCandidateIdentity: requireSha256(
      obj.publicationCandidateIdentity,
      "ProofPublicationCandidate.publicationCandidateIdentity"
    ),
    finalProofSummaryIdentity: requireSha256(
      obj.finalProofSummaryIdentity,
      "ProofPublicationCandidate.finalProofSummaryIdentity"
    ),
    verdict,
    ledger,
    finalProofSummary: validateFinalProofSummary(obj.finalProofSummary),
    artifacts: {
      verdict: validateArtifact(
        artifacts.verdict,
        "verdict.json",
        "ProofPublicationCandidate.artifacts.verdict"
      ),
      ledger: validateArtifact(
        artifacts.ledger,
        "ledger.json",
        "ProofPublicationCandidate.artifacts.ledger"
      ),
      finalProofSummary: validateEncoding(
        artifacts.finalProofSummary,
        "ProofPublicationCandidate.artifacts.finalProofSummary"
      )
    }
  };
}

function validateIssueIds(value: unknown): readonly string[] {
  if (!Array.isArray(value)) throw new Error("ProofPublicationCandidateResult.issueIds must be an array");
  if (value.length > MAX_ISSUE_COUNT) {
    throw new Error(`ProofPublicationCandidateResult.issueIds must contain at most ${MAX_ISSUE_COUNT} items`);
  }
  const issueIds = value.map((item, index) =>
    requireCompactId(item, `ProofPublicationCandidateResult.issueIds[${index}]`)
  );
  if (new Set(issueIds).size !== issueIds.length) {
    throw new Error("ProofPublicationCandidateResult.issueIds must contain unique items");
  }
  return issueIds.sort((left, right) => left.localeCompare(right));
}

export function validateProofPublicationCandidateResult(
  data: unknown
): ProofPublicationCandidateResult {
  const obj = requireObj(data, "ProofPublicationCandidateResult");
  if (obj.status === "ready") {
    rejectUnknown(obj, READY_KEYS, "ProofPublicationCandidateResult");
    return deepFreeze({
      status: "ready",
      candidate: validateCandidate(obj.candidate),
      durableMutationPerformed: requireFalse(
        obj.durableMutationPerformed,
        "ProofPublicationCandidateResult.durableMutationPerformed"
      ),
      proofArtifactsWritten: requireFalse(
        obj.proofArtifactsWritten,
        "ProofPublicationCandidateResult.proofArtifactsWritten"
      )
    });
  }
  if (obj.status !== "blocked" && obj.status !== "stale" && obj.status !== "failed") {
    throw new Error("ProofPublicationCandidateResult.status must be ready, blocked, stale, or failed");
  }
  rejectUnknown(obj, FAILURE_KEYS, "ProofPublicationCandidateResult");
  return deepFreeze({
    status: obj.status,
    reason: requireCompactId(obj.reason, "ProofPublicationCandidateResult.reason"),
    issueIds: validateIssueIds(obj.issueIds),
    durableMutationPerformed: requireFalse(
      obj.durableMutationPerformed,
      "ProofPublicationCandidateResult.durableMutationPerformed"
    ),
    proofArtifactsWritten: requireFalse(
      obj.proofArtifactsWritten,
      "ProofPublicationCandidateResult.proofArtifactsWritten"
    )
  });
}
