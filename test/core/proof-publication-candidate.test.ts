import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Verdict } from "../../src/contracts/base/types.js";
import { createArtifactContractMetadata } from "../../src/contracts/artifacts/artifact-contracts.js";
import { AGENT_PROTOCOL_VERSION } from "../../src/contracts/v2/agent-protocol/index.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import {
  auditCanonicalProofPublicationCandidate,
  buildCanonicalProofPublicationCandidate,
  buildPublicationInputIdentity
} from "../../src/core/proof-publication-candidate/index.js";

const verdict: Verdict = {
  runId: "run-candidate",
  status: "proven",
  obligations: [],
  evidence: [],
  summary: "证明完成"
};
const ledger = {
  version: "0.8",
  runId: "run-candidate",
  generatedAt: "2026-07-19T01:02:03.000Z",
  schemaContracts: createArtifactContractMetadata({ verificationRunsPresent: false }),
  evidenceRegistry: {
    version: "0.8",
    items: [],
    summary: { presentCount: 0, missingCount: 0, byAuthority: {} }
  },
  obligations: [],
  evidenceBindings: [],
  proofGaps: [],
  summary: {
    statusCounts: { open: 0, satisfied: 0, failed: 0, not_proven: 0, waived: 0 },
    openCount: 0,
    failedCount: 0,
    proofGapCount: 0,
    obligationFirings: {}
  },
  derivation: {
    verdictStatus: "proven",
    blockingProblemCount: 0,
    failedBlockingObligationCount: 0,
    missingBlockingObligationCount: 0,
    blockingProofGapCount: 0,
    failedBlockingProofGapCount: 0,
    summary: "proven",
    ledgerStatus: "satisfied",
    inputVerdictStatus: "proven"
  }
} as unknown as ProofObligationLedger;
const finalProofSummary = {
  type: "normproof.final_proof_summary" as const,
  version: AGENT_PROTOCOL_VERSION,
  runId: "run-candidate",
  checkpointId: "checkpoint-final",
  verdictPath: "verdict.json" as const,
  ledgerPath: "ledger.json" as const,
  verdictStatus: "proven"
};
const inputFields = {
  runId: "run-candidate",
  manifestHash: "a".repeat(64),
  canonicalTaskFingerprint: "b".repeat(64),
  normContextIdentity: "norm-context",
  compiledObligationsFingerprint: "c".repeat(64),
  profileSourceIdentity: "profile-source",
  profileSourceFingerprint: "d".repeat(64),
  workspaceRevision: { headSha: "e".repeat(40), dirtyDiffHash: "f".repeat(64) },
  completionClaimIdentity: "claim-current",
  completionCandidateIdentity: "candidate-current",
  finalObservationIdentity: "observation-final",
  finalCheckpointIdentity: "checkpoint-final",
  finalCheckpointCreatedAt: "2026-07-19T01:02:03.000Z",
  finalGateIdentity: "gate-final",
  finalDecisionIdentity: "decision-final",
  admissionSourceIdentity: "admission-source",
  admissionAttemptIdentity: "admission-attempt",
  admissionResultIdentity: "admission-result",
  admissionAuditIdentity: "admission-audit",
  evidenceTargetPlanFingerprint: "1".repeat(64),
  integratedRunInputsFingerprint: "2".repeat(64)
};

function build() {
  return buildCanonicalProofPublicationCandidate({
    publicationInputIdentity: buildPublicationInputIdentity(inputFields),
    verdict,
    ledger,
    finalProofSummary
  });
}

describe("canonical proof publication candidate", () => {
  it("builds deterministic exact encodings, hashes, sizes, and identities", () => {
    const first = build();
    const second = build();

    expect(first).toEqual(second);
    expect(first.artifacts.verdict.path).toBe("verdict.json");
    expect(first.artifacts.ledger.path).toBe("ledger.json");
    expect(first.artifacts.finalProofSummary.path).toBe("final-proof-summary.json");
    for (const artifact of Object.values(first.artifacts)) {
      expect(artifact.bytes.endsWith("\n")).toBe(true);
      expect(artifact.bytes.endsWith("\n\n")).toBe(false);
      expect(artifact.byteSize).toBe(Buffer.byteLength(artifact.bytes, "utf8"));
      expect(artifact.sha256).toBe(
        createHash("sha256").update(artifact.bytes, "utf8").digest("hex")
      );
    }
    expect(first.artifacts.verdict.byteSize).toBeGreaterThan(first.artifacts.verdict.bytes.length);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.ledger)).toBe(true);
  });

  it("binds every canonical input identity field", () => {
    const original = buildPublicationInputIdentity(inputFields);
    for (const key of Object.keys(inputFields) as Array<keyof typeof inputFields>) {
      const changed = structuredClone(inputFields);
      if (key === "workspaceRevision") {
        changed.workspaceRevision.dirtyDiffHash = "0".repeat(64);
      } else {
        (changed as Record<string, unknown>)[key] = `${String(changed[key])}-changed`;
      }
      expect(buildPublicationInputIdentity(changed), key).not.toBe(original);
    }
  });

  it("changes candidate identity when an artifact or summary identity changes", () => {
    const original = build();
    const changedVerdict: Verdict = { ...verdict, summary: "changed" };
    const changed = buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: original.publicationInputIdentity,
      verdict: changedVerdict,
      ledger,
      finalProofSummary
    });

    expect(changed.publicationCandidateIdentity).not.toBe(original.publicationCandidateIdentity);
    expect(changed.finalProofSummaryIdentity).toBe(original.finalProofSummaryIdentity);
  });

  it("rejects forged identity, bytes, hash, size, verdict, ledger, and summary", () => {
    const mutations: Array<[string, (candidate: any) => void]> = [
      ["publication_candidate_identity_mismatch", (value) => { value.publicationCandidateIdentity = "0".repeat(64); }],
      ["artifact_bytes_mismatch", (value) => { value.artifacts.verdict.bytes = "{}\n"; }],
      ["artifact_hash_mismatch", (value) => { value.artifacts.ledger.sha256 = "0".repeat(64); }],
      ["artifact_size_mismatch", (value) => { value.artifacts.finalProofSummary.byteSize += 1; }],
      ["artifact_path_mismatch", (value) => { value.artifacts.finalProofSummary.path = "ledger.json"; }],
      ["verdict_mismatch", (value) => { value.verdict.status = "failed"; }],
      ["ledger_mismatch", (value) => { value.ledger.summary.openCount += 1; }],
      ["final_proof_summary_mismatch", (value) => { value.finalProofSummary.verdictStatus = "failed"; }]
    ];

    for (const [issueId, mutate] of mutations) {
      const forged = structuredClone(build());
      mutate(forged);
      expect(auditCanonicalProofPublicationCandidate({
        candidate: forged,
        publicationInputIdentity: build().publicationInputIdentity,
        verdict,
        ledger,
        finalProofSummary
      }).issueIds, issueId).toContain(issueId);
    }
  });

  it("rejects an invalid ledger contract and inconsistent input verdict status", () => {
    const invalidContract: any = structuredClone(ledger);
    invalidContract.version = "invalid";
    expect(() => buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: buildPublicationInputIdentity(inputFields),
      verdict,
      ledger: invalidContract,
      finalProofSummary
    })).toThrow(/ledger artifact contract/);

    const inconsistent: any = structuredClone(ledger);
    inconsistent.derivation.inputVerdictStatus = "failed";
    expect(() => buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: buildPublicationInputIdentity(inputFields),
      verdict,
      ledger: inconsistent,
      finalProofSummary
    })).toThrow(/verdict binding/);

    const unknownField: any = structuredClone(ledger);
    unknownField.hidden = true;
    expect(() => buildCanonicalProofPublicationCandidate({
      publicationInputIdentity: buildPublicationInputIdentity(inputFields),
      verdict,
      ledger: unknownField,
      finalProofSummary
    })).toThrow(/ledger artifact contract/);
  });
});
