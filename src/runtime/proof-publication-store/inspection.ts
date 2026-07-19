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
  proofPublicationOperations,
  type ProofPublicationOperations
} from "./operations.js";
import { proofPublicationPaths } from "./paths.js";

export type CurrentProofPublication = Readonly<{
  commitRecord: ProofPublicationCommitRecord;
  commitRecordBytes: string;
  candidate: CanonicalProofPublicationCandidate;
}>;

function unchanged(before: Awaited<ReturnType<ProofPublicationOperations["stat"]>>, after: Awaited<ReturnType<ProofPublicationOperations["stat"]>>): boolean {
  return before.dev === after.dev
    && before.ino === after.ino
    && before.size === after.size
    && before.mtimeMs === after.mtimeMs
    && before.ctimeMs === after.ctimeMs;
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
  operations: ProofPublicationOperations
): Promise<Buffer> {
  await assertPhysicalPathContained(runRoot, path);
  const before = await operations.stat(path);
  if (!before.isFile() || before.isSymbolicLink() || before.size > maximumBytes) {
    throw new Error("publication artifact is not a bounded regular file");
  }
  const bytes = await operations.read(path, maximumBytes);
  const after = await operations.stat(path);
  if (!unchanged(before, after) || bytes.byteLength !== before.size) {
    throw new Error("publication artifact changed during inspection");
  }
  await assertPhysicalPathContained(runRoot, path);
  return bytes;
}

async function inspectCommittedDirectory(input: {
  runRoot: string;
  record: ProofPublicationCommitRecord;
  operations: ProofPublicationOperations;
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
  operations: ProofPublicationOperations;
}): Promise<CanonicalProofPublicationCandidate> {
  const directory = input.directory;
  await assertOrdinaryDirectoryPathContained(input.runRoot, directory);
  const directoryStat = await input.operations.stat(directory);
  if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) {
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
  if (!unchanged(directoryStat, afterDirectory) || !afterDirectory.isDirectory()) {
    throw new Error("committed publication changed during inspection");
  }
  return candidate;
}

export async function hasPublicationInputConflict(input: {
  runRoot: string;
  publicationDirectoryRoot: string;
  publicationInputIdentity: string;
  requestedCandidateIdentity: string;
  operations?: ProofPublicationOperations;
}): Promise<boolean> {
  const operations = input.operations ?? proofPublicationOperations;
  const listing = await operations.list(
    input.publicationDirectoryRoot,
    PROOF_PUBLICATION_LIMITS.maximumPublicationDirectories
  );
  if (listing.exceeded) throw new Error("publication directory limit reached");
  for (const name of listing.entries) {
    if (name === input.requestedCandidateIdentity || !/^[a-f0-9]{64}$/u.test(name)) continue;
    try {
      const candidate = await inspectCanonicalCandidateDirectory({
        runRoot: input.runRoot,
        directory: resolveContainedRecordPath(input.publicationDirectoryRoot, name),
        publicationInputIdentity: input.publicationInputIdentity,
        operations
      });
      if (candidate.publicationCandidateIdentity === name) return true;
    } catch {}
  }
  return false;
}

export async function inspectProofPublication(input: {
  runRoot: string;
  runId: string;
  operations?: ProofPublicationOperations;
}): Promise<ProofPublicationInspection<CurrentProofPublication>> {
  const operations = input.operations ?? proofPublicationOperations;
  const paths = proofPublicationPaths(input.runRoot);
  try {
    const rootStat = await operations.stat(input.runRoot);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
      return deepFreeze({ status: "invalid", reason: "run_root_invalid" });
    }
    let currentBytes: Buffer;
    try {
      const currentStat = await operations.stat(paths.current);
      if (!currentStat.isFile() || currentStat.isSymbolicLink()) {
        throw new Error("current publication is not a regular file");
      }
      currentBytes = await readStableRegularFile(
        input.runRoot,
        paths.current,
        PROOF_PUBLICATION_LIMITS.maximumCommitRecordBytes,
        operations
      );
    } catch (error) {
      if (isMissingPath(error)) {
        try {
          await operations.stat(paths.current);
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
      operations
    });
    return deepFreeze({
      status: "valid",
      publication: { commitRecord: record, commitRecordBytes: canonicalRecord, candidate }
    });
  } catch {
    return deepFreeze({ status: "invalid", reason: "current_publication_invalid" });
  }
}

export async function inspectRequestedCommittedPublication(input: {
  runRoot: string;
  record: ProofPublicationCommitRecord;
  operations?: ProofPublicationOperations;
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
