import { join } from "node:path";
import {
  PROOF_PUBLICATION_LIMITS,
  validateProofPublicationCommitRecord,
  validatePublishedVerdict,
  type ProofPublicationCommitRecord,
  type ProofPublicationInspection
} from "../../contracts/proof-publication-store/index.js";
import { validateFinalProofSummary } from "../../contracts/v2/agent-protocol/index.js";
import { validateLedgerArtifact } from "../../contracts/artifacts/artifact-contracts.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import {
  buildCanonicalProofPublicationCandidate,
  type CanonicalProofPublicationCandidate
} from "../../core/proof-publication-candidate/index.js";
import { canonicalJsonArtifact, compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { deepFreeze } from "../../utils/deep-freeze.js";
import {
  assertOrdinaryDirectoryPathContained,
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import {
  isMissingPath,
  isNotDirectoryPath,
  isOrdinaryDirectoryEntry,
  isRegularFileEntry,
  proofPublicationOperations,
  sameEntryChange,
  type ProofPublicationRootOperations,
  type ProofPublicationOperations,
  ProofPublicationRootChangedError,
  ProofPublicationRootOpenError,
  withOpenedProofPublicationRoot
} from "./operations.js";
import { COMMIT_DURABILITY_UNCERTAINTY, proofPublicationPaths } from "./paths.js";
import { COMMIT_DURABILITY_SETTLEMENT } from "./paths.js";
import {
  sameDurabilityIdentity,
  validateCommitDurabilityRecord,
  type CommitDurabilityRecord,
  type CommitDurabilitySettlementRecord,
  type CommitDurabilityUncertaintyRecord
} from "./durability.js";

export type CurrentProofPublication = Readonly<{
  commitRecord: ProofPublicationCommitRecord;
  commitRecordBytes: string;
  candidate: CanonicalProofPublicationCandidate;
}>;

type ProofPublicationOperationInput = ProofPublicationOperations | ProofPublicationRootOperations;

function unchanged(
  before: Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>,
  after: Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>
): boolean {
  return sameEntryChange(before, after);
}

function decodeJson(bytes: Buffer, maximumBytes: number): unknown {
  if (bytes.byteLength > maximumBytes) throw new Error("publication file exceeds its limit");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  return JSON.parse(text) as unknown;
}

async function readStableRegularFile(
  runRoot: string,
  path: string,
  maximumBytes: number,
  operations: ProofPublicationRootOperations
): Promise<Buffer> {
  await assertPhysicalPathContained(runRoot, path);
  const before = await operations.stat(path);
  if (!isRegularFileEntry(before) || before.byteSize > maximumBytes) {
    throw new Error("publication artifact is not a bounded regular file");
  }
  const bytes = await operations.read(path, maximumBytes);
  const after = await operations.stat(path);
  if (!unchanged(before, after) || bytes.byteLength !== before.byteSize) {
    throw new Error("publication artifact changed during inspection");
  }
  await assertPhysicalPathContained(runRoot, path);
  return bytes;
}

export async function readDurabilityRecord(input: {
  runRoot: string;
  path: string;
  expectedType: CommitDurabilityRecord["type"];
  operations: ProofPublicationRootOperations;
}): Promise<CommitDurabilityRecord | "missing" | "invalid"> {
  try {
    const bytes = await readStableRegularFile(
      input.runRoot,
      input.path,
      PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes,
      input.operations
    );
    const record = validateCommitDurabilityRecord(decodeJson(
      bytes,
      PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes
    ));
    if (record.type !== input.expectedType) return "invalid";
    if (!Buffer.from(canonicalJsonArtifact(record).bytes, "utf8").equals(bytes)) {
      return "invalid";
    }
    return record;
  } catch (error) {
    return isMissingPath(error) ? "missing" : "invalid";
  }
}

async function inspectCommittedDirectory(input: {
  runRoot: string;
  record: ProofPublicationCommitRecord;
  operations: ProofPublicationRootOperations;
}): Promise<CanonicalProofPublicationCandidate> {
  const directory = resolveContainedRecordPath(
    input.runRoot,
    ...input.record.committedDirectory.split("/")
  );
  const candidate = await inspectCanonicalCandidateDirectory({
    runRoot: input.runRoot,
    directory,
    publicationInputIdentity: input.record.publicationInputIdentity,
    operations: input.operations
  });
  for (const key of ["verdict", "ledger", "finalProofSummary"] as const) {
    const artifact = candidate.artifacts[key];
    const binding = input.record.artifacts[key];
    if (artifact.path !== binding.path
        || artifact.byteSize !== binding.byteSize
        || artifact.sha256 !== binding.sha256) {
      throw new Error("publication artifact binding is invalid");
    }
  }
  if (candidate.publicationCandidateIdentity !== input.record.publicationCandidateIdentity
      || candidate.finalProofSummaryIdentity !== input.record.finalProofSummaryIdentity
      || candidate.verdict.runId !== input.record.runId
      || candidate.ledger.runId !== input.record.runId) {
    throw new Error("publication identities are inconsistent");
  }
  return candidate;
}

async function inspectCanonicalCandidateDirectory(input: {
  runRoot: string;
  directory: string;
  publicationInputIdentity: string;
  operations: ProofPublicationRootOperations;
}): Promise<CanonicalProofPublicationCandidate> {
  const directory = input.directory;
  await assertOrdinaryDirectoryPathContained(input.runRoot, directory);
  const directoryStat = await input.operations.stat(directory);
  if (!isOrdinaryDirectoryEntry(directoryStat)) {
    throw new Error("committed publication is not an ordinary directory");
  }
  const listing = await input.operations.list(
    directory,
    PROOF_PUBLICATION_LIMITS.maximumCommittedEntries
  );
  const entries = listing.entries.sort(compareUnicodeCodeUnits);
  const expectedEntries = ["final-proof-summary.json", "ledger.json", "verdict.json"];
  if (listing.exceeded
      || JSON.stringify(entries) !== JSON.stringify(expectedEntries)) {
    throw new Error("committed publication entries are invalid");
  }

  const readArtifact = async (artifactPath: string) => {
    const path = resolveContainedRecordPath(directory, artifactPath);
    const bytes = await readStableRegularFile(
      input.runRoot,
      path,
      PROOF_PUBLICATION_LIMITS.maximumArtifactBytes,
      input.operations
    );
    return { bytes, value: decodeJson(bytes, PROOF_PUBLICATION_LIMITS.maximumArtifactBytes) };
  };

  const verdictRead = await readArtifact("verdict.json");
  const ledgerRead = await readArtifact("ledger.json");
  const summaryRead = await readArtifact("final-proof-summary.json");
  const totalBytes = verdictRead.bytes.byteLength + ledgerRead.bytes.byteLength + summaryRead.bytes.byteLength;
  if (totalBytes > PROOF_PUBLICATION_LIMITS.maximumTotalArtifactBytes) {
    throw new Error("publication exceeds its total limit");
  }
  const verdict = validatePublishedVerdict(verdictRead.value);
  const ledgerValidation = validateLedgerArtifact(ledgerRead.value, "ledger.json");
  if (ledgerValidation.status !== "pass") throw new Error("ledger artifact contract is invalid");
  const ledger = ledgerRead.value as ProofObligationLedger;
  const finalProofSummary = validateFinalProofSummary(summaryRead.value);
  const candidate = buildCanonicalProofPublicationCandidate({
    publicationInputIdentity: input.publicationInputIdentity,
    verdict,
    ledger,
    finalProofSummary
  });
  const exact = [
    [candidate.artifacts.verdict, verdictRead.bytes],
    [candidate.artifacts.ledger, ledgerRead.bytes],
    [candidate.artifacts.finalProofSummary, summaryRead.bytes]
  ] as const;
  for (const [artifact, bytes] of exact) {
    if (!Buffer.from(artifact.bytes, "utf8").equals(bytes)) {
      throw new Error("publication artifact is not canonical exact content");
    }
  }
  const afterDirectory = await input.operations.stat(directory);
  if (!unchanged(directoryStat, afterDirectory) || !isOrdinaryDirectoryEntry(afterDirectory)) {
    throw new Error("committed publication changed during inspection");
  }
  return candidate;
}

export type PublicationOrphanInspection =
  | "none"
  | "conflict"
  | "unresolved";

export async function inspectPublicationInputOrphans(input: {
  runRoot: string;
  publicationDirectoryRoot: string;
  publicationInputIdentity: string;
  requestedCandidateIdentity: string;
  operations?: ProofPublicationRootOperations;
}): Promise<PublicationOrphanInspection> {
  const operations = input.operations ?? proofPublicationOperations;
  let listing;
  try {
    listing = await operations.list(
      input.publicationDirectoryRoot,
      PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
    );
  } catch {
    return "unresolved";
  }
  if (listing.exceeded) return "unresolved";
  let conflict = false;
  for (const name of listing.entries) {
    if (name === ".publication-mutation"
        || name === COMMIT_DURABILITY_UNCERTAINTY
        || name === COMMIT_DURABILITY_SETTLEMENT) continue; // process records are not candidate orphans
    if (name === input.requestedCandidateIdentity) continue;
    if (!/^[a-f0-9]{64}$/u.test(name)) return "unresolved";
    const directory = resolveContainedRecordPath(input.publicationDirectoryRoot, name);
    let entries;
    try {
      const childListing = await operations.list(
        directory,
        PROOF_PUBLICATION_LIMITS.maximumCommittedEntries
      );
      if (childListing.exceeded) return "unresolved";
      entries = childListing.entries;
    } catch {
      return "unresolved";
    }
    // Completely empty directories have no publication-input identity to conflict with.
    if (entries.length === 0) continue;
    try {
      const candidate = await inspectCanonicalCandidateDirectory({
        runRoot: input.runRoot,
        directory,
        publicationInputIdentity: input.publicationInputIdentity,
        operations
      });
      if (candidate.publicationCandidateIdentity === name
          && candidate.publicationInputIdentity === input.publicationInputIdentity) {
        conflict = true;
      } else if (candidate.publicationCandidateIdentity !== name) {
        return "unresolved";
      }
    } catch {
      // Partial, malformed, unreadable, or changing content is unresolved — never ignored.
      return "unresolved";
    }
  }
  return conflict ? "conflict" : "none";
}

/** @deprecated use inspectPublicationInputOrphans */
export async function hasPublicationInputConflict(input: {
  runRoot: string;
  publicationDirectoryRoot: string;
  publicationInputIdentity: string;
  requestedCandidateIdentity: string;
  operations?: ProofPublicationRootOperations;
}): Promise<boolean> {
  const result = await inspectPublicationInputOrphans(input);
  if (result === "unresolved") throw new Error("publication orphan state is unresolved");
  return result === "conflict";
}

async function inspectProofPublicationAtRoot(input: {
  runRoot: string;
  runId: string;
  operations: ProofPublicationRootOperations;
}): Promise<ProofPublicationInspection<CurrentProofPublication>> {
  const paths = proofPublicationPaths(input.runRoot);
  try {
    const rootStat = await input.operations.stat(input.runRoot);
    if (!isOrdinaryDirectoryEntry(rootStat)) {
      return deepFreeze({ status: "invalid", reason: "run_root_invalid" });
    }
    let currentBytes: Buffer;
    try {
      const currentStat = await input.operations.stat(paths.current);
      if (!isRegularFileEntry(currentStat)) {
        throw new Error("current publication is not a regular file");
      }
      currentBytes = await readStableRegularFile(
        input.runRoot,
        paths.current,
        PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes,
        input.operations
      );
    } catch (error) {
      if (isMissingPath(error)) {
        try {
          await input.operations.stat(paths.current);
        } catch (confirmationError) {
          if (isMissingPath(confirmationError)) return deepFreeze({ status: "none" });
        }
      }
      throw error;
    }
    const record = validateProofPublicationCommitRecord(
      decodeJson(currentBytes, PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes)
    );
    const canonicalRecord = canonicalJsonArtifact(record).bytes;
    if (!Buffer.from(canonicalRecord, "utf8").equals(currentBytes)) {
      throw new Error("commit record is not canonical exact content");
    }
    if (record.runId !== input.runId) throw new Error("commit record run is inconsistent");
    const candidate = await inspectCommittedDirectory({
      runRoot: input.runRoot,
      record,
      operations: input.operations
    });
    return deepFreeze({
      status: "valid",
      publication: { commitRecord: record, commitRecordBytes: canonicalRecord, candidate }
    });
  } catch {
    return deepFreeze({ status: "invalid", reason: "current_publication_invalid" });
  }
}

/**
 * Public anchored inspector: open the run root before any publication read and
 * confirm the caller-visible root still matches the opened root identity.
 */
export async function inspectProofPublication(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperationInput;
  /** When true, skip openRoot (caller already owns a verified anchor at runRoot). */
  alreadyAnchored?: boolean;
}): Promise<ProofPublicationInspection<CurrentProofPublication>> {
  const operations = input.operations ?? proofPublicationOperations;
  if (input.alreadyAnchored) {
    return inspectProofPublicationAtRoot({
      runRoot: input.runRoot,
      runId: input.runId,
      operations: operations as ProofPublicationRootOperations
    });
  }
  try {
    return await withOpenedProofPublicationRoot({
      runRoot: input.runRoot,
      operations: operations as ProofPublicationOperations,
      execute: async (root) => inspectProofPublicationAtRoot({
        runRoot: input.runRoot,
        runId: input.runId,
        operations: root.operations
      })
    });
  } catch (error) {
    const cause = error instanceof ProofPublicationRootOpenError ? error.original : error;
    if (isMissingPath(cause)) return deepFreeze({ status: "none" });
    if (error instanceof ProofPublicationRootChangedError) {
      return deepFreeze({ status: "invalid", reason: "run_root_identity_changed" });
    }
    return deepFreeze({ status: "invalid", reason: "run_root_invalid" });
  }
}

export async function inspectRequestedCommittedPublication(input: {
  runRoot: string;
  record: ProofPublicationCommitRecord;
  operations?: ProofPublicationRootOperations;
}): Promise<"missing" | "valid" | "invalid"> {
  const operations = input.operations ?? proofPublicationOperations;
  const directory = join(input.runRoot, input.record.committedDirectory);
  try {
    await operations.stat(directory);
  } catch (error) {
    if (isMissingPath(error)) return "missing";
    return "invalid";
  }
  try {
    const candidate = await inspectCommittedDirectory({
      runRoot: input.runRoot,
      record: input.record,
      operations
    });
    return candidate.publicationCandidateIdentity === input.record.publicationCandidateIdentity
      ? "valid"
      : "invalid";
  } catch {
    return "invalid";
  }
}

export async function inspectRetainedCommittedCandidate(input: {
  runRoot: string;
  candidateIdentity: string;
  publicationInputIdentity: string;
  operations?: ProofPublicationRootOperations;
}): Promise<CanonicalProofPublicationCandidate | "missing" | "invalid"> {
  const operations = input.operations ?? proofPublicationOperations;
  const paths = proofPublicationPaths(input.runRoot, input.candidateIdentity);
  if (paths.committed === undefined) return "invalid";
  try {
    const candidate = await inspectCanonicalCandidateDirectory({
      runRoot: input.runRoot,
      directory: paths.committed,
      publicationInputIdentity: input.publicationInputIdentity,
      operations
    });
    return candidate.publicationCandidateIdentity === input.candidateIdentity
      ? candidate
      : "invalid";
  } catch (error) {
    return isMissingPath(error) ? "missing" : "invalid";
  }
}

export type PublicationLifecycleState =
  | Readonly<{
      status: "clean";
      durability?: Readonly<{
        classification: "none";
        uncertainty?: CommitDurabilityUncertaintyRecord;
        settlement?: CommitDurabilitySettlementRecord;
      }>;
    }>
  | Readonly<{
      status: "valid";
      publication: CurrentProofPublication;
      durability?: Readonly<{
        classification:
          | "none"
          | "settled_current"
          | "uncertainty_matching_current"
          | "uncertainty_without_current"
          | "settlement_without_current"
          | "conflicting_durability"
          | "invalid_durability";
        uncertainty?: CommitDurabilityUncertaintyRecord;
        settlement?: CommitDurabilitySettlementRecord;
      }>;
    }>
  | Readonly<{
      status: "recoverable";
      kind: "mutation" | "pending" | "committed";
      candidateIdentity: string;
      directoryRelative: string;
    }>
  | Readonly<{
      status: "unresolved";
      reason: string;
      durability?: Readonly<{
        classification:
          | "settled_current"
          | "uncertainty_matching_current"
          | "uncertainty_without_current"
          | "settlement_without_current"
          | "conflicting_durability"
          | "invalid_durability";
        uncertainty?: CommitDurabilityUncertaintyRecord;
        settlement?: CommitDurabilitySettlementRecord;
      }>;
    }>
  | Readonly<{ status: "invalid"; reason: string }>;

type ResidualObservation =
  | {
      class: "recoverable";
      kind: "mutation" | "pending" | "committed";
      candidateIdentity: string;
      directoryRelative: string;
    }
  | { class: "unresolved"; reason: string }
  | { class: "invalid"; reason: string };

/**
 * Store-owned anchored observation of current authority and residual publication state.
 * Always observes the complete retained tree under one run-root anchor before classifying,
 * including when a structurally valid current publication is present.
 */
async function inspectPublicationLifecycleStateAtRoot(input: {
  runRoot: string;
  runId: string;
  operations: ProofPublicationRootOperations;
}): Promise<PublicationLifecycleState> {
  const operations = input.operations;
  const current = await inspectProofPublication({
      runRoot: input.runRoot,
      runId: input.runId,
      operations,
      alreadyAnchored: true
    });

    // Always collect residual observations under the same anchor before classifying.
    // When current is valid, exclude only that publication's committed candidate directory
    // (it is the authority content, not competing residual).
    const authorizedCommittedIdentity =
      current.status === "valid"
        ? current.publication.candidate.publicationCandidateIdentity
        : null;
    const paths = proofPublicationPaths(input.runRoot);
    const residuals: ResidualObservation[] = [];
    let uncertainty: CommitDurabilityUncertaintyRecord | null = null;
    let settlement: CommitDurabilitySettlementRecord | null = null;
    let durabilityClassification:
      | "uncertainty_matching_current"
      | "uncertainty_without_current"
      | "settlement_without_current"
      | "settled_current"
      | "conflicting_durability"
      | "invalid_durability"
      | undefined;

    let publicationRootPresent = false;
    let pendingRootOrdinary = false;
    try {
      const pubRoot = await operations.stat(paths.root);
      publicationRootPresent = true;
      if (!isOrdinaryDirectoryEntry(pubRoot)) {
        residuals.push({ class: "unresolved", reason: "publication_root_not_directory" });
      } else {
        try {
          const rootListing = await operations.list(
            paths.root,
            PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
          );
          if (rootListing.exceeded) {
            residuals.push({ class: "unresolved", reason: "publication_root_listing_unbounded" });
          } else {
            const names = rootListing.entries.slice().sort(compareUnicodeCodeUnits);
            if (names.length === 0) {
              residuals.push({ class: "unresolved", reason: "publication_root_empty" });
            } else if (
              JSON.stringify(names) !== JSON.stringify(["committed", "pending"])
            ) {
              // Exactly pending + committed required; pending-only, committed-only,
              // unexpected, or partial shapes are unresolved.
              residuals.push({ class: "unresolved", reason: "publication_root_shape_invalid" });
            } else {
              for (const name of ["pending", "committed"] as const) {
                try {
                  const child = await operations.stat(
                    name === "pending" ? paths.pendingRoot : paths.committedRoot
                  );
                  if (!isOrdinaryDirectoryEntry(child)) {
                    residuals.push({
                      class: "unresolved",
                      reason: `${name}_root_not_directory`
                    });
                  } else if (name === "pending") {
                    pendingRootOrdinary = true;
                  }
                } catch (childError) {
                  if (isMissingPath(childError)) {
                    residuals.push({
                      class: "unresolved",
                      reason: `${name}_root_missing`
                    });
                  } else {
                    residuals.push({
                      class: "unresolved",
                      reason: `${name}_root_unreadable`
                    });
                  }
                }
              }
            }
          }
        } catch {
          residuals.push({ class: "unresolved", reason: "publication_root_unreadable" });
        }
      }
    } catch (error) {
      if (isNotDirectoryPath(error)) {
        residuals.push({ class: "unresolved", reason: "publication_root_ancestor_not_directory" });
      } else if (!isMissingPath(error)) {
        residuals.push({ class: "unresolved", reason: "publication_root_stat_failed" });
      }
    }
    void publicationRootPresent;

    if (pendingRootOrdinary) {
      const uncertaintyRead = await readDurabilityRecord({
        runRoot: input.runRoot,
        path: paths.durabilityUncertainty,
        expectedType: "normproof.proof_publication_commit_uncertainty",
        operations
      });
      if (uncertaintyRead === "invalid") {
        durabilityClassification = "invalid_durability";
        residuals.push({ class: "unresolved", reason: "commit_durability_uncertainty_invalid" });
      } else if (uncertaintyRead !== "missing") {
        uncertainty = uncertaintyRead as CommitDurabilityUncertaintyRecord;
      }
      const settlementRead = await readDurabilityRecord({
        runRoot: input.runRoot,
        path: paths.durabilitySettlement,
        expectedType: "normproof.proof_publication_commit_durability_settlement",
        operations
      });
      if (settlementRead === "invalid") {
        durabilityClassification = "invalid_durability";
        residuals.push({ class: "unresolved", reason: "commit_durability_settlement_invalid" });
      } else if (settlementRead !== "missing") {
        settlement = settlementRead as CommitDurabilitySettlementRecord;
      }
    }
    if (uncertainty !== null && uncertainty.runId !== input.runId) {
      durabilityClassification = "conflicting_durability";
      residuals.push({ class: "unresolved", reason: "commit_durability_identity_conflict" });
    }
    if (settlement !== null && settlement.runId !== input.runId) {
      durabilityClassification = "conflicting_durability";
      residuals.push({ class: "unresolved", reason: "commit_durability_identity_conflict" });
    }
    if (current.status === "valid") {
      const currentIdentity = {
        runId: current.publication.commitRecord.runId,
        publicationInputIdentity: current.publication.commitRecord.publicationInputIdentity,
        publicationCandidateIdentity: current.publication.commitRecord.publicationCandidateIdentity,
        commitRecordIdentity: current.publication.commitRecord.commitRecordIdentity
      };
      if (uncertainty !== null && !sameDurabilityIdentity(uncertainty, currentIdentity)) {
        durabilityClassification = "conflicting_durability";
        residuals.push({ class: "unresolved", reason: "commit_durability_identity_conflict" });
      }
      if (settlement !== null && !sameDurabilityIdentity(settlement, currentIdentity)) {
        durabilityClassification = "conflicting_durability";
        residuals.push({ class: "unresolved", reason: "commit_durability_identity_conflict" });
      }
      if (durabilityClassification === undefined) {
        if (settlement !== null) durabilityClassification = "settled_current";
        else if (uncertainty !== null) durabilityClassification = "uncertainty_matching_current";
      }
    } else if (durabilityClassification === undefined && uncertainty !== null) {
      durabilityClassification = settlement === null
        ? "uncertainty_without_current"
        : "conflicting_durability";
    } else if (settlement !== null && durabilityClassification === undefined) {
      durabilityClassification = "settlement_without_current";
    }

    try {
      const mutationPresence = await operations.stat(paths.mutation);
      if (isOrdinaryDirectoryEntry(mutationPresence)) {
        try {
          const listing = await operations.list(
            paths.mutation,
            PROOF_PUBLICATION_LIMITS.maximumPendingEntries
          );
          if (listing.exceeded) {
            residuals.push({ class: "unresolved", reason: "mutation_listing_unbounded" });
          } else {
            const expected = ["final-proof-summary.json", "ledger.json", "verdict.json"];
            const entries = listing.entries.slice().sort(compareUnicodeCodeUnits);
            if (JSON.stringify(entries) === JSON.stringify(expected)) {
              residuals.push({
                class: "recoverable",
                kind: "mutation",
                candidateIdentity: ".publication-mutation",
                directoryRelative: "proof-publications/pending/.publication-mutation"
              });
            } else if (entries.length === 0) {
              residuals.push({ class: "unresolved", reason: "mutation_empty" });
            } else {
              residuals.push({ class: "unresolved", reason: "mutation_entries_invalid" });
            }
          }
        } catch {
          residuals.push({ class: "unresolved", reason: "mutation_unreadable" });
        }
      } else {
        residuals.push({ class: "unresolved", reason: "mutation_not_directory" });
      }
    } catch (error) {
      if (isNotDirectoryPath(error)) {
        residuals.push({ class: "unresolved", reason: "mutation_ancestor_not_directory" });
      } else if (!isMissingPath(error)) {
        residuals.push({ class: "unresolved", reason: "mutation_stat_failed" });
      }
    }

    try {
      const pendingListing = await operations.list(
        paths.pendingRoot,
        PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
      );
      if (pendingListing.exceeded) {
        residuals.push({ class: "unresolved", reason: "pending_listing_unbounded" });
      } else {
        for (const name of pendingListing.entries) {
          if (name === ".publication-mutation") continue;
          if (name === COMMIT_DURABILITY_UNCERTAINTY) continue;
          if (name === COMMIT_DURABILITY_SETTLEMENT) continue;
          if (!/^[a-f0-9]{64}$/u.test(name)) {
            residuals.push({ class: "unresolved", reason: "pending_name_invalid" });
            continue;
          }
          try {
            const directory = resolveContainedRecordPath(paths.pendingRoot, name);
            const dirStat = await operations.stat(directory);
            if (!isOrdinaryDirectoryEntry(dirStat)) {
              residuals.push({ class: "unresolved", reason: "pending_not_directory" });
              continue;
            }
            await inspectCanonicalCandidateDirectory({
              runRoot: input.runRoot,
              directory,
              publicationInputIdentity: "0".repeat(64),
              operations
            });
            residuals.push({
              class: "recoverable",
              kind: "pending",
              candidateIdentity: name,
              directoryRelative: `proof-publications/pending/${name}`
            });
          } catch {
            try {
              const listing = await operations.list(
                resolveContainedRecordPath(paths.pendingRoot, name),
                PROOF_PUBLICATION_LIMITS.maximumPendingEntries
              );
              if (listing.entries.length === 0) {
                residuals.push({ class: "unresolved", reason: "pending_empty" });
              } else {
                residuals.push({ class: "unresolved", reason: "pending_incomplete" });
              }
            } catch {
              residuals.push({ class: "unresolved", reason: "pending_unreadable" });
            }
          }
        }
      }
    } catch (error) {
      if (isNotDirectoryPath(error)) {
        residuals.push({ class: "unresolved", reason: "pending_root_ancestor_not_directory" });
      } else if (!isMissingPath(error)) {
        residuals.push({ class: "unresolved", reason: "pending_root_unreadable" });
      }
    }

    try {
      const committedListing = await operations.list(
        paths.committedRoot,
        PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
      );
      if (committedListing.exceeded) {
        residuals.push({ class: "unresolved", reason: "committed_listing_unbounded" });
      } else {
        for (const name of committedListing.entries) {
          // Authorized current candidate is not competing residual.
          if (authorizedCommittedIdentity !== null && name === authorizedCommittedIdentity) {
            continue;
          }
          if (!/^[a-f0-9]{64}$/u.test(name)) {
            residuals.push({ class: "unresolved", reason: "committed_name_invalid" });
            continue;
          }
          try {
            const directory = resolveContainedRecordPath(paths.committedRoot, name);
            const dirStat = await operations.stat(directory);
            if (!isOrdinaryDirectoryEntry(dirStat)) {
              residuals.push({ class: "unresolved", reason: "committed_not_directory" });
              continue;
            }
            await inspectCanonicalCandidateDirectory({
              runRoot: input.runRoot,
              directory,
              publicationInputIdentity: "0".repeat(64),
              operations
            });
            residuals.push({
              class: "recoverable",
              kind: "committed",
              candidateIdentity: name,
              directoryRelative: `proof-publications/committed/${name}`
            });
          } catch {
            try {
              const listing = await operations.list(
                resolveContainedRecordPath(paths.committedRoot, name),
                PROOF_PUBLICATION_LIMITS.maximumCommittedEntries
              );
              if (listing.entries.length === 0) {
                residuals.push({ class: "unresolved", reason: "committed_empty" });
              } else {
                residuals.push({ class: "unresolved", reason: "committed_incomplete" });
              }
            } catch {
              residuals.push({ class: "unresolved", reason: "committed_unreadable" });
            }
          }
        }
      }
    } catch (error) {
      if (isNotDirectoryPath(error)) {
        residuals.push({ class: "unresolved", reason: "committed_root_ancestor_not_directory" });
      } else if (!isMissingPath(error)) {
        residuals.push({ class: "unresolved", reason: "committed_root_unreadable" });
      }
    }

    const durability = durabilityClassification === undefined
      ? undefined
      : {
          classification: durabilityClassification,
          ...(uncertainty !== null ? { uncertainty } : {}),
          ...(settlement !== null ? { settlement } : {})
        };

    if (durabilityClassification === "invalid_durability") {
      return deepFreeze({
        status: "unresolved",
        reason: "commit_durability_record_invalid",
        durability
      });
    }
    if (durabilityClassification === "conflicting_durability") {
      return deepFreeze({
        status: "unresolved",
        reason: "commit_durability_identity_conflict",
        durability
      });
    }
    if (durabilityClassification === "uncertainty_matching_current") {
      return deepFreeze({
        status: "unresolved",
        reason: "commit_durability_uncertainty",
        durability
      });
    }
    if (durabilityClassification === "uncertainty_without_current") {
      return deepFreeze({
        status: "unresolved",
        reason: "commit_durability_uncertainty_without_current",
        durability
      });
    }
    if (durabilityClassification === "settlement_without_current") {
      return deepFreeze({
        status: "unresolved",
        reason: "commit_durability_settlement_without_current",
        durability
      });
    }

    if (current.status === "invalid") {
      return deepFreeze({ status: "invalid", reason: current.reason });
    }

    if (residuals.length > 0) {
      const invalid = residuals.find((r) => r.class === "invalid");
      if (invalid !== undefined && invalid.class === "invalid") {
        return deepFreeze({ status: "invalid", reason: invalid.reason });
      }
      const unresolved = residuals.find((r) => r.class === "unresolved");
      if (unresolved !== undefined && unresolved.class === "unresolved") {
        return deepFreeze({ status: "unresolved", reason: unresolved.reason });
      }
      const recoverables = residuals.filter(
        (r): r is Extract<ResidualObservation, { class: "recoverable" }> => r.class === "recoverable"
      );
      if (recoverables.length === 1) {
        const only = recoverables[0]!;
        return deepFreeze({
          status: "recoverable",
          kind: only.kind,
          candidateIdentity: only.candidateIdentity,
          directoryRelative: only.directoryRelative
        });
      }
      if (recoverables.length > 1) {
        return deepFreeze({ status: "unresolved", reason: "multiple_retained_candidates" });
      }
      return deepFreeze({ status: "unresolved", reason: "residual_unclassified" });
    }

    if (current.status === "valid") {
      return deepFreeze({
        status: "valid",
        publication: current.publication,
        ...(durability !== undefined ? { durability } : {})
      });
    }
  return deepFreeze({ status: "clean", durability: { classification: "none" } });
}

export async function inspectPublicationLifecycleState(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperationInput;
  alreadyAnchored?: boolean;
}): Promise<PublicationLifecycleState> {
  const operations = input.operations ?? proofPublicationOperations;
  if (input.alreadyAnchored) {
    return inspectPublicationLifecycleStateAtRoot({
      runRoot: input.runRoot,
      runId: input.runId,
      operations: operations as ProofPublicationRootOperations
    });
  }
  try {
    return await withOpenedProofPublicationRoot({
      runRoot: input.runRoot,
      operations: operations as ProofPublicationOperations,
      execute: async (root) => inspectPublicationLifecycleStateAtRoot({
        runRoot: input.runRoot,
        runId: input.runId,
        operations: root.operations
      })
    });
  } catch (error) {
    const cause = error instanceof ProofPublicationRootOpenError ? error.original : error;
    if (isMissingPath(cause)) return deepFreeze({ status: "clean" });
    if (isNotDirectoryPath(cause)) {
      return deepFreeze({ status: "unresolved", reason: "run_root_ancestor_not_directory" });
    }
    if (error instanceof ProofPublicationRootChangedError) {
      return deepFreeze({ status: "invalid", reason: "run_root_identity_changed" });
    }
    return deepFreeze({ status: "invalid", reason: "run_root_invalid" });
  }
}
