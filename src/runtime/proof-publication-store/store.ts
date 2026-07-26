import { Buffer } from "node:buffer";
import {
  PROOF_PUBLICATION_LIMITS,
  validatePublishedVerdict,
  type ProofPublicationStoreResult
} from "../../contracts/proof-publication-store/index.js";
import { validateFinalProofSummary } from "../../contracts/v2/agent-protocol/index.js";
import { validateLedgerArtifact } from "../../contracts/artifacts/artifact-contracts.js";
import { validateProofPublicationCandidateResult } from "../../contracts/proof-publication-candidate/index.js";
import { buildProofPublicationCommitRecord } from "../../core/proof-publication-store/index.js";
import { canonicalJsonArtifact, compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { deepFreeze } from "../../utils/deep-freeze.js";
import {
  constructAuditedProofPublicationCandidate,
  type ConstructAuditedProofPublicationCandidateInput
} from "../proof-publication-candidate/index.js";
import {
  assertOrdinaryDirectoryPathContained,
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import {
  inspectPublicationInputOrphans,
  inspectProofPublicationAtOpenedRoot,
  inspectPublicationLifecycleStateAtOpenedRoot,
  inspectRetainedCommittedCandidate,
  inspectRequestedCommittedPublication,
  readDurabilityRecord,
  type CurrentProofPublication
} from "./inspection.js";
import {
  isOrdinaryDirectoryEntry,
  isRegularFileEntry,
  isMissingPath,
  isNotDirectoryPath,
  isPlatformUnsupported,
  sameEntryChange,
  type ProofPublicationOperations,
  type ProofPublicationRootOperations,
  ProofPublicationRootChangedError,
  ProofPublicationRootOpenError
} from "./operations.js";
import {
  decorateProofPublicationOperations,
  proofPublicationOperations,
  withOpenedProofPublicationRoot
} from "./platform.js";
import {
  COMMIT_DURABILITY_SETTLEMENT,
  COMMIT_DURABILITY_UNCERTAINTY,
  proofPublicationPaths
} from "./paths.js";
import type {
  CommitDurabilitySettlementRecord,
  CommitDurabilityUncertaintyRecord
} from "./durability.js";
import { sameDurabilityIdentity } from "./durability.js";

export type PreCreateCommitAuthorization = (
  input: Readonly<{
    runId: string;
    publicationInputIdentity: string;
    publicationCandidateIdentity: string;
    commitRecordIdentity: string;
    canonicalInputFingerprint: string;
  }>
) => Promise<"authorized" | "stale" | "blocked">;

type DurabilityConfirmationResult =
  | Readonly<{ status: "confirmed"; publication: CurrentProofPublication }>
  | Readonly<{ status: "unconfirmed"; reason: string }>;

export type DurabilityConfirmationWithMutationDisposition =
  DurabilityConfirmationResult & Readonly<{ durableMutationPerformed: boolean }>;

type DurableMutationState = { durableMutationPerformed: boolean };

function observeDurableMutationOperations(
  operations: ProofPublicationRootOperations,
  state: DurableMutationState
): ProofPublicationRootOperations {
  const startsMutation = <Args extends unknown[], Result>(
    operation: (...args: Args) => Promise<Result>
  ) => async (...args: Args): Promise<Result> => {
    state.durableMutationPerformed = true;
    return operation(...args);
  };
  return {
    ...operations,
    makeDirectory: startsMutation(operations.makeDirectory),
    createExclusiveFile: startsMutation(operations.createExclusiveFile),
    writeExclusive: startsMutation(operations.writeExclusive),
    writeExclusiveSynced: startsMutation(operations.writeExclusiveSynced),
    promoteDirectoryNoReplace: startsMutation(operations.promoteDirectoryNoReplace),
    removeLeaf: startsMutation(operations.removeLeaf),
    syncDirectory: startsMutation(operations.syncDirectory),
    syncFile: startsMutation(operations.syncFile)
  };
}

function withMutationDisposition(
  result: DurabilityConfirmationResult,
  state: DurableMutationState
): DurabilityConfirmationWithMutationDisposition {
  return {
    ...result,
    durableMutationPerformed: state.durableMutationPerformed
  };
}

export type ProofPublicationInternalFault = "before_current_creation";

export type ProofPublicationInternalObservationEvent = Readonly<{
  kind: "sync_file" | "sync_directory" | "current_create";
  path: string;
}>;

type ArmedProofPublicationInternalFault = Readonly<{
  token: symbol;
  fault: ProofPublicationInternalFault;
}>;

const armedProofPublicationInternalFaults = new Map<string, ArmedProofPublicationInternalFault>();
type ProofPublicationInternalObservation = {
  token: symbol;
  events: ProofPublicationInternalObservationEvent[];
};
const proofPublicationInternalObservations = new Map<string, ProofPublicationInternalObservation>();

/** Internal test capability; the production facade does not expose this hook. */
export function armProofPublicationInternalFault(
  runId: string,
  fault: ProofPublicationInternalFault
): () => void {
  const token = Symbol("proof_publication_internal_fault");
  const previous = armedProofPublicationInternalFaults.get(runId);
  armedProofPublicationInternalFaults.set(runId, { token, fault });
  return () => {
    const current = armedProofPublicationInternalFaults.get(runId);
    if (current?.token !== token) return;
    if (previous === undefined) {
      armedProofPublicationInternalFaults.delete(runId);
    } else {
      armedProofPublicationInternalFaults.set(runId, previous);
    }
  };
}

function consumeProofPublicationInternalFault(
  runId: string,
  fault: ProofPublicationInternalFault
): boolean {
  const armed = armedProofPublicationInternalFaults.get(runId);
  if (armed?.fault !== fault) return false;
  armedProofPublicationInternalFaults.delete(runId);
  return true;
}

/** Internal test observation; it records sync and current-writer events only. */
export function observeProofPublicationInternal(
  runId: string
): Readonly<{
  events: readonly ProofPublicationInternalObservationEvent[];
  restore(): void;
}> {
  const observation: ProofPublicationInternalObservation = {
    token: Symbol("proof_publication_internal_observation"),
    events: []
  };
  const previous = proofPublicationInternalObservations.get(runId);
  proofPublicationInternalObservations.set(runId, observation);
  return {
    events: observation.events,
    restore: () => {
      const current = proofPublicationInternalObservations.get(runId);
      if (current?.token !== observation.token) return;
      if (previous === undefined) {
        proofPublicationInternalObservations.delete(runId);
      } else {
        proofPublicationInternalObservations.set(runId, previous);
      }
    }
  };
}

function recordProofPublicationInternalObservation(
  runId: string,
  event: ProofPublicationInternalObservationEvent
): void {
  proofPublicationInternalObservations.get(runId)?.events.push(event);
}

function observedRootOperations(
  runId: string,
  operations: ProofPublicationRootOperations
): ProofPublicationRootOperations {
  if (!proofPublicationInternalObservations.has(runId)) return operations;
  return {
    ...operations,
    syncFile: async (path) => {
      recordProofPublicationInternalObservation(runId, { kind: "sync_file", path });
      return operations.syncFile(path);
    },
    syncDirectory: async (path) => {
      recordProofPublicationInternalObservation(runId, { kind: "sync_directory", path });
      return operations.syncDirectory(path);
    },
    createExclusiveFile: async (directory, leafName) => {
      if (leafName === "current-proof-publication.json") {
        recordProofPublicationInternalObservation(runId, {
          kind: "current_create",
          path: `${directory}/${leafName}`
        });
      }
      return operations.createExclusiveFile(directory, leafName);
    }
  };
}

function notPublished(reason: string): ProofPublicationStoreResult {
  return deepFreeze({ status: "not_published", reason, recoveryRequired: false });
}

function unknown(reason: string): ProofPublicationStoreResult {
  return deepFreeze({ status: "unknown", reason, recoveryRequired: true });
}

async function authorizePublication(input: {
  confirmBeforeCommit?: (
    identities: Readonly<{
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
    }>
  ) => Promise<"authorized" | "stale" | "blocked">;
  publicationInputIdentity: string;
  publicationCandidateIdentity: string;
}): Promise<"ok" | ProofPublicationStoreResult> {
  if (input.confirmBeforeCommit === undefined) return "ok";
  try {
    const authorization = await input.confirmBeforeCommit({
      publicationInputIdentity: input.publicationInputIdentity,
      publicationCandidateIdentity: input.publicationCandidateIdentity
    });
    if (authorization === "authorized") return "ok";
    return notPublished(
      authorization === "blocked" ? "final_confirmation_blocked" : "final_confirmation_stale"
    );
  } catch {
    return notPublished("final_confirmation_failed");
  }
}

async function convergeExistingDurabilityRecord(input: {
  runRoot: string;
  operations: ProofPublicationRootOperations;
  path: string;
  expectedType: CommitDurabilityUncertaintyRecord["type"] | CommitDurabilitySettlementRecord["type"];
  expected: CommitDurabilityUncertaintyRecord | CommitDurabilitySettlementRecord;
}): Promise<"missing" | "ok" | "failed"> {
  const paths = proofPublicationPaths(input.runRoot);
  const observed = await readDurabilityRecordSnapshot({
    runRoot: input.runRoot,
    path: input.path,
    expectedType: input.expectedType,
    operations: input.operations
  });
  if (observed.status === "missing") return "missing";
  if (observed.status === "invalid"
      || !sameDurabilityIdentity(observed.record, input.expected)
      || observed.record.type !== input.expected.type) {
    return "failed";
  }
  try {
    await input.operations.syncFile(input.path);
    await input.operations.syncDirectory(paths.pendingRoot);
    await input.operations.syncDirectory(paths.root);
  } catch {
    return "failed";
  }
  const confirmed = await readDurabilityRecordSnapshot({
    runRoot: input.runRoot,
    path: input.path,
    expectedType: input.expectedType,
    operations: input.operations
  });
  if (confirmed.status !== "ok"
      || !sameDurabilityIdentity(confirmed.record, input.expected)
      || confirmed.record.type !== input.expected.type
      || !confirmed.bytes.equals(observed.bytes)
      || !sameFileIdentity(observed.stat, confirmed.stat)) {
    return "failed";
  }
  return "ok";
}

async function writeCommitUncertaintyResidual(input: {
  runRoot: string;
  operations: ProofPublicationRootOperations;
  record: CommitDurabilityUncertaintyRecord;
}): Promise<"ok" | "failed"> {
  const paths = proofPublicationPaths(input.runRoot);
  try {
    try {
      await input.operations.stat(paths.pendingRoot);
    } catch (error) {
      if (!isMissingPath(error)) return "failed";
      try {
        await input.operations.stat(paths.root);
      } catch (rootError) {
        if (!isMissingPath(rootError)) return "failed";
        await input.operations.makeDirectory(paths.root, false);
      }
      await input.operations.makeDirectory(paths.pendingRoot, false);
    }
    const existing = await convergeExistingDurabilityRecord({
      runRoot: input.runRoot,
      operations: input.operations,
      path: paths.durabilityUncertainty,
      expectedType: "normproof.proof_publication_commit_uncertainty",
      expected: input.record
    });
    if (existing === "ok") return "ok";
    if (existing === "failed") return "failed";
    const bytes = Buffer.from(canonicalJsonArtifact(input.record).bytes, "utf8");
    try {
      await input.operations.writeExclusiveSynced(
        paths.pendingRoot,
        COMMIT_DURABILITY_UNCERTAINTY,
        bytes
      );
    } catch {
      return "failed";
    }
    await input.operations.syncDirectory(paths.pendingRoot);
    await input.operations.syncDirectory(paths.root);
    return "ok";
  } catch {
    return "failed";
  }
}

async function writeCommitDurabilitySettlement(input: {
  runRoot: string;
  operations: ProofPublicationRootOperations;
  record: CommitDurabilitySettlementRecord;
}): Promise<"ok" | "failed"> {
  const paths = proofPublicationPaths(input.runRoot);
  try {
    const existing = await convergeExistingDurabilityRecord({
      runRoot: input.runRoot,
      operations: input.operations,
      path: paths.durabilitySettlement,
      expectedType: "normproof.proof_publication_commit_durability_settlement",
      expected: input.record
    });
    if (existing === "ok") return "ok";
    if (existing === "failed") return "failed";
    const bytes = Buffer.from(canonicalJsonArtifact(input.record).bytes, "utf8");
    try {
      await input.operations.writeExclusiveSynced(
        paths.pendingRoot,
        COMMIT_DURABILITY_SETTLEMENT,
        bytes
      );
    } catch {
      return "failed";
    }
    await input.operations.syncDirectory(paths.pendingRoot);
    await input.operations.syncDirectory(paths.root);
    return "ok";
  } catch {
    return "failed";
  }
}

async function clearCommitUncertaintyResidual(input: {
  runRoot: string;
  operations: ProofPublicationRootOperations;
  expected: CommitDurabilityUncertaintyRecord;
}): Promise<"ok" | "uncertain"> {
  const paths = proofPublicationPaths(input.runRoot);
  const observed = await readDurabilityRecordSnapshot({
    runRoot: input.runRoot,
    path: paths.durabilityUncertainty,
    expectedType: "normproof.proof_publication_commit_uncertainty",
    operations: input.operations
  });
  if (observed.status === "missing") return "ok";
  if (observed.status === "invalid"
      || !sameDurabilityIdentity(observed.record, input.expected)) {
    return "uncertain";
  }
  const confirmed = await readDurabilityRecordSnapshot({
    runRoot: input.runRoot,
    path: paths.durabilityUncertainty,
    expectedType: "normproof.proof_publication_commit_uncertainty",
    operations: input.operations
  });
  if (confirmed.status !== "ok"
      || !sameDurabilityIdentity(confirmed.record, input.expected)
      || !confirmed.bytes.equals(observed.bytes)
      || !sameFileIdentity(observed.stat, confirmed.stat)) {
    return "uncertain";
  }
  let parentBefore;
  try {
    parentBefore = await input.operations.stat(paths.pendingRoot);
  } catch {
    return "uncertain";
  }
  if (!isOrdinaryDirectoryEntry(parentBefore)) {
    return "uncertain";
  }
  const final = await readDurabilityRecordSnapshot({
    runRoot: input.runRoot,
    path: paths.durabilityUncertainty,
    expectedType: "normproof.proof_publication_commit_uncertainty",
    operations: input.operations
  });
  if (final.status !== "ok"
      || !sameDurabilityIdentity(final.record, input.expected)
      || !final.bytes.equals(observed.bytes)
      || !final.bytes.equals(confirmed.bytes)
      || !sameFileIdentity(confirmed.stat, final.stat)) {
    return "uncertain";
  }
  let parentAfter;
  try {
    parentAfter = await input.operations.stat(paths.pendingRoot);
  } catch {
    return "uncertain";
  }
  if (!isOrdinaryDirectoryEntry(parentAfter)
      || !sameFileIdentity(parentBefore, parentAfter)) {
    return "uncertain";
  }
  const existingBytes = final.bytes;
  // The anchored remove operation opens the ordinary parent and unlinks one
  // leaf, but it cannot condition unlink on the identities sampled above.
  // Cleanup is therefore store-owned single-writer, non-authoritative work
  // after the active owner has completed durability checks; any observed race
  // keeps the residual for a later audit rather than claiming atomic unlink.
  try {
    await input.operations.removeLeaf(paths.pendingRoot, COMMIT_DURABILITY_UNCERTAINTY);
  } catch (error) {
    if (!isMissingPath(error)) return "uncertain";
  }
  try {
    await input.operations.syncDirectory(paths.pendingRoot);
    await input.operations.syncDirectory(paths.root);
    await input.operations.syncDirectory(input.runRoot);
    return "ok";
  } catch {
    // If removal or its directory sync is uncertain, restore the exact
    // uncertainty bytes without replacing any other record. Settlement
    // remains authoritative, while the uncertainty marker survives restart.
    try {
      await input.operations.writeExclusive(
        paths.pendingRoot,
        COMMIT_DURABILITY_UNCERTAINTY,
        existingBytes
      );
    } catch {
      // The original record may still be present when exclusive recreation
      // fails; either way the state remains unresolved for another audit.
    }
    return "uncertain";
  }
}

async function classifyCurrent(input: {
  runRoot: string;
  runId: string;
  candidateIdentity: string;
  operations: ProofPublicationRootOperations;
  successReason: "publication_committed" | "publication_reused";
  reused: boolean;
  absentReason?: string;
}): Promise<ProofPublicationStoreResult> {
  const inspection = await inspectProofPublicationAtOpenedRoot(input);
  if (inspection.status === "invalid") return unknown("current_publication_unresolved");
  if (inspection.status === "none") {
    return notPublished(input.absentReason ?? "current_publication_absent");
  }
  if (inspection.publication.candidate.publicationCandidateIdentity !== input.candidateIdentity) {
    return notPublished("current_publication_conflict");
  }
  return deepFreeze({
    status: "published",
    reason: input.successReason,
    reused: input.reused,
    recoveryRequired: false,
    commitRecord: inspection.publication.commitRecord
  });
}

async function directoryPresence(path: string, operations: ProofPublicationRootOperations): Promise<"missing" | "directory" | "invalid"> {
  try {
    const stat = await operations.stat(path);
    return isOrdinaryDirectoryEntry(stat) ? "directory" : "invalid";
  } catch (error) {
    return isMissingPath(error) ? "missing" : "invalid";
  }
}

function sameFileIdentity(
  before: Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>,
  after: Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>
): boolean {
  return sameEntryChange(before, after);
}

type DurabilityRecordSnapshot = {
  record: CommitDurabilityUncertaintyRecord | CommitDurabilitySettlementRecord;
  bytes: Buffer;
  stat: Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>;
};

async function readDurabilityRecordSnapshot(input: {
  runRoot: string;
  path: string;
  expectedType: CommitDurabilityUncertaintyRecord["type"]
    | CommitDurabilitySettlementRecord["type"];
  operations: ProofPublicationRootOperations;
}): Promise<
  | { status: "missing" }
  | { status: "invalid" }
  | ({ status: "ok" } & DurabilityRecordSnapshot)
> {
  let before;
  try {
    before = await input.operations.stat(input.path);
  } catch (error) {
    return isMissingPath(error) ? { status: "missing" } : { status: "invalid" };
  }
  if (!isRegularFileEntry(before)) return { status: "invalid" };
  const record = await readDurabilityRecord({
    runRoot: input.runRoot,
    path: input.path,
    expectedType: input.expectedType,
    operations: input.operations
  });
  if (record === "missing") return { status: "missing" };
  if (record === "invalid") return { status: "invalid" };
  let after;
  try {
    after = await input.operations.stat(input.path);
  } catch {
    return { status: "invalid" };
  }
  const bytes = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
  if (!isRegularFileEntry(after)
      || !sameFileIdentity(before, after)
      || after.byteSize !== bytes.byteLength) {
    return { status: "invalid" };
  }
  return { status: "ok", record, bytes, stat: after };
}

async function inspectPending(input: {
  runRoot: string;
  directory: string;
  artifacts: readonly { path: string; bytes: string }[];
  operations: ProofPublicationRootOperations;
}): Promise<"missing" | "valid" | "invalid"> {
  const presence = await directoryPresence(input.directory, input.operations);
  if (presence !== "directory") return presence;
  try {
    await assertOrdinaryDirectoryPathContained(input.runRoot, input.directory);
    const listing = await input.operations.list(
      input.directory,
      PROOF_PUBLICATION_LIMITS.maximumPendingEntries
    );
    const entries = listing.entries.sort(compareUnicodeCodeUnits);
    const expected = input.artifacts.map(({ path }) => path).sort(compareUnicodeCodeUnits);
    if (listing.exceeded
        || JSON.stringify(entries) !== JSON.stringify(expected)) return "invalid";
    for (const artifact of input.artifacts) {
      const path = resolveContainedRecordPath(input.directory, artifact.path);
      await assertPhysicalPathContained(input.runRoot, path);
      const before = await input.operations.stat(path);
      const expectedByteSize = Buffer.byteLength(artifact.bytes, "utf8");
      if (!isRegularFileEntry(before)
          || before.byteSize > PROOF_PUBLICATION_LIMITS.maximumArtifactBytes
          || before.byteSize !== expectedByteSize) return "invalid";
      const bytes = await input.operations.read(
        path,
        PROOF_PUBLICATION_LIMITS.maximumArtifactBytes
      );
      const after = await input.operations.stat(path);
      await assertPhysicalPathContained(input.runRoot, path);
      if (!isRegularFileEntry(after) || !sameFileIdentity(before, after)
          || bytes.byteLength !== before.byteSize) return "invalid";
      if (!bytes.equals(Buffer.from(artifact.bytes, "utf8"))) return "invalid";
    }
    return "valid";
  } catch {
    return "invalid";
  }
}

async function ensureBoundedRoots(
  runRoot: string,
  operations: ProofPublicationRootOperations
): Promise<ReturnType<typeof proofPublicationPaths>> {
  const paths = proofPublicationPaths(runRoot);
  await assertOrdinaryDirectoryPathContained(runRoot, paths.root);
  const rootPresence = await directoryPresence(paths.root, operations);
  if (rootPresence === "invalid") throw new Error("publication root is invalid");
  if (rootPresence === "directory") {
    const existing = await operations.list(paths.root, 2);
    if (existing.exceeded
        || existing.entries.some((name) => name !== "pending" && name !== "committed")) {
      throw new Error("publication root entries are invalid");
    }
    for (const name of existing.entries) {
      const path = resolveContainedRecordPath(paths.root, name);
      await assertOrdinaryDirectoryPathContained(runRoot, path);
      if (await directoryPresence(path, operations) !== "directory") {
        throw new Error("publication root entry is invalid");
      }
    }
  } else {
    try {
      await operations.makeDirectory(paths.root, false);
      await operations.syncDirectory(runRoot);
    } catch {
      if (await directoryPresence(paths.root, operations) !== "directory") throw new Error("publication root creation failed");
    }
    await assertOrdinaryDirectoryPathContained(runRoot, paths.root);
  }
  for (const path of [paths.pendingRoot, paths.committedRoot]) {
    if (await directoryPresence(path, operations) === "missing") {
      try {
        await operations.makeDirectory(path, false);
        await operations.syncDirectory(paths.root);
      } catch {
        if (await directoryPresence(path, operations) !== "directory") throw new Error("publication directory creation failed");
      }
    }
    await assertOrdinaryDirectoryPathContained(runRoot, path);
    if (await directoryPresence(path, operations) !== "directory") {
      throw new Error("publication directory is invalid");
    }
  }
  const pendingListing = await operations.list(
    paths.pendingRoot,
    PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
  );
  const committedListing = await operations.list(
    paths.committedRoot,
    PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
  );
  if (pendingListing.exceeded || committedListing.exceeded) {
    throw new Error("publication directory limit reached");
  }
  const rootListing = await operations.list(paths.root, 2);
  const rootEntries = rootListing.entries.sort(compareUnicodeCodeUnits);
  if (rootListing.exceeded
      || JSON.stringify(rootEntries) !== JSON.stringify(["committed", "pending"])) {
    throw new Error("publication root entries are invalid");
  }
  for (const [directory, listing] of [
    [paths.pendingRoot, pendingListing],
    [paths.committedRoot, committedListing]
  ] as const) {
    for (const name of listing.entries) {
      const isMutationDirectory = directory === paths.pendingRoot
        && name === ".publication-mutation";
      const isDurabilityRecord = directory === paths.pendingRoot
        && (name === COMMIT_DURABILITY_UNCERTAINTY || name === COMMIT_DURABILITY_SETTLEMENT);
      if (!isMutationDirectory && !isDurabilityRecord && !/^[a-f0-9]{64}$/u.test(name)) {
        throw new Error("publication directory name is invalid");
      }
      const entryPath = resolveContainedRecordPath(directory, name);
      if (isDurabilityRecord) {
        await assertPhysicalPathContained(runRoot, entryPath);
      } else {
        await assertOrdinaryDirectoryPathContained(runRoot, entryPath);
      }
      const stat = await operations.stat(entryPath);
      if (isDurabilityRecord) {
        if (!isRegularFileEntry(stat)) {
          throw new Error("durability record is invalid");
        }
      } else if (!isOrdinaryDirectoryEntry(stat)) {
        throw new Error("publication directory entry is invalid");
      }
    }
  }
  return paths;
}

async function hasPublicationDirectoryCapacity(
  directory: string,
  operations: ProofPublicationRootOperations
): Promise<boolean> {
  const listing = await operations.list(
    directory,
    PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
  );
  return !listing.exceeded
    && listing.entries.length < PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories;
}

function validateArtifactReadBack(path: string, bytes: Buffer): void {
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  if (path === "verdict.json") {
    validatePublishedVerdict(value);
    return;
  }
  if (path === "ledger.json") {
    if (validateLedgerArtifact(value, path).status !== "pass") {
      throw new Error("ledger read-back is invalid");
    }
    return;
  }
  validateFinalProofSummary(value);
}

type PublishProofPublicationInput = {
  runRoot: string;
  operations?: ProofPublicationOperations;
  confirmBeforeCommit?: (
    input: Readonly<{
      publicationInputIdentity: string;
      publicationCandidateIdentity: string;
    }>
  ) => Promise<"authorized" | "stale" | "blocked">;
} & ConstructAuditedProofPublicationCandidateInput;

async function publishProofPublicationAtOpenedRoot(
  input: Omit<PublishProofPublicationInput, "operations"> & {
    operations: ProofPublicationRootOperations;
  }
): Promise<ProofPublicationStoreResult> {
  const operations = input.operations;
  const audited = await constructAuditedProofPublicationCandidate(input);
  if (audited.status !== "ready") return notPublished("candidate_not_ready");
  const validated = validateProofPublicationCandidateResult(audited);
  if (validated.status !== "ready") return notPublished("candidate_not_ready");
  const candidate = validated.candidate;
  const artifacts = [
    candidate.artifacts.verdict,
    candidate.artifacts.ledger,
    candidate.artifacts.finalProofSummary
  ] as const;
  if (artifacts.some(({ byteSize }) => byteSize > PROOF_PUBLICATION_LIMITS.maximumArtifactBytes)
      || artifacts.reduce((total, artifact) => total + artifact.byteSize, 0)
        > PROOF_PUBLICATION_LIMITS.maximumTotalArtifactBytes) {
    return notPublished("publication_limit_exceeded");
  }
  const record = buildProofPublicationCommitRecord(input.runInputs.runId, candidate);
  const recordEncoding = canonicalJsonArtifact(record);
  if (recordEncoding.byteSize > PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes) {
    return notPublished("commit_record_limit_exceeded");
  }

  const lifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runInputs.runId,
    operations
  });
  if (lifecycle.status === "unresolved"
      && lifecycle.durability !== undefined
      && (lifecycle.durability.classification === "uncertainty_matching_current"
        || lifecycle.durability.classification === "uncertainty_without_current"
        || lifecycle.durability.classification === "settlement_without_current"
        || lifecycle.durability.classification === "conflicting_durability"
        || lifecycle.durability.classification === "invalid_durability")) {
    return unknown("commit_durability_recovery_required");
  }

  const preflight = await inspectProofPublicationAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runInputs.runId,
    operations
  });
  if (preflight.status === "invalid") return unknown("current_publication_invalid");
  if (preflight.status === "valid") {
    if (preflight.publication.candidate.publicationCandidateIdentity
        !== candidate.publicationCandidateIdentity) {
      return notPublished("current_publication_conflict");
    }
    const auth = await authorizePublication({
      confirmBeforeCommit: input.confirmBeforeCommit,
      publicationInputIdentity: candidate.publicationInputIdentity,
      publicationCandidateIdentity: candidate.publicationCandidateIdentity
    });
    if (auth !== "ok") return auth;
    return deepFreeze({
      status: "published",
      reason: "publication_reused",
      reused: true,
      recoveryRequired: false,
      commitRecord: preflight.publication.commitRecord
    });
  }

  let paths;
  try {
    paths = await ensureBoundedRoots(input.runRoot, operations);
  } catch {
    return notPublished("publication_preflight_failed");
  }
  try {
  const candidatePaths = proofPublicationPaths(input.runRoot, candidate.publicationCandidateIdentity);
  if (candidatePaths.pending === undefined || candidatePaths.committed === undefined) {
    return notPublished("publication_path_invalid");
  }
  const pendingPath = candidatePaths.pending;
  const committedPath = candidatePaths.committed;
  // Exact retained mutation may be recovered once: resync and continue exclusively.
  let mutationReusable = false;
  if (await directoryPresence(paths.mutation, operations) !== "missing") {
    const inspection = await inspectProofPublicationAtOpenedRoot({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      operations
    });
    if (inspection.status === "valid"
        && inspection.publication.candidate.publicationCandidateIdentity
          === candidate.publicationCandidateIdentity) {
      const auth = await authorizePublication({
        confirmBeforeCommit: input.confirmBeforeCommit,
        publicationInputIdentity: candidate.publicationInputIdentity,
        publicationCandidateIdentity: candidate.publicationCandidateIdentity
      });
      if (auth !== "ok") return auth;
      return deepFreeze({
        status: "published",
        reason: "publication_reused",
        reused: true,
        recoveryRequired: false,
        commitRecord: inspection.publication.commitRecord
      });
    }
    const mutationInspection = await inspectPending({
      runRoot: input.runRoot,
      directory: paths.mutation,
      artifacts,
      operations
    });
    if (mutationInspection === "valid") {
      mutationReusable = true;
    } else {
      return unknown("publication_mutation_in_progress");
    }
  }
  const committedInspection = await inspectRequestedCommittedPublication({
    runRoot: input.runRoot,
    record,
    operations
  });
  if (committedInspection === "invalid") return notPublished("committed_publication_conflict");
  for (const publicationDirectoryRoot of [paths.pendingRoot, paths.committedRoot]) {
    const orphan = await inspectPublicationInputOrphans({
      runRoot: input.runRoot,
      publicationDirectoryRoot,
      publicationInputIdentity: candidate.publicationInputIdentity,
      requestedCandidateIdentity: candidate.publicationCandidateIdentity,
      operations
    });
    if (orphan === "conflict") return notPublished("publication_input_conflict");
    if (orphan === "unresolved") return unknown("publication_orphan_unresolved");
  }
  const reusedCommitted = committedInspection === "valid";

  let pendingInspection = await inspectPending({
    runRoot: input.runRoot,
    directory: pendingPath,
    artifacts,
    operations
  });
  if (pendingInspection === "invalid") return notPublished("pending_publication_conflict");

  if (mutationReusable) {
    // Resync retained mutation content, then continue exclusive committed promotion.
    try {
      for (const artifact of artifacts) {
        const path = resolveContainedRecordPath(paths.mutation, artifact.path);
        await operations.syncFile(path);
      }
      await operations.syncDirectory(paths.mutation);
      await operations.syncDirectory(paths.pendingRoot);
    } catch {
      return unknown("mutation_resync_unconfirmed");
    }
    if (committedInspection === "missing") {
      try {
        await operations.promoteDirectoryNoReplace(paths.mutation, committedPath);
        await operations.syncDirectory(paths.pendingRoot);
        await operations.syncDirectory(paths.committedRoot);
        await operations.syncDirectory(paths.root);
      } catch {
        const afterMove = await inspectRequestedCommittedPublication({
          runRoot: input.runRoot,
          record,
          operations
        });
        if (afterMove !== "valid") {
          return classifyCurrent({
            runRoot: input.runRoot,
            runId: input.runInputs.runId,
            candidateIdentity: candidate.publicationCandidateIdentity,
            operations,
            successReason: "publication_reused",
            reused: true
          });
        }
      }
    }
  } else if (committedInspection === "missing") {
    if (!await hasPublicationDirectoryCapacity(paths.committedRoot, operations)) {
      return classifyCurrent({
        runRoot: input.runRoot,
        runId: input.runInputs.runId,
        candidateIdentity: candidate.publicationCandidateIdentity,
        operations,
        successReason: "publication_reused",
        reused: true,
        absentReason: "publication_limit_exceeded"
      });
    }
    if (pendingInspection === "missing") {
      if (!await hasPublicationDirectoryCapacity(paths.committedRoot, operations)
          || !await hasPublicationDirectoryCapacity(paths.pendingRoot, operations)) {
        return classifyCurrent({
          runRoot: input.runRoot,
          runId: input.runInputs.runId,
          candidateIdentity: candidate.publicationCandidateIdentity,
          operations,
          successReason: "publication_reused",
          reused: true,
          absentReason: "publication_limit_exceeded"
        });
      }
      try {
        await operations.makeDirectory(pendingPath, false);
        await assertOrdinaryDirectoryPathContained(input.runRoot, pendingPath);
        for (const artifact of artifacts) {
          const path = resolveContainedRecordPath(pendingPath, artifact.path);
          await assertPhysicalPathContained(input.runRoot, path);
          await operations.writeExclusiveSynced(
            pendingPath,
            artifact.path,
            Buffer.from(artifact.bytes, "utf8")
          );
          await assertPhysicalPathContained(input.runRoot, path);
          const stat = await operations.stat(path);
          if (!isRegularFileEntry(stat) || stat.byteSize !== artifact.byteSize) {
            throw new Error("artifact file identity is invalid");
          }
          const readBack = await operations.read(
            path,
            PROOF_PUBLICATION_LIMITS.maximumArtifactBytes
          );
          if (!readBack.equals(Buffer.from(artifact.bytes, "utf8"))) {
            throw new Error("artifact read-back mismatch");
          }
          validateArtifactReadBack(artifact.path, readBack);
        }
        await operations.syncDirectory(pendingPath);
        pendingInspection = await inspectPending({
          runRoot: input.runRoot,
          directory: pendingPath,
          artifacts,
          operations
        });
        if (pendingInspection !== "valid") throw new Error("pending inspection failed");
      } catch {
        return classifyCurrent({
          runRoot: input.runRoot,
          runId: input.runInputs.runId,
          candidateIdentity: candidate.publicationCandidateIdentity,
          operations,
          successReason: "publication_reused",
          reused: true
        });
      }
    }
    try {
      await operations.promoteDirectoryNoReplace(pendingPath, paths.mutation);
      await operations.syncDirectory(paths.pendingRoot);
    } catch {
      const inspection = await inspectProofPublicationAtOpenedRoot({
        runRoot: input.runRoot,
        runId: input.runInputs.runId,
        operations
      });
      if (inspection.status === "valid"
          && inspection.publication.candidate.publicationCandidateIdentity
            === candidate.publicationCandidateIdentity) {
        return deepFreeze({
          status: "published",
          reason: "publication_reused",
          reused: true,
          recoveryRequired: false,
          commitRecord: inspection.publication.commitRecord
        });
      }
      if (await directoryPresence(paths.mutation, operations) === "directory") {
        return unknown("publication_mutation_in_progress");
      }
      return notPublished("publication_mutation_not_acquired");
    }
    if (!await hasPublicationDirectoryCapacity(paths.committedRoot, operations)) {
      return unknown("publication_capacity_unresolved");
    }
    try {
      await operations.promoteDirectoryNoReplace(paths.mutation, committedPath);
    } catch {
      const afterMove = await inspectRequestedCommittedPublication({
        runRoot: input.runRoot,
        record,
        operations
      });
      if (afterMove !== "valid") {
        return classifyCurrent({
          runRoot: input.runRoot,
          runId: input.runInputs.runId,
          candidateIdentity: candidate.publicationCandidateIdentity,
          operations,
          successReason: "publication_reused",
          reused: true
        });
      }
    }
    try {
      await operations.syncDirectory(paths.pendingRoot);
      await operations.syncDirectory(paths.committedRoot);
      await operations.syncDirectory(paths.root);
    } catch {
      return classifyCurrent({
        runRoot: input.runRoot,
        runId: input.runInputs.runId,
        candidateIdentity: candidate.publicationCandidateIdentity,
        operations,
        successReason: "publication_reused",
        reused: true
      });
    }
  }

  if (await inspectRequestedCommittedPublication({ runRoot: input.runRoot, record, operations }) !== "valid") {
    return notPublished("committed_publication_invalid");
  }

  // Reused or freshly promoted committed content must receive durability confirmation
  // on this invocation before the commit point is created.
  try {
    for (const leaf of ["verdict.json", "ledger.json", "final-proof-summary.json"] as const) {
      const artifactPath = resolveContainedRecordPath(committedPath, leaf);
      await operations.syncFile(artifactPath);
    }
    await operations.syncDirectory(committedPath);
    await operations.syncDirectory(paths.committedRoot);
  } catch {
    return unknown("committed_resync_unconfirmed");
  }

  const auth = await authorizePublication({
    confirmBeforeCommit: input.confirmBeforeCommit,
    publicationInputIdentity: candidate.publicationInputIdentity,
    publicationCandidateIdentity: candidate.publicationCandidateIdentity
  });
  if (auth !== "ok") return auth;

  // Durability residual must exist before current commit-file mutation begins.
  const uncertainty: CommitDurabilityUncertaintyRecord = {
    type: "normproof.proof_publication_commit_uncertainty",
    runId: input.runInputs.runId,
    publicationInputIdentity: candidate.publicationInputIdentity,
    publicationCandidateIdentity: candidate.publicationCandidateIdentity,
    commitRecordIdentity: record.commitRecordIdentity,
    proofEvidence: false,
    proofTruth: false
  };
  if (await writeCommitUncertaintyResidual({
    runRoot: input.runRoot,
    operations,
    record: uncertainty
  }) !== "ok") {
    return unknown("commit_uncertainty_residual_unconfirmed");
  }

  if (consumeProofPublicationInternalFault(
    input.runInputs.runId,
    "before_current_creation"
  )) {
    return unknown("commit_create_interrupted");
  }

  const recordBytes = Buffer.from(recordEncoding.bytes, "utf8");
  let commitFile: Awaited<ReturnType<ProofPublicationRootOperations["createExclusiveFile"]>> | undefined;
  try {
    await assertPhysicalPathContained(input.runRoot, paths.current);
    // Stage 1: exclusive creation only.
    commitFile = await operations.createExclusiveFile(
      input.runRoot,
      "current-proof-publication.json"
    );
  } catch {
    // Creation never began a durable current file: clear residual when absence is proven.
    const afterCreate = await classifyCurrent({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      candidateIdentity: candidate.publicationCandidateIdentity,
      operations,
      successReason: "publication_committed",
      reused: reusedCommitted
    });
    if (afterCreate.status === "not_published") return afterCreate;
    // Ambiguous or present current after failed create → keep residual, unknown/published.
    return afterCreate.status === "published" ? afterCreate : unknown("commit_create_unconfirmed");
  }
  try {
    await commitFile.writeExact(recordBytes);
  } catch {
    await commitFile.close().catch(() => undefined);
    return unknown("commit_write_unconfirmed");
  }
  try {
    await commitFile.sync();
  } catch {
    await commitFile.close().catch(() => undefined);
    return unknown("commit_file_sync_unconfirmed");
  }
  try {
    const readBack = await commitFile.readBack(PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes);
    if (!readBack.equals(recordBytes)) {
      await commitFile.close().catch(() => undefined);
      return unknown("commit_readback_mismatch");
    }
  } catch {
    await commitFile.close().catch(() => undefined);
    return unknown("commit_readback_unconfirmed");
  }
  try {
    await commitFile.close();
    commitFile = undefined;
  } catch {
    return unknown("commit_close_unconfirmed");
  }
  try {
    await operations.syncDirectory(input.runRoot);
  } catch {
    return unknown("commit_parent_sync_unconfirmed");
  }
  const published = await classifyCurrent({
    runRoot: input.runRoot,
    runId: input.runInputs.runId,
    candidateIdentity: candidate.publicationCandidateIdentity,
    operations,
    successReason: reusedCommitted ? "publication_reused" : "publication_committed",
    reused: reusedCommitted
  });
  if (published.status !== "published") {
    return published;
  }
  const settlement: CommitDurabilitySettlementRecord = {
    type: "normproof.proof_publication_commit_durability_settlement",
    runId: input.runInputs.runId,
    publicationInputIdentity: candidate.publicationInputIdentity,
    publicationCandidateIdentity: candidate.publicationCandidateIdentity,
    commitRecordIdentity: record.commitRecordIdentity,
    proofEvidence: false,
    proofTruth: false
  };
  if (await writeCommitDurabilitySettlement({
    runRoot: input.runRoot,
    operations,
    record: settlement
  }) !== "ok") {
    return unknown("durability_settlement_unconfirmed");
  }
  if (reusedCommitted) {
    // Retained exact reuse may coexist with unrelated capacity residuals. The
    // current record is still re-inspected after settlement before cleanup.
    const settledPublication = await inspectProofPublicationAtOpenedRoot({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      operations
    });
    if (settledPublication.status !== "valid"
        || settledPublication.publication.commitRecord.commitRecordIdentity
          !== record.commitRecordIdentity) {
      return unknown("durability_settlement_lifecycle_unconfirmed");
    }
    const settledLifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      operations
    });
    if (settledLifecycle.status === "valid"
        && settledLifecycle.durability?.classification === "settled_current"
        && settledLifecycle.durability.uncertainty !== undefined) {
      await clearCommitUncertaintyResidual({
        runRoot: input.runRoot,
        operations,
        expected: settledLifecycle.durability.uncertainty
      });
    }
    return published;
  }
  const settledLifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runInputs.runId,
    operations
  });
  if (settledLifecycle.status !== "valid"
      || settledLifecycle.durability?.classification !== "settled_current"
      || settledLifecycle.publication.commitRecord.commitRecordIdentity
        !== record.commitRecordIdentity) {
    return unknown("durability_settlement_lifecycle_unconfirmed");
  }
  // Cleanup is best-effort after settlement and final inspection. If it is
  // uncertain, the settled current remains authoritative with both records.
  if (settledLifecycle.durability?.uncertainty !== undefined) {
    await clearCommitUncertaintyResidual({
      runRoot: input.runRoot,
      operations,
      expected: settledLifecycle.durability.uncertainty
    });
  }
  return published;
  } catch {
    return classifyCurrent({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      candidateIdentity: candidate.publicationCandidateIdentity,
      operations,
      successReason: "publication_reused",
      reused: true
    });
  }
}

type DurabilityExpectedIdentity = Readonly<{
  publicationCandidateIdentity: string;
  publicationInputIdentity: string;
  commitRecordIdentity?: string;
  verdictSha256?: string;
  ledgerSha256?: string;
  finalProofSummarySha256?: string;
  canonicalInputFingerprint?: string;
}>;

function expectedMatchesPublication(
  publication: CurrentProofPublication,
  expected: DurabilityExpectedIdentity | undefined
): string | null {
  if (expected === undefined) return null;
  if (expected.publicationCandidateIdentity
      !== publication.candidate.publicationCandidateIdentity
      || expected.publicationInputIdentity
        !== publication.candidate.publicationInputIdentity) {
    return "reconstructed_identity_mismatch";
  }
  if (expected.commitRecordIdentity !== undefined
      && expected.commitRecordIdentity !== publication.commitRecord.commitRecordIdentity) {
    return "reconstructed_commit_mismatch";
  }
  if (expected.verdictSha256 !== undefined
      && expected.verdictSha256 !== publication.commitRecord.artifacts.verdict.sha256) {
    return "reconstructed_artifact_mismatch";
  }
  if (expected.ledgerSha256 !== undefined
      && expected.ledgerSha256 !== publication.commitRecord.artifacts.ledger.sha256) {
    return "reconstructed_artifact_mismatch";
  }
  if (expected.finalProofSummarySha256 !== undefined
      && expected.finalProofSummarySha256
        !== publication.commitRecord.artifacts.finalProofSummary.sha256) {
    return "reconstructed_artifact_mismatch";
  }
  return null;
}

function sameCanonicalCandidate(
  left: CurrentProofPublication["candidate"],
  right: CurrentProofPublication["candidate"]
): boolean {
  return left.publicationInputIdentity === right.publicationInputIdentity
    && left.publicationCandidateIdentity === right.publicationCandidateIdentity
    && canonicalJsonArtifact(left).bytes === canonicalJsonArtifact(right).bytes;
}

async function syncRetainedPublication(input: {
  runRoot: string;
  publication: CurrentProofPublication;
  operations: ProofPublicationRootOperations;
}): Promise<"ok" | "failed"> {
  const paths = proofPublicationPaths(
    input.runRoot,
    input.publication.candidate.publicationCandidateIdentity
  );
  if (paths.committed === undefined) return "failed";
  try {
    for (const leaf of ["verdict.json", "ledger.json", "final-proof-summary.json"] as const) {
      await input.operations.syncFile(resolveContainedRecordPath(paths.committed, leaf));
    }
    await input.operations.syncDirectory(paths.committed);
    await input.operations.syncDirectory(paths.committedRoot);
    await input.operations.syncDirectory(paths.root);
    return "ok";
  } catch {
    return "failed";
  }
}

async function writeCurrentRecord(input: {
  runRoot: string;
  recordBytes: Buffer;
  operations: ProofPublicationRootOperations;
}): Promise<"created" | "already_present" | "failed"> {
  let file: Awaited<ReturnType<ProofPublicationRootOperations["createExclusiveFile"]>> | undefined;
  try {
    file = await input.operations.createExclusiveFile(
      input.runRoot,
      "current-proof-publication.json"
    );
  } catch (error) {
    if (isMissingPath(error)) return "failed";
    return "already_present";
  }
  try {
    await file.writeExact(input.recordBytes);
    await file.sync();
    const readBack = await file.readBack(PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes);
    if (!readBack.equals(input.recordBytes)) return "failed";
    await file.close();
    file = undefined;
    await input.operations.syncDirectory(input.runRoot);
    return "created";
  } catch {
    await file?.close().catch(() => undefined);
    return "failed";
  }
}

async function recoverCommitDurabilityAtOpenedRoot(input: {
  runRoot: string;
  runId: string;
  operations: ProofPublicationRootOperations;
  expected?: DurabilityExpectedIdentity;
  authorizeBeforeCurrentCreation?: PreCreateCommitAuthorization;
}): Promise<
  | { status: "confirmed"; publication: CurrentProofPublication }
  | { status: "unconfirmed"; reason: string }
> {
  const lifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runId,
    operations: input.operations
  });
  if (lifecycle.status === "invalid") {
    return { status: "unconfirmed", reason: lifecycle.reason };
  }
  const durability = "durability" in lifecycle ? lifecycle.durability : undefined;
  if (durability?.classification === "invalid_durability"
      || durability?.classification === "conflicting_durability") {
    return { status: "unconfirmed", reason: "commit_durability_record_unresolved" };
  }
  const durabilityPaths = proofPublicationPaths(input.runRoot);
  for (const record of [durability?.uncertainty, durability?.settlement] as const) {
    if (record === undefined) continue;
    const convergence = await convergeExistingDurabilityRecord({
      runRoot: input.runRoot,
      operations: input.operations,
      path: record.type === "normproof.proof_publication_commit_uncertainty"
        ? durabilityPaths.durabilityUncertainty
        : durabilityPaths.durabilitySettlement,
      expectedType: record.type,
      expected: record
    });
    if (convergence !== "ok") {
      return {
        status: "unconfirmed",
        reason: convergence === "missing"
          ? "commit_durability_record_changed"
          : "commit_durability_record_unresolved"
      };
    }
  }
  let publication: CurrentProofPublication | null = null;
  let currentMissingRecovery = false;
  let retainedCommittedDirectoryPath: string | undefined;
  let retainedCommittedDirectoryBefore:
    Awaited<ReturnType<ProofPublicationRootOperations["stat"]>> | undefined;
  if (lifecycle.status === "valid") {
    publication = lifecycle.publication;
  } else if (durability?.classification === "uncertainty_matching_current") {
    const inspected = await inspectProofPublicationAtOpenedRoot({
      runRoot: input.runRoot,
      runId: input.runId,
      operations: input.operations
    });
    if (inspected.status !== "valid") {
      return { status: "unconfirmed", reason: "current_not_valid" };
    }
    publication = inspected.publication;
  } else if ((durability?.classification === "uncertainty_without_current"
      || durability?.classification === "settlement_without_current")
      && (durability.uncertainty !== undefined || durability.settlement !== undefined)) {
    currentMissingRecovery = true;
    const retainedRecord = durability.uncertainty ?? durability.settlement!;
    const retainedPaths = proofPublicationPaths(
      input.runRoot,
      retainedRecord.publicationCandidateIdentity
    );
    if (retainedPaths.committed === undefined) {
      return { status: "unconfirmed", reason: "uncertainty_candidate_invalid" };
    }
    const candidate = await inspectRetainedCommittedCandidate({
      runRoot: input.runRoot,
      candidateIdentity: retainedRecord.publicationCandidateIdentity,
      publicationInputIdentity: retainedRecord.publicationInputIdentity,
      operations: input.operations
    });
    if (candidate === "missing") {
      return { status: "unconfirmed", reason: "uncertainty_candidate_missing" };
    }
    if (candidate === "invalid") {
      return { status: "unconfirmed", reason: "uncertainty_candidate_invalid" };
    }
    try {
      await assertOrdinaryDirectoryPathContained(input.runRoot, retainedPaths.committed);
      const directoryStat = await input.operations.stat(retainedPaths.committed);
      if (!isOrdinaryDirectoryEntry(directoryStat)) {
        return { status: "unconfirmed", reason: "uncertainty_candidate_invalid" };
      }
      retainedCommittedDirectoryPath = retainedPaths.committed;
      retainedCommittedDirectoryBefore = directoryStat;
    } catch {
      return { status: "unconfirmed", reason: "uncertainty_candidate_invalid" };
    }
    const record = buildProofPublicationCommitRecord(input.runId, candidate);
    if (record.commitRecordIdentity !== retainedRecord.commitRecordIdentity) {
      return { status: "unconfirmed", reason: "uncertainty_commit_mismatch" };
    }
    const recordBytes = Buffer.from(canonicalJsonArtifact(record).bytes, "utf8");
    const reconstructedPublication: CurrentProofPublication = {
      commitRecord: record,
      commitRecordBytes: recordBytes.toString("utf8"),
      candidate
    };
    const expectedMismatch = expectedMatchesPublication(
      reconstructedPublication,
      input.expected
    );
    if (expectedMismatch !== null) {
      return { status: "unconfirmed", reason: expectedMismatch };
    }
    publication = reconstructedPublication;
  }
  if (publication === null) {
    return { status: "unconfirmed", reason: "durability_recovery_not_applicable" };
  }
  const expectedMismatch = expectedMatchesPublication(publication, input.expected);
  if (expectedMismatch !== null) return { status: "unconfirmed", reason: expectedMismatch };
  if (durability?.uncertainty !== undefined
      && (durability.uncertainty.publicationCandidateIdentity
        !== publication.candidate.publicationCandidateIdentity
        || durability.uncertainty.publicationInputIdentity
          !== publication.candidate.publicationInputIdentity
        || durability.uncertainty.commitRecordIdentity
          !== publication.commitRecord.commitRecordIdentity)) {
    return { status: "unconfirmed", reason: "uncertainty_identity_mismatch" };
  }
  if (await syncRetainedPublication({
    runRoot: input.runRoot,
    publication,
    operations: input.operations
  }) !== "ok") {
    return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
  }
  if (currentMissingRecovery) {
    const retainedRecord = durability?.uncertainty ?? durability?.settlement;
    if (retainedRecord === undefined) {
      return { status: "unconfirmed", reason: "durability_recovery_not_applicable" };
    }
    const resyncedCandidate = await inspectRetainedCommittedCandidate({
      runRoot: input.runRoot,
      candidateIdentity: retainedRecord.publicationCandidateIdentity,
      publicationInputIdentity: retainedRecord.publicationInputIdentity,
      operations: input.operations
    });
    if (resyncedCandidate === "missing" || resyncedCandidate === "invalid") {
      return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
    }
    if (retainedCommittedDirectoryPath === undefined
        || retainedCommittedDirectoryBefore === undefined) {
      return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
    }
    let retainedCommittedDirectoryAfter:
      Awaited<ReturnType<ProofPublicationRootOperations["stat"]>>;
    try {
      await assertOrdinaryDirectoryPathContained(
        input.runRoot,
        retainedCommittedDirectoryPath
      );
      retainedCommittedDirectoryAfter = await input.operations.stat(
        retainedCommittedDirectoryPath
      );
    } catch {
      return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
    }
    if (!isOrdinaryDirectoryEntry(retainedCommittedDirectoryAfter)
        || !sameFileIdentity(
          retainedCommittedDirectoryBefore,
          retainedCommittedDirectoryAfter
        )) {
      return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
    }
    const resyncedRecord = buildProofPublicationCommitRecord(
      input.runId,
      resyncedCandidate
    );
    const resyncedBytes = Buffer.from(
      canonicalJsonArtifact(resyncedRecord).bytes,
      "utf8"
    );
    if (!sameCanonicalCandidate(publication.candidate, resyncedCandidate)
        || resyncedRecord.commitRecordIdentity !== publication.commitRecord.commitRecordIdentity
        || !resyncedBytes.equals(Buffer.from(publication.commitRecordBytes, "utf8"))
        || await inspectRequestedCommittedPublication({
          runRoot: input.runRoot,
          record: resyncedRecord,
          operations: input.operations
        }) !== "valid") {
      return { status: "unconfirmed", reason: "committed_resync_unconfirmed" };
    }
    publication = {
      commitRecord: resyncedRecord,
      commitRecordBytes: resyncedBytes.toString("utf8"),
      candidate: resyncedCandidate
    };
    const resyncedExpectedMismatch = expectedMatchesPublication(
      publication,
      input.expected
    );
    if (resyncedExpectedMismatch !== null) {
      return { status: "unconfirmed", reason: resyncedExpectedMismatch };
    }
    if (input.authorizeBeforeCurrentCreation === undefined
        || input.expected?.canonicalInputFingerprint === undefined) {
      return { status: "unconfirmed", reason: "pre_create_authorization_required" };
    }
    let authorization: "authorized" | "stale" | "blocked";
    try {
      authorization = await input.authorizeBeforeCurrentCreation({
        runId: input.runId,
        publicationInputIdentity: publication.commitRecord.publicationInputIdentity,
        publicationCandidateIdentity: publication.commitRecord.publicationCandidateIdentity,
        commitRecordIdentity: publication.commitRecord.commitRecordIdentity,
        canonicalInputFingerprint: input.expected.canonicalInputFingerprint
      });
    } catch {
      return { status: "unconfirmed", reason: "pre_create_authorization_failed" };
    }
    if (authorization !== "authorized") {
      return {
        status: "unconfirmed",
        reason: authorization === "blocked"
          ? "pre_create_authorization_blocked"
          : "pre_create_authorization_stale"
      };
    }
    const created = await writeCurrentRecord({
      runRoot: input.runRoot,
      recordBytes: resyncedBytes,
      operations: input.operations
    });
    if (created === "failed") return { status: "unconfirmed", reason: "current_creation_unconfirmed" };
    const inspected = await inspectProofPublicationAtOpenedRoot({
      runRoot: input.runRoot,
      runId: input.runId,
      operations: input.operations
    });
    if (inspected.status !== "valid") {
      return { status: "unconfirmed", reason: "current_creation_unconfirmed" };
    }
    publication = inspected.publication;
  }
  const paths = proofPublicationPaths(
    input.runRoot,
    publication.candidate.publicationCandidateIdentity
  );
  try {
    await input.operations.syncFile(paths.current);
    await input.operations.syncDirectory(input.runRoot);
    const readBack = await input.operations.read(
      paths.current,
      PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes
    );
    if (!readBack.equals(Buffer.from(publication.commitRecordBytes, "utf8"))) {
      return { status: "unconfirmed", reason: "commit_readback_mismatch" };
    }
  } catch {
    return { status: "unconfirmed", reason: "commit_readback_unconfirmed" };
  }
  if (await inspectRequestedCommittedPublication({
    runRoot: input.runRoot,
    record: publication.commitRecord,
    operations: input.operations
  }) !== "valid") {
    return { status: "unconfirmed", reason: "committed_candidate_audit_failed" };
  }
  const settlement: CommitDurabilitySettlementRecord = {
    type: "normproof.proof_publication_commit_durability_settlement",
    runId: input.runId,
    publicationInputIdentity: publication.commitRecord.publicationInputIdentity,
    publicationCandidateIdentity: publication.commitRecord.publicationCandidateIdentity,
    commitRecordIdentity: publication.commitRecord.commitRecordIdentity,
    proofEvidence: false,
    proofTruth: false
  };
  if (await writeCommitDurabilitySettlement({
    runRoot: input.runRoot,
    operations: input.operations,
    record: settlement
  }) !== "ok") {
    return { status: "unconfirmed", reason: "durability_settlement_unconfirmed" };
  }
  const finalLifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runId,
    operations: input.operations
  });
  if (finalLifecycle.status !== "valid"
      || finalLifecycle.durability?.classification !== "settled_current"
      || finalLifecycle.publication.commitRecord.commitRecordIdentity
        !== publication.commitRecord.commitRecordIdentity) {
    return { status: "unconfirmed", reason: "durability_settlement_lifecycle_unconfirmed" };
  }
  // Cleanup is intentionally non-authoritative and never retried. A failure
  // preserves both exact records while the settled current remains valid.
  if (finalLifecycle.durability?.uncertainty !== undefined) {
    await clearCommitUncertaintyResidual({
      runRoot: input.runRoot,
      operations: input.operations,
      expected: finalLifecycle.durability.uncertainty
    });
  }
  return { status: "confirmed", publication: finalLifecycle.publication };
}

/**
 * Dedicated restart recovery for commit durability uncertainty. This path
 * resynchronizes retained content and may create current, but never creates a
 * second candidate or enters ordinary publication reuse.
 */
export async function recoverCommitDurabilityWithMutationDisposition(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperations;
  expected?: DurabilityExpectedIdentity;
  authorizeBeforeCurrentCreation?: PreCreateCommitAuthorization;
}): Promise<DurabilityConfirmationWithMutationDisposition> {
  const mutationState: DurableMutationState = { durableMutationPerformed: false };
  const operations = decorateProofPublicationOperations(
    input.operations ?? proofPublicationOperations,
    (rootOperations) => observeDurableMutationOperations(
      observedRootOperations(input.runId, rootOperations),
      mutationState
    )
  );
  try {
    const result = await withOpenedProofPublicationRoot({
      runRoot: input.runRoot,
      operations,
      execute: async (root) => recoverCommitDurabilityAtOpenedRoot({
        ...input,
        runRoot: input.runRoot,
        operations: root.operations
      })
    });
    return withMutationDisposition(result, mutationState);
  } catch (error) {
    if (error instanceof ProofPublicationRootChangedError) {
      return withMutationDisposition(
        { status: "unconfirmed", reason: "run_root_identity_changed" },
        mutationState
      );
    }
    if (error instanceof ProofPublicationRootOpenError) {
      return withMutationDisposition(
        { status: "unconfirmed", reason: "run_root_invalid" },
        mutationState
      );
    }
    return withMutationDisposition(
      { status: "unconfirmed", reason: "durability_recovery_unresolved" },
      mutationState
    );
  }
}

export async function recoverCommitDurability(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperations;
  expected?: DurabilityExpectedIdentity;
  authorizeBeforeCurrentCreation?: PreCreateCommitAuthorization;
}): Promise<DurabilityConfirmationResult> {
  const result = await recoverCommitDurabilityWithMutationDisposition(input);
  return result.status === "confirmed"
    ? { status: "confirmed", publication: result.publication }
    : { status: "unconfirmed", reason: result.reason };
}

/**
 * Confirm durability of an already-current publication without rewriting the commit record.
 * Stages: optional expected-identity match (from recapture/reconstruct), sync all committed
 * artifacts and directories, sync current and run root, commit-record read-back, independent
 * candidate re-audit from retained committed content, final lifecycle inspection with residual scan.
 */
async function confirmDurableCurrentPublicationAtOpenedRoot(input: {
  runRoot: string;
  runId: string;
  operations: ProofPublicationRootOperations;
  /** When provided (from recapture + independent construct), must match current exactly. */
  expected?: Readonly<{
    publicationCandidateIdentity: string;
    publicationInputIdentity: string;
    commitRecordIdentity?: string;
    verdictSha256?: string;
    ledgerSha256?: string;
    finalProofSummarySha256?: string;
  }>;
}): Promise<
  | { status: "confirmed"; publication: CurrentProofPublication }
  | { status: "unconfirmed"; reason: string }
> {
  const operations = input.operations;
  const lifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runId,
    operations
  });
  if (lifecycle.status === "unresolved"
      && lifecycle.durability?.classification === "uncertainty_matching_current") {
    return recoverCommitDurabilityAtOpenedRoot({
      ...input,
      operations
    });
  }
  if (lifecycle.status === "unresolved"
      && lifecycle.durability !== undefined) {
    return { status: "unconfirmed", reason: "commit_durability_record_unresolved" };
  }
  const inspection = await inspectProofPublicationAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runId,
    operations
  });
  if (inspection.status !== "valid") {
    return { status: "unconfirmed", reason: "current_not_valid" };
  }
  const publication = inspection.publication;
  const expectedMismatch = expectedMatchesPublication(publication, input.expected);
  if (expectedMismatch !== null) {
    return { status: "unconfirmed", reason: expectedMismatch };
  }
  const paths = proofPublicationPaths(
    input.runRoot,
    publication.candidate.publicationCandidateIdentity
  );
  if (paths.committed === undefined) {
    return { status: "unconfirmed", reason: "committed_path_invalid" };
  }
  try {
    for (const leaf of ["verdict.json", "ledger.json", "final-proof-summary.json"] as const) {
      const artifactPath = resolveContainedRecordPath(paths.committed, leaf);
      await operations.syncFile(artifactPath);
    }
    await operations.syncDirectory(paths.committed);
    await operations.syncDirectory(paths.committedRoot);
    await operations.syncDirectory(paths.root);
    await operations.syncFile(paths.current);
    await operations.syncDirectory(input.runRoot);
  } catch {
    return { status: "unconfirmed", reason: "durability_sync_unconfirmed" };
  }
  try {
    const readBack = await operations.read(
      paths.current,
      PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes
    );
    if (!readBack.equals(Buffer.from(publication.commitRecordBytes, "utf8"))) {
      return { status: "unconfirmed", reason: "commit_readback_mismatch" };
    }
  } catch {
    return { status: "unconfirmed", reason: "commit_readback_unconfirmed" };
  }

  // Independent re-audit of retained committed candidate (no rewrite).
  const reaudit = await inspectRequestedCommittedPublication({
    runRoot: input.runRoot,
    record: publication.commitRecord,
    operations
  });
  if (reaudit !== "valid") {
    return { status: "unconfirmed", reason: "committed_candidate_audit_failed" };
  }

  const settlement: CommitDurabilitySettlementRecord = {
    type: "normproof.proof_publication_commit_durability_settlement",
    runId: input.runId,
    publicationInputIdentity: publication.commitRecord.publicationInputIdentity,
    publicationCandidateIdentity: publication.commitRecord.publicationCandidateIdentity,
    commitRecordIdentity: publication.commitRecord.commitRecordIdentity,
    proofEvidence: false,
    proofTruth: false
  };
  if (await writeCommitDurabilitySettlement({
    runRoot: input.runRoot,
    operations,
    record: settlement
  }) !== "ok") {
    return { status: "unconfirmed", reason: "durability_settlement_unconfirmed" };
  }

  const finalLifecycle = await inspectPublicationLifecycleStateAtOpenedRoot({
    runRoot: input.runRoot,
    runId: input.runId,
    operations
  });
  if (finalLifecycle.status !== "valid"
      || finalLifecycle.durability?.classification !== "settled_current") {
    return { status: "unconfirmed", reason: "lifecycle_not_valid_after_confirm" };
  }
  if (finalLifecycle.publication.commitRecord.commitRecordIdentity
      !== publication.commitRecord.commitRecordIdentity) {
    return { status: "unconfirmed", reason: "publication_identity_changed" };
  }
  if (finalLifecycle.durability?.uncertainty !== undefined) {
    await clearCommitUncertaintyResidual({
      runRoot: input.runRoot,
      operations,
      expected: finalLifecycle.durability.uncertainty
    });
  }
  return {
    status: "confirmed",
    publication: finalLifecycle.publication
  };
}

export async function confirmDurableCurrentPublicationWithMutationDisposition(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperations;
  /** When provided (from recapture + independent construct), must match current exactly. */
  expected?: Readonly<{
    publicationCandidateIdentity: string;
    publicationInputIdentity: string;
    commitRecordIdentity?: string;
    verdictSha256?: string;
    ledgerSha256?: string;
    finalProofSummarySha256?: string;
  }>;
}): Promise<DurabilityConfirmationWithMutationDisposition> {
  const mutationState: DurableMutationState = { durableMutationPerformed: false };
  const operations = decorateProofPublicationOperations(
    input.operations ?? proofPublicationOperations,
    (rootOperations) => observeDurableMutationOperations(
      observedRootOperations(input.runId, rootOperations),
      mutationState
    )
  );
  try {
    const result = await withOpenedProofPublicationRoot({
      runRoot: input.runRoot,
      operations,
      execute: async (root) => confirmDurableCurrentPublicationAtOpenedRoot({
        ...input,
        runRoot: input.runRoot,
        operations: root.operations
      })
    });
    return withMutationDisposition(result, mutationState);
  } catch (error) {
    if (error instanceof ProofPublicationRootChangedError) {
      return withMutationDisposition(
        { status: "unconfirmed", reason: "run_root_identity_changed" },
        mutationState
      );
    }
    return withMutationDisposition(
      { status: "unconfirmed", reason: "current_not_valid" },
      mutationState
    );
  }
}

export async function confirmDurableCurrentPublication(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperations;
  /** When provided (from recapture + independent construct), must match current exactly. */
  expected?: Readonly<{
    publicationCandidateIdentity: string;
    publicationInputIdentity: string;
    commitRecordIdentity?: string;
    verdictSha256?: string;
    ledgerSha256?: string;
    finalProofSummarySha256?: string;
  }>;
}): Promise<DurabilityConfirmationResult> {
  const result = await confirmDurableCurrentPublicationWithMutationDisposition(input);
  return result.status === "confirmed"
    ? { status: "confirmed", publication: result.publication }
    : { status: "unconfirmed", reason: result.reason };
}

export async function publishProofPublication(
  input: PublishProofPublicationInput
): Promise<ProofPublicationStoreResult> {
  const operations = decorateProofPublicationOperations(
    input.operations ?? proofPublicationOperations,
    (rootOperations) => observedRootOperations(input.runInputs.runId, rootOperations)
  );
  try {
    return await withOpenedProofPublicationRoot({
      runRoot: input.runRoot,
      operations,
      execute: async (root) => publishProofPublicationAtOpenedRoot({
        ...input,
        runRoot: input.runRoot,
        operations: root.operations
      })
    });
  } catch (error) {
    if (error instanceof ProofPublicationRootChangedError) {
      return unknown("run_root_identity_changed");
    }
    const cause = error instanceof ProofPublicationRootOpenError ? error.original : error;
    if (isPlatformUnsupported(cause)) {
      return notPublished("platform_capability_unsupported");
    }
    if (error instanceof ProofPublicationRootOpenError
        || isMissingPath(cause)
        || isNotDirectoryPath(cause)) {
      return notPublished("publication_preflight_failed");
    }
    return unknown("publication_result_unresolved");
  }
}
