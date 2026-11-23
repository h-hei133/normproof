import { lstatSync, type BigIntStats } from "node:fs";
import { lstat, realpath } from "node:fs/promises";
import { join } from "node:path";
import { EVIDENCE_MANIFEST_MAX_FILE_BYTES } from "../../../contracts/sidecar/evidence-manifest-contracts.js";
import { GRAPH_SAFETY, graphOverflow } from "../../../contracts/sidecar/graph-budget.js";
import { captureError, captureFile, capturePaths, recheckCapturedDirectories, type ScannedDirectory } from "../../sidecar-file/capture.js";
import { isIndexPath, type FileStamp } from "./schema.js";

type Failure = { failure: string };

const TRAVERSAL_LIMITS = {
  maxEntries: GRAPH_SAFETY.directoryEntries,
  maxPendingDirectories: GRAPH_SAFETY.pendingDirectories,
  maxDepth: GRAPH_SAFETY.depth,
  maxPathBytes: GRAPH_SAFETY.pathBytes
};

export type Workspace = { root: string; device: string; inode: string };

export async function resolveWorkspace(root: string): Promise<Workspace | Failure> {
  try {
    root = await realpath(root);
    const info = await lstat(root, { bigint: true });
    if (!info.isDirectory()) return { failure: "denied: workspace is not an ordinary directory" };
    return { root, device: String(info.dev), inode: String(info.ino) };
  } catch (error) {
    return { failure: captureError(error) };
  }
}

export async function scanSources(root: string, pattern: string, exclude?: readonly string[]): Promise<{
  paths: string[];
  recheck(): Promise<string | undefined>;
} | Failure> {
  const directories: ScannedDirectory[] = [];
  const capture = await capturePaths(root, pattern, GRAPH_SAFETY.paths,
    { sources: {}, paths: [], limits: {}, directories }, true, TRAVERSAL_LIMITS, "canonical", exclude);
  if ("failure" in capture) return capture;
  return { paths: capture.paths, recheck: () => recheckCapturedDirectories(root, directories) };
}

export async function probeSource(root: string, path: string): Promise<FileStamp | Failure> {
  try {
    return sourceStamp(await lstat(join(root, path), { bigint: true }));
  } catch (error) {
    return { failure: captureError(error) };
  }
}

function sourceStamp(info: BigIntStats): FileStamp | Failure {
  if (!info.isFile()) return { failure: "denied: indexed source is not an ordinary file" };
  if (info.size > EVIDENCE_MANIFEST_MAX_FILE_BYTES) {
    return { failure: `oversized: indexed source exceeds the ${EVIDENCE_MANIFEST_MAX_FILE_BYTES} byte ceiling` };
  }
  return {
    device: String(info.dev), inode: String(info.ino), size: Number(info.size),
    mtime: String(info.mtimeNs), ctime: String(info.ctimeNs)
  };
}

export function probeSources(root: string, paths: readonly string[]): Promise<(FileStamp | Failure)[]> | (FileStamp | Failure)[] {
  if (process.platform !== "linux") return Promise.all(paths.map(path => probeSource(root, path)));
  return paths.map(path => {
    try {
      return sourceStamp(lstatSync(join(root, path), { bigint: true }));
    } catch (error) {
      return { failure: captureError(error) };
    }
  });
}

export function sourceBudgetFailure(bytes: number): Failure | undefined {
  return bytes > GRAPH_SAFETY.totalSourceBytes
    ? { failure: graphOverflow("totalSourceBytes", GRAPH_SAFETY.totalSourceBytes) } : undefined;
}

export function sameStamp(left: FileStamp, right: FileStamp): boolean {
  return left.size === right.size && left.mtime === right.mtime && left.ctime === right.ctime &&
    left.device === right.device && left.inode === right.inode;
}

export async function readSource(root: string, path: string, stamp: FileStamp): Promise<{ bytes: Buffer; hash: string } | Failure> {
  if (!isIndexPath(path)) return { failure: "invalid: indexed source path cannot be represented" };
  const captured = await captureFile(root, path, EVIDENCE_MANIFEST_MAX_FILE_BYTES,
    { paths: [], sources: {}, limits: {} });
  if ("failure" in captured) return captured;
  const after = await probeSource(root, path);
  if ("failure" in after) return after;
  if (!sameStamp(stamp, after) || captured.bytes.length !== stamp.size) {
    return { failure: "stale: indexed source changed during collection" };
  }
  return captured;
}
