import { rejectUnknown, requireObj, requireStr } from "../../contracts/v2/common.js";
import { deepFreeze } from "../../utils/deep-freeze.js";

export type CommitDurabilityUncertaintyRecord = Readonly<{
  type: "normproof.proof_publication_commit_uncertainty";
  runId: string;
  publicationInputIdentity: string;
  publicationCandidateIdentity: string;
  commitRecordIdentity: string;
  proofEvidence: false;
  proofTruth: false;
}>;

export type CommitDurabilitySettlementRecord = Readonly<{
  type: "normproof.proof_publication_commit_durability_settlement";
  runId: string;
  publicationInputIdentity: string;
  publicationCandidateIdentity: string;
  commitRecordIdentity: string;
  proofEvidence: false;
  proofTruth: false;
}>;

export type CommitDurabilityRecord =
  | CommitDurabilityUncertaintyRecord
  | CommitDurabilitySettlementRecord;

const UNCERTAINTY_KEYS = new Set([
  "type", "runId", "publicationInputIdentity", "publicationCandidateIdentity",
  "commitRecordIdentity", "proofEvidence", "proofTruth"
]);

function requireIdentity(value: unknown, label: string): string {
  const identity = requireStr(value, label);
  if (!/^[a-f0-9]{64}$/u.test(identity)) {
    throw new Error(`${label} must be a lowercase SHA-256 identity`);
  }
  return identity;
}

function requireRunId(value: unknown): string {
  const runId = requireStr(value, "CommitDurabilityRecord.runId");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u.test(runId)) {
    throw new Error("CommitDurabilityRecord.runId is invalid");
  }
  return runId;
}

export function validateCommitDurabilityRecord(
  value: unknown
): CommitDurabilityRecord {
  const object = requireObj(value, "CommitDurabilityRecord");
  rejectUnknown(object, UNCERTAINTY_KEYS, "CommitDurabilityRecord");
  const type = requireStr(object.type, "CommitDurabilityRecord.type");
  if (type !== "normproof.proof_publication_commit_uncertainty"
      && type !== "normproof.proof_publication_commit_durability_settlement") {
    throw new Error("CommitDurabilityRecord.type is invalid");
  }
  if (object.proofEvidence !== false || object.proofTruth !== false) {
    throw new Error("CommitDurabilityRecord proof flags must be false");
  }
  return deepFreeze({
    type,
    runId: requireRunId(object.runId),
    publicationInputIdentity: requireIdentity(
      object.publicationInputIdentity,
      "CommitDurabilityRecord.publicationInputIdentity"
    ),
    publicationCandidateIdentity: requireIdentity(
      object.publicationCandidateIdentity,
      "CommitDurabilityRecord.publicationCandidateIdentity"
    ),
    commitRecordIdentity: requireIdentity(
      object.commitRecordIdentity,
      "CommitDurabilityRecord.commitRecordIdentity"
    ),
    proofEvidence: false,
    proofTruth: false
  } as CommitDurabilityRecord);
}

export function sameDurabilityIdentity(
  left: Pick<CommitDurabilityRecord, "runId" | "publicationInputIdentity" | "publicationCandidateIdentity" | "commitRecordIdentity">,
  right: Pick<CommitDurabilityRecord, "runId" | "publicationInputIdentity" | "publicationCandidateIdentity" | "commitRecordIdentity">
): boolean {
  return left.runId === right.runId
    && left.publicationInputIdentity === right.publicationInputIdentity
    && left.publicationCandidateIdentity === right.publicationCandidateIdentity
    && left.commitRecordIdentity === right.commitRecordIdentity;
}
