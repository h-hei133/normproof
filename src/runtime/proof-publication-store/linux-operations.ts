import { constants, type Stats } from "node:fs";
import {
  lstat,
  mkdir,
  open,
  opendir,
  rmdir,
  unlink as removeSourceLeaf,
  type FileHandle
} from "node:fs/promises";
import { isAbsolute, resolve, sep } from "node:path";
import {
  isOrdinaryDirectoryEntry,
  operationLeafPath,
  operationParentPath,
  operationRootRelativeSegments,
  sameEntryIdentity,
  type BoundedDirectoryListing,
  type ExclusiveCreatedFile,
  type ProofPublicationEntrySnapshot,
  type ProofPublicationOperations,
  type ProofPublicationRootAnchor,
  type ProofPublicationRootOperations,
  type ProofPublicationEntryKind,
  validateOperationLeafName
} from "./operations.js";

function descriptorPath(descriptor: number): string {
  return `/proc/self/fd/${descriptor}`;
}

function entryKind(stats: Stats): ProofPublicationEntryKind {
  if (stats.isFile()) return "file";
  if (stats.isDirectory()) return "directory";
  return "other";
}

function snapshot(stats: Stats): ProofPublicationEntrySnapshot {
  return Object.freeze({
    kind: entryKind(stats),
    isSymbolicLink: stats.isSymbolicLink(),
    byteSize: stats.size,
    identity: `${stats.dev}:${stats.ino}`,
    changeIdentity: `${stats.mtimeMs}:${stats.ctimeMs}`
  });
}

function absoluteSegments(path: string): string[] {
  if (!isAbsolute(path) || resolve(path) !== path) {
    throw new Error("publication operation path is not normalized and absolute");
  }
  return path.split(sep).filter(Boolean);
}

async function descendFromDescriptor(
  descriptor: number,
  segments: readonly string[]
): Promise<FileHandle> {
  let handle = await open(
    descriptorPath(descriptor),
    constants.O_RDONLY | constants.O_DIRECTORY
  );
  try {
    for (const segment of segments) {
      const next = await open(
        `${descriptorPath(handle.fd)}/${segment}`,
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

async function openOrdinaryDirectory(path: string): Promise<FileHandle> {
  const anchored = path.match(/^\/proc\/self\/fd\/(\d+)(?:\/(.*))?$/u);
  if (anchored !== null) {
    const segments = (anchored[2] ?? "").split("/").filter(Boolean);
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error("publication operation path contains a dot component");
    }
    return descendFromDescriptor(Number(anchored[1]), segments);
  }
  const root = await open(sep, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    return await descendFromDescriptor(root.fd, absoluteSegments(path));
  } finally {
    await root.close();
  }
}

async function openRootScopedDirectory(
  rootPath: string,
  rootHandle: FileHandle,
  path: string
): Promise<FileHandle> {
  return descendFromDescriptor(
    rootHandle.fd,
    operationRootRelativeSegments(rootPath, path)
  );
}

type OpenDirectory = (path: string) => Promise<FileHandle>;

async function withOpenedParent<T>(
  path: string,
  openDirectory: OpenDirectory,
  operation: (parent: FileHandle, leafName: string) => Promise<T>
): Promise<T> {
  const { parent, leafName } = operationParentPath(path);
  const parentHandle = await openDirectory(parent);
  try {
    return await operation(parentHandle, leafName);
  } finally {
    await parentHandle.close();
  }
}

function createOperations(
  openDirectory: OpenDirectory,
  rootPath?: string
): ProofPublicationRootOperations {
  const operations = {
    stat: async (path: string): Promise<ProofPublicationEntrySnapshot> => {
      if (path === sep || path === rootPath || /^\/proc\/self\/fd\/\d+$/u.test(path)) {
        const handle = await openDirectory(path);
        try {
          return snapshot(await handle.stat());
        } finally {
          await handle.close();
        }
      }
      return withOpenedParent(path, openDirectory, async (parent, leafName) =>
        snapshot(await lstat(`${descriptorPath(parent.fd)}/${leafName}`)));
    },
    makeDirectory: async (path: string, recursive: boolean): Promise<void> => {
      if (recursive) throw new Error("publication directories must be created one level at a time");
      await withOpenedParent(path, openDirectory, async (parent, leafName) => {
        await mkdir(`${descriptorPath(parent.fd)}/${leafName}`);
      });
    },
    list: async (path: string, maximumEntries: number): Promise<BoundedDirectoryListing> => {
      if (!Number.isSafeInteger(maximumEntries) || maximumEntries < 0) {
        throw new Error("publication directory listing limit is invalid");
      }
      const handle = await openDirectory(path);
      try {
        const entries: string[] = [];
        const directory = await opendir(descriptorPath(handle.fd));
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
    read: async (path: string, maximumBytes: number): Promise<Buffer> => {
      if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 0) {
        throw new Error("publication file read limit is invalid");
      }
      return withOpenedParent(path, openDirectory, async (parent, leafName) => {
        const handle = await open(
          `${descriptorPath(parent.fd)}/${leafName}`,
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
            const result = await handle.read(bytes, offset, bytes.byteLength - offset, offset);
            if (result.bytesRead === 0) break;
            offset += result.bytesRead;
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
    createExclusiveFile: async (
      directory: string,
      leafName: string
    ): Promise<ExclusiveCreatedFile> => {
      validateOperationLeafName(leafName);
      const directoryHandle = await openDirectory(directory);
      try {
        if (!(await directoryHandle.stat()).isDirectory()) {
          throw new Error("publication parent is not an ordinary directory");
        }
        const handle = await open(
          `${descriptorPath(directoryHandle.fd)}/${leafName}`,
          constants.O_RDWR | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
          0o600
        );
        const path = operationLeafPath(directory, leafName);
        let closed = false;
        return {
          path,
          writeExact: async (bytes: Buffer) => {
            if (closed) throw new Error("publication exclusive file is closed");
            await handle.truncate(0);
            let offset = 0;
            while (offset < bytes.byteLength) {
              const result = await handle.write(
                bytes,
                offset,
                bytes.byteLength - offset,
                offset
              );
              if (result.bytesWritten === 0) {
                throw new Error("publication exclusive write made no progress");
              }
              offset += result.bytesWritten;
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
              const result = await handle.read(bytes, offset, bytes.byteLength - offset, offset);
              if (result.bytesRead === 0) break;
              offset += result.bytesRead;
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
      const created = await operations.createExclusiveFile(directory, leafName);
      try {
        await created.writeExact(bytes);
      } finally {
        await created.close();
      }
    },
    writeExclusiveSynced: async (
      directory: string,
      leafName: string,
      bytes: Buffer
    ): Promise<void> => {
      const created = await operations.createExclusiveFile(directory, leafName);
      try {
        await created.writeExact(bytes);
        await created.sync();
      } finally {
        await created.close();
      }
    },
    promoteDirectoryNoReplace: async (source: string, destination: string): Promise<void> => {
      await withOpenedParent(destination, openDirectory, async (parent, leafName) => {
        await mkdir(`${descriptorPath(parent.fd)}/${leafName}`);
      });
      const sourceListing = await operations.list(source, 16);
      if (sourceListing.exceeded) throw new Error("publication source directory is unbounded");
      for (const name of sourceListing.entries) {
        const from = `${source}${sep}${name}`;
        const to = `${destination}${sep}${name}`;
        const bytes = await operations.read(from, 8 * 1024 * 1024);
        await operations.writeExclusive(destination, name, bytes);
        await operations.syncFile(to);
        await withOpenedParent(from, openDirectory, async (parent, leafName) => {
          await removeSourceLeaf(`${descriptorPath(parent.fd)}/${leafName}`);
        });
      }
      await operations.syncDirectory(destination);
      const remaining = await operations.list(source, 16);
      if (remaining.entries.length > 0) {
        throw new Error("publication source was not fully promoted");
      }
      await withOpenedParent(source, openDirectory, async (parent, leafName) => {
        await rmdir(`${descriptorPath(parent.fd)}/${leafName}`);
      });
    },
    removeLeaf: async (directory: string, leafName: string): Promise<void> => {
      validateOperationLeafName(leafName);
      const directoryHandle = await openDirectory(directory);
      try {
        await removeSourceLeaf(`${descriptorPath(directoryHandle.fd)}/${leafName}`);
      } finally {
        await directoryHandle.close();
      }
    },
    syncDirectory: async (path: string): Promise<void> => {
      const handle = await openDirectory(path);
      try {
        await handle.sync();
      } finally {
        await handle.close();
      }
    },
    syncFile: async (path: string): Promise<void> => {
      await withOpenedParent(path, openDirectory, async (parent, leafName) => {
        const handle = await open(
          `${descriptorPath(parent.fd)}/${leafName}`,
          constants.O_RDONLY | constants.O_NOFOLLOW
        );
        try {
          await handle.sync();
        } finally {
          await handle.close();
        }
      });
    }
  } satisfies ProofPublicationRootOperations;
  return Object.freeze(operations);
}

async function createRootAnchor(
  rootPath: string,
  rootHandle: FileHandle
): Promise<ProofPublicationRootAnchor> {
  const openedSnapshot = snapshot(await rootHandle.stat());
  let closed = false;
  const operations = createOperations(
    (path) => openRootScopedDirectory(rootPath, rootHandle, path),
    rootPath
  );
  return Object.freeze({
    operations,
    confirmRoot: async (path: string): Promise<boolean> => {
      if (closed || path !== rootPath) return false;
      let current: FileHandle | undefined;
      try {
        current = await openOrdinaryDirectory(path);
        const currentSnapshot = snapshot(await current.stat());
        return isOrdinaryDirectoryEntry(currentSnapshot)
          && sameEntryIdentity(openedSnapshot, currentSnapshot);
      } catch {
        return false;
      } finally {
        await current?.close().catch(() => undefined);
      }
    },
    close: async (): Promise<void> => {
      if (closed) return;
      closed = true;
      await rootHandle.close();
    }
  });
}

const rootOperations = createOperations(openOrdinaryDirectory);

export const linuxProofPublicationOperations: ProofPublicationOperations = Object.freeze({
  ...rootOperations,
  openRoot: async (path: string): Promise<ProofPublicationRootAnchor> => {
    const rootHandle = await openOrdinaryDirectory(path);
    try {
      return await createRootAnchor(path, rootHandle);
    } catch (error) {
      await rootHandle.close().catch(() => undefined);
      throw error;
    }
  }
});
