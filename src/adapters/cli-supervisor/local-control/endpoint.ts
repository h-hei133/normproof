import { randomBytes } from "node:crypto";
import {
  chmod,
  link,
  lstat,
  mkdir,
  mkdtemp,
  open,
  readFile,
  readdir,
  rmdir,
  unlink
} from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { hostname, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { createServer, type Server, type Socket } from "node:net";
import {
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr
} from "../../../contracts/v2/common.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../../../runtime/run-records/record-paths.js";
import {
  inspectLinuxProcessStartIdentity,
  inspectProcessPresence
} from "../session-lifecycle/lease.js";

export const LOCAL_CONTROL_ENDPOINT_SCHEMA = "normproof.local-control.endpoint";
export const LOCAL_CONTROL_DESCRIPTOR_FILE = "local-control-endpoint.json";
export const LOCAL_CONTROL_SOCKET_FILE = "control.sock";
export const MAX_LOCAL_CONTROL_SOCKET_PATH_BYTES = 107;
export const MAX_LOCAL_CONTROL_DESCRIPTOR_BYTES = 16 * 1024;
export const LOCAL_CONTROL_CLEANUP_TIMEOUT_MS = 2_000;

const DESCRIPTOR_KEYS = new Set([
  "schema",
  "runId",
  "sessionId",
  "hostName",
  "userId",
  "processId",
  "processStartIdentity",
  "socketPath",
  "endpointId",
  "controlSecret",
  "createdAt",
  "proofEvidence",
  "proofTruth"
]);

export type LocalControlEndpointDescriptor = {
  schema: typeof LOCAL_CONTROL_ENDPOINT_SCHEMA;
  runId: string;
  sessionId: string;
  hostName: string;
  userId: number;
  processId: number;
  processStartIdentity: number;
  socketPath: string;
  endpointId: string;
  controlSecret: string;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
};

export type LocalControlCleanupResult =
  | { status: "confirmed" }
  | { status: "failed"; error: string };

export class LocalControlEndpointSetupError extends Error {
  readonly cleanupUncertain: boolean;

  constructor(message: string, cleanupUncertain: boolean) {
    super(message);
    this.name = "LocalControlEndpointSetupError";
    this.cleanupUncertain = cleanupUncertain;
  }
}

export type LocalControlConnectionHandler = (socket: Socket) => void;

export type LocalControlEndpoint = {
  descriptor: LocalControlEndpointDescriptor;
  descriptorPath: string;
  socketPath: string;
  setAccepting: (accepting: boolean) => void;
  close: (waitForOperations?: () => Promise<boolean>) => Promise<LocalControlCleanupResult>;
};

type EndpointOwnerState = "live" | "stale" | "uncertain" | "foreign";

type DirectoryIdentity = {
  dev: number;
  ino: number;
  uid: number;
  mode: number;
};

type RuntimeDirectory = {
  directory: string;
  endpointDirectory: string;
  endpointIdentity: DirectoryIdentity;
};

function userId(): number {
  const value = process.getuid?.();
  if (value === undefined || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("local control requires a supported local user identity");
  }
  return value;
}

function ownerOnly(stats: { uid: number; mode: number }, label: string): void {
  if (stats.uid !== userId()) throw new Error(`${label} is owned by another user`);
  if ((stats.mode & 0o077) !== 0) throw new Error(`${label} is accessible by another user`);
}

function directoryIdentity(stats: {
  dev: number;
  ino: number;
  uid: number;
  mode: number;
}): DirectoryIdentity {
  return { dev: stats.dev, ino: stats.ino, uid: stats.uid, mode: stats.mode };
}

function sameDirectory(left: DirectoryIdentity, right: DirectoryIdentity): boolean {
  return left.dev === right.dev
    && left.ino === right.ino
    && left.uid === right.uid
    && left.mode === right.mode;
}

function sameResource(left: DirectoryIdentity, right: DirectoryIdentity): boolean {
  return left.dev === right.dev
    && left.ino === right.ino
    && left.uid === right.uid;
}

async function resourceIdentity(path: string, label: string): Promise<DirectoryIdentity> {
  const stats = await lstat(path);
  if (stats.isSymbolicLink()) throw new Error(`${label} is a symbolic link`);
  return directoryIdentity(stats);
}

async function unlinkIfUnchanged(
  path: string,
  expected: DirectoryIdentity,
  label: string
): Promise<boolean> {
  let current: DirectoryIdentity;
  try {
    current = await resourceIdentity(path, label);
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
  if (!sameResource(expected, current)) throw new Error(`${label} changed during cleanup`);
  await unlink(path);
  return true;
}

function sameDescriptor(left: LocalControlEndpointDescriptor, right: LocalControlEndpointDescriptor): boolean {
  return left.schema === right.schema
    && left.runId === right.runId
    && left.sessionId === right.sessionId
    && left.hostName === right.hostName
    && left.userId === right.userId
    && left.processId === right.processId
    && left.processStartIdentity === right.processStartIdentity
    && left.socketPath === right.socketPath
    && left.endpointId === right.endpointId
    && left.controlSecret === right.controlSecret
    && left.createdAt === right.createdAt
    && left.proofEvidence === right.proofEvidence
    && left.proofTruth === right.proofTruth;
}

function validateDirectorySecurity(
  stats: { uid: number; mode: number },
  label: string,
  requireOwner: boolean,
  final: boolean
): void {
  const currentUser = userId();
  if (stats.uid !== currentUser && stats.uid !== 0) {
    throw new Error(`${label} has an unsafe owner`);
  }
  const writableByOther = (stats.mode & 0o022) !== 0;
  if (writableByOther && (stats.mode & 0o1000) === 0) {
    throw new Error(`${label} is writable by another user without sticky protection`);
  }
  if (final && requireOwner) ownerOnly(stats, label);
}

async function validateDirectory(
  path: string,
  label: string,
  requireOwner = true
): Promise<DirectoryIdentity> {
  if (!isAbsolute(path)) throw new Error(`${label} must be absolute`);
  const absolute = resolve(path);
  const pieces = absolute.split(sep).filter(Boolean);
  let finalStats: DirectoryIdentity | null = null;
  let current: string = sep;
  for (const piece of pieces) {
    current = join(current, piece);
    const stats = await lstat(current);
    if (stats.isSymbolicLink()) throw new Error(`${label} contains a symbolic link`);
    if (!stats.isDirectory()) throw new Error(`${label} contains a non-directory component`);
    const identity = directoryIdentity(stats);
    validateDirectorySecurity(stats, label, requireOwner, current === absolute);
    if (current === absolute) finalStats = identity;
  }
  if (finalStats === null) {
    const stats = await lstat(absolute);
    if (!stats.isDirectory()) throw new Error(`${label} is not a directory`);
    validateDirectorySecurity(stats, label, requireOwner, true);
    finalStats = directoryIdentity(stats);
  }
  return finalStats;
}

async function removeDirectoryIfUnchanged(
  path: string,
  expected: DirectoryIdentity | null,
  label: string
): Promise<void> {
  let stats;
  try {
    stats = await lstat(path);
  } catch (error) {
    if (isMissing(error)) return;
    throw error;
  }
  if (!stats.isDirectory()) throw new Error(`${label} is no longer a directory`);
  const current = directoryIdentity(stats);
  if (expected !== null && !sameDirectory(expected, current)) {
    throw new Error(`${label} changed during cleanup`);
  }
  ownerOnly(stats, label);
  const entries = await readdir(path);
  if (entries.length > 0) throw new Error(`${label} is not empty`);
  await rmdir(path);
}

async function createRuntimeDirectory(input: { runtimeDirectory?: string }): Promise<RuntimeDirectory> {
  const candidates = input.runtimeDirectory !== undefined
    ? [input.runtimeDirectory]
    : [process.env.XDG_RUNTIME_DIR, tmpdir()].filter((value): value is string => value !== undefined);
  let lastError: unknown = new Error("no local runtime directory is available");
  for (const candidate of candidates) {
    let endpointDirectory: string | null = null;
    let endpointIdentity: DirectoryIdentity | null = null;
    try {
      const isSystemTemp = input.runtimeDirectory === undefined && resolve(candidate) === resolve(tmpdir());
      const parentIdentity = await validateDirectory(candidate, "local control runtime directory", !isSystemTemp);
      endpointDirectory = await mkdtemp(join(resolve(candidate), "np-control-"));
      endpointIdentity = directoryIdentity(await lstat(endpointDirectory));
      await chmod(endpointDirectory, 0o700);
      const currentParentIdentity = await validateDirectory(
        candidate,
        "local control runtime directory",
        !isSystemTemp
      );
      if (!sameDirectory(parentIdentity, currentParentIdentity)) {
        throw new Error("local control runtime directory changed during endpoint creation");
      }
      const validatedEndpointIdentity = await validateDirectory(
        endpointDirectory,
        "local control endpoint directory"
      );
      return {
        directory: resolve(candidate),
        endpointDirectory,
        endpointIdentity: validatedEndpointIdentity
      };
    } catch (error) {
      if (endpointDirectory !== null) {
        try {
          if (endpointIdentity === null) {
            throw new Error("local control endpoint directory identity is unavailable");
          }
          await removeDirectoryIfUnchanged(
            endpointDirectory,
            endpointIdentity,
            "local control endpoint directory"
          );
        } catch (cleanupError) {
          throw new LocalControlEndpointSetupError(
            `${String(error)}; local control runtime directory cleanup is uncertain: ${String(cleanupError)}`,
            true
          );
        }
      }
      lastError = error;
    }
  }
  throw new LocalControlEndpointSetupError(
    `local control runtime directory unavailable: ${String(lastError)}`,
    false
  );
}

function validateSocketPathText(path: string): void {
  if (!isAbsolute(path) || path.includes("\0")) throw new Error("local control socket path is unsafe");
  if (basename(path) !== LOCAL_CONTROL_SOCKET_FILE) {
    throw new Error("local control socket filename is unsafe");
  }
  if (Buffer.byteLength(path, "utf8") > MAX_LOCAL_CONTROL_SOCKET_PATH_BYTES) {
    throw new Error("local control socket path is too long");
  }
}

async function validateSocketPath(
  path: string,
  requirePresent: boolean
): Promise<DirectoryIdentity | null> {
  validateSocketPathText(path);
  await validateDirectory(dirname(path), "local control socket directory");
  try {
    const stats = await lstat(path);
    if (!stats.isSocket()) throw new Error("local control endpoint is not a socket");
    ownerOnly(stats, "local control socket");
    return directoryIdentity(stats);
  } catch (error) {
    if (!requirePresent && isMissing(error)) return null;
    throw error;
  }
}

async function socketResourceIdentity(path: string): Promise<DirectoryIdentity> {
  const stats = await lstat(path);
  if (stats.isSymbolicLink() || !stats.isSocket()) {
    throw new Error("local control endpoint is not an ordinary socket");
  }
  return directoryIdentity(stats);
}

function isMissing(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

function isAlreadyExists(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "EEXIST";
}

function isNotEmpty(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "ENOTEMPTY";
}

function parseDescriptor(value: unknown): LocalControlEndpointDescriptor {
  const record = requireObj(value, "local control endpoint descriptor");
  rejectUnknown(record, DESCRIPTOR_KEYS, "local control endpoint descriptor");
  if (record.schema !== LOCAL_CONTROL_ENDPOINT_SCHEMA) {
    throw new Error("local control endpoint descriptor schema is unsupported");
  }
  const processId = requireInt(record.processId, "local control endpoint descriptor.processId");
  if (processId <= 0) throw new Error("local control endpoint descriptor.processId must be positive");
  const processStartIdentity = requireInt(
    record.processStartIdentity,
    "local control endpoint descriptor.processStartIdentity"
  );
  if (processStartIdentity < 0) throw new Error("local control process start identity is invalid");
  const user = requireInt(record.userId, "local control endpoint descriptor.userId");
  if (user < 0) throw new Error("local control endpoint descriptor.userId is invalid");
  const socketPath = requireStr(record.socketPath, "local control endpoint descriptor.socketPath");
  validateSocketPathText(socketPath);
  const hostName = requireStr(record.hostName, "local control endpoint descriptor.hostName");
  if (hostName.length > 255) throw new Error("local control endpoint descriptor.hostName is too long");
  const controlSecret = requireHash(
    record.controlSecret,
    "local control endpoint descriptor.controlSecret"
  );
  if (controlSecret.length !== 64) throw new Error("local control control secret has invalid size");
  return {
    schema: LOCAL_CONTROL_ENDPOINT_SCHEMA,
    runId: requireCompactId(record.runId, "local control endpoint descriptor.runId"),
    sessionId: requireCompactId(record.sessionId, "local control endpoint descriptor.sessionId"),
    hostName,
    userId: user,
    processId,
    processStartIdentity,
    socketPath,
    endpointId: requireCompactId(record.endpointId, "local control endpoint descriptor.endpointId"),
    controlSecret,
    createdAt: requireIsoTimestamp(record.createdAt, "local control endpoint descriptor.createdAt"),
    proofEvidence: requireFalse(record.proofEvidence, "local control endpoint descriptor.proofEvidence"),
    proofTruth: requireFalse(record.proofTruth, "local control endpoint descriptor.proofTruth")
  };
}

async function readDescriptorFile(
  path: string
): Promise<{ status: "missing" } | { status: "ok"; descriptor: LocalControlEndpointDescriptor } | { status: "invalid"; error: string }> {
  let stats;
  try {
    stats = await lstat(path);
  } catch (error) {
    if (isMissing(error)) return { status: "missing" };
    return { status: "invalid", error: String(error) };
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    return { status: "invalid", error: "local control descriptor is not an ordinary file" };
  }
  try {
    ownerOnly(stats, "local control descriptor");
    if (stats.size > MAX_LOCAL_CONTROL_DESCRIPTOR_BYTES) {
      return { status: "invalid", error: "local control descriptor is too large" };
    }
    const text = await readFile(path, "utf8");
    return { status: "ok", descriptor: parseDescriptor(JSON.parse(text)) };
  } catch (error) {
    return { status: "invalid", error: String(error) };
  }
}

async function syncDirectory(path: string): Promise<void> {
  const directoryHandle = await open(dirname(path), fsConstants.O_RDONLY | fsConstants.O_DIRECTORY);
  try {
    await directoryHandle.sync();
  } finally {
    await directoryHandle.close();
  }
}

async function writeDescriptorExclusive(path: string, descriptor: LocalControlEndpointDescriptor): Promise<void> {
  const directory = dirname(path);
  const tempPath = join(
    directory,
    `.${LOCAL_CONTROL_DESCRIPTOR_FILE}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`
  );
  const content = Buffer.from(`${JSON.stringify(descriptor, null, 2)}\n`, "utf8");
  if (content.byteLength > MAX_LOCAL_CONTROL_DESCRIPTOR_BYTES) {
    throw new Error("local control descriptor is too large");
  }
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  let temporaryCreated = false;
  let temporaryIdentity: DirectoryIdentity | null = null;
  let descriptorInstalled = false;
  let descriptorIdentity: DirectoryIdentity | null = null;
  let primaryError: unknown = null;
  let cleanupError: unknown = null;
  let temporaryRemoved = false;
  try {
    handle = await open(tempPath, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL, 0o600);
    temporaryCreated = true;
    temporaryIdentity = await resourceIdentity(tempPath, "local control descriptor temporary file");
    let offset = 0;
    while (offset < content.byteLength) {
      const written = await handle.write(content, offset, content.byteLength - offset, offset);
      if (written.bytesWritten <= 0) throw new Error("local control descriptor write made no progress");
      offset += written.bytesWritten;
    }
    await handle.sync();
    await handle.close();
    handle = null;
    await chmod(tempPath, 0o600);
    await link(tempPath, path);
    descriptorInstalled = true;
    descriptorIdentity = await resourceIdentity(path, "local control descriptor");
    await syncDirectory(path);
  } catch (error) {
    primaryError = error;
  }

  if (handle !== null) {
    try {
      await handle.close();
      handle = null;
    } catch (error) {
      cleanupError ??= error;
    }
  }
  if (temporaryCreated) {
    try {
      if (temporaryIdentity === null) {
        throw new Error("local control descriptor temporary file identity is unavailable");
      }
      temporaryRemoved = await unlinkIfUnchanged(
        tempPath,
        temporaryIdentity,
        "local control descriptor temporary file"
      );
    } catch (error) {
      if (!isMissing(error)) cleanupError ??= error;
    }
  }
  if (temporaryRemoved) {
    try {
      await syncDirectory(path);
    } catch (error) {
      cleanupError ??= error;
    }
  }
  if (descriptorInstalled && (primaryError !== null || cleanupError !== null)) {
    try {
      if (descriptorIdentity === null) {
        throw new Error("local control descriptor identity is unavailable");
      }
      const currentIdentity = await resourceIdentity(path, "local control descriptor");
      if (!sameDirectory(descriptorIdentity, currentIdentity)) {
        throw new Error("local control descriptor changed during rollback");
      }
      const stored = await readDescriptorFile(path);
      if (stored.status === "ok" && sameDescriptor(stored.descriptor, descriptor)) {
        await unlinkIfUnchanged(path, descriptorIdentity, "local control descriptor");
        await syncDirectory(path);
      } else if (stored.status !== "missing") {
        throw new Error("local control descriptor changed during rollback");
      }
    } catch (error) {
      cleanupError = new Error(
        `${cleanupError === null ? "descriptor transaction cleanup failed" : String(cleanupError)}; descriptor rollback failed: ${String(error)}`
      );
    }
  }
  if (cleanupError !== null) {
    throw new LocalControlEndpointSetupError(
      `${primaryError === null ? "local control descriptor transaction failed" : String(primaryError)}; local control descriptor cleanup is uncertain: ${String(cleanupError)}`,
      true
    );
  }
  if (primaryError !== null) throw primaryError;
}

async function inspectEndpointOwner(descriptor: LocalControlEndpointDescriptor): Promise<EndpointOwnerState> {
  if (descriptor.hostName !== hostname() || descriptor.userId !== userId()) return "foreign";
  const presence = inspectProcessPresence(descriptor.processId);
  if (presence.status === "absent") return "stale";
  if (presence.status === "inspection_failed") return "uncertain";
  const start = inspectLinuxProcessStartIdentity(descriptor.processId);
  if (start.status === "absent") return "stale";
  if (start.status === "inspection_failed") return "uncertain";
  return start.processStartIdentity === descriptor.processStartIdentity ? "live" : "stale";
}

async function removeStaleResources(
  runRoot: string,
  descriptorPath: string,
  descriptor: LocalControlEndpointDescriptor
): Promise<void> {
  void runRoot;
  let runtimeIdentity: DirectoryIdentity | null = null;
  let socketIdentity: DirectoryIdentity | null = null;
  let socketRemoved = false;
  let descriptorRemoved = false;
  let runtimeRemoved = false;

  const confirmDescriptor = async (): Promise<void> => {
    const currentIdentity = await resourceIdentity(descriptorPath, "stale endpoint descriptor");
    if (!sameResource(currentIdentity, descriptorIdentity)) {
      throw new Error("stale endpoint descriptor changed during cleanup");
    }
    const current = await readDescriptorFile(descriptorPath);
    if (current.status !== "ok" || !sameDescriptor(current.descriptor, descriptor)) {
      throw new Error("stale endpoint descriptor changed during cleanup");
    }
  };

  const confirmRuntime = async (): Promise<DirectoryIdentity> => {
    const current = await validateDirectory(
      dirname(descriptor.socketPath),
      "stale endpoint runtime directory"
    );
    if (runtimeIdentity === null || !sameDirectory(runtimeIdentity, current)) {
      throw new Error("stale endpoint runtime directory changed during cleanup");
    }
    return current;
  };

  const expectedRuntimeEntries = (): string[] =>
    socketIdentity === null ? [] : [basename(descriptor.socketPath)];

  const requireExpectedRuntimeEntries = async (expected: readonly string[]): Promise<void> => {
    await confirmRuntime();
    const entries = await readdir(dirname(descriptor.socketPath));
    if (
      entries.length !== expected.length
      || entries.some((entry) => !expected.includes(entry))
    ) {
      throw new Error("stale endpoint runtime directory is not empty");
    }
  };

  const descriptorIdentity = await resourceIdentity(
    descriptorPath,
    "stale endpoint descriptor"
  );
  try {
    runtimeIdentity = await validateDirectory(dirname(descriptor.socketPath), "stale endpoint socket directory");
    socketIdentity = await validateSocketPath(descriptor.socketPath, false);
    await requireExpectedRuntimeEntries(expectedRuntimeEntries());
  } catch (error) {
    if (!isMissing(error)) throw error;
  }

  try {
    await confirmDescriptor();
    if (runtimeIdentity !== null && socketIdentity !== null) {
      await requireExpectedRuntimeEntries([basename(descriptor.socketPath)]);
      const currentSocket = await socketResourceIdentity(descriptor.socketPath);
      if (!sameResource(socketIdentity, currentSocket)) {
        throw new Error("stale endpoint socket changed during cleanup");
      }
      if (!await unlinkIfUnchanged(descriptor.socketPath, socketIdentity, "stale endpoint socket")) {
        throw new Error("stale endpoint socket changed during cleanup");
      }
      socketRemoved = true;
    }

    await confirmDescriptor();
    if (!await unlinkIfUnchanged(descriptorPath, descriptorIdentity, "stale endpoint descriptor")) {
      throw new Error("stale endpoint descriptor changed during cleanup");
    }
    descriptorRemoved = true;

    if (runtimeIdentity !== null) {
      await requireExpectedRuntimeEntries([]);
      await rmdir(dirname(descriptor.socketPath));
      runtimeRemoved = true;
    }
  } catch (error) {
    if (socketRemoved || descriptorRemoved || runtimeRemoved) {
      throw new LocalControlEndpointSetupError(
        "local control stale endpoint cleanup is uncertain after a resource was removed",
        true
      );
    }
    throw error;
  }
}

async function prepareStaleState(runRoot: string, descriptorPath: string): Promise<void> {
  const existing = await readDescriptorFile(descriptorPath);
  if (existing.status === "missing") return;
  if (existing.status === "invalid") throw new Error(existing.error);
  const owner = await inspectEndpointOwner(existing.descriptor);
  if (owner === "live") throw new Error("local control endpoint is owned by a live Supervisor");
  if (owner === "foreign") throw new Error("local control endpoint belongs to another local identity");
  if (owner === "uncertain") throw new Error("local control endpoint ownership is uncertain");
  await removeStaleResources(runRoot, descriptorPath, existing.descriptor);
}

async function closeServer(server: Server, sockets: Set<Socket>): Promise<boolean> {
  let closed = false;
  const closePromise = new Promise<void>((resolveClose) => {
    try {
      server.close(() => {
        closed = true;
        resolveClose();
      });
    } catch (error) {
      if ((error as { code?: unknown }).code === "ERR_SERVER_NOT_RUNNING") {
        closed = true;
        resolveClose();
      } else {
        resolveClose();
      }
    }
  });
  for (const socket of sockets) {
    if (!socket.destroyed) socket.end();
  }
  const waitForClose = async (): Promise<boolean> => {
    const deadline = Date.now() + LOCAL_CONTROL_CLEANUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (closed && sockets.size === 0) return true;
      if (!closed) {
        let timer: NodeJS.Timeout | null = null;
        const tick = new Promise<void>((resolveTick) => {
          timer = setTimeout(resolveTick, 25);
        });
        await Promise.race([closePromise, tick]);
        if (timer !== null) clearTimeout(timer);
      } else {
        await new Promise<void>((resolveTick) => setTimeout(resolveTick, 25));
      }
    }
    return closed && sockets.size === 0;
  };
  await waitForClose();
  if (!closed || sockets.size > 0) {
    for (const socket of sockets) socket.destroy();
    await waitForClose();
  }
  return closed && sockets.size === 0;
}

export async function readLocalControlEndpointDescriptor(input: {
  runRoot: string;
  requireSocket?: boolean;
}): Promise<LocalControlEndpointDescriptor> {
  const path = resolveContainedRecordPath(input.runRoot, LOCAL_CONTROL_DESCRIPTOR_FILE);
  await assertPhysicalPathContained(input.runRoot, path);
  const stored = await readDescriptorFile(path);
  if (stored.status === "missing") throw new Error("local control endpoint descriptor is missing");
  if (stored.status === "invalid") throw new Error(stored.error);
  await validateSocketPath(stored.descriptor.socketPath, input.requireSocket ?? true);
  return stored.descriptor;
}

export async function createLocalControlEndpoint(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  onConnection: LocalControlConnectionHandler;
  runtimeDirectory?: string;
}): Promise<LocalControlEndpoint> {
  const runRoot = resolve(input.runRoot);
  const descriptorPath = resolveContainedRecordPath(runRoot, LOCAL_CONTROL_DESCRIPTOR_FILE);
  await assertPhysicalPathContained(runRoot, descriptorPath);
  await prepareStaleState(runRoot, descriptorPath);

  const runtime = await createRuntimeDirectory({ runtimeDirectory: input.runtimeDirectory });
  const socketPath = join(runtime.endpointDirectory, LOCAL_CONTROL_SOCKET_FILE);
  try {
    validateSocketPathText(socketPath);
  } catch (error) {
    try {
      await removeDirectoryIfUnchanged(
        runtime.endpointDirectory,
        runtime.endpointIdentity,
        "local control endpoint directory"
      );
    } catch (cleanupError) {
      throw new LocalControlEndpointSetupError(
        `${String(error)}; local control endpoint cleanup is uncertain: ${String(cleanupError)}`,
        true
      );
    }
    throw error;
  }
  const start = inspectLinuxProcessStartIdentity(process.pid);
  if (start.status !== "present") {
    try {
      await removeDirectoryIfUnchanged(
        runtime.endpointDirectory,
        runtime.endpointIdentity,
        "local control endpoint directory"
      );
    } catch (cleanupError) {
      throw new LocalControlEndpointSetupError(
        `current Supervisor process identity is unavailable; local control endpoint cleanup is uncertain: ${String(cleanupError)}`,
        true
      );
    }
    throw new Error("current Supervisor process identity is unavailable");
  }
  const descriptor: LocalControlEndpointDescriptor = {
    schema: LOCAL_CONTROL_ENDPOINT_SCHEMA,
    runId: requireCompactId(input.runId, "local control endpoint.runId"),
    sessionId: requireCompactId(input.sessionId, "local control endpoint.sessionId"),
    hostName: hostname(),
    userId: userId(),
    processId: process.pid,
    processStartIdentity: start.processStartIdentity,
    socketPath,
    endpointId: `endpoint_${randomBytes(12).toString("hex")}`,
    controlSecret: randomBytes(32).toString("hex"),
    createdAt: new Date().toISOString(),
    proofEvidence: false,
    proofTruth: false
  };

  const sockets = new Set<Socket>();
  let accepting = true;
  let serverListening = false;
  let serverError: string | null = null;
  let listenReject: ((reason?: unknown) => void) | null = null;
  let socketIdentity: DirectoryIdentity | null = null;
  let descriptorIdentity: DirectoryIdentity | null = null;
  let cleanupPromise: Promise<LocalControlCleanupResult> | null = null;
  const server = createServer({ allowHalfOpen: true });
  const onServerError = (error: unknown): void => {
    if (!serverListening) {
      listenReject?.(error);
      return;
    }
    serverError ??= `local control server error: ${String(error)}`;
    accepting = false;
  };
  server.on("error", onServerError);
  server.on("connection", (socket) => {
    sockets.add(socket);
    const onSocketError = (): void => undefined;
    socket.on("error", onSocketError);
    socket.once("close", () => {
      socket.off("error", onSocketError);
      sockets.delete(socket);
    });
    if (!accepting) {
      socket.end();
      return;
    }
    try {
      input.onConnection(socket);
    } catch (error) {
      void error;
      socket.destroy();
    }
  });
  let resolveListening: (() => void) | null = null;
  const onListening = (): void => {
    serverListening = true;
    resolveListening?.();
  };
  try {
    await new Promise<void>((resolveListen, rejectListenPromise) => {
      resolveListening = resolveListen;
      listenReject = rejectListenPromise;
      server.once("listening", onListening);
      server.listen(socketPath);
    });
    resolveListening = null;
    listenReject = null;
  } catch (error) {
    server.off("listening", onListening);
    resolveListening = null;
    listenReject = null;
    const listenerClosed = await closeServer(server, sockets);
    if (listenerClosed) {
      serverListening = false;
      server.off("error", onServerError);
    }
    if (!listenerClosed) {
      throw new LocalControlEndpointSetupError(
        `${String(error)}; local control endpoint cleanup is uncertain`,
        true
      );
    }
    let cleanupError: string | null = null;
    try {
      if (socketIdentity !== null) {
        await unlinkIfUnchanged(socketPath, socketIdentity, "local control socket");
      } else {
        try {
          await lstat(socketPath);
          cleanupError = "local control socket identity is unavailable";
        } catch (cleanupFailure) {
          if (!isMissing(cleanupFailure)) cleanupError = String(cleanupFailure);
        }
      }
    } catch (cleanupFailure) {
      cleanupError = String(cleanupFailure);
    }
    try {
      await removeDirectoryIfUnchanged(
        runtime.endpointDirectory,
        runtime.endpointIdentity,
        "local control endpoint directory"
      );
    } catch (directoryError) {
      cleanupError ??= String(directoryError);
    }
    if (cleanupError !== null) {
      throw new LocalControlEndpointSetupError(
        `${String(error)}; local control endpoint cleanup is uncertain: ${cleanupError}`,
        true
      );
    }
    throw error;
  }
  try {
    socketIdentity = await socketResourceIdentity(socketPath);
    await chmod(socketPath, 0o600);
    const validatedSocketIdentity = await validateSocketPath(socketPath, true);
    if (
      validatedSocketIdentity === null
      || !sameResource(socketIdentity, validatedSocketIdentity)
    ) {
      throw new Error("local control socket changed during endpoint creation");
    }
    await writeDescriptorExclusive(descriptorPath, descriptor);
    descriptorIdentity = await resourceIdentity(descriptorPath, "local control descriptor");
    if (serverError !== null) throw new Error(serverError);
  } catch (error) {
    accepting = false;
    const listenerClosed = await closeServer(server, sockets);
    if (listenerClosed) {
      serverListening = false;
      server.off("error", onServerError);
      let cleanupError: string | null = null;
      if (serverError !== null) cleanupError = serverError;
      try {
        if (socketIdentity === null) {
          throw new Error("local control socket identity is unavailable");
        }
        await unlinkIfUnchanged(socketPath, socketIdentity, "local control socket");
      } catch (cleanupFailure) {
        if (!isMissing(cleanupFailure)) cleanupError = String(cleanupFailure);
      }
      if (descriptorIdentity !== null) {
        try {
          const stored = await readDescriptorFile(descriptorPath);
          if (stored.status !== "ok" || !sameDescriptor(stored.descriptor, descriptor)) {
            throw new Error("local control descriptor changed during cleanup");
          }
          await unlinkIfUnchanged(descriptorPath, descriptorIdentity, "local control descriptor");
        } catch (cleanupFailure) {
          if (!isMissing(cleanupFailure)) cleanupError ??= String(cleanupFailure);
        }
      } else {
        try {
          const stored = await readDescriptorFile(descriptorPath);
          if (stored.status !== "missing") {
            cleanupError ??= "local control descriptor identity is unavailable";
          }
        } catch (cleanupFailure) {
          if (!isMissing(cleanupFailure)) cleanupError ??= String(cleanupFailure);
        }
      }
      try {
        await removeDirectoryIfUnchanged(
          runtime.endpointDirectory,
          runtime.endpointIdentity,
          "local control endpoint directory"
        );
      } catch (cleanupFailure) {
        if (!isMissing(cleanupFailure)) cleanupError ??= String(cleanupFailure);
      }
      if (cleanupError !== null) {
        throw new LocalControlEndpointSetupError(
          `${String(error)}; local control endpoint cleanup is uncertain: ${cleanupError}`,
          true
        );
      }
      throw error;
    } else {
      throw new LocalControlEndpointSetupError(
        `${String(error)}; local control endpoint cleanup is uncertain`,
        true
      );
    }
  }

  return {
    descriptor,
    descriptorPath,
    socketPath,
    setAccepting: (next) => {
      accepting = next;
      if (!next) {
        try {
          server.close(() => undefined);
        } catch {
          // close() remains authoritative for the bounded final cleanup.
        }
      }
    },
    close: (waitForOperations = async () => true) => {
      cleanupPromise ??= (async () => {
        accepting = false;
        const operationsSettled = await waitForOperations();
        const listenerClosed = await closeServer(server, sockets);
        let failed: string | null = operationsSettled ? null : "accepted local control operation settlement is uncertain";
        if (serverError !== null) failed ??= serverError;
        if (!listenerClosed) failed ??= "local control listener closure is uncertain";
        if (!operationsSettled || !listenerClosed) {
          return { status: "failed" as const, error: failed ?? "local control cleanup is uncertain" };
        }
        serverListening = false;
        server.off("error", onServerError);
        let socketCleaned = false;
        try {
          const currentSocketIdentity = await validateSocketPath(socketPath, false);
          if (currentSocketIdentity !== null) {
            if (socketIdentity === null || !sameResource(socketIdentity, currentSocketIdentity)) {
              throw new Error("local control socket changed during cleanup");
            }
            await unlinkIfUnchanged(socketPath, socketIdentity, "local control socket");
          }
          socketCleaned = true;
        } catch (error) {
          failed ??= `local control socket cleanup failed: ${String(error)}`;
        }
        if (socketCleaned) {
          try {
            const stored = await readDescriptorFile(descriptorPath);
            if (stored.status === "ok" && sameDescriptor(stored.descriptor, descriptor)) {
              if (descriptorIdentity === null) {
                throw new Error("local control descriptor identity is unavailable");
              }
              await unlinkIfUnchanged(descriptorPath, descriptorIdentity, "local control descriptor");
            } else if (stored.status !== "missing") {
              failed ??= "local control descriptor cleanup is uncertain";
            }
          } catch (error) {
            failed ??= `local control descriptor cleanup failed: ${String(error)}`;
          }
        }
        try {
          await removeDirectoryIfUnchanged(
            runtime.endpointDirectory,
            runtime.endpointIdentity,
            "local control runtime directory"
          );
        } catch (error) {
          if (!isMissing(error) && !isNotEmpty(error)) failed ??= `local control runtime cleanup failed: ${String(error)}`;
          else if (isNotEmpty(error)) failed ??= "local control runtime directory is not empty";
        }
        return failed === null ? { status: "confirmed" as const } : { status: "failed" as const, error: failed };
      })();
      return cleanupPromise;
    }
  };
}
