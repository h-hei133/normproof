import type { ProofPublicationCandidate } from "../../contracts/proof-publication-candidate/types.js";
import {
  deriveProofPublicationCommitRecordIdentity,
  validateProofPublicationCommitRecord,
  type ProofPublicationCommitRecord
} from "../../contracts/proof-publication-store/index.js";

type CommitCandidate = Pick<
  ProofPublicationCandidate,
  "publicationInputIdentity" | "publicationCandidateIdentity" | "finalProofSummaryIdentity" | "artifacts"
>;

export function buildProofPublicationCommitRecord(
  runId: string,
  candidate: CommitCandidate
): ProofPublicationCommitRecord {
  const record = {
    type: "normproof.proof_publication_commit" as const,
    runId,
    publicationCandidateIdentity: candidate.publicationCandidateIdentity,
    publicationInputIdentity: candidate.publicationInputIdentity,
    finalProofSummaryIdentity: candidate.finalProofSummaryIdentity,
    committedDirectory: `proof-publications/committed/${candidate.publicationCandidateIdentity}`,
    artifacts: {
      verdict: {
        path: candidate.artifacts.verdict.path,
        sha256: candidate.artifacts.verdict.sha256,
        byteSize: candidate.artifacts.verdict.byteSize
      },
      ledger: {
        path: candidate.artifacts.ledger.path,
        sha256: candidate.artifacts.ledger.sha256,
        byteSize: candidate.artifacts.ledger.byteSize
      },
      finalProofSummary: {
        path: candidate.artifacts.finalProofSummary.path,
        sha256: candidate.artifacts.finalProofSummary.sha256,
        byteSize: candidate.artifacts.finalProofSummary.byteSize
      }
    }
  };
  return validateProofPublicationCommitRecord({
    ...record,
    commitRecordIdentity: deriveProofPublicationCommitRecordIdentity(record)
  });
}
