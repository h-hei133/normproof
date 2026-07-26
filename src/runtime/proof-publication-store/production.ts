import type { ProofPublicationStoreResult } from "../../contracts/proof-publication-store/index.js";
import { buildProofLedger } from "../../core/proof-ledger.js";
import { evaluateCompiledRun } from "../../engine/proof/norm-engine.js";
import {
  publishProofPublication,
  recoverCommitDurabilityWithMutationDisposition
} from "./store.js";
import type { PublicationInputIdentityFields } from "../../core/proof-publication-candidate/index.js";
import type { EvidenceContentReader, RunInputs } from "../../contracts/base/types.js";
import type { CompiledObligationDocument } from "../../engine/proof/compiled-obligations.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import { constructAuditedProofPublicationCandidate } from "../proof-publication-candidate/index.js";
import { buildProofPublicationCommitRecord } from "../../core/proof-publication-store/index.js";
import { validateProofPublicationCandidateResult } from "../../contracts/proof-publication-candidate/index.js";
import { identityFromCanonicalValue } from "../../core/canonical-json.js";
import type { PreCreateCommitAuthorization } from "./store.js";
import { resolveInternalSealedPublicationOperations } from "./internal-operations.js";

/**
 * Module-private seal: only this module may construct production publication authority.
 * Matching plain objects cannot recreate the seal.
 */
const PRODUCTION_PUBLICATION_SEAL = Symbol("normproof.production_publication_seal");

export type FinalPublicationAuthorization = (
  input: Readonly<{
    publicationInputIdentity: string;
    publicationCandidateIdentity: string;
  }>
) => Promise<"authorized" | "stale" | "blocked">;

/** Internal captured proof inputs — not constructible as production authority without the seal. */
export type CapturedPublicationInputs = Readonly<{
  [PRODUCTION_PUBLICATION_SEAL]: typeof PRODUCTION_PUBLICATION_SEAL;
  identityFields: PublicationInputIdentityFields;
  runInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  finalCheckpoint: Readonly<{ checkpointId: string; createdAt: string }>;
  confirmBeforeCommit: FinalPublicationAuthorization;
}>;

/**
 * Seal captured Supervisor-owned inputs for the production publication path.
 * Final authorization is mandatory and bound by the capturer.
 */
export function sealCapturedPublicationInputs(input: {
  identityFields: PublicationInputIdentityFields;
  runInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  finalCheckpoint: Readonly<{ checkpointId: string; createdAt: string }>;
  confirmBeforeCommit: FinalPublicationAuthorization;
}): CapturedPublicationInputs {
  return Object.freeze({
    [PRODUCTION_PUBLICATION_SEAL]: PRODUCTION_PUBLICATION_SEAL,
    identityFields: input.identityFields,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    reader: input.reader,
    finalCheckpoint: input.finalCheckpoint,
    confirmBeforeCommit: input.confirmBeforeCommit
  });
}

function isSealed(input: unknown): input is CapturedPublicationInputs {
  return typeof input === "object"
    && input !== null
    && (input as { [PRODUCTION_PUBLICATION_SEAL]?: unknown })[PRODUCTION_PUBLICATION_SEAL]
      === PRODUCTION_PUBLICATION_SEAL
    && typeof (input as CapturedPublicationInputs).confirmBeforeCommit === "function";
}

/**
 * Production publication entry.
 * Accepts only seal-bearing captured inputs; fixes Proof Kernel and ledger builder;
 * requires mandatory final authorization. No FS ops or candidate injection.
 */
export async function publishSealedProofPublication(input: {
  runRoot: string;
  captured: CapturedPublicationInputs;
}): Promise<ProofPublicationStoreResult> {
  if (!isSealed(input.captured)) {
    return Object.freeze({
      status: "not_published" as const,
      reason: "publication_authority_unsealed",
      recoveryRequired: false as const
    });
  }
  const internalOperations = resolveInternalSealedPublicationOperations(input.captured);
  return publishProofPublication({
    runRoot: input.runRoot,
    identityFields: input.captured.identityFields,
    runInputs: input.captured.runInputs,
    compiledObligations: input.captured.compiledObligations,
    task: input.captured.task,
    reader: input.captured.reader,
    finalCheckpoint: input.captured.finalCheckpoint,
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger,
    confirmBeforeCommit: input.captured.confirmBeforeCommit,
    ...(internalOperations === undefined ? {} : { operations: internalOperations })
  });
}

/**
 * Reconstruct expected publication identities from recaptured sealed inputs
 * via independent primary+audit evaluation (no filesystem mutation).
 */
export async function reconstructSealedPublicationExpectation(input: {
  identityFields: PublicationInputIdentityFields;
  runInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  finalCheckpoint: Readonly<{ checkpointId: string; createdAt: string }>;
}): Promise<
  | {
      status: "ready";
      expected: Readonly<{
        publicationCandidateIdentity: string;
        publicationInputIdentity: string;
        commitRecordIdentity: string;
        verdictSha256: string;
        ledgerSha256: string;
        finalProofSummarySha256: string;
        canonicalInputFingerprint: string;
      }>;
    }
  | { status: "failed"; reason: string }
> {
  const audited = await constructAuditedProofPublicationCandidate({
    identityFields: input.identityFields,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    reader: input.reader,
    finalCheckpoint: input.finalCheckpoint,
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger
  });
  if (audited.status !== "ready") {
    return { status: "failed", reason: "candidate_not_ready" };
  }
  const validated = validateProofPublicationCandidateResult(audited);
  if (validated.status !== "ready") {
    return { status: "failed", reason: "candidate_not_ready" };
  }
  const record = buildProofPublicationCommitRecord(input.runInputs.runId, validated.candidate);
  const canonicalInputFingerprint = identityFromCanonicalValue("publication-input-fingerprint", {
    identityFields: input.identityFields,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    finalCheckpoint: input.finalCheckpoint
  });
  return {
    status: "ready",
    expected: {
      publicationCandidateIdentity: validated.candidate.publicationCandidateIdentity,
      publicationInputIdentity: validated.candidate.publicationInputIdentity,
      commitRecordIdentity: record.commitRecordIdentity,
      verdictSha256: record.artifacts.verdict.sha256,
      ledgerSha256: record.artifacts.ledger.sha256,
      finalProofSummarySha256: record.artifacts.finalProofSummary.sha256,
      canonicalInputFingerprint
    }
  };
}

/**
 * Production durability confirmation for an existing current publication.
 * Never rewrites the commit record. Fixed store operations only.
 */
export async function confirmSealedCurrentPublicationDurability(input: {
  runRoot: string;
  runId: string;
  expected?: Readonly<{
    publicationCandidateIdentity: string;
    publicationInputIdentity: string;
    commitRecordIdentity?: string;
    verdictSha256?: string;
    ledgerSha256?: string;
    finalProofSummarySha256?: string;
    canonicalInputFingerprint?: string;
  }>;
  authorizeBeforeCurrentCreation?: PreCreateCommitAuthorization;
}): Promise<Awaited<ReturnType<typeof recoverCommitDurabilityWithMutationDisposition>>> {
  return recoverCommitDurabilityWithMutationDisposition({
    runRoot: input.runRoot,
    runId: input.runId,
    ...(input.expected !== undefined ? { expected: input.expected } : {}),
    ...(input.authorizeBeforeCurrentCreation !== undefined
      ? { authorizeBeforeCurrentCreation: input.authorizeBeforeCurrentCreation }
      : {})
  });
}
