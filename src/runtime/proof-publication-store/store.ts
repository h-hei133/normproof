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
  inspectProofPublication,
  inspectPublicationLifecycleState,
  inspectRequestedCommittedPublication,
  type CurrentProofPublication
} from "./inspection.js";
import {
  isMissingPath,
  isPlatformUnsupported,
  proofPublicationOperations,
  type ProofPublicationOperations
} from "./operations.js";
import { detectProofPublicationPlatformCapability } from "./platform.js";
import { COMMIT_DURABILITY_UNCERTAINTY, proofPublicationPaths } from "./paths.js";

function notPublished(reason: string): ProofPublicationStoreResult {
  return deepFreeze({ status: "not_published", reason, recoveryRequired: false });
}

function unknown(reason: string): ProofPublicationStoreResult {
  return deepFreeze({ status: "unknown", reason, recoveryRequired: true });
}

type CommitUncertaintyRecord = Readonly<{
  type: "normproof.proof_publication_commit_uncertainty";
  runId: string;
  publicationInputIdentity: string;
  publicationCandidateIdentity: string;
  commitRecordIdentity: string;
}>;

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

async function writeCommitUncertaintyResidual(input: {
  runRoot: string;
  operations: ProofPublicationOperations;
  record: CommitUncertaintyRecord;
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
    const bytes = Buffer.from(canonicalJsonArtifact(input.record).bytes, "utf8");
    try {
      await input.operations.removeLeaf(paths.pendingRoot, COMMIT_DURABILITY_UNCERTAINTY);
    } catch {
      /* absent */
    }
    await input.operations.writeExclusiveSynced(
      paths.pendingRoot,
      COMMIT_DURABILITY_UNCERTAINTY,
      bytes
    );
    await input.operations.syncDirectory(paths.pendingRoot);
    await input.operations.syncDirectory(paths.root);
    return "ok";
  } catch {
    return "failed";
  }
}

async function clearCommitUncertaintyResidual(input: {
  runRoot: string;
  operations: ProofPublicationOperations;
}): Promise<"ok" | "uncertain"> {
  const paths = proofPublicationPaths(input.runRoot);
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
    return "uncertain";
  }
}

async function classifyCurrent(input: {
  runRoot: string;
  runId: string;
  candidateIdentity: string;
  operations: ProofPublicationOperations;
  successReason: "publication_committed" | "publication_reused";
  reused: boolean;
  absentReason?: string;
}): Promise<ProofPublicationStoreResult> {
  const inspection = await inspectProofPublication({ ...input, alreadyAnchored: true });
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

async function directoryPresence(path: string, operations: ProofPublicationOperations): Promise<"missing" | "directory" | "invalid"> {
  try {
    const stat = await operations.stat(path);
    return stat.isDirectory() && !stat.isSymbolicLink() ? "directory" : "invalid";
  } catch (error) {
    return isMissingPath(error) ? "missing" : "invalid";
  }
}

function sameFileIdentity(
  before: Awaited<ReturnType<ProofPublicationOperations["stat"]>>,
  after: Awaited<ReturnType<ProofPublicationOperations["stat"]>>
): boolean {
  return before.dev === after.dev
    && before.ino === after.ino
    && before.size === after.size
    && before.mtimeMs === after.mtimeMs
    && before.ctimeMs === after.ctimeMs;
}

async function inspectPending(input: {
  runRoot: string;
  directory: string;
  artifacts: readonly { path: string; bytes: string }[];
  operations: ProofPublicationOperations;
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
      if (!before.isFile() || before.isSymbolicLink()
          || before.size > PROOF_PUBLICATION_LIMITS.maximumArtifactBytes
          || before.size !== expectedByteSize) return "invalid";
      const bytes = await input.operations.read(
        path,
        PROOF_PUBLICATION_LIMITS.maximumArtifactBytes
      );
      const after = await input.operations.stat(path);
      await assertPhysicalPathContained(input.runRoot, path);
      if (!after.isFile() || after.isSymbolicLink() || !sameFileIdentity(before, after)
          || bytes.byteLength !== before.size) return "invalid";
      if (!bytes.equals(Buffer.from(artifact.bytes, "utf8"))) return "invalid";
    }
    return "valid";
  } catch {
    return "invalid";
  }
}

async function ensureBoundedRoots(
  runRoot: string,
  operations: ProofPublicationOperations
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
      if (!isMutationDirectory && !/^[a-f0-9]{64}$/u.test(name)) {
        throw new Error("publication directory name is invalid");
      }
      const entryPath = resolveContainedRecordPath(directory, name);
      await assertOrdinaryDirectoryPathContained(runRoot, entryPath);
      const stat = await operations.stat(entryPath);
      if (!stat.isDirectory() || stat.isSymbolicLink()) {
        throw new Error("publication directory entry is invalid");
      }
    }
  }
  return paths;
}

async function hasPublicationDirectoryCapacity(
  directory: string,
  operations: ProofPublicationOperations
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
  input: PublishProofPublicationInput
): Promise<ProofPublicationStoreResult> {
  const operations = input.operations ?? proofPublicationOperations;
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

  const preflight = await inspectProofPublication({
    runRoot: input.runRoot,
    runId: input.runInputs.runId,
    operations
  , alreadyAnchored: true });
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
    // Clear restart residual after authorized exact reuse.
    if (await clearCommitUncertaintyResidual({
      runRoot: input.runRoot,
      operations
    }) !== "ok") {
      return unknown("commit_uncertainty_clear_unconfirmed");
    }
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
    const inspection = await inspectProofPublication({
      runRoot: input.runRoot,
      runId: input.runInputs.runId,
      operations,
      alreadyAnchored: true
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
      if (await clearCommitUncertaintyResidual({
        runRoot: input.runRoot,
        operations
      }) !== "ok") {
        return unknown("commit_uncertainty_clear_unconfirmed");
      }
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
          if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== artifact.byteSize) {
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
      const inspection = await inspectProofPublication({
        runRoot: input.runRoot,
        runId: input.runInputs.runId,
        operations
      , alreadyAnchored: true });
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
  const uncertainty: CommitUncertaintyRecord = {
    type: "normproof.proof_publication_commit_uncertainty",
    runId: input.runInputs.runId,
    publicationInputIdentity: candidate.publicationInputIdentity,
    publicationCandidateIdentity: candidate.publicationCandidateIdentity,
    commitRecordIdentity: record.commitRecordIdentity
  };
  if (await writeCommitUncertaintyResidual({
    runRoot: input.runRoot,
    operations,
    record: uncertainty
  }) !== "ok") {
    return unknown("commit_uncertainty_residual_unconfirmed");
  }

  const recordBytes = Buffer.from(recordEncoding.bytes, "utf8");
  let commitFile: Awaited<ReturnType<ProofPublicationOperations["createExclusiveFile"]>> | undefined;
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
    if (afterCreate.status === "not_published") {
      await clearCommitUncertaintyResidual({ runRoot: input.runRoot, operations });
      return afterCreate;
    }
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
  if (await clearCommitUncertaintyResidual({
    runRoot: input.runRoot,
    operations
  }) !== "ok") {
    return unknown("commit_uncertainty_clear_unconfirmed");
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

/**
 * Confirm durability of an already-current publication without rewriting the commit record.
 * Stages: optional expected-identity match (from recapture/reconstruct), sync all committed
 * artifacts and directories, sync current and run root, commit-record read-back, independent
 * candidate re-audit from retained committed content, final lifecycle inspection with residual scan.
 */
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
}): Promise<
  | { status: "confirmed"; publication: CurrentProofPublication }
  | { status: "unconfirmed"; reason: string }
> {
  const operations = input.operations ?? proofPublicationOperations;
  const inspection = await inspectProofPublication({
    runRoot: input.runRoot,
    runId: input.runId,
    operations
  });
  if (inspection.status !== "valid") {
    return { status: "unconfirmed", reason: "current_not_valid" };
  }
  const publication = inspection.publication;
  if (input.expected !== undefined) {
    const exp = input.expected;
    if (exp.publicationCandidateIdentity
        !== publication.candidate.publicationCandidateIdentity
        || exp.publicationInputIdentity
          !== publication.candidate.publicationInputIdentity) {
      return { status: "unconfirmed", reason: "reconstructed_identity_mismatch" };
    }
    if (exp.commitRecordIdentity !== undefined
        && exp.commitRecordIdentity !== publication.commitRecord.commitRecordIdentity) {
      return { status: "unconfirmed", reason: "reconstructed_commit_mismatch" };
    }
    if (exp.verdictSha256 !== undefined
        && exp.verdictSha256 !== publication.commitRecord.artifacts.verdict.sha256) {
      return { status: "unconfirmed", reason: "reconstructed_artifact_mismatch" };
    }
    if (exp.ledgerSha256 !== undefined
        && exp.ledgerSha256 !== publication.commitRecord.artifacts.ledger.sha256) {
      return { status: "unconfirmed", reason: "reconstructed_artifact_mismatch" };
    }
    if (exp.finalProofSummarySha256 !== undefined
        && exp.finalProofSummarySha256
          !== publication.commitRecord.artifacts.finalProofSummary.sha256) {
      return { status: "unconfirmed", reason: "reconstructed_artifact_mismatch" };
    }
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

  // Clear restart-visible uncertainty residual only after durability stages succeed.
  if (await clearCommitUncertaintyResidual({
    runRoot: input.runRoot,
    operations
  }) !== "ok") {
    return { status: "unconfirmed", reason: "commit_uncertainty_clear_unconfirmed" };
  }

  const finalLifecycle = await inspectPublicationLifecycleState({
    runRoot: input.runRoot,
    runId: input.runId,
    operations
  });
  if (finalLifecycle.status !== "valid") {
    return { status: "unconfirmed", reason: "lifecycle_not_valid_after_confirm" };
  }
  if (finalLifecycle.publication.commitRecord.commitRecordIdentity
      !== publication.commitRecord.commitRecordIdentity) {
    return { status: "unconfirmed", reason: "publication_identity_changed" };
  }
  return {
    status: "confirmed",
    publication: finalLifecycle.publication
  };
}

export async function publishProofPublication(
  input: PublishProofPublicationInput
): Promise<ProofPublicationStoreResult> {
  const capability = detectProofPublicationPlatformCapability();
  if (!capability.supported) {
    return notPublished(capability.reason ?? "platform_capability_unsupported");
  }
  const operations = input.operations ?? proofPublicationOperations;
  let root;
  try {
    root = await operations.openRoot(input.runRoot);
  } catch (error) {
    if (isPlatformUnsupported(error)) {
      return notPublished("platform_capability_unsupported");
    }
    return notPublished("publication_preflight_failed");
  }
  try {
    const result = await publishProofPublicationAtOpenedRoot({
      ...input,
      runRoot: root.path,
      operations
    });
    try {
      const currentRoot = await operations.stat(input.runRoot);
      if (!currentRoot.isDirectory()
          || currentRoot.isSymbolicLink()
          || currentRoot.dev !== root.device
          || currentRoot.ino !== root.inode) {
        return unknown("run_root_identity_changed");
      }
    } catch {
      return unknown("run_root_identity_changed");
    }
    return result;
  } catch {
    return unknown("publication_result_unresolved");
  } finally {
    await root.close().catch(() => undefined);
  }
}
