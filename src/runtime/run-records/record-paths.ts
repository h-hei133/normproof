import { lstat, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve } from "node:path";

export function isWithinRoot(root: string, candidate: string): boolean {
  const absoluteRoot = resolve(root);
  const absoluteCandidate = resolve(candidate);
  const relativePath = relative(absoluteRoot, absoluteCandidate);
  return relativePath === "" || (!relativePath.startsWith("..") && !isAbsolute(relativePath));
}

export function resolveContainedRecordPath(root: string, ...segments: string[]): string {
  const path = resolve(root, ...segments);
  if (!isWithinRoot(root, path)) {
    throw new Error("record path escapes root");
  }
  return path;
}

function isMissingPathError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    ((error as { code?: unknown }).code === "ENOENT" ||
      (error as { code?: unknown }).code === "ENOTDIR")
  );
}

async function resolveFromExistingAncestor(path: string): Promise<string> {
  const missingSegments: string[] = [];
  let current = resolve(path);
  while (true) {
    try {
      await lstat(current);
    } catch (error) {
      if (!isMissingPathError(error)) throw error;
      const parent = dirname(current);
      if (parent === current) throw error;
      missingSegments.push(basename(current));
      current = parent;
      continue;
    }
    const physicalAncestor = await realpath(current);
    return resolve(physicalAncestor, ...missingSegments.reverse());
  }
}

export async function assertPhysicalPathContained(
  root: string,
  candidate: string
): Promise<void> {
  if (!isWithinRoot(root, candidate)) {
    throw new Error("record path escapes root");
  }
  const [physicalRoot, physicalCandidate] = await Promise.all([
    resolveFromExistingAncestor(root),
    resolveFromExistingAncestor(candidate)
  ]);
  if (!isWithinRoot(physicalRoot, physicalCandidate)) {
    throw new Error("record path escapes physical root");
  }
}

export async function assertOrdinaryDirectoryPathContained(
  root: string,
  candidate: string
): Promise<void> {
  const absoluteRoot = resolve(root);
  const absoluteCandidate = resolve(candidate);
  if (absoluteRoot === absoluteCandidate) {
    throw new Error("ordinary directory path must be below root");
  }
  await assertPhysicalPathContained(absoluteRoot, absoluteCandidate);
  const segments = relative(absoluteRoot, absoluteCandidate).split(/[\\/]+/).filter(Boolean);
  let current = absoluteRoot;
  for (const segment of segments) {
    current = resolve(current, segment);
    let entry;
    try {
      entry = await lstat(current);
    } catch (error) {
      if (isMissingPathError(error)) return;
      throw error;
    }
    if (entry.isSymbolicLink()) {
      throw new Error("ordinary directory path contains a symbolic link");
    }
    if (!entry.isDirectory()) {
      throw new Error("ordinary directory path contains a non-directory segment");
    }
  }
}
