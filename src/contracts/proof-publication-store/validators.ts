import { rejectUnknown, requireInt, requireObj, requireStr } from "../v2/common.js";
import { identityFromCanonicalValue } from "../../utils/canonical-json.js";
import { deepFreeze } from "../../utils/deep-freeze.js";
import type {
  ProofPublicationArtifactBinding,
  ProofPublicationCommitRecord
} from "./types.js";
import type { Verdict } from "../base/types.js";

const RECORD_KEYS = new Set([
  "type", "runId", "publicationCandidateIdentity", "publicationInputIdentity",
  "finalProofSummaryIdentity", "committedDirectory", "artifacts", "commitRecordIdentity"
]);
const ARTIFACTS_KEYS = new Set(["verdict", "ledger", "finalProofSummary"]);
const ARTIFACT_KEYS = new Set(["path", "sha256", "byteSize"]);
const VERDICT_KEYS = new Set(["runId", "status", "obligations", "evidence", "summary"]);
const OBLIGATION_KEYS = new Set(["id", "title", "blocking", "status", "evidenceIds", "reason"]);
const EVIDENCE_KEYS = new Set(["id", "kind", "path", "authority", "summary"]);

function requireHash(value: unknown, label: string): string {
  const hash = requireStr(value, label);
  if (!/^[a-f0-9]{64}$/u.test(hash)) throw new Error(`${label} must be a lowercase SHA-256 hash`);
  return hash;
}

function artifact(
  value: unknown,
  path: ProofPublicationArtifactBinding["path"],
  label: string
): ProofPublicationArtifactBinding {
  const obj = requireObj(value, label);
  rejectUnknown(obj, ARTIFACT_KEYS, label);
  if (obj.path !== path) throw new Error(`${label}.path must be ${path}`);
  const byteSize = requireInt(obj.byteSize, `${label}.byteSize`);
  if (byteSize < 0) throw new Error(`${label}.byteSize must be non-negative`);
  return { path, sha256: requireHash(obj.sha256, `${label}.sha256`), byteSize };
}

export function deriveProofPublicationCommitRecordIdentity(
  record: Omit<ProofPublicationCommitRecord, "commitRecordIdentity">
): string {
  return identityFromCanonicalValue("proof-publication-commit", record);
}

export function validateProofPublicationCommitRecord(value: unknown): ProofPublicationCommitRecord {
  const obj = requireObj(value, "ProofPublicationCommitRecord");
  rejectUnknown(obj, RECORD_KEYS, "ProofPublicationCommitRecord");
  if (obj.type !== "normproof.proof_publication_commit") {
    throw new Error("ProofPublicationCommitRecord.type is invalid");
  }
  const runId = requireStr(obj.runId, "ProofPublicationCommitRecord.runId");
  const publicationCandidateIdentity = requireHash(
    obj.publicationCandidateIdentity,
    "ProofPublicationCommitRecord.publicationCandidateIdentity"
  );
  const artifacts = requireObj(obj.artifacts, "ProofPublicationCommitRecord.artifacts");
  rejectUnknown(artifacts, ARTIFACTS_KEYS, "ProofPublicationCommitRecord.artifacts");
  const recordWithoutIdentity = {
    type: "normproof.proof_publication_commit" as const,
    runId,
    publicationCandidateIdentity,
    publicationInputIdentity: requireHash(
      obj.publicationInputIdentity,
      "ProofPublicationCommitRecord.publicationInputIdentity"
    ),
    finalProofSummaryIdentity: requireHash(
      obj.finalProofSummaryIdentity,
      "ProofPublicationCommitRecord.finalProofSummaryIdentity"
    ),
    committedDirectory: requireStr(
      obj.committedDirectory,
      "ProofPublicationCommitRecord.committedDirectory"
    ),
    artifacts: {
      verdict: artifact(artifacts.verdict, "verdict.json", "ProofPublicationCommitRecord.artifacts.verdict"),
      ledger: artifact(artifacts.ledger, "ledger.json", "ProofPublicationCommitRecord.artifacts.ledger"),
      finalProofSummary: artifact(
        artifacts.finalProofSummary,
        "final-proof-summary.json",
        "ProofPublicationCommitRecord.artifacts.finalProofSummary"
      )
    }
  };
  const expectedDirectory = `proof-publications/committed/${publicationCandidateIdentity}`;
  if (recordWithoutIdentity.committedDirectory !== expectedDirectory) {
    throw new Error("ProofPublicationCommitRecord.committedDirectory is inconsistent");
  }
  const commitRecordIdentity = requireHash(
    obj.commitRecordIdentity,
    "ProofPublicationCommitRecord.commitRecordIdentity"
  );
  if (commitRecordIdentity !== deriveProofPublicationCommitRecordIdentity(recordWithoutIdentity)) {
    throw new Error("ProofPublicationCommitRecord identity is inconsistent");
  }
  return deepFreeze({ ...recordWithoutIdentity, commitRecordIdentity });
}

export function validatePublishedVerdict(value: unknown): Verdict {
  const obj = requireObj(value, "PublishedVerdict");
  rejectUnknown(obj, VERDICT_KEYS, "PublishedVerdict");
  const status = requireStr(obj.status, "PublishedVerdict.status");
  if (!(["proven", "partial", "not_proven", "failed"] as const).includes(status as Verdict["status"])) {
    throw new Error("PublishedVerdict.status is invalid");
  }
  if (!Array.isArray(obj.obligations) || !Array.isArray(obj.evidence)) {
    throw new Error("PublishedVerdict arrays are invalid");
  }
  const obligations = obj.obligations.map((value, index) => {
    const item = requireObj(value, `PublishedVerdict.obligations[${index}]`);
    rejectUnknown(item, OBLIGATION_KEYS, `PublishedVerdict.obligations[${index}]`);
    if (typeof item.blocking !== "boolean" || !Array.isArray(item.evidenceIds)
        || item.evidenceIds.some((id) => typeof id !== "string")) {
      throw new Error(`PublishedVerdict.obligations[${index}] is invalid`);
    }
    const obligationStatus = requireStr(item.status, `PublishedVerdict.obligations[${index}].status`);
    if (!(["satisfied", "missing", "failed"] as const).includes(obligationStatus as "satisfied")) {
      throw new Error(`PublishedVerdict.obligations[${index}].status is invalid`);
    }
    return {
      id: requireStr(item.id, `PublishedVerdict.obligations[${index}].id`),
      title: requireStr(item.title, `PublishedVerdict.obligations[${index}].title`),
      blocking: item.blocking,
      status: obligationStatus as Verdict["obligations"][number]["status"],
      evidenceIds: [...item.evidenceIds] as string[],
      reason: requireStr(item.reason, `PublishedVerdict.obligations[${index}].reason`)
    };
  });
  const evidence = obj.evidence.map((value, index) => {
    const item = requireObj(value, `PublishedVerdict.evidence[${index}]`);
    rejectUnknown(item, EVIDENCE_KEYS, `PublishedVerdict.evidence[${index}]`);
    const authority = requireStr(item.authority, `PublishedVerdict.evidence[${index}].authority`);
    if (!(["A0", "A1", "A2", "A3", "A4"] as const).includes(authority as "A0")) {
      throw new Error(`PublishedVerdict.evidence[${index}].authority is invalid`);
    }
    return {
      id: requireStr(item.id, `PublishedVerdict.evidence[${index}].id`),
      kind: requireStr(item.kind, `PublishedVerdict.evidence[${index}].kind`),
      path: requireStr(item.path, `PublishedVerdict.evidence[${index}].path`),
      authority: authority as Verdict["evidence"][number]["authority"],
      summary: requireStr(item.summary, `PublishedVerdict.evidence[${index}].summary`)
    };
  });
  return deepFreeze({
    runId: requireStr(obj.runId, "PublishedVerdict.runId"),
    status: status as Verdict["status"],
    obligations,
    evidence,
    summary: requireStr(obj.summary, "PublishedVerdict.summary")
  });
}
