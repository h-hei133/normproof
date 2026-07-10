import { isAbsolute, relative, resolve } from "node:path";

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
