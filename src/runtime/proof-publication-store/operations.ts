import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { selectProofPublicationOperations } from "./platform.js";

export type ProofPublicationEntryKind = "file" | "directory" | "other";

export type ProofPublicationEntrySnapshot = Readonly<{
  kind: ProofPublicationEntryKind;
  isSymbolicLink: boolean;
  byteSize: number;
  identity: string;
  changeIdentity: string;
}>;

export type BoundedDirectoryListing = Readonly<{
  entries: string[];
  exceeded: boolean;
}>;

/** Staged exclusive commit-file handle: create, write, sync, read-back, close. */
export type ExclusiveCreatedFile = Readonly<{
  path: string;
  writeExact(bytes: Buffer): Promise<void>;
  sync(): Promise<void>;
  readBack(maximumBytes: number): Promise<Buffer>;
  close(): Promise<void>;
}>;

export type ProofPublicationRootOperations = Readonly<{
  stat(path: string): Promise<ProofPublicationEntrySnapshot>;
  makeDirectory(path: string, recursive: boolean): Promise<void>;
  list(path: string, maximumEntries: number): Promise<BoundedDirectoryListing>;
  read(path: string, maximumBytes: number): Promise<Buffer>;
  /** Exclusive file creation only. No bytes written yet. */
  createExclusiveFile(directory: string, leafName: string): Promise<ExclusiveCreatedFile>;
  /** Exclusive create + exact-byte write without sync (artifact materialization). */
  writeExclusive(directory: string, leafName: string, bytes: Buffer): Promise<void>;
  writeExclusiveSynced(directory: string, leafName: string, bytes: Buffer): Promise<void>;
  /** No-replace promotion with source cleanup after exclusive placement. */
  promoteDirectoryNoReplace(source: string, destination: string): Promise<void>;
  /** Remove a single ordinary leaf after exclusive placement or residual cleanup. */
  removeLeaf(directory: string, leafName: string): Promise<void>;
  syncDirectory(path: string): Promise<void>;
  syncFile(path: string): Promise<void>;
}>;

export type ProofPublicationRootAnchor = Readonly<{
  operations: ProofPublicationRootOperations;
  confirmRoot(path: string): Promise<boolean>;
  close(): Promise<void>;
}>;

export type ProofPublicationOperations = Readonly<{
  openRoot(path: string): Promise<ProofPublicationRootAnchor>;
}> & ProofPublicationRootOperations;

export class ProofPublicationRootChangedError extends Error {
  readonly code = "PROOF_PUBLICATION_ROOT_CHANGED";

  constructor() {
    super("proof publication run root identity changed");
    this.name = "ProofPublicationRootChangedError";
  }
}

export class ProofPublicationRootOpenError extends Error {
  readonly code = "PROOF_PUBLICATION_ROOT_OPEN_FAILED";

  constructor(readonly original: unknown) {
    super("proof publication run root could not be opened");
    this.name = "ProofPublicationRootOpenError";
  }
}

export function sameEntryIdentity(
  before: ProofPublicationEntrySnapshot,
  after: ProofPublicationEntrySnapshot
): boolean {
  return before.identity === after.identity;
}

export function sameEntryChange(
  before: ProofPublicationEntrySnapshot,
  after: ProofPublicationEntrySnapshot
): boolean {
  return sameEntryIdentity(before, after)
    && before.byteSize === after.byteSize
    && before.changeIdentity === after.changeIdentity;
}

export function isRegularFileEntry(entry: ProofPublicationEntrySnapshot): boolean {
  return entry.kind === "file" && !entry.isSymbolicLink;
}

export function isOrdinaryDirectoryEntry(entry: ProofPublicationEntrySnapshot): boolean {
  return entry.kind === "directory" && !entry.isSymbolicLink;
}

function absoluteSegments(path: string): string[] {
  if (!isAbsolute(path) || resolve(path) !== path) {
    throw new Error("publication operation path is not normalized and absolute");
  }
  return path.split(sep).filter(Boolean);
}

function rootRelativeSegments(rootPath: string, path: string): string[] {
  absoluteSegments(rootPath);
  absoluteSegments(path);
  const child = relative(rootPath, path);
  if (child.length === 0) return [];
  if (isAbsolute(child) || child === ".." || child.startsWith(`..${sep}`)) {
    throw new Error("publication operation path escapes opened root");
  }
  const segments = child.split(sep);
  if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
    throw new Error("publication operation path contains a dot component");
  }
  return segments;
}

function rootScopedOperations(
  anchor: ProofPublicationRootAnchor,
  supplied: ProofPublicationOperations
): ProofPublicationRootOperations {
  const names = [
    "stat",
    "makeDirectory",
    "list",
    "read",
    "createExclusiveFile",
    "writeExclusive",
    "writeExclusiveSynced",
    "promoteDirectoryNoReplace",
    "removeLeaf",
    "syncDirectory",
    "syncFile"
  ] as const;
  const scoped: Record<string, unknown> = {};
  for (const name of names) {
    const injected = supplied[name];
    const implementation = proofPublicationOperations[name] === injected
      ? anchor.operations[name]
      : injected;
    scoped[name] = implementation as ProofPublicationRootOperations[typeof name];
  }
  return Object.freeze(scoped) as ProofPublicationRootOperations;
}

/** Open a root, run work through its scoped operations, confirm identity, then close. */
export async function withOpenedProofPublicationRoot<T>(input: {
  runRoot: string;
  operations: ProofPublicationOperations;
  execute: (root: ProofPublicationRootAnchor) => Promise<T>;
}): Promise<T> {
  let opened: ProofPublicationRootAnchor;
  try {
    opened = await input.operations.openRoot(input.runRoot);
  } catch (error) {
    throw new ProofPublicationRootOpenError(error);
  }
  const root = Object.freeze({
    ...opened,
    operations: rootScopedOperations(opened, input.operations)
  });
  let result: T | undefined;
  let failed = false;
  let failure: unknown;
  try {
    result = await input.execute(root);
  } catch (error) {
    failed = true;
    failure = error;
  }

  let confirmed = false;
  try {
    confirmed = await opened.confirmRoot(input.runRoot);
  } catch {
    confirmed = false;
  }
  await opened.close().catch(() => undefined);

  if (!confirmed) throw new ProofPublicationRootChangedError();
  if (failed) throw failure;
  return result as T;
}

export const proofPublicationOperations: ProofPublicationOperations =
  selectProofPublicationOperations();

/** True only for positive path absence. ENOTDIR is not absence. */
export function isMissingPath(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

/** Ancestor component exists but is not a directory. */
export function isNotDirectoryPath(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOTDIR";
}

export function isPlatformUnsupported(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "PLATFORM_UNSUPPORTED";
}

export function validateOperationLeafName(leafName: string): void {
  if (leafName.length === 0 || leafName === "." || leafName === ".."
      || leafName.includes("/") || leafName.includes("\\")) {
    throw new Error("publication leaf name is invalid");
  }
}

export function operationLeafPath(directory: string, leafName: string): string {
  return `${directory}${directory.endsWith("/") ? "" : "/"}${basename(leafName)}`;
}

export function operationParentPath(path: string): { parent: string; leafName: string } {
  absoluteSegments(path);
  const leafName = basename(path);
  if (leafName.length === 0 || leafName === "." || leafName === "..") {
    throw new Error("publication operation leaf name is invalid");
  }
  return { parent: dirname(path), leafName };
}

export function operationRootRelativeSegments(rootPath: string, path: string): string[] {
  return rootRelativeSegments(rootPath, path);
}
