import { constants, type Stats } from "node:fs";
import { lstat, mkdir, open, opendir, rename, rmdir, unlink as removeSourceLeaf } from "node:fs/promises";
import { basename, dirname, isAbsolute, resolve, sep } from "node:path";
import { detectProofPublicationPlatformCapability } from "./platform.js";

export type BoundedDirectoryListing = Readonly<{
  entries: string[];
  exceeded: boolean;
}>;

export type ProofPublicationRootAnchor = Readonly<{
  path: string;
  device: number;
  inode: number;
  close(): Promise<void>;
}>;

/** Staged exclusive commit-file handle: create, write, sync, read-back, close. */
export type ExclusiveCreatedFile = Readonly<{
  path: string;
  writeExact(bytes: Buffer): Promise<void>;
  sync(): Promise<void>;
  readBack(maximumBytes: number): Promise<Buffer>;
  close(): Promise<void>;
}>;

export type ProofPublicationOperations = Readonly<{
  openRoot(path: string): Promise<ProofPublicationRootAnchor>;
  stat(path: string): Promise<Stats>;
  makeDirectory(path: string, recursive: boolean): Promise<void>;
  list(path: string, maximumEntries: number): Promise<BoundedDirectoryListing>;
  read(path: string, maximumBytes: number): Promise<Buffer>;
  /**
   * Exclusive file creation only (O_CREAT|O_EXCL). No bytes written yet.
   * Caller must writeExact, sync, readBack, and close distinctly.
   */
  createExclusiveFile(directory: string, leafName: string): Promise<ExclusiveCreatedFile>;
  /** Exclusive create + exact-byte write without sync (artifact materialization). */
  writeExclusive(directory: string, leafName: string, bytes: Buffer): Promise<void>;
  writeExclusiveSynced(directory: string, leafName: string, bytes: Buffer): Promise<void>;
  /** Exclusive pending → mutation rename when destination is absent. */
  moveDirectory(source: string, destination: string): Promise<void>;
  /** Exclusive acquisition of the mutation boundary directory (fails if exists). */
  acquireMutationDirectory(path: string): Promise<void>;
  /**
   * No-replace promotion into a committed destination:
   * exclusive destination create; each leaf placed with O_EXCL (never overwrites).
   */
  promoteDirectoryNoReplace(source: string, destination: string): Promise<void>;
  syncDirectory(path: string): Promise<void>;
  syncFile(path: string): Promise<void>;
}>;

function absoluteSegments(path: string): string[] {
  if (!isAbsolute(path) || resolve(path) !== path) {
    throw new Error("publication operation path is not normalized and absolute");
  }
  return path.split(sep).filter(Boolean);
}

async function openOrdinaryDirectory(path: string) {
  const anchored = path.match(/^\/proc\/self\/fd\/(\d+)(?:\/(.*))?$/u);
  const segments = anchored === null
    ? absoluteSegments(path)
    : (anchored[2] ?? "").split("/").filter(Boolean);
  let handle = anchored === null
    ? await open(sep, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    : await open(
      `/proc/self/fd/${anchored[1]}`,
      constants.O_RDONLY | constants.O_DIRECTORY
    );
  try {
    for (const segment of segments) {
      const next = await open(
        `/proc/self/fd/${handle.fd}/${segment}`,
        constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW
      );
      await handle.close();
      handle = next;
    }
    if (!(await handle.stat()).isDirectory()) {
      throw new Error("publication operation path is not an ordinary directory");
    }
    return handle;
  } catch (error) {
    await handle.close().catch(() => undefined);
    throw error;
  }
}

async function withOpenedParent<T>(path: string, operation: (
  parent: Awaited<ReturnType<typeof openOrdinaryDirectory>>,
  leafName: string
) => Promise<T>): Promise<T> {
  absoluteSegments(path);
  const leafName = basename(path);
  if (leafName.length === 0 || leafName === "." || leafName === "..") {
    throw new Error("publication operation leaf name is invalid");
  }
  const parent = await openOrdinaryDirectory(dirname(path));
  try {
    return await operation(parent, leafName);
  } finally {
    await parent.close();
  }
}

function assertPlatformSupported(): void {
  const capability = detectProofPublicationPlatformCapability();
  if (!capability.supported) {
    const error = new Error(capability.reason ?? "platform_capability_unsupported") as Error & {
      code?: string;
    };
    error.code = "PLATFORM_UNSUPPORTED";
    throw error;
  }
}

export const proofPublicationOperations: ProofPublicationOperations = Object.freeze({
  openRoot: async (path) => {
    assertPlatformSupported();
    const handle = await openOrdinaryDirectory(path);
    const info = await handle.stat();
    return {
      path: `/proc/self/fd/${handle.fd}`,
      device: info.dev,
      inode: info.ino,
      close: () => handle.close()
    };
  },
  stat: async (path) => {
    if (/^\/proc\/self\/fd\/\d+$/u.test(path) || path === sep) {
      const handle = await openOrdinaryDirectory(path);
      try {
        return await handle.stat();
      } finally {
        await handle.close();
      }
    }
    return withOpenedParent(path, (parent, leafName) =>
      lstat(`/proc/self/fd/${parent.fd}/${leafName}`));
  },
  makeDirectory: async (path, recursive) => {
    if (recursive) throw new Error("publication directories must be created one level at a time");
    await withOpenedParent(path, async (parent, leafName) => {
      await mkdir(`/proc/self/fd/${parent.fd}/${leafName}`);
    });
  },
  list: async (path, maximumEntries) => {
    if (!Number.isSafeInteger(maximumEntries) || maximumEntries < 0) {
      throw new Error("publication directory listing limit is invalid");
    }
    const handle = await openOrdinaryDirectory(path);
    try {
      const entries: string[] = [];
      const directory = await opendir(`/proc/self/fd/${handle.fd}`);
      for await (const entry of directory) {
        if (entries.length === maximumEntries) {
          return { entries: entries.sort(), exceeded: true };
        }
        entries.push(entry.name);
      }
      return { entries: entries.sort(), exceeded: false };
    } finally {
      await handle.close();
    }
  },
  read: async (path, maximumBytes) => {
    if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 0) {
      throw new Error("publication file read limit is invalid");
    }
    return withOpenedParent(path, async (parent, leafName) => {
      const handle = await open(
        `/proc/self/fd/${parent.fd}/${leafName}`,
        constants.O_RDONLY | constants.O_NOFOLLOW
      );
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.size > maximumBytes) {
          throw new Error("publication file exceeds its read limit");
        }
        const bytes = Buffer.alloc(info.size);
        let offset = 0;
        while (offset < bytes.byteLength) {
          const read = await handle.read(bytes, offset, bytes.byteLength - offset, offset);
          if (read.bytesRead === 0) break;
          offset += read.bytesRead;
        }
        if (offset !== bytes.byteLength) {
          throw new Error("publication file changed during bounded read");
        }
        const extra = Buffer.alloc(1);
        if ((await handle.read(extra, 0, 1, offset)).bytesRead !== 0) {
          throw new Error("publication file exceeds its read limit");
        }
        return bytes;
      } finally {
        await handle.close();
      }
    });
  },
  createExclusiveFile: async (directory: string, leafName: string): Promise<ExclusiveCreatedFile> => {
    if (leafName.length === 0 || leafName === "." || leafName === ".."
        || leafName.includes("/") || leafName.includes("\\")) {
      throw new Error("publication leaf name is invalid");
    }
    const directoryHandle = await openOrdinaryDirectory(directory);
    try {
      if (!(await directoryHandle.stat()).isDirectory()) {
        throw new Error("publication parent is not an ordinary directory");
      }
      const handle = await open(
        `/proc/self/fd/${directoryHandle.fd}/${leafName}`,
        constants.O_RDWR | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
        0o600
      );
      const path = `${directory}${directory.endsWith("/") ? "" : "/"}${leafName}`;
      let closed = false;
      return {
        path,
        writeExact: async (bytes: Buffer) => {
          if (closed) throw new Error("publication exclusive file is closed");
          await handle.truncate(0);
          let offset = 0;
          while (offset < bytes.byteLength) {
            const written = await handle.write(
              bytes,
              offset,
              bytes.byteLength - offset,
              offset
            );
            if (written.bytesWritten === 0) {
              throw new Error("publication exclusive write made no progress");
            }
            offset += written.bytesWritten;
          }
        },
        sync: async () => {
          if (closed) throw new Error("publication exclusive file is closed");
          await handle.sync();
        },
        readBack: async (maximumBytes: number) => {
          if (closed) throw new Error("publication exclusive file is closed");
          if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 0) {
            throw new Error("publication file read limit is invalid");
          }
          const info = await handle.stat();
          if (!info.isFile() || info.size > maximumBytes) {
            throw new Error("publication file exceeds its read limit");
          }
          const bytes = Buffer.alloc(info.size);
          let offset = 0;
          while (offset < bytes.byteLength) {
            const read = await handle.read(bytes, offset, bytes.byteLength - offset, offset);
            if (read.bytesRead === 0) break;
            offset += read.bytesRead;
          }
          if (offset !== bytes.byteLength) {
            throw new Error("publication file changed during bounded read");
          }
          return bytes;
        },
        close: async () => {
          if (closed) return;
          closed = true;
          await handle.close();
        }
      };
    } finally {
      await directoryHandle.close();
    }
  },
  writeExclusive: async (directory: string, leafName: string, bytes: Buffer): Promise<void> => {
    const created = await proofPublicationOperations.createExclusiveFile(directory, leafName);
    try {
      await created.writeExact(bytes);
    } finally {
      await created.close();
    }
  },
  writeExclusiveSynced: async (directory: string, leafName: string, bytes: Buffer): Promise<void> => {
    const created = await proofPublicationOperations.createExclusiveFile(directory, leafName);
    try {
      await created.writeExact(bytes);
      await created.sync();
    } finally {
      await created.close();
    }
  },
  acquireMutationDirectory: async (path: string): Promise<void> => {
    await withOpenedParent(path, async (parent, leafName) => {
      await mkdir(`/proc/self/fd/${parent.fd}/${leafName}`);
    });
  },
    moveDirectory: async (source, destination) => {
    // Destination must be absent — refuse if any entry exists (including empty dirs).
    try {
      await lstat(destination);
      throw new Error("publication destination already exists");
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error
          && (error as { code?: unknown }).code === "ENOENT")) {
        throw error;
      }
    }
    const sourceParent = await openOrdinaryDirectory(dirname(source));
    let destinationParent: Awaited<ReturnType<typeof openOrdinaryDirectory>> | undefined;
    try {
      destinationParent = await openOrdinaryDirectory(dirname(destination));
      await rename(
        `/proc/self/fd/${sourceParent.fd}/${basename(source)}`,
        `/proc/self/fd/${destinationParent.fd}/${basename(destination)}`
      );
    } finally {
      await Promise.all([
        sourceParent.close().catch(() => undefined),
        destinationParent?.close().catch(() => undefined)
      ]);
    }
  },
  promoteDirectoryNoReplace: async (source, destination) => {
    // Exclusive destination directory creation — fails for empty and non-empty existing.
    await withOpenedParent(destination, async (parent, leafName) => {
      await mkdir(`/proc/self/fd/${parent.fd}/${leafName}`);
    });
    const sourceListing = await proofPublicationOperations.list(source, 16);
    if (sourceListing.exceeded) throw new Error("publication source directory is unbounded");
    for (const name of sourceListing.entries) {
      const from = `${source}${sep}${name}`;
      const to = `${destination}${sep}${name}`;
      // Read source then place with O_EXCL so a competing leaf cannot be overwritten.
      const bytes = await proofPublicationOperations.read(from, 8 * 1024 * 1024);
      await proofPublicationOperations.writeExclusive(destination, name, bytes);
      await proofPublicationOperations.syncFile(to);
      // Remove the source leaf after exclusive placement (not ambiguous cleanup).
      const sourceParent = await openOrdinaryDirectory(dirname(from));
      try {
        await removeSourceLeaf(`/proc/self/fd/${sourceParent.fd}/${basename(from)}`);
      } finally {
        await sourceParent.close().catch(() => undefined);
      }
    }
    await proofPublicationOperations.syncDirectory(destination);
    // Source should now be empty; remove it without deleting destination content.
    const remaining = await proofPublicationOperations.list(source, 16);
    if (remaining.entries.length > 0) {
      throw new Error("publication source was not fully promoted");
    }
    await withOpenedParent(source, async (parent, leafName) => {
      await rmdir(`/proc/self/fd/${parent.fd}/${leafName}`);
    });
  },
  syncDirectory: async (path) => {
    const handle = await openOrdinaryDirectory(path);
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  },
  syncFile: async (path) => {
    return withOpenedParent(path, async (parent, leafName) => {
      const handle = await open(
        `/proc/self/fd/${parent.fd}/${leafName}`,
        constants.O_RDONLY | constants.O_NOFOLLOW
      );
      try {
        await handle.sync();
      } finally {
        await handle.close();
      }
    });
  }
});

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
