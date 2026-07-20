import { describe, expect, it } from "vitest";
import { resolvePublicationAuthority } from "../../src/adapters/cli-supervisor/proof-publication/authority.js";
import type { PublicationLifecycleState } from "../../src/runtime/proof-publication-store/index.js";
import type { ProofPublicationStoreResult } from "../../src/contracts/proof-publication-store/index.js";

const clean: PublicationLifecycleState = { status: "clean" };
const unresolved: PublicationLifecycleState = {
  status: "unresolved",
  reason: "pending_empty"
};
const recoverable: PublicationLifecycleState = {
  status: "recoverable",
  kind: "pending",
  candidateIdentity: "a".repeat(64),
  directoryRelative: `proof-publications/pending/${"a".repeat(64)}`
};

const publication = {
  commitRecord: {
    type: "normproof.proof_publication_commit" as const,
    runId: "run-1",
    publicationCandidateIdentity: "b".repeat(64),
    publicationInputIdentity: "c".repeat(64),
    finalProofSummaryIdentity: "d".repeat(64),
    committedDirectory: `proof-publications/committed/${"b".repeat(64)}`,
    artifacts: {
      verdict: { path: "verdict.json" as const, sha256: "1".repeat(64), byteSize: 2 },
      ledger: { path: "ledger.json" as const, sha256: "2".repeat(64), byteSize: 2 },
      finalProofSummary: {
        path: "final-proof-summary.json" as const,
        sha256: "3".repeat(64),
        byteSize: 2
      }
    },
    commitRecordIdentity: "e".repeat(64)
  },
  commitRecordBytes: "{}",
  candidate: {
    publicationCandidateIdentity: "b".repeat(64),
    publicationInputIdentity: "c".repeat(64),
    verdict: { status: "proven" }
  }
} as unknown as Extract<PublicationLifecycleState, { status: "valid" }>["publication"];

const validLifecycle: PublicationLifecycleState = {
  status: "valid",
  publication
};

const published: ProofPublicationStoreResult = {
  status: "published",
  reason: "publication_committed",
  reused: false,
  recoveryRequired: false,
  commitRecord: publication.commitRecord
};

const unknown: ProofPublicationStoreResult = {
  status: "unknown",
  reason: "commit_file_sync_unconfirmed",
  recoveryRequired: true
};

const notPublished: ProofPublicationStoreResult = {
  status: "not_published",
  reason: "candidate_not_ready",
  recoveryRequired: false
};

describe("resolvePublicationAuthority", () => {
  it("never projects unknown as valid even with readable valid lifecycle", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: unknown,
      lifecycle: validLifecycle,
      requested: {
        runId: "run-1",
        publicationInputIdentity: "c".repeat(64),
        publicationCandidateIdentity: "b".repeat(64),
        commitRecordIdentity: "e".repeat(64)
      },
      phase: "post_mutation"
    });
    expect(projection.publicationState).toBe("recovery_required");
    expect(projection.publicationRecoveryRequired).toBe(true);
    expect(projection.publicationCandidateIdentity).toBeNull();
    expect(projection.publicationInputIdentity).toBeNull();
    expect(projection.publicationCommitRecordIdentity).toBeNull();
    expect(projection.publicationVerdictStatus).toBeNull();
    expect(projection.publicationReason).toBe("commit_file_sync_unconfirmed");
    expect(projection.mutationsBlocked).toBe(true);
  });

  it("projects valid only for published plus matching lifecycle", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: published,
      lifecycle: validLifecycle,
      requested: {
        runId: "run-1",
        publicationInputIdentity: "c".repeat(64),
        publicationCandidateIdentity: "b".repeat(64),
        commitRecordIdentity: "e".repeat(64)
      },
      phase: "post_mutation"
    });
    expect(projection.publicationState).toBe("valid");
    expect(projection.publicationCandidateIdentity).toBe("b".repeat(64));
    expect(projection.publicationVerdictStatus).toBe("proven");
    expect(projection.publicationRecoveryRequired).toBe(false);
  });

  it("mismatched published identities become recovery required", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: published,
      lifecycle: validLifecycle,
      requested: {
        runId: "run-1",
        publicationInputIdentity: "f".repeat(64),
        publicationCandidateIdentity: "b".repeat(64),
        commitRecordIdentity: "e".repeat(64)
      },
      phase: "post_mutation"
    });
    expect(projection.publicationState).toBe("recovery_required");
    expect(projection.publicationCandidateIdentity).toBeNull();
    expect(projection.publicationVerdictStatus).toBeNull();
  });

  it("not-published with clean lifecycle returns ordinary absence", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: notPublished,
      lifecycle: clean,
      phase: "post_mutation"
    });
    expect(projection.publicationState).toBe("none");
    expect(projection.publicationRecoveryRequired).toBe(false);
    expect(projection.mutationsBlocked).toBe(false);
  });

  it("not-published with residual requires recovery", () => {
    for (const lifecycle of [unresolved, recoverable, validLifecycle]) {
      const projection = resolvePublicationAuthority({
        storeOutcome: notPublished,
        lifecycle,
        phase: "post_mutation"
      });
      expect(projection.publicationRecoveryRequired).toBe(true);
      expect(projection.mutationsBlocked).toBe(true);
      expect(projection.publicationState).not.toBe("valid");
      expect(projection.publicationVerdictStatus).toBeNull();
    }
  });

  it("startup may restore valid without a store outcome", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: null,
      lifecycle: validLifecycle,
      phase: "startup"
    });
    expect(projection.publicationState).toBe("valid");
    expect(projection.publicationCandidateIdentity).toBe("b".repeat(64));
  });

  it("recovery phase does not elevate structural valid without confirmation", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: null,
      lifecycle: validLifecycle,
      phase: "recovery"
    });
    expect(projection.publicationState).toBe("recovery_required");
    expect(projection.publicationCandidateIdentity).toBeNull();
    expect(projection.publicationVerdictStatus).toBeNull();
    expect(projection.publicationReason).toBe("durability_confirmation_required");
  });

  it("startup clean remains none", () => {
    const projection = resolvePublicationAuthority({
      storeOutcome: null,
      lifecycle: clean,
      phase: "startup"
    });
    expect(projection.publicationState).toBe("none");
    expect(projection.publicationRecoveryRequired).toBe(false);
  });
});
