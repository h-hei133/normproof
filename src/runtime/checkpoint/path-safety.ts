import { isAbsolute, relative, resolve } from "node:path";

const SECRET_PATH_FRAGMENTS = [
  ".env",
  "secret",
  "secrets",
  "credential",
  "credentials",
  "private_key",
  "id_rsa",
  ".pem",
  "auth.json"
] as const;

export function normalizeRelPath(path: string): string {
  return path.replaceAll("\\", "/").replace(/^\.\//, "");
}

export function isSecretPath(path: string): boolean {
  const lower = normalizeRelPath(path).toLowerCase();
  return SECRET_PATH_FRAGMENTS.some((fragment) => lower.includes(fragment));
}

/** Stable redacted marker so secret path name changes affect hashes without bodies. */
export function secretPathMarker(path: string): string {
  return `secret-path:${normalizeRelPath(path)}`;
}

export function isWithinRoot(root: string, candidate: string): boolean {
  const absoluteRoot = resolve(root);
  const absoluteCandidate = resolve(candidate);
  const relativePath = relative(absoluteRoot, absoluteCandidate);
  return relativePath === "" || (!relativePath.startsWith("..") && !isAbsolute(relativePath));
}

export function matchPathPattern(path: string, pattern: string): boolean {
  const normalizedPath = normalizeRelPath(path);
  const normalizedPattern = normalizeRelPath(pattern);
  if (normalizedPattern.endsWith("/**")) {
    const prefix = normalizedPattern.slice(0, -3);
    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`);
  }
  if (normalizedPattern.includes("*")) {
    const escaped = normalizedPattern
      .replaceAll(".", "\\.")
      .replaceAll("**", ".*")
      .replaceAll("*", "[^/]*");
    return new RegExp(`^${escaped}$`).test(normalizedPath);
  }
  return normalizedPath === normalizedPattern;
}

export function matchesAnyPath(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) => matchPathPattern(path, pattern));
}

export function collectChangedPaths(nameStatus: string, untracked: string): string[] {
  const paths = new Set<string>();
  for (const line of nameStatus.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("\t");
    if (parts.length >= 3) {
      paths.add(parts[2]!);
    } else if (parts.length === 2) {
      paths.add(parts[1]!);
    }
  }
  for (const line of untracked.split("\n")) {
    const trimmed = line.trim();
    if (trimmed) paths.add(trimmed);
  }
  return [...paths].map(normalizeRelPath).sort();
}

export function partitionSecretPaths(paths: string[]): {
  safePaths: string[];
  secretPaths: string[];
} {
  const safePaths: string[] = [];
  const secretPaths: string[] = [];
  for (const path of paths) {
    if (isSecretPath(path)) {
      secretPaths.push(path);
    } else {
      safePaths.push(path);
    }
  }
  return { safePaths, secretPaths };
}
