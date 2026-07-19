export type ProofPublicationArtifactBinding = Readonly<{
  path: "verdict.json" | "ledger.json" | "final-proof-summary.json";
  sha256: string;
  byteSize: number;
}>;

export type ProofPublicationCommitRecord = Readonly<{
  type: "normproof.proof_publication_commit";
  runId: string;
  publicationCandidateIdentity: string;
  publicationInputIdentity: string;
  finalProofSummaryIdentity: string;
  committedDirectory: string;
  artifacts: Readonly<{
    verdict: ProofPublicationArtifactBinding;
    ledger: ProofPublicationArtifactBinding;
    finalProofSummary: ProofPublicationArtifactBinding;
  }>;
  commitRecordIdentity: string;
}>;

export type ProofPublicationStoreResult =
  | Readonly<{
      status: "published";
      reason: "publication_committed" | "publication_reused";
      reused: boolean;
      recoveryRequired: false;
      commitRecord: ProofPublicationCommitRecord;
    }>
  | Readonly<{
      status: "not_published";
      reason: string;
      recoveryRequired: false;
    }>
  | Readonly<{
      status: "unknown";
      reason: string;
      recoveryRequired: true;
    }>;

export type ProofPublicationInspection<TPublication> =
  | Readonly<{ status: "none" }>
  | Readonly<{ status: "valid"; publication: TPublication }>
  | Readonly<{ status: "invalid"; reason: string }>;
