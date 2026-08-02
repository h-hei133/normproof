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

async function validateDirectory(path: string, label: string, requireOwner = true): Promise<void> {
  if (!isAbsolute(path)) throw new Error(`${label} must be absolute`);
  const absolute = resolve(path);
  const pieces = absolute.split(sep).filter(Boolean);
  let current: string = sep;
  for (const piece of pieces) {
    current = join(current, piece);
    const stats = await lstat(current);
    if (stats.isSymbolicLink()) throw new Error(`${label} contains a symbolic link`);
    if (!stats.isDirectory()) throw new Error(`${label} contains a non-directory component`);
  }
  const stats = await lstat(absolute);
  if (requireOwner) ownerOnly(stats, label);
}

async function createRuntimeDirectory(input: { runtimeDirectory?: string }): Promise<{
  directory: string;
  endpointDirectory: string;
}> {
  const candidates = input.runtimeDirectory !== undefined
    ? [input.runtimeDirectory]
    : [process.env.XDG_RUNTIME_DIR, tmpdir()].filter((value): value is string => value !== undefined);
  let lastError: unknown = new Error("no local runtime directory is available");
  for (const candidate of candidates) {
    let endpointDirectory: string | null = null;
    try {
      const isSystemTemp = input.runtimeDirectory === undefined && resolve(candidate) === resolve(tmpdir());
      await validateDirectory(candidate, "local control runtime directory", !isSystemTemp);
      endpointDirectory = await mkdtemp(join(resolve(candidate), "np-control-"));
      await chmod(endpointDirectory, 0o700);
      await validateDirectory(endpointDirectory, "local control endpoint directory");
      return { directory: resolve(candidate), endpointDirectory };
    } catch (error) {
      if (endpointDirectory !== null) {
        try {
          await rmdir(endpointDirectory);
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

async function validateSocketPath(path: string, requirePresent: boolean): Promise<void> {
  validateSocketPathText(path);
  await validateDirectory(dirname(path), "local control socket directory");
  try {
    const stats = await lstat(path);
    if (!stats.isSocket()) throw new Error("local control endpoint is not a socket");
    ownerOnly(stats, "local control socket");
  } catch (error) {
    if (!requirePresent && isMissing(error)) return;
    throw error;
  }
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
  try {
    handle = await open(tempPath, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL, 0o600);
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
  } finally {
    await handle?.close().catch(() => undefined);
    await unlink(tempPath).catch(() => undefined);
  }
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
  await validateSocketPath(descriptor.socketPath, false);
  try {
    const socket = await lstat(descriptor.socketPath);
    if (socket.isSymbolicLink() || !socket.isSocket()) throw new Error("stale endpoint socket is unsafe");
    ownerOnly(socket, "stale endpoint socket");
    await unlink(descriptor.socketPath);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  const current = await readDescriptorFile(descriptorPath);
  if (current.status !== "ok" || current.descriptor.endpointId !== descriptor.endpointId) {
    throw new Error("stale endpoint descriptor changed during cleanup");
  }
  await unlink(descriptorPath);
  void runRoot;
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
    let timer: NodeJS.Timeout | null = null;
    const timeout = new Promise<false>((resolveTimeout) => {
      timer = setTimeout(() => resolveTimeout(false), LOCAL_CONTROL_CLEANUP_TIMEOUT_MS);
    });
    const result = await Promise.race([closePromise.then(() => true as const), timeout]);
    if (timer !== null) clearTimeout(timer);
    return result;
  };
  await waitForClose();
  if (!closed) {
    for (const socket of sockets) socket.destroy();
    await waitForClose();
  }
  return closed;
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
      await rmdir(runtime.endpointDirectory);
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
      await rmdir(runtime.endpointDirectory);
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
  let cleanupPromise: Promise<LocalControlCleanupResult> | null = null;
  const server = createServer({ allowHalfOpen: true });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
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
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(socketPath, () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  }).catch(async (error) => {
    try {
      await rmdir(runtime.endpointDirectory);
    } catch (cleanupError) {
      throw new LocalControlEndpointSetupError(
        `${String(error)}; local control endpoint cleanup is uncertain: ${String(cleanupError)}`,
        true
      );
    }
    throw error;
  });
  try {
    await chmod(socketPath, 0o600);
    await validateSocketPath(socketPath, true);
    await writeDescriptorExclusive(descriptorPath, descriptor);
  } catch (error) {
    accepting = false;
    const listenerClosed = await closeServer(server, sockets);
    if (listenerClosed) {
      let cleanupError: string | null = null;
      try {
        await unlink(socketPath);
      } catch (cleanupFailure) {
        if (!isMissing(cleanupFailure)) cleanupError = String(cleanupFailure);
      }
      try {
        await rmdir(runtime.endpointDirectory);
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
        if (!listenerClosed) failed ??= "local control listener closure is uncertain";
        if (!operationsSettled || !listenerClosed) {
          return { status: "failed" as const, error: failed ?? "local control cleanup is uncertain" };
        }
        let socketCleaned = false;
        try {
          await validateSocketPath(socketPath, false);
          await unlink(socketPath).catch((error) => {
            if (!isMissing(error)) throw error;
          });
          socketCleaned = true;
        } catch (error) {
          failed ??= `local control socket cleanup failed: ${String(error)}`;
        }
        if (socketCleaned) {
          try {
            const stored = await readDescriptorFile(descriptorPath);
            if (stored.status === "ok" && stored.descriptor.endpointId === descriptor.endpointId) {
              await unlink(descriptorPath).catch((error) => {
                if (!isMissing(error)) throw error;
              });
            } else if (stored.status !== "missing") {
              failed ??= "local control descriptor cleanup is uncertain";
            }
          } catch (error) {
            failed ??= `local control descriptor cleanup failed: ${String(error)}`;
          }
        }
        if (failed === null) {
          try {
            const entries = await readdir(runtime.endpointDirectory);
            if (entries.length > 0) failed ??= "local control runtime directory is not empty";
            else await rmdir(runtime.endpointDirectory);
          } catch (error) {
            if (!isMissing(error) && !isNotEmpty(error)) failed ??= `local control runtime cleanup failed: ${String(error)}`;
            else if (isNotEmpty(error)) failed ??= "local control runtime directory is not empty";
          }
        }
        return failed === null ? { status: "confirmed" as const } : { status: "failed" as const, error: failed };
      })();
      return cleanupPromise;
    }
  };
}
