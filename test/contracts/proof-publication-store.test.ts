import { describe, expect, it } from "vitest";
import {
  validateProofPublicationCommitRecord,
  PROOF_PUBLICATION_LIMITS
} from "../../src/contracts/proof-publication-store/index.js";
import { buildProofPublicationCommitRecord } from "../../src/core/proof-publication-store/index.js";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const HASH_C = "c".repeat(64);
const HASH_D = "d".repeat(64);

function candidate() {
  return {
    publicationInputIdentity: HASH_A,
    publicationCandidateIdentity: HASH_B,
    finalProofSummaryIdentity: HASH_C,
    artifacts: {
      verdict: { path: "verdict.json" as const, bytes: "{}\n", sha256: HASH_A, byteSize: 3 },
      ledger: { path: "ledger.json" as const, bytes: "{}\n", sha256: HASH_B, byteSize: 3 },
      finalProofSummary: {
        path: "final-proof-summary.json" as const,
        bytes: "{}\n",
        sha256: HASH_C,
        byteSize: 3
      }
    }
  };
}

describe("proof publication store contracts", () => {
  it("derives one strict deterministic commit record", () => {
    const first = buildProofPublicationCommitRecord("run-1", candidate());
    const second = buildProofPublicationCommitRecord("run-1", candidate());

    expect(first).toEqual(second);
    expect(first.committedDirectory).toBe(`proof-publications/committed/${HASH_B}`);
    expect(first.commitRecordIdentity).toMatch(/^[a-f0-9]{64}$/u);
    expect(first.artifacts.finalProofSummary.path).toBe("final-proof-summary.json");
    expect(validateProofPublicationCommitRecord(first)).toEqual(first);
    expect(Object.isFrozen(first)).toBe(true);
  });

  it("rejects unknown fields, bad paths, identities, hashes, and sizes", () => {
    const record: any = structuredClone(buildProofPublicationCommitRecord("run-1", candidate()));
    expect(() => validateProofPublicationCommitRecord({ ...record, hidden: true })).toThrow(/unknown keys/);

    record.committedDirectory = "proof-publications/committed/other";
    expect(() => validateProofPublicationCommitRecord(record)).toThrow(/committedDirectory/);

    const badIdentity: any = structuredClone(buildProofPublicationCommitRecord("run-1", candidate()));
    badIdentity.commitRecordIdentity = HASH_D;
    expect(() => validateProofPublicationCommitRecord(badIdentity)).toThrow(/identity/);

    const badHash: any = structuredClone(buildProofPublicationCommitRecord("run-1", candidate()));
    badHash.artifacts.verdict.sha256 = "short";
    expect(() => validateProofPublicationCommitRecord(badHash)).toThrow(/SHA-256/);

    const badSize: any = structuredClone(buildProofPublicationCommitRecord("run-1", candidate()));
    badSize.artifacts.ledger.byteSize = -1;
    expect(() => validateProofPublicationCommitRecord(badSize)).toThrow(/byteSize/);
  });

  it("defines conservative immutable storage limits", () => {
    expect(PROOF_PUBLICATION_LIMITS).toEqual({
      artifactCount: 3,
      maximumArtifactBytes: 4 * 1024 * 1024,
      maximumTotalArtifactBytes: 8 * 1024 * 1024,
      maximumCommitRecordBytes: 16 * 1024,
      maximumPendingEntries: 3,
      maximumCommittedEntries: 3,
      maximumPublicationDirectories: 128
    });
    expect(Object.isFrozen(PROOF_PUBLICATION_LIMITS)).toBe(true);
  });
});
