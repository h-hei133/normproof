import { createHash } from "node:crypto";
import { mkdir, lstat, open, opendir } from "node:fs/promises";
import { TextDecoder } from "node:util";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import {
  validateRepairPacket,
  validateTaskPacket,
  type RepairPacket,
  type TaskPacket
} from "../../contracts/v2/agent-protocol/index.js";
import { hashRepairPacket } from "../agent-repair/repair-packet-builder.js";
import { hashTaskPacket } from "../agent-task/task-packet-builder.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import {
  deriveConfirmationId,
  deriveHandoffId,
  normalizeHandoffPacketPath,
  preparationBindingEqual,
  confirmationBindingEqual,
  confirmationMatchesPreparation,
  validateHandoffConfirmation,
  validateHandoffPreparation,
  type HandoffConfirmation,
  type HandoffConfirmationInput,
  type HandoffKind,
  type HandoffPreparation,
  type HandoffPreparationInput
} from "./model.js";

export const MAX_HANDOFF_RECORD_COUNT = 128;
export const MAX_HANDOFF_RECORD_BYTE_LIMIT = 64 * 1024;

const decoder = new TextDecoder("utf-8", { fatal: true });

export type HandoffPaths = {
  root: string;
  preparationsDir: string;
  confirmationsDir: string;
  preparationPath: string;
  confirmationPath: string;
};

export function handoffPaths(runRoot: string, handoffId: string): HandoffPaths {
  const root = resolveContainedRecordPath(runRoot, "operator-handoff");
  const preparationsDir = resolveContainedRecordPath(root, "preparations");
  const confirmationsDir = resolveContainedRecordPath(root, "confirmations");
  return {
    root,
    preparationsDir,
    confirmationsDir,
    preparationPath: resolveContainedRecordPath(preparationsDir, `${handoffId}.json`),
    confirmationPath: resolveContainedRecordPath(confirmationsDir, `${handoffId}.json`)
  };
}

function isMissing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && ((error as { code?: unknown }).code === "ENOENT" || (error as { code?: unknown }).code === "ENOTDIR");
}

function isAlreadyExists(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "EEXIST";
}

async function assertNoSymbolicLinkSegments(root: string, candidate: string): Promise<void> {
  await assertPhysicalPathContained(root, candidate);
  const absoluteRoot = resolve(root);
  const absoluteCandidate = resolve(candidate);
  const rootInfo = await lstat(absoluteRoot);
  if (rootInfo.isSymbolicLink()) throw new Error("handoff path contains a symbolic link");
  const relativePath = relative(absoluteRoot, absoluteCandidate);
  if (relativePath === "" || isAbsolute(relativePath) || relativePath.startsWith("..")) {
    throw new Error("handoff path escapes run root");
  }
  let current = absoluteRoot;
  for (const segment of relativePath.split(/[\\/]+/u).filter(Boolean)) {
    current = resolve(current, segment);
    try {
      const info = await lstat(current);
      if (info.isSymbolicLink()) throw new Error("handoff path contains a symbolic link");
    } catch (error) {
      if (isMissing(error)) return;
      throw error;
    }
  }
}

function packetAbsolutePath(runRoot: string, packetPath: string): string {
  const normalized = normalizeHandoffPacketPath(packetPath);
  return resolveContainedRecordPath(runRoot, ...normalized.split("/"));
}

export type HandoffPacketBytesHashResult =
  | { status: "ok"; packetBytesHash: string }
  | { status: "failed"; reason: "packet_path_invalid" | "handoff_packet_binding_invalid"; message: string };

type PacketObservationInput = {
  runRoot: string;
  packetPath: string;
  handoffKind?: HandoffKind;
  packetId?: string;
  packetHash?: string;
};

export type HandoffPacketObservation =
  | { status: "ok"; packet: TaskPacket; packetBytesHash: string }
  | { status: "ok"; packet: RepairPacket; packetBytesHash: string }
  | { status: "missing"; reason: "packet_missing"; message: string }
  | {
      status: "invalid";
      reason:
        | "packet_oversized"
        | "packet_encoding_invalid"
        | "packet_json_invalid"
        | "packet_contract_invalid"
        | "packet_binding_invalid";
      message: string;
    }
  | { status: "unsafe"; reason: "packet_path_invalid"; message: string }
  | { status: "changed"; reason: "packet_changed"; message: string };

type PacketObservationResult =
  | { status: "ok"; packet: TaskPacket | RepairPacket | undefined; packetBytesHash: string }
  | Exclude<HandoffPacketObservation, { status: "ok" }>;

function packetIdentity(info: { dev: number; ino: number; mode: number; size: number }): {
  dev: number;
  ino: number;
  type: number;
  size: number;
} {
  return { dev: info.dev, ino: info.ino, type: info.mode & 0o170000, size: info.size };
}

function packetIdentityEqual(
  left: ReturnType<typeof packetIdentity>,
  right: ReturnType<typeof packetIdentity>
): boolean {
  return left.dev === right.dev
    && left.ino === right.ino
    && left.type === right.type
    && left.size === right.size;
}

async function observePacket(input: PacketObservationInput): Promise<PacketObservationResult> {
  let absolutePath: string;
  try {
    absolutePath = packetAbsolutePath(input.runRoot, input.packetPath);
  } catch {
    return { status: "unsafe", reason: "packet_path_invalid", message: "packet path is not a safe contained path" };
  }
  try {
    await assertNoSymbolicLinkSegments(input.runRoot, absolutePath);
  } catch {
    return { status: "unsafe", reason: "packet_path_invalid", message: "packet path is not a safe contained path" };
  }

  let info;
  try {
    info = await lstat(absolutePath);
  } catch (error) {
    if (isMissing(error)) return { status: "missing", reason: "packet_missing", message: "canonical packet is missing" };
    return { status: "unsafe", reason: "packet_path_invalid", message: "canonical packet is unreadable" };
  }
  if (!info.isFile() || info.isSymbolicLink()) {
    return { status: "unsafe", reason: "packet_path_invalid", message: "packet path is not an ordinary file" };
  }
  if (info.size > MAX_HANDOFF_RECORD_BYTE_LIMIT) {
    return { status: "invalid", reason: "packet_oversized", message: "packet file exceeds the handoff bound" };
  }
  const before = packetIdentity(info);

  let bytes: Buffer;
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(absolutePath, "r");
    const opened = await handle.stat();
    if (!opened.isFile() || !packetIdentityEqual(before, packetIdentity(opened)) || opened.size > MAX_HANDOFF_RECORD_BYTE_LIMIT) {
      return { status: "changed", reason: "packet_changed", message: "packet identity changed while it was observed" };
    }
    bytes = Buffer.alloc(opened.size);
    const read = await handle.read(bytes, 0, bytes.byteLength, 0);
    if (read.bytesRead !== bytes.byteLength) {
      return { status: "changed", reason: "packet_changed", message: "packet size changed while it was observed" };
    }
    const readStat = await handle.stat();
    if (!packetIdentityEqual(before, packetIdentity(readStat))) {
      return { status: "changed", reason: "packet_changed", message: "packet identity changed while it was observed" };
    }

    let after;
    try {
      await assertNoSymbolicLinkSegments(input.runRoot, absolutePath);
      after = await lstat(absolutePath);
    } catch (error) {
      if (isMissing(error)) return { status: "changed", reason: "packet_changed", message: "packet disappeared while it was observed" };
      return { status: "unsafe", reason: "packet_path_invalid", message: "packet path changed while it was observed" };
    }
    if (!after.isFile() || after.isSymbolicLink() || !packetIdentityEqual(before, packetIdentity(after))) {
      return { status: "changed", reason: "packet_changed", message: "packet identity changed while it was observed" };
    }
  } catch (error) {
    if (isMissing(error)) return { status: "changed", reason: "packet_changed", message: "packet disappeared while it was observed" };
    return { status: "unsafe", reason: "packet_path_invalid", message: "canonical packet is unreadable" };
  } finally {
    try {
      await handle?.close();
    } catch {
      // The observation already fails closed if the handle cannot settle.
    }
  }

  if (input.handoffKind === undefined || input.packetId === undefined || input.packetHash === undefined) {
    return {
      status: "ok",
      packet: undefined,
      packetBytesHash: createHash("sha256").update(bytes).digest("hex")
    };
  }

  let text: string;
  try {
    text = decoder.decode(bytes);
  } catch {
    return { status: "invalid", reason: "packet_encoding_invalid", message: "packet text is not valid UTF-8" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { status: "invalid", reason: "packet_json_invalid", message: "packet text is not valid JSON" };
  }
  let packet: TaskPacket | RepairPacket;
  try {
    packet = input.handoffKind === "task"
      ? validateTaskPacket(parsed)
      : validateRepairPacket(parsed);
  } catch {
    return { status: "invalid", reason: "packet_contract_invalid", message: "packet does not match its canonical contract" };
  }
  const packetId = packet.type === "normproof.task_packet" ? packet.runId : packet.repairPacketId;
  const packetHash = packet.type === "normproof.task_packet"
    ? hashTaskPacket(packet)
    : hashRepairPacket(packet);
  if (packetId !== input.packetId || packetHash !== input.packetHash) {
    return { status: "invalid", reason: "packet_binding_invalid", message: "packet identity or hash does not match canonical state" };
  }
  return {
    status: "ok",
    packet,
    packetBytesHash: createHash("sha256").update(bytes).digest("hex")
  };
}

export async function observeHandoffPacket(input: {
  runRoot: string;
  packetPath: string;
  handoffKind: HandoffKind;
  packetId: string;
  packetHash: string;
}): Promise<HandoffPacketObservation> {
  const observed = await observePacket(input);
  if (observed.status !== "ok") return observed;
  if (observed.packet === undefined) {
    return { status: "invalid", reason: "packet_binding_invalid", message: "packet expectations are incomplete" };
  }
  return observed as HandoffPacketObservation;
}

async function readPacketBinding(input: PacketObservationInput): Promise<HandoffPacketBytesHashResult> {
  const observed = await observePacket(input);
  if (observed.status === "ok") return { status: "ok", packetBytesHash: observed.packetBytesHash };
  if (observed.status === "invalid" && observed.reason === "packet_binding_invalid") {
    return { status: "failed", reason: "handoff_packet_binding_invalid", message: observed.message };
  }
  return { status: "failed", reason: "packet_path_invalid", message: observed.message };
}

export async function readHandoffPacketBytesHash(input: {
  runRoot: string;
  packetPath: string;
  handoffKind?: HandoffKind;
  packetId?: string;
  packetHash?: string;
}): Promise<HandoffPacketBytesHashResult> {
  return readPacketBinding(input);
}

type BoundedRead<T> =
  | { status: "ok"; value: T }
  | { status: "missing" }
  | { status: "invalid"; message: string };

async function readBoundedValidated<T>(
  root: string,
  path: string,
  validate: (value: unknown) => T
): Promise<BoundedRead<T>> {
  try {
    await assertNoSymbolicLinkSegments(root, path);
    const loaded = await readContainedValidatedJsonFile(
      root,
      path,
      validate,
      { maximumBytes: MAX_HANDOFF_RECORD_BYTE_LIMIT }
    );
    if (loaded.status === "ok" || loaded.status === "missing") return loaded;
    return { status: "invalid", message: loaded.message };
  } catch {
    return { status: "invalid", message: "handoff record is unreadable or invalid" };
  }
}

async function ensureDirectory(root: string, directory: string): Promise<void> {
  await assertPhysicalPathContained(root, directory);
  await mkdir(directory, { recursive: true });
  await assertNoSymbolicLinkSegments(root, directory);
  const info = await lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("handoff record directory is invalid");
}

function preparationRecordPath(runRoot: string, handoffId: string): string {
  return handoffPaths(runRoot, handoffId).preparationPath;
}

function confirmationRecordPath(runRoot: string, handoffId: string): string {
  return handoffPaths(runRoot, handoffId).confirmationPath;
}

export type StoredHandoffOk<T> = {
  status: "ok";
  record: T;
  path: string;
  reused: boolean;
  mutation: "stored" | "not_started";
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type StoredHandoffFailure = {
  status: "failed";
  reason: string;
  message: string;
  mutation: "not_started" | "may_have_occurred";
  proofEvidence: false;
};

async function loadPreparationById(
  runRoot: string,
  handoffId: string
): Promise<BoundedRead<HandoffPreparation>> {
  return readBoundedValidated(
    runRoot,
    preparationRecordPath(runRoot, handoffId),
    validateHandoffPreparation
  );
}

async function loadConfirmationById(
  runRoot: string,
  handoffId: string
): Promise<BoundedRead<HandoffConfirmation>> {
  return readBoundedValidated(
    runRoot,
    confirmationRecordPath(runRoot, handoffId),
    validateHandoffConfirmation
  );
}

async function countRecordDirectory(
  runRoot: string,
  directory: string
): Promise<number | { status: "failed"; reason: string; message: string }> {
  try {
    await assertPhysicalPathContained(runRoot, directory);
    const handle = await opendir(directory);
    let count = 0;
    for await (const _entry of handle) {
      count += 1;
      if (count > MAX_HANDOFF_RECORD_COUNT) return count;
    }
    return count;
  } catch (error) {
    if (isMissing(error)) return 0;
    return { status: "failed", reason: "handoff_store_invalid", message: "handoff directory is unreadable" };
  }
}

async function preflightNewHandoffRecord(
  runRoot: string
): Promise<StoredHandoffFailure | null> {
  const paths = handoffPaths(runRoot, "handoff_capacity_probe");
  const [preparationCount, confirmationCount] = await Promise.all([
    countRecordDirectory(runRoot, paths.preparationsDir),
    countRecordDirectory(runRoot, paths.confirmationsDir)
  ]);
  if (typeof preparationCount !== "number") {
    return { ...preparationCount, mutation: "not_started", proofEvidence: false };
  }
  if (typeof confirmationCount !== "number") {
    return { ...confirmationCount, mutation: "not_started", proofEvidence: false };
  }
  if (preparationCount + confirmationCount >= MAX_HANDOFF_RECORD_COUNT) {
    return {
      status: "failed",
      reason: "handoff_history_over_capacity",
      message: "handoff record count reaches the bounded history limit",
      mutation: "not_started",
      proofEvidence: false
    };
  }
  const history = await loadHandoffHistory(runRoot);
  if (history.status !== "ok") {
    return { ...history, mutation: "not_started", proofEvidence: false };
  }
  return null;
}

export type LoadHandoffRecordResult<T> =
  | { status: "ok"; record: T; path: string }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string };

export async function loadHandoffPreparation(
  runRoot: string,
  handoffId: string
): Promise<LoadHandoffRecordResult<HandoffPreparation>> {
  let path: string;
  try {
    path = preparationRecordPath(runRoot, handoffId);
  } catch (error) {
    return { status: "failed", reason: "handoff_id_invalid", message: String(error) };
  }
  const loaded = await loadPreparationById(runRoot, handoffId);
  if (loaded.status === "missing") return { status: "missing" };
  if (loaded.status !== "ok") return { status: "failed", reason: "handoff_record_invalid", message: loaded.message };
  if (loaded.value.handoffId !== handoffId) {
    return { status: "failed", reason: "handoff_record_mismatch", message: "preparation path and identity disagree" };
  }
  return { status: "ok", record: loaded.value, path };
}

export async function loadHandoffConfirmation(
  runRoot: string,
  handoffId: string
): Promise<LoadHandoffRecordResult<HandoffConfirmation>> {
  let path: string;
  try {
    path = confirmationRecordPath(runRoot, handoffId);
  } catch (error) {
    return { status: "failed", reason: "handoff_id_invalid", message: String(error) };
  }
  const loaded = await loadConfirmationById(runRoot, handoffId);
  if (loaded.status === "missing") return { status: "missing" };
  if (loaded.status !== "ok") return { status: "failed", reason: "handoff_record_invalid", message: loaded.message };
  if (loaded.value.handoffId !== handoffId) {
    return { status: "failed", reason: "handoff_record_mismatch", message: "confirmation path and identity disagree" };
  }
  const preparation = await loadHandoffPreparation(runRoot, handoffId);
  if (preparation.status !== "ok" || !confirmationMatchesPreparation(loaded.value, preparation.record)) {
    return {
      status: "failed",
      reason: "handoff_record_invalid",
      message: "confirmation does not repeat the validated preparation binding"
    };
  }
  return { status: "ok", record: loaded.value, path };
}

async function storePreparationRecord(
  runRoot: string,
  record: HandoffPreparation
): Promise<StoredHandoffOk<HandoffPreparation> | StoredHandoffFailure> {
  const paths = handoffPaths(runRoot, record.handoffId);
  const existing = await loadPreparationById(runRoot, record.handoffId);
  if (existing.status === "ok") {
    if (!preparationBindingEqual(existing.value, record)) {
      return {
        status: "failed",
        reason: "handoff_conflict",
        message: "existing preparation conflicts with the requested binding",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    return {
      status: "ok",
      record: existing.value,
      path: paths.preparationPath,
      reused: true,
      mutation: "not_started",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  if (existing.status === "invalid") {
    return {
      status: "failed",
      reason: "handoff_record_invalid",
      message: "existing preparation cannot be validated",
      mutation: "not_started",
      proofEvidence: false
    };
  }
  const capacity = await preflightNewHandoffRecord(runRoot);
  if (capacity !== null) return capacity;
  let writeAttempted = false;
  try {
    await ensureDirectory(runRoot, paths.preparationsDir);
    writeAttempted = true;
    await writeContainedJsonFileExclusive(runRoot, paths.preparationPath, record);
  } catch (error) {
    if (!isAlreadyExists(error)) {
      return {
        status: "failed",
        reason: "handoff_write_failed",
        message: String(error),
        mutation: writeAttempted ? "may_have_occurred" : "not_started",
        proofEvidence: false
      };
    }
    const existing = await loadPreparationById(runRoot, record.handoffId);
    if (existing.status !== "ok") {
      return {
        status: "failed",
        reason: "handoff_record_invalid",
        message: "existing preparation cannot be validated",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    if (!preparationBindingEqual(existing.value, record)) {
      return {
        status: "failed",
        reason: "handoff_conflict",
        message: "existing preparation conflicts with the requested binding",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    return {
      status: "ok",
      record: existing.value,
      path: paths.preparationPath,
      reused: true,
      mutation: "not_started",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  const reloaded = await loadPreparationById(runRoot, record.handoffId);
  if (reloaded.status !== "ok") {
    return {
      status: "failed",
      reason: "handoff_write_uncertain",
      message: "stored preparation could not be revalidated",
      mutation: "may_have_occurred",
      proofEvidence: false
    };
  }
  if (!preparationBindingEqual(reloaded.value, record)) {
    return {
      status: "failed",
      reason: "handoff_write_uncertain",
      message: "stored preparation changed during validation",
      mutation: "may_have_occurred",
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    record: reloaded.value,
    path: paths.preparationPath,
    reused: false,
    mutation: "stored",
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

async function storeConfirmationRecord(
  runRoot: string,
  record: HandoffConfirmation
): Promise<StoredHandoffOk<HandoffConfirmation> | StoredHandoffFailure> {
  const paths = handoffPaths(runRoot, record.handoffId);
  const existing = await loadConfirmationById(runRoot, record.handoffId);
  if (existing.status === "ok") {
    if (!confirmationBindingEqual(existing.value, record)) {
      return {
        status: "failed",
        reason: "handoff_conflict",
        message: "existing confirmation conflicts with the requested binding",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    return {
      status: "ok",
      record: existing.value,
      path: paths.confirmationPath,
      reused: true,
      mutation: "not_started",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  if (existing.status === "invalid") {
    return {
      status: "failed",
      reason: "handoff_record_invalid",
      message: "existing confirmation cannot be validated",
      mutation: "not_started",
      proofEvidence: false
    };
  }
  const capacity = await preflightNewHandoffRecord(runRoot);
  if (capacity !== null) return capacity;
  let writeAttempted = false;
  try {
    await ensureDirectory(runRoot, paths.confirmationsDir);
    writeAttempted = true;
    await writeContainedJsonFileExclusive(runRoot, paths.confirmationPath, record);
  } catch (error) {
    if (!isAlreadyExists(error)) {
      return {
        status: "failed",
        reason: "handoff_write_failed",
        message: String(error),
        mutation: writeAttempted ? "may_have_occurred" : "not_started",
        proofEvidence: false
      };
    }
    const existing = await loadConfirmationById(runRoot, record.handoffId);
    if (existing.status !== "ok") {
      return {
        status: "failed",
        reason: "handoff_record_invalid",
        message: "existing confirmation cannot be validated",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    if (!confirmationBindingEqual(existing.value, record)) {
      return {
        status: "failed",
        reason: "handoff_conflict",
        message: "existing confirmation conflicts with the requested binding",
        mutation: "not_started",
        proofEvidence: false
      };
    }
    return {
      status: "ok",
      record: existing.value,
      path: paths.confirmationPath,
      reused: true,
      mutation: "not_started",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  const reloaded = await loadConfirmationById(runRoot, record.handoffId);
  if (reloaded.status !== "ok") {
    return {
      status: "failed",
      reason: "handoff_write_uncertain",
      message: "stored confirmation could not be revalidated",
      mutation: "may_have_occurred",
      proofEvidence: false
    };
  }
  if (!confirmationBindingEqual(reloaded.value, record)) {
    return {
      status: "failed",
      reason: "handoff_write_uncertain",
      message: "stored confirmation changed during validation",
      mutation: "may_have_occurred",
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    record: reloaded.value,
    path: paths.confirmationPath,
    reused: false,
    mutation: "stored",
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export async function prepareHandoff(
  input: HandoffPreparationInput
): Promise<StoredHandoffOk<HandoffPreparation> | StoredHandoffFailure> {
  let packetPath: string;
  let handoffId: string;
  try {
    packetPath = normalizeHandoffPacketPath(input.packetPath);
    handoffId = deriveHandoffId({ ...input, packetPath });
  } catch (error) {
    const reason = input.packetPath.includes("..") || isAbsolute(input.packetPath)
      ? "packet_path_invalid"
      : "handoff_input_invalid";
    return { status: "failed", reason, message: String(error), mutation: "not_started", proofEvidence: false };
  }
  const existing = await loadHandoffPreparation(input.runRoot, handoffId);
  if (existing.status === "failed") {
    return { status: "failed", reason: existing.reason, message: existing.message, mutation: "not_started", proofEvidence: false };
  }
  if (existing.status === "ok" && existing.record.packetPath !== packetPath) {
    return {
      status: "failed",
      reason: "handoff_conflict",
      message: "existing preparation binds a different packet path",
      mutation: "not_started",
      proofEvidence: false
    };
  }
  const packet = await readPacketBinding({
    runRoot: input.runRoot,
    packetPath,
    handoffKind: input.handoffKind,
    packetId: input.packetId,
    packetHash: input.packetHash
  });
  if (packet.status !== "ok") return { ...packet, mutation: "not_started", proofEvidence: false };
  const record: HandoffPreparation = {
    type: "normproof.operator_handoff_preparation",
    version: "1",
    handoffId,
    handoffKind: input.handoffKind,
    runId: input.runId,
    sessionId: input.sessionId,
    manifestHash: input.manifestHash,
    normContextIdentity: input.normContextIdentity ?? null,
    packetId: input.packetId,
    packetHash: input.packetHash,
    packetBytesHash: packet.packetBytesHash,
    packetPath,
    repairBinding: input.repairBinding ?? null,
    hostIdentity: input.hostIdentity,
    userIdentity: input.userIdentity,
    createdAt: input.createdAt ?? new Date().toISOString(),
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  try {
    validateHandoffPreparation(record);
  } catch (error) {
    return { status: "failed", reason: "handoff_input_invalid", message: String(error), mutation: "not_started", proofEvidence: false };
  }
  return storePreparationRecord(input.runRoot, record);
}

export async function confirmHandoff(
  input: HandoffConfirmationInput
): Promise<StoredHandoffOk<HandoffConfirmation> | StoredHandoffFailure> {
  let handoffId: string;
  try {
    handoffId = input.handoffId;
    if (!/^handoff_[a-f0-9]{64}$/u.test(handoffId)) throw new Error("handoffId is invalid");
  } catch (error) {
    return { status: "failed", reason: "handoff_id_invalid", message: String(error), mutation: "not_started", proofEvidence: false };
  }
  const loaded = await loadHandoffPreparation(input.runRoot, handoffId);
  if (loaded.status === "missing") return { status: "failed", reason: "handoff_missing", message: "handoff preparation is missing", mutation: "not_started", proofEvidence: false };
  if (loaded.status !== "ok") return { status: "failed", reason: loaded.reason, message: loaded.message, mutation: "not_started", proofEvidence: false };
  const preparation = loaded.record;
  if (preparation.sessionId !== input.sessionId) {
    return { status: "failed", reason: "handoff_foreign_session", message: "handoff preparation belongs to another session", mutation: "not_started", proofEvidence: false };
  }
  if (preparation.hostIdentity !== input.hostIdentity || preparation.userIdentity !== input.userIdentity) {
    return { status: "failed", reason: "handoff_foreign_operator", message: "handoff preparation belongs to another local operator context", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedRunId !== undefined && preparation.runId !== input.expectedRunId) {
    return { status: "failed", reason: "handoff_run_mismatch", message: "handoff preparation belongs to another run", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedManifestHash !== undefined && preparation.manifestHash !== input.expectedManifestHash) {
    return { status: "failed", reason: "handoff_stale", message: "handoff manifest binding is stale", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedNormContextIdentity !== undefined && preparation.normContextIdentity !== input.expectedNormContextIdentity) {
    return { status: "failed", reason: "handoff_stale", message: "handoff norm context binding is stale", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedPacketId !== undefined && preparation.packetId !== input.expectedPacketId) {
    return { status: "failed", reason: "handoff_stale", message: "handoff packet identity is stale", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedPacketHash !== undefined && preparation.packetHash !== input.expectedPacketHash) {
    return { status: "failed", reason: "handoff_stale", message: "handoff packet hash is stale", mutation: "not_started", proofEvidence: false };
  }
  if (input.expectedRepairBinding !== undefined && JSON.stringify(preparation.repairBinding) !== JSON.stringify(input.expectedRepairBinding)) {
    return { status: "failed", reason: "handoff_stale", message: "handoff repair generation is stale", mutation: "not_started", proofEvidence: false };
  }
  const packet = await readPacketBinding({
    runRoot: input.runRoot,
    packetPath: preparation.packetPath,
    handoffKind: preparation.handoffKind,
    packetId: preparation.packetId,
    packetHash: preparation.packetHash
  });
  if (packet.status !== "ok" || packet.packetBytesHash !== preparation.packetBytesHash) {
    return { status: "failed", reason: "handoff_stale", message: "canonical packet bytes no longer match the preparation", mutation: "not_started", proofEvidence: false };
  }
  const confirmedAt = input.confirmedAt ?? new Date().toISOString();
  let confirmationId: string;
  try {
    confirmationId = deriveConfirmationId(preparation);
    if (!/^confirmation_[a-f0-9]{64}$/u.test(confirmationId)) throw new Error("confirmation identity is invalid");
  } catch (error) {
    return { status: "failed", reason: "handoff_input_invalid", message: String(error), mutation: "not_started", proofEvidence: false };
  }
  const record: HandoffConfirmation = {
    type: "normproof.operator_handoff_confirmation",
    version: "1",
    confirmationId,
    handoffId: preparation.handoffId,
    preparationId: preparation.handoffId,
    handoffKind: preparation.handoffKind,
    runId: preparation.runId,
    sessionId: preparation.sessionId,
    manifestHash: preparation.manifestHash,
    normContextIdentity: preparation.normContextIdentity,
    packetId: preparation.packetId,
    packetHash: preparation.packetHash,
    packetBytesHash: preparation.packetBytesHash,
    packetPath: preparation.packetPath,
    repairBinding: preparation.repairBinding,
    claimKind: "operator_claimed_delivered",
    hostIdentity: preparation.hostIdentity,
    userIdentity: preparation.userIdentity,
    confirmedAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  try {
    validateHandoffConfirmation(record);
  } catch (error) {
    return { status: "failed", reason: "handoff_input_invalid", message: String(error), mutation: "not_started", proofEvidence: false };
  }
  return storeConfirmationRecord(input.runRoot, record);
}

type HandoffEntry<T> = { record: T; path: string };

async function loadRecordDirectory<T>(input: {
  runRoot: string;
  directory: string;
  validate: (value: unknown) => T;
}): Promise<{ status: "ok"; entries: HandoffEntry<T>[] } | { status: "failed"; reason: string; message: string }> {
  const entries: Array<{ name: string; isFile: () => boolean }> = [];
  try {
    await assertPhysicalPathContained(input.runRoot, input.directory);
    const handle = await opendir(input.directory);
    for await (const entry of handle) {
      entries.push({ name: entry.name, isFile: () => entry.isFile() });
      if (entries.length > MAX_HANDOFF_RECORD_COUNT) {
        return {
          status: "failed",
          reason: "handoff_history_over_capacity",
          message: "handoff record count exceeds the bounded history limit"
        };
      }
    }
  } catch (error) {
    if (isMissing(error)) return { status: "ok", entries: [] };
    return { status: "failed", reason: "handoff_store_invalid", message: "handoff directory is unreadable" };
  }
  const records: HandoffEntry<T>[] = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) {
      return { status: "failed", reason: "handoff_store_invalid", message: "handoff directory contains an invalid entry" };
    }
    const path = resolveContainedRecordPath(input.directory, entry.name);
    const loaded = await readBoundedValidated(input.runRoot, path, input.validate);
    if (loaded.status !== "ok") {
      return { status: "failed", reason: "handoff_record_invalid", message: loaded.status === "missing" ? "handoff record disappeared while loading" : loaded.message };
    }
    records.push({ record: loaded.value, path });
  }
  return { status: "ok", entries: records };
}

export type HandoffHistory = {
  preparations: Array<{ record: HandoffPreparation; path: string }>;
  confirmations: Array<{ record: HandoffConfirmation; path: string }>;
};

export async function loadHandoffHistory(
  runRoot: string
): Promise<{ status: "ok"; history: HandoffHistory } | { status: "failed"; reason: string; message: string }> {
  const paths = handoffPaths(runRoot, "handoff_history");
  const [preparations, confirmations] = await Promise.all([
    loadRecordDirectory({ runRoot, directory: paths.preparationsDir, validate: validateHandoffPreparation }),
    loadRecordDirectory({ runRoot, directory: paths.confirmationsDir, validate: validateHandoffConfirmation })
  ]);
  if (preparations.status !== "ok") return preparations;
  if (confirmations.status !== "ok") return confirmations;
  if (preparations.entries.length + confirmations.entries.length > MAX_HANDOFF_RECORD_COUNT) {
    return { status: "failed", reason: "handoff_history_over_capacity", message: "handoff record count exceeds the bounded history limit" };
  }
  const preparationsById = new Map(
    preparations.entries.map(({ record }) => [record.handoffId, record])
  );
  for (const { record: confirmation } of confirmations.entries) {
    const preparation = preparationsById.get(confirmation.handoffId);
    if (preparation === undefined || !confirmationMatchesPreparation(confirmation, preparation)) {
      return {
        status: "failed",
        reason: "handoff_record_invalid",
        message: "confirmation does not repeat the validated preparation binding"
      };
    }
  }
  return {
    status: "ok",
    history: {
      preparations: preparations.entries as HandoffHistory["preparations"],
      confirmations: confirmations.entries as HandoffHistory["confirmations"]
    }
  };
}

export type { HandoffConfirmation, HandoffPreparation } from "./model.js";
