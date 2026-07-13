import { readdir, stat } from "node:fs/promises";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";

export function serializedRecordByteSize(value: unknown): number {
  return Buffer.byteLength(`${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function deriveElapsedMs(loopCreatedAt: string, transitionCreatedAt: string): number {
  const loopMs = Date.parse(loopCreatedAt);
  const transitionMs = Date.parse(transitionCreatedAt);
  if (!Number.isFinite(loopMs) || !Number.isFinite(transitionMs) || transitionMs < loopMs) {
    throw new Error("transition timestamp must be at or after loop creation");
  }
  return transitionMs - loopMs;
}

export type RepairControlStorageSnapshot = {
  paths: readonly string[];
  sizes: ReadonlyMap<string, number>;
  totalBytes: number;
};

function isAtomicTemporaryFile(name: string): boolean {
  return /^\..+\.\d+\.[a-f0-9]+\.tmp$/.test(name);
}

async function directoryFiles(runRoot: string, directory: string, namePattern: RegExp): Promise<string[]> {
  await assertPhysicalPathContained(runRoot, directory);
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  if (entries.some((entry) => !entry.isFile() || (!namePattern.test(entry.name) && !isAtomicTemporaryFile(entry.name)))) {
    throw new Error("repair control directory layout is invalid");
  }
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith(".json")).map((entry) => entry.name).sort();
}

/** Returns the physical records owned by one loop, excluding operational markers and temporary files. */
export async function snapshotRepairControlOwnedStorage(input: {
  runRoot: string;
  loopId: string;
}): Promise<RepairControlStorageSnapshot> {
  const root = resolveContainedRecordPath(input.runRoot, "repair-control", input.loopId);
  await assertPhysicalPathContained(input.runRoot, root);
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return { paths: [], sizes: new Map(), totalBytes: 0 };
    }
    throw error;
  }
  const allowedRootFiles = new Set(["loop.json", "head.json", ".admission.json"]);
  if (entries.some((entry) =>
    !(entry.isFile() && (allowedRootFiles.has(entry.name) || isAtomicTemporaryFile(entry.name))) &&
    !(entry.isDirectory() && (entry.name === "rounds" || entry.name === "transitions"))
  )) {
    throw new Error("repair control directory layout is invalid");
  }
  const paths = ["loop.json", "head.json"]
    .filter((name) => entries.some((entry) => entry.isFile() && entry.name === name))
    .map((name) => resolveContainedRecordPath(root, name));
  for (const directoryName of ["rounds", "transitions"]) {
    const directory = resolveContainedRecordPath(root, directoryName);
    const namePattern = directoryName === "rounds"
      ? /^repair_round_record_[a-f0-9]{64}\.json$/
      : /^\d{8}\.json$/;
    paths.push(...(await directoryFiles(input.runRoot, directory, namePattern)).map((name) => resolveContainedRecordPath(directory, name)));
  }
  const sizes = new Map<string, number>();
  for (const path of paths) {
    await assertPhysicalPathContained(input.runRoot, path);
    sizes.set(path, (await stat(path)).size);
  }
  return { paths, sizes, totalBytes: [...sizes.values()].reduce((total, size) => total + size, 0) };
}
