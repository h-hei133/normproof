import { constants, type Stats } from "node:fs";
import { lstat, open, rename, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { EVIDENCE_MANIFEST_MAX_FILE_BYTES } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { assertOrdinaryDirectoryPathContained } from "../../runtime/run-records/record-paths.js";
import { byteHash, captureFile } from "../sidecar-file/capture.js";

export type BaselineSnapshot = { text: string | null; file: Stats | null; directory: Stats };
export type BaselineWriteResult =
  | { status: "written" | "replayed"; mutation: "written" | "none" }
  | { status: "conflict" | "failed" | "uncertain"; mutation: "none" | "written" | "uncertain"; failure: string };

const sameIdentity = (a: Stats, b: Stats): boolean => a.dev === b.dev && a.ino === b.ino;

/** Snapshot the exact prior bytes before collecting the candidate; never follow a baseline symlink. */
export async function readBaselineSnapshot(root: string): Promise<BaselineSnapshot> {
  const path = join(root, WORKSPACE_CONFIG_PATHS.baseline);
  await assertOrdinaryDirectoryPathContained(root, dirname(path));
  const directory = await lstat(dirname(path));
  let file: Stats;
  try { file = await lstat(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { text: null, file: null, directory };
    throw error;
  }
  if (!file.isFile() || file.isSymbolicLink()) throw new Error("baseline is not an ordinary file");
  const captured = await captureFile(root, WORKSPACE_CONFIG_PATHS.baseline, EVIDENCE_MANIFEST_MAX_FILE_BYTES,
    { paths: [], sources: {}, limits: {} });
  if ("failure" in captured) throw new Error("baseline could not be acquired");
  const after = await lstat(path);
  if (!sameIdentity(file, after) || file.ctimeMs !== after.ctimeMs || file.mtimeMs !== after.mtimeMs) {
    throw new Error("baseline changed during acquisition");
  }
  return { text: captured.bytes.toString("utf8"), file: after, directory };
}

function matches(a: BaselineSnapshot, b: BaselineSnapshot): boolean {
  return sameIdentity(a.directory, b.directory) && a.text === b.text
    && (a.file === null ? b.file === null : b.file !== null && sameIdentity(a.file, b.file)
      && a.file.ctimeMs === b.file.ctimeMs && a.file.mtimeMs === b.file.mtimeMs);
}

/**
 * Cooperative writers acquire an exclusive ownership file and compare the pre-collection snapshot.
 * Complete, synced bytes become visible by same-directory rename. An interrupted or uncertain writer
 * retains ownership; a later command must not infer rollback or remove its files.
 */
export async function installBaseline(
  root: string,
  previous: BaselineSnapshot,
  text: string,
  install: typeof rename = rename
): Promise<BaselineWriteResult> {
  const path = join(root, WORKSPACE_CONFIG_PATHS.baseline);
  const lockPath = path + ".lock";
  const pendingPath = path + ".pending";
  let lock: Awaited<ReturnType<typeof open>> | undefined;
  let lockIdentity: Stats | undefined;
  let pendingIdentity: Stats | undefined;
  let installing = false;
  let installed = false;
  let retainOwnership = false;
  let result: BaselineWriteResult;
  try {
    const current = await readBaselineSnapshot(root);
    if (!matches(previous, current)) return { status: "conflict", mutation: "none", failure: "baseline changed since collection began" };
    if (Buffer.byteLength(text, "utf8") > EVIDENCE_MANIFEST_MAX_FILE_BYTES) {
      return { status: "failed", mutation: "none", failure: "baseline exceeds the evidence byte ceiling" };
    }
    lock = await open(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
    lockIdentity = await lock.stat();
    await lock.writeFile(JSON.stringify({ previous: previous.text === null ? null : byteHash(previous.text), next: byteHash(text) }) + "\n");
    await lock.sync();
    const ownershipDirectory = await open(dirname(path), constants.O_RDONLY);
    try { await ownershipDirectory.sync(); } finally { await ownershipDirectory.close(); }
    if (!matches(previous, await readBaselineSnapshot(root))) {
      result = { status: "conflict", mutation: "none", failure: "baseline changed while acquiring write ownership" };
    } else if (previous.text === text) {
      result = { status: "replayed", mutation: "none" };
    } else {
      const pending = await open(pendingPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
      try {
        pendingIdentity = await pending.stat();
        await pending.writeFile(text, "utf8");
        await pending.sync();
      } finally { await pending.close(); }
      if (!matches(previous, await readBaselineSnapshot(root))) {
        result = { status: "conflict", mutation: "none", failure: "baseline changed before installation" };
      } else {
        // Validate resource identity immediately before replacement; never install a foreign pending file.
        if (!sameIdentity(pendingIdentity, await lstat(pendingPath))
          || !sameIdentity(lockIdentity, await lstat(lockPath))) throw new Error("write ownership changed");
        installing = true;
        await install(pendingPath, path);
        installed = true;
        const directory = await open(dirname(path), constants.O_RDONLY);
        try { await directory.sync(); } finally { await directory.close(); }
        result = { status: "written", mutation: "written" };
      }
    }
  } catch (error) {
    retainOwnership = installing;
    result = installing
      ? { status: "uncertain", mutation: installed ? "written" : "uncertain", failure: "baseline installation settlement is uncertain; ownership retained" }
      : { status: (error as NodeJS.ErrnoException).code === "EEXIST" ? "conflict" : "failed",
        mutation: "none", failure: "baseline write could not acquire or validate exclusive ownership" };
  }
  try {
    await lock?.close();
    if (!retainOwnership && lockIdentity) {
      await assertOrdinaryDirectoryPathContained(root, dirname(path));
      if (!sameIdentity(previous.directory, await lstat(dirname(path)))) throw new Error("directory identity changed");
      if (pendingIdentity && !installed) {
        if (!sameIdentity(pendingIdentity, await lstat(pendingPath))) throw new Error("pending identity changed");
        await unlink(pendingPath);
      }
      if (!sameIdentity(lockIdentity, await lstat(lockPath))) throw new Error("lock identity changed");
      await unlink(lockPath);
    }
  } catch {
    result = { status: "uncertain", mutation: result.mutation, failure: "baseline cleanup is unconfirmed; ownership retained" };
  }
  return result;
}
