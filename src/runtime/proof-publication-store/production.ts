import type { EvidenceContentReader } from "../../contracts/base/types.js";
import type { ProofPublicationStoreResult } from "../../contracts/proof-publication-store/index.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import type { CompiledObligationDocument } from "../../engine/proof/compiled-obligations.js";
import type { RunInputs } from "../../contracts/base/types.js";
import { buildProofLedger } from "../../core/proof-ledger.js";
import { evaluateCompiledRun } from "../../engine/proof/norm-engine.js";
import type { PublicationInputIdentityFields } from "../../core/proof-publication-candidate/index.js";
import { publishProofPublication } from "./store.js";

/**
 * Production publication entry.
 * Fixes shared Proof Kernel, ledger builder, and refuses caller FS ops / candidates.
 * Supervisor and other production callers must use only this surface.
 */
export type FinalPublicationAuthorization = (
  input: Readonly<{
    publicationInputIdentity: string;
    publicationCandidateIdentity: string;
  }>
) => Promise<"authorized" | "stale" | "blocked">;

export type SealedProofPublicationInput = Readonly<{
  runRoot: string;
  identityFields: PublicationInputIdentityFields;
  runInputs: RunInputs;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  reader: EvidenceContentReader;
  finalCheckpoint: Readonly<{ checkpointId: string; createdAt: string }>;
  evaluateOptions?: Parameters<typeof evaluateCompiledRun>[4];
  /** Final freshness/ownership confirmation immediately before commit-point creation. */
  confirmBeforeCommit?: FinalPublicationAuthorization;
}>;

export async function publishSealedProofPublication(
  input: SealedProofPublicationInput
): Promise<ProofPublicationStoreResult> {
  return publishProofPublication({
    runRoot: input.runRoot,
    identityFields: input.identityFields,
    runInputs: input.runInputs,
    compiledObligations: input.compiledObligations,
    task: input.task,
    reader: input.reader,
    finalCheckpoint: input.finalCheckpoint,
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger,
    ...(input.evaluateOptions === undefined ? {} : { evaluateOptions: input.evaluateOptions }),
    ...(input.confirmBeforeCommit === undefined
      ? {}
      : { confirmBeforeCommit: input.confirmBeforeCommit })
  });
}
