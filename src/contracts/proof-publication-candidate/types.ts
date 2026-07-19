import type { ProofObligationLedger } from "../base/interface-contracts.js";
import type { Verdict } from "../base/types.js";
import type { FinalProofSummary } from "../v2/agent-protocol/types.js";

export type ProofPublicationArtifactPath =
  | "verdict.json"
  | "ledger.json"
  | "final-proof-summary.json";

export type CanonicalProofEncoding = Readonly<{
  bytes: string;
  sha256: string;
  byteSize: number;
}>;

export type ProofArtifactCandidate = CanonicalProofEncoding & Readonly<{
  path: ProofPublicationArtifactPath;
}>;

export type ProofPublicationCandidate<TLedger = ProofObligationLedger> = Readonly<{
  publicationInputIdentity: string;
  publicationCandidateIdentity: string;
  finalProofSummaryIdentity: string;
  verdict: Verdict;
  ledger: TLedger;
  finalProofSummary: FinalProofSummary;
  artifacts: Readonly<{
    verdict: ProofArtifactCandidate;
    ledger: ProofArtifactCandidate;
    finalProofSummary: ProofArtifactCandidate;
  }>;
}>;

export type ProofPublicationCandidateResult<TLedger = ProofObligationLedger> =
  | Readonly<{
      status: "ready";
      candidate: ProofPublicationCandidate<TLedger>;
      durableMutationPerformed: false;
      proofArtifactsWritten: false;
    }>
  | Readonly<{
      status: "blocked" | "stale" | "failed";
      reason: string;
      issueIds: readonly string[];
      durableMutationPerformed: false;
      proofArtifactsWritten: false;
    }>;
