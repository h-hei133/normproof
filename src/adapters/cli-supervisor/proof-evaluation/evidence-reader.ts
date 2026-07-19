import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, realpath, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { TextDecoder } from "node:util";
import type {
  EvidenceContentReader,
  EvidenceContentResult,
  EvidencePointer
} from "../../../contracts/base/types.js";
import type { ProofEvidenceProjection } from "../../../core/proof-evidence-projection/index.js";
import {
  assertPhysicalPathContained,
  isWithinRoot
} from "../../../runtime/run-records/record-paths.js";

function denied(error: string): EvidenceContentResult {
  return { content: null, error };
}

function pointerMatches(
  pointer: EvidencePointer,
  projected: ProofEvidenceProjection["items"][number]
): boolean {
  return pointer.id === projected.targetEvidenceId
    && pointer.path === projected.normalizedPath
    && pointer.present
    && pointer.byteSize === projected.byteSize
    && pointer.contentLoaded === false
    && pointer.hash === projected.hashValue
    && pointer.modifiedTime === undefined
    && pointer.error === undefined;
}

async function openedDescriptorPhysicalPath(
  handle: Awaited<ReturnType<typeof open>>
): Promise<string | null> {
  for (const prefix of ["/proc/self/fd", "/dev/fd"]) {
    try {
      return await realpath(`${prefix}/${handle.fd}`);
    } catch {}
  }
  return null;
}

async function openedPathMatches(input: {
  runRoot: string;
  path: string;
  expectedPhysicalPath: string;
  handle: Awaited<ReturnType<typeof open>>;
  beforeOpenedPathStat?: () => Promise<void>;
}): Promise<boolean> {
  try {
    await assertPhysicalPathContained(input.runRoot, input.path);
    const [physicalRunRoot, physicalPath] = await Promise.all([
      realpath(input.runRoot),
      realpath(input.path)
    ]);
    await input.beforeOpenedPathStat?.();
    const [openedPhysicalPath, pathInfo, handleInfo] = await Promise.all([
      openedDescriptorPhysicalPath(input.handle),
      stat(input.path),
      input.handle.stat()
    ]);
    return physicalPath === input.expectedPhysicalPath
      && openedPhysicalPath === input.expectedPhysicalPath
      && isWithinRoot(physicalRunRoot, physicalPath)
      && isWithinRoot(physicalRunRoot, openedPhysicalPath)
      && pathInfo.isFile()
      && handleInfo.isFile()
      && pathInfo.dev === handleInfo.dev
      && pathInfo.ino === handleInfo.ino;
  } catch {
    return false;
  }
}

async function readExactFile(input: {
  runRoot: string;
  path: string;
  byteSize: number;
  beforeFileOpen?: (path: string) => Promise<void>;
  beforeOpenedPathStat?: () => Promise<void>;
}): Promise<
  | { bytes: Buffer; sourceIdentity: Readonly<{ device: number; inode: number }> }
  | string
> {
  try {
    await assertPhysicalPathContained(input.runRoot, input.path);
  } catch {
    return "evidence_path_uncontained";
  }
  let expectedPhysicalPath: string;
  let physicalRunRoot: string;
  try {
    [expectedPhysicalPath, physicalRunRoot] = await Promise.all([
      realpath(input.path),
      realpath(input.runRoot)
    ]);
  } catch (error) {
    return typeof error === "object" && error !== null && "code" in error
      && (error as { code?: unknown }).code === "ENOENT"
      ? "evidence_missing"
      : "evidence_path_uncontained";
  }
  if (!isWithinRoot(physicalRunRoot, expectedPhysicalPath)) {
    return "evidence_path_uncontained";
  }
  try {
    await input.beforeFileOpen?.(input.path);
  } catch {
    return "evidence_unreadable";
  }
  let handle;
  try {
    handle = await open(input.path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
    if (code === "ENOENT") return "evidence_missing";
    if (code === "ELOOP") return "evidence_path_uncontained";
    return "evidence_unreadable";
  }
  try {
    const info = await handle.stat();
    if (!info.isFile()) return "evidence_not_regular_file";
    if (info.size !== input.byteSize) return "evidence_size_mismatch";
    if (!await openedPathMatches({
      runRoot: input.runRoot,
      path: input.path,
      expectedPhysicalPath,
      handle,
      beforeOpenedPathStat: input.beforeOpenedPathStat
    })) return "evidence_path_uncontained";
    const bytes = Buffer.alloc(input.byteSize);
    let offset = 0;
    while (offset < bytes.byteLength) {
      const read = await handle.read(bytes, offset, bytes.byteLength - offset, offset);
      if (read.bytesRead === 0) break;
      offset += read.bytesRead;
    }
    if (offset !== input.byteSize) return "evidence_size_mismatch";
    const extra = Buffer.alloc(1);
    if ((await handle.read(extra, 0, 1, offset)).bytesRead !== 0) {
      return "evidence_size_mismatch";
    }
    if (!await openedPathMatches({
      runRoot: input.runRoot,
      path: input.path,
      expectedPhysicalPath,
      handle,
      beforeOpenedPathStat: input.beforeOpenedPathStat
    })) return "evidence_path_uncontained";
    return {
      bytes,
      sourceIdentity: Object.freeze({ device: info.dev, inode: info.ino })
    };
  } catch {
    return "evidence_unreadable";
  } finally {
    await handle.close().catch(() => undefined);
  }
}

export function createRestrictedProofEvidenceReader(input: {
  runRoot: string;
  projection: ProofEvidenceProjection;
  beforeFileOpen?: (path: string) => Promise<void>;
  beforeOpenedPathStat?: () => Promise<void>;
}): EvidenceContentReader {
  const byTarget = new Map(
    input.projection.items.map((item) => [item.targetEvidenceId, item] as const)
  );
  const sourceIdentities = new Map<string, Readonly<{ device: number; inode: number }>>();
  return async (pointer: EvidencePointer): Promise<EvidenceContentResult> => {
    const projected = byTarget.get(pointer.id);
    if (projected === undefined) return denied("evidence_not_admitted");
    if (!pointerMatches(pointer, projected)) {
      return denied("admitted_pointer_identity_changed");
    }
    const path = resolve(input.runRoot, projected.normalizedPath);
    if (!isWithinRoot(input.runRoot, path)) return denied("evidence_path_uncontained");
    try {
      await assertPhysicalPathContained(input.runRoot, path);
    } catch {
      return denied("evidence_path_uncontained");
    }
    const read = await readExactFile({
      runRoot: input.runRoot,
      path,
      byteSize: projected.byteSize,
      beforeFileOpen: input.beforeFileOpen,
      beforeOpenedPathStat: input.beforeOpenedPathStat
    });
    if (typeof read === "string") return denied(read);
    const hash = createHash("sha256").update(read.bytes).digest("hex");
    if (hash !== projected.hashValue) return denied("evidence_hash_mismatch");
    try {
      const content = new TextDecoder("utf-8", { fatal: true }).decode(read.bytes);
      const previous = sourceIdentities.get(pointer.id);
      if (previous !== undefined
          && (previous.device !== read.sourceIdentity.device
            || previous.inode !== read.sourceIdentity.inode)) {
        return denied("evidence_source_replaced");
      }
      sourceIdentities.set(pointer.id, read.sourceIdentity);
      return { content };
    } catch {
      return denied("evidence_unreadable");
    }
  };
}
