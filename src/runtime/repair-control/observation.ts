import { readFile, readdir } from "node:fs/promises";
import type { Dirent } from "node:fs";
import { createHash } from "node:crypto";
import { readContainedValidatedJsonFile } from "../run-records/json-files.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { inspectRepairControlAdmission } from "./admission.js";
import { headPath, loopPath } from "./layout.js";
import {
  validateRepairControlCommittedHead,
  validateRepairControlLoopDefinition,
  type RepairControlCommittedHead
} from "./records.js";
import {
  restoreRepairControlLoopDuringAdmission,
  type RestoredRepairControlLoop
} from "./restoration.js";
import { snapshotRepairControlOwnedStorage } from "./measurements.js";
import type {
  RepairControlCounters,
  RepairControlStateKind,
  RepairControlStopReason
} from "./model.js";
import type { RepairControlPolicy } from "./policy.js";

export type RepairControlObservationBoundary =
  | "after_initial_snapshot"
  | "after_restoration";

export type RepairControlObservationIo = {
  /** Deterministic test seam; production observation leaves it unset. */
  onBoundary?: (boundary: RepairControlObservationBoundary) => void | Promise<void>;
};

export type RepairControlObservation = {
  loopId: string;
  committedSequence: number;
  activeRoundNumber: number;
  stateKind: RepairControlStateKind;
  stopReason: RepairControlStopReason | null;
  counters: RepairControlCounters;
  policy: RepairControlPolicy;
  admissionState: "absent";
};

export type RepairControlObservationResult =
  | { status: "absent" }
  | {
      status: "ok";
      loopId: string;
      restored: RepairControlObservation;
      snapshot: RestoredRepairControlLoop;
      fingerprint: string;
    }
  | { status: "failed"; reason: string; message: string };

type DirectoryEntrySnapshot = {
  name: string;
  kind: "file" | "directory" | "symlink" | "other";
};

type LoopDiscovery =
  | { status: "absent" }
  | {
      status: "ok";
      loopId: string;
      loopPath: string;
      rootEntries: DirectoryEntrySnapshot[];
      loopEntries: DirectoryEntrySnapshot[];
      ownedPaths: string[];
      ownedSizes: Array<readonly [string, number]>;
      ownedContentHashes: Array<readonly [string, string]>;
    }
  | { status: "failed"; reason: string; message: string };

type HeadSnapshot =
  | { status: "ok"; head: RepairControlCommittedHead }
  | { status: "failed"; reason: string; message: string };

type AdmissionSnapshot = Awaited<ReturnType<typeof inspectRepairControlAdmission>>;

async function validateLoopBinding(input: {
  runRoot: string;
  runId: string;
  loopId: string;
}): Promise<
  | { status: "ok"; loopId: string; runId: string }
  | { status: "failed"; reason: string; message: string }
> {
  const result = await readContainedValidatedJsonFile(
    input.runRoot,
    loopPath(input.runRoot, input.loopId),
    validateRepairControlLoopDefinition
  );
  if (result.status !== "ok") {
    return {
      status: "failed",
      reason: "loop_definition_invalid",
      message: result.status === "invalid" ? result.message : "loop definition is missing"
    };
  }
  if (result.value.runId !== input.runId || result.value.loopId !== input.loopId) {
    return {
      status: "failed",
      reason: "loop_definition_mismatch",
      message: "loop definition belongs to another run or identity"
    };
  }
  return { status: "ok", loopId: result.value.loopId, runId: result.value.runId };
}

function isMissingPathError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

function entryKind(entry: Dirent): DirectoryEntrySnapshot["kind"] {
  if (entry.isFile()) return "file";
  if (entry.isDirectory()) return "directory";
  if (entry.isSymbolicLink()) return "symlink";
  return "other";
}

function snapshotEntries(entries: Dirent[]): DirectoryEntrySnapshot[] {
  return entries
    .map((entry) => ({ name: entry.name, kind: entryKind(entry) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sameEntries(a: DirectoryEntrySnapshot[], b: DirectoryEntrySnapshot[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sameHead(a: RepairControlCommittedHead, b: RepairControlCommittedHead): boolean {
  return (
    a.loopId === b.loopId &&
    a.runId === b.runId &&
    a.latestCommittedSequence === b.latestCommittedSequence &&
    a.latestTransitionHash === b.latestTransitionHash &&
    a.latestStateId === b.latestStateId &&
    a.latestCountersHash === b.latestCountersHash &&
    a.updatedAt === b.updatedAt &&
    a.headHash === b.headHash &&
    a.proofEvidence === b.proofEvidence &&
    a.proofTruth === b.proofTruth &&
    a.finalizationAllowed === b.finalizationAllowed
  );
}

async function hashOwnedFiles(
  runRoot: string,
  paths: string[]
): Promise<Array<readonly [string, string]>> {
  const hashes: Array<readonly [string, string]> = [];
  for (const path of paths) {
    await assertPhysicalPathContained(runRoot, path);
    const bytes = await readFile(path);
    hashes.push([path, createHash("sha256").update(bytes).digest("hex")]);
  }
  return hashes;
}

async function discoverLoop(input: { runRoot: string }): Promise<LoopDiscovery> {
  const repairRoot = resolveContainedRecordPath(input.runRoot, "repair-control");
  let entries: Dirent[];
  try {
    await assertPhysicalPathContained(input.runRoot, repairRoot);
    entries = await readdir(repairRoot, { withFileTypes: true });
  } catch (error) {
    if (isMissingPathError(error)) return { status: "absent" };
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: String(error)
    };
  }

  const rootEntries = snapshotEntries(entries);
  for (const entry of entries) {
    const entryPath = resolveContainedRecordPath(repairRoot, entry.name);
    try {
      await assertPhysicalPathContained(input.runRoot, entryPath);
    } catch (error) {
      return {
        status: "failed",
        reason: "repair_control_layout_invalid",
        message: String(error)
      };
    }
    if (!entry.isDirectory()) {
      return {
        status: "failed",
        reason: "repair_control_layout_invalid",
        message: "repair control root contains a non-directory entry"
      };
    }
  }

  if (entries.length === 0) return { status: "absent" };
  if (entries.length > 1) {
    return {
      status: "failed",
      reason: "repair_control_loop_ambiguous",
      message: "multiple repair control loop directories exist"
    };
  }

  const loopId = entries[0]!.name;
  const loopPath = resolveContainedRecordPath(repairRoot, loopId);
  let loopEntries: Dirent[];
  try {
    await assertPhysicalPathContained(input.runRoot, loopPath);
    loopEntries = await readdir(loopPath, { withFileTypes: true });
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: String(error)
    };
  }
  let ownedStorage: Awaited<ReturnType<typeof snapshotRepairControlOwnedStorage>>;
  try {
    ownedStorage = await snapshotRepairControlOwnedStorage({
      runRoot: input.runRoot,
      loopId
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: String(error)
    };
  }
  let ownedContentHashes: Array<readonly [string, string]>;
  try {
    ownedContentHashes = await hashOwnedFiles(input.runRoot, [...ownedStorage.paths]);
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: String(error)
    };
  }
  return {
    status: "ok",
    loopId,
    loopPath,
    rootEntries,
    loopEntries: snapshotEntries(loopEntries),
    ownedPaths: [...ownedStorage.paths],
    ownedSizes: [...ownedStorage.sizes.entries()],
    ownedContentHashes
  };
}

async function readHead(input: { runRoot: string; loopId: string }): Promise<HeadSnapshot> {
  const result = await readContainedValidatedJsonFile(
    input.runRoot,
    headPath(input.runRoot, input.loopId),
    validateRepairControlCommittedHead
  );
  if (result.status === "missing") {
    return {
      status: "failed",
      reason: "committed_head_missing",
      message: "repair control loop committed head is missing"
    };
  }
  if (result.status === "invalid") {
    return { status: "failed", reason: "committed_head_invalid", message: result.message };
  }
  if (result.value.loopId !== input.loopId) {
    return {
      status: "failed",
      reason: "committed_head_invalid",
      message: "committed head belongs to another loop or run"
    };
  }
  return { status: "ok", head: result.value };
}

function admissionFailure(
  admission: AdmissionSnapshot,
  changed: boolean
): { status: "failed"; reason: string; message: string } | null {
  if (admission.status === "recovery_required") {
    return {
      status: "failed",
      reason: changed ? "repair_control_snapshot_changed" : "repair_control_recovery_required",
      message: admission.inspectionError ?? "repair control admission requires manual recovery"
    };
  }
  return null;
}

function snapshotChanged(message: string): { status: "failed"; reason: "repair_control_snapshot_changed"; message: string } {
  return { status: "failed", reason: "repair_control_snapshot_changed", message };
}

function discoveryFingerprint(discovery: Extract<LoopDiscovery, { status: "ok" }>): string {
  return createHash("sha256").update(JSON.stringify({
    loopId: discovery.loopId,
    rootEntries: discovery.rootEntries,
    loopEntries: discovery.loopEntries,
    ownedPaths: discovery.ownedPaths,
    ownedSizes: discovery.ownedSizes,
    ownedContentHashes: discovery.ownedContentHashes
  })).digest("hex");
}

/**
 * Discover and restore the single durable repair-control loop for one run.
 * This operation is read-only: it never acquires admission or commits records.
 * A single observation is attempted; concurrent changes are reported explicitly.
 */
export async function observeRepairControlLoop(input: {
  runRoot: string;
  runId: string;
  onBoundary?: RepairControlObservationIo["onBoundary"];
  io?: RepairControlObservationIo;
}): Promise<RepairControlObservationResult> {
  const onBoundary = input.onBoundary ?? input.io?.onBoundary;
  const initial = await discoverLoop({ runRoot: input.runRoot });
  if (initial.status === "failed") return initial;

  if (initial.status === "absent") {
    await onBoundary?.("after_initial_snapshot");
    const final = await discoverLoop({ runRoot: input.runRoot });
    if (final.status === "absent") return { status: "absent" };
    if (final.status === "failed") return snapshotChanged(final.message);
    return snapshotChanged("repair control loop appeared during observation");
  }

  let beforeAdmission: AdmissionSnapshot;
  try {
    beforeAdmission = await inspectRepairControlAdmission({
      runRoot: input.runRoot,
      loopId: initial.loopId
    });
  } catch (error) {
    return { status: "failed", reason: "repair_control_layout_invalid", message: String(error) };
  }
  if (beforeAdmission.status === "busy") {
    return {
      status: "failed",
      reason: "repair_control_busy",
      message: "repair control admission is active"
    };
  }
  const beforeAdmissionFailure = admissionFailure(beforeAdmission, false);
  if (beforeAdmissionFailure) return beforeAdmissionFailure;

  const beforeHead = await readHead({ runRoot: input.runRoot, loopId: initial.loopId });
  if (beforeHead.status !== "ok") return beforeHead;

  const loopBinding = await validateLoopBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: initial.loopId
  });
  if (loopBinding.status !== "ok") return loopBinding;

  await onBoundary?.("after_initial_snapshot");

  const restored = await restoreRepairControlLoopDuringAdmission({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: initial.loopId
  });

  await onBoundary?.("after_restoration");

  let afterAdmission: AdmissionSnapshot;
  try {
    afterAdmission = await inspectRepairControlAdmission({
      runRoot: input.runRoot,
      loopId: initial.loopId
    });
  } catch (error) {
    return snapshotChanged(`repair control admission changed during observation: ${String(error)}`);
  }
  const afterHead = await readHead({ runRoot: input.runRoot, loopId: initial.loopId });
  const final = await discoverLoop({ runRoot: input.runRoot });

  if (final.status !== "ok") {
    return snapshotChanged(
      `repair control directory changed during observation: ${
        final.status === "failed" ? final.message : "loop disappeared"
      }`
    );
  }
  const afterLoopBinding = await validateLoopBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: final.loopId
  });
  if (afterLoopBinding.status !== "ok") {
    return snapshotChanged(`repair control loop identity changed during observation: ${afterLoopBinding.message}`);
  }
  if (
    afterLoopBinding.loopId !== loopBinding.loopId ||
    afterLoopBinding.runId !== loopBinding.runId
  ) {
    return snapshotChanged("repair control loop identity changed during observation");
  }
  if (
    final.loopId !== initial.loopId ||
    final.loopPath !== initial.loopPath ||
    !sameEntries(final.rootEntries, initial.rootEntries) ||
    !sameEntries(final.loopEntries, initial.loopEntries) ||
    JSON.stringify(final.ownedPaths) !== JSON.stringify(initial.ownedPaths) ||
    JSON.stringify(final.ownedSizes) !== JSON.stringify(initial.ownedSizes) ||
    JSON.stringify(final.ownedContentHashes) !== JSON.stringify(initial.ownedContentHashes)
  ) {
    return snapshotChanged("repair control directory changed during observation");
  }
  if (afterAdmission.status !== beforeAdmission.status) {
    return snapshotChanged("repair control admission changed during observation");
  }
  const afterAdmissionFailure = admissionFailure(afterAdmission, true);
  if (afterAdmissionFailure) return afterAdmissionFailure;
  if (afterHead.status !== "ok") {
    return snapshotChanged(`repair control committed head changed during observation: ${afterHead.message}`);
  }
  if (!sameHead(beforeHead.head, afterHead.head)) {
    return snapshotChanged("repair control committed head generation changed during observation");
  }
  if (restored.status !== "ok") return restored;

  const state = restored.restored.state;
  return {
    status: "ok",
    loopId: initial.loopId,
    snapshot: restored.restored,
    fingerprint: discoveryFingerprint(final),
    restored: {
      loopId: initial.loopId,
      committedSequence: restored.restored.committedSequence,
      activeRoundNumber: state.roundNumber,
      stateKind: state.kind,
      stopReason: state.kind === "stopped" ? state.reason : null,
      counters: restored.restored.counters,
      policy: restored.restored.definition.policy,
      admissionState: "absent"
    }
  };
}

export async function confirmRepairControlObservation(input: {
  runRoot: string;
  runId: string;
  expected: Extract<RepairControlObservationResult, { status: "ok" | "absent" }>;
}): Promise<{ status: "ok" } | { status: "failed"; reason: "repair_control_snapshot_changed"; message: string }> {
  const current = await discoverLoop({ runRoot: input.runRoot });
  if (input.expected.status === "absent") {
    return current.status === "absent"
      ? { status: "ok" }
      : snapshotChanged("repair control loop changed after canonical record loading");
  }
  if (current.status !== "ok" || current.loopId !== input.expected.loopId) {
    return snapshotChanged("repair control loop changed after canonical record loading");
  }
  const binding = await validateLoopBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: current.loopId
  });
  if (binding.status !== "ok") {
    return snapshotChanged("repair control loop binding changed after canonical record loading");
  }
  const admission = await inspectRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: current.loopId
  });
  if (admission.status !== "absent") {
    return snapshotChanged("repair control admission changed after canonical record loading");
  }
  const head = await readHead({ runRoot: input.runRoot, loopId: current.loopId });
  if (
    head.status !== "ok"
    || head.head.headHash !== input.expected.snapshot.expectedCommittedHeadHash
    || discoveryFingerprint(current) !== input.expected.fingerprint
  ) {
    return snapshotChanged("repair control durable content changed after canonical record loading");
  }
  return { status: "ok" };
}

/** Stable discovery name for supervisor callers; it is the same read-only operation. */
export const discoverRepairControlLoop = observeRepairControlLoop;
