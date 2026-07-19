import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { validateFinalProofSummary } from "../../contracts/v2/agent-protocol/validators.js";
import type { FinalProofSummary } from "../../contracts/v2/agent-protocol/types.js";
import type { Verdict } from "../../contracts/base/types.js";
import { validateLedgerArtifact } from "../../contracts/artifacts/artifact-contracts.js";
import type { ProofPublicationCandidate } from "../../contracts/proof-publication-candidate/types.js";
import {
  canonicalJsonArtifact,
  canonicalJsonText,
  compareUnicodeCodeUnits,
  identityFromCanonicalValue
} from "../canonical-json.js";
import type { ProofObligationLedger } from "../proof-ledger.js";
import { deepFreeze } from "../../utils/deep-freeze.js";

const MAX_AUDIT_ISSUE_COUNT = 32;

export type PublicationInputIdentityFields = Readonly<{
  runId: string;
  manifestHash: string;
  canonicalTaskFingerprint: string;
  normContextIdentity: string;
  compiledObligationsFingerprint: string;
  profileSourceIdentity: string;
  profileSourceFingerprint: string;
  workspaceRevision: WorkspaceRevision;
  completionClaimIdentity: string;
  completionCandidateIdentity: string;
  finalObservationIdentity: string;
  finalCheckpointIdentity: string;
  finalCheckpointCreatedAt: string;
  finalGateIdentity: string;
  finalDecisionIdentity: string;
  admissionSourceIdentity: string;
  admissionAttemptIdentity: string;
  admissionResultIdentity: string;
  admissionAuditIdentity: string;
  evidenceTargetPlanFingerprint: string;
  integratedRunInputsFingerprint: string;
}>;

export type CanonicalProofPublicationCandidate = ProofPublicationCandidate<ProofObligationLedger>;

export type BuildCanonicalProofPublicationCandidateInput = Readonly<{
  publicationInputIdentity: string;
  verdict: Verdict;
  ledger: ProofObligationLedger;
  finalProofSummary: FinalProofSummary;
}>;

export type CanonicalProofPublicationCandidateAudit = Readonly<{
  status: "passed" | "failed";
  issueIds: readonly string[];
}>;

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalJsonText(left) === canonicalJsonText(right);
}

function artifactIdentityFields(candidate: CanonicalProofPublicationCandidate) {
  return [
    {
      path: candidate.artifacts.verdict.path,
      sha256: candidate.artifacts.verdict.sha256,
      byteSize: candidate.artifacts.verdict.byteSize
    },
    {
      path: candidate.artifacts.ledger.path,
      sha256: candidate.artifacts.ledger.sha256,
      byteSize: candidate.artifacts.ledger.byteSize
    },
    {
      path: candidate.artifacts.finalProofSummary.path,
      sha256: candidate.artifacts.finalProofSummary.sha256,
      byteSize: candidate.artifacts.finalProofSummary.byteSize
    }
  ] as const;
}

function candidateIdentity(candidate: CanonicalProofPublicationCandidate): string {
  return identityFromCanonicalValue("proof-publication-candidate", {
    publicationInputIdentity: candidate.publicationInputIdentity,
    artifacts: artifactIdentityFields(candidate),
    finalProofSummaryIdentity: candidate.finalProofSummaryIdentity
  });
}

export function buildPublicationInputIdentity(input: PublicationInputIdentityFields): string {
  return identityFromCanonicalValue("proof-publication-input", input);
}

export function buildCanonicalProofPublicationCandidate(
  input: BuildCanonicalProofPublicationCandidateInput
): CanonicalProofPublicationCandidate {
  const finalProofSummary = validateFinalProofSummary(input.finalProofSummary);
  if (validateLedgerArtifact(input.ledger, "ledger.json").status !== "pass") {
    throw new Error("Proof publication ledger artifact contract is invalid");
  }
  if (finalProofSummary.runId !== input.verdict.runId
      || finalProofSummary.runId !== input.ledger.runId
      || finalProofSummary.verdictStatus !== input.verdict.status
      || finalProofSummary.verdictStatus !== input.ledger.derivation.verdictStatus
      || finalProofSummary.verdictStatus !== input.ledger.derivation.inputVerdictStatus) {
    throw new Error("FinalProofSummary verdict binding is invalid");
  }
  const verdictEncoding = canonicalJsonArtifact(input.verdict);
  const ledgerEncoding = canonicalJsonArtifact(input.ledger);
  const finalProofSummaryEncoding = canonicalJsonArtifact(finalProofSummary);
  const finalProofSummaryIdentity = identityFromCanonicalValue(
    "final-proof-summary",
    finalProofSummary
  );
  const candidateWithoutIdentity: CanonicalProofPublicationCandidate = {
    publicationInputIdentity: input.publicationInputIdentity,
    publicationCandidateIdentity: "0".repeat(64),
    finalProofSummaryIdentity,
    verdict: input.verdict,
    ledger: input.ledger,
    finalProofSummary,
    artifacts: {
      verdict: { path: "verdict.json", ...verdictEncoding },
      ledger: { path: "ledger.json", ...ledgerEncoding },
      finalProofSummary: { path: "final-proof-summary.json", ...finalProofSummaryEncoding }
    }
  };
  return deepFreeze({
    ...candidateWithoutIdentity,
    publicationCandidateIdentity: candidateIdentity(candidateWithoutIdentity)
  });
}

export function auditCanonicalProofPublicationCandidate(input: Readonly<{
  candidate: unknown;
  publicationInputIdentity: string;
  verdict: Verdict;
  ledger: ProofObligationLedger;
  finalProofSummary: FinalProofSummary;
}>): CanonicalProofPublicationCandidateAudit {
  const issueIds = new Set<string>();
  let expected: CanonicalProofPublicationCandidate;
  try {
    expected = buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: input.publicationInputIdentity,
      verdict: input.verdict,
      ledger: input.ledger,
      finalProofSummary: input.finalProofSummary
    });
  } catch (error) {
    void error;
    return deepFreeze({ status: "failed", issueIds: ["candidate_authority_invalid"] });
  }
  if (input.candidate === null || typeof input.candidate !== "object" || Array.isArray(input.candidate)) {
    return deepFreeze({ status: "failed", issueIds: ["candidate_shape_invalid"] });
  }
  const candidate = input.candidate as CanonicalProofPublicationCandidate;
  try {
    if (candidate.publicationInputIdentity !== expected.publicationInputIdentity) {
      issueIds.add("publication_input_identity_mismatch");
    }
    if (candidate.publicationCandidateIdentity !== expected.publicationCandidateIdentity) {
      issueIds.add("publication_candidate_identity_mismatch");
    }
    if (candidate.finalProofSummaryIdentity !== expected.finalProofSummaryIdentity) {
      issueIds.add("final_proof_summary_identity_mismatch");
    }
    if (!sameValue(candidate.verdict, expected.verdict)) issueIds.add("verdict_mismatch");
    if (!sameValue(candidate.ledger, expected.ledger)) issueIds.add("ledger_mismatch");
    if (!sameValue(candidate.finalProofSummary, expected.finalProofSummary)) {
      issueIds.add("final_proof_summary_mismatch");
    }
    const actualArtifacts = candidate.artifacts;
    if (actualArtifacts.verdict.path !== expected.artifacts.verdict.path
        || actualArtifacts.ledger.path !== expected.artifacts.ledger.path
        || actualArtifacts.finalProofSummary.path !== expected.artifacts.finalProofSummary.path) {
      issueIds.add("artifact_path_mismatch");
    }
    const pairs = [
      [actualArtifacts.verdict, expected.artifacts.verdict],
      [actualArtifacts.ledger, expected.artifacts.ledger],
      [actualArtifacts.finalProofSummary, expected.artifacts.finalProofSummary]
    ] as const;
    for (const [actual, canonical] of pairs) {
      if (actual.bytes !== canonical.bytes) issueIds.add("artifact_bytes_mismatch");
      if (actual.sha256 !== canonical.sha256) issueIds.add("artifact_hash_mismatch");
      if (actual.byteSize !== canonical.byteSize) issueIds.add("artifact_size_mismatch");
    }
  } catch (error) {
    void error;
    issueIds.add("candidate_shape_invalid");
  }
  const bounded = [...issueIds]
    .sort(compareUnicodeCodeUnits)
    .slice(0, MAX_AUDIT_ISSUE_COUNT);
  return deepFreeze({ status: bounded.length === 0 ? "passed" : "failed", issueIds: bounded });
}
