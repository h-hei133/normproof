import { describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../src/contracts/v2/agent-protocol/index.js";
import {
  validateProofPublicationCandidateResult
} from "../../src/contracts/proof-publication-candidate/index.js";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const HASH_C = "c".repeat(64);

function readyResult() {
  return {
    status: "ready",
    candidate: {
      publicationInputIdentity: HASH_A,
      publicationCandidateIdentity: HASH_B,
      finalProofSummaryIdentity: HASH_C,
      verdict: {
        runId: "run-1",
        status: "proven",
        obligations: [],
        evidence: [],
        summary: "proven"
      },
      ledger: {
        version: "0.8",
        runId: "run-1",
        generatedAt: "2026-07-19T00:00:00.000Z"
      },
      finalProofSummary: {
        type: "normproof.final_proof_summary",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run-1",
        checkpointId: "checkpoint-1",
        verdictPath: "verdict.json",
        ledgerPath: "ledger.json",
        verdictStatus: "proven"
      },
      artifacts: {
        verdict: {
          path: "verdict.json",
          bytes: "{}\n",
          sha256: HASH_A,
          byteSize: 3
        },
        ledger: {
          path: "ledger.json",
          bytes: "{}\n",
          sha256: HASH_B,
          byteSize: 3
        },
        finalProofSummary: {
          path: "final-proof-summary.json",
          bytes: "{}\n",
          sha256: HASH_C,
          byteSize: 3
        }
      }
    },
    durableMutationPerformed: false,
    proofArtifactsWritten: false
  };
}

describe("proof publication candidate contracts", () => {
  it("validates and deeply freezes a ready in-memory candidate", () => {
    const result = validateProofPublicationCandidateResult(readyResult());

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("expected ready result");
    expect(result.candidate.artifacts.verdict.path).toBe("verdict.json");
    expect(result.candidate.artifacts.ledger.path).toBe("ledger.json");
    expect(result.candidate.artifacts.finalProofSummary.path).toBe("final-proof-summary.json");
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.candidate)).toBe(true);
    expect(Object.isFrozen(result.candidate.verdict.obligations)).toBe(true);
    expect(Object.isFrozen(result.candidate.artifacts.finalProofSummary)).toBe(true);
  });

  it.each(["blocked", "stale", "failed"] as const)(
    "validates bounded %s output without candidate content",
    (status) => {
      const result = validateProofPublicationCandidateResult({
        status,
        reason: "current_state_unavailable",
        issueIds: ["z_issue", "a_issue"],
        durableMutationPerformed: false,
        proofArtifactsWritten: false
      });

      expect(result).toEqual({
        status,
        reason: "current_state_unavailable",
        issueIds: ["a_issue", "z_issue"],
        durableMutationPerformed: false,
        proofArtifactsWritten: false
      });
      if (result.status === "ready") throw new Error("expected non-ready result");
      expect("candidate" in result).toBe(false);
      expect(Object.isFrozen(result.issueIds)).toBe(true);
    }
  );

  it("rejects unknown authority, invalid paths, hashes, sizes, and mutation flags", () => {
    expect(() => validateProofPublicationCandidateResult({
      ...readyResult(),
      commandOutput: "hidden"
    })).toThrow(/unknown keys/);

    const invalidPath = readyResult();
    invalidPath.candidate.artifacts.verdict.path = "other.json";
    expect(() => validateProofPublicationCandidateResult(invalidPath)).toThrow(/verdict\.json/);

    const invalidHash = readyResult();
    invalidHash.candidate.artifacts.ledger.sha256 = "short";
    expect(() => validateProofPublicationCandidateResult(invalidHash)).toThrow(/SHA-256/);

    const invalidSize = readyResult();
    invalidSize.candidate.artifacts.finalProofSummary.byteSize = -1;
    expect(() => validateProofPublicationCandidateResult(invalidSize)).toThrow(/byteSize/);

    expect(() => validateProofPublicationCandidateResult({
      ...readyResult(),
      durableMutationPerformed: true
    })).toThrow(/must be false/);
  });

  it("rejects candidate content on non-ready results and unbounded issues", () => {
    expect(() => validateProofPublicationCandidateResult({
      status: "stale",
      reason: "workspace_changed",
      issueIds: [],
      candidate: readyResult().candidate,
      durableMutationPerformed: false,
      proofArtifactsWritten: false
    })).toThrow(/unknown keys/);

    expect(() => validateProofPublicationCandidateResult({
      status: "failed",
      reason: "audit_failed",
      issueIds: Array.from({ length: 33 }, (_, index) => `issue_${index}`),
      durableMutationPerformed: false,
      proofArtifactsWritten: false
    })).toThrow(/at most 32/);
  });
});
