import { createHash } from "node:crypto";
import { lstat, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { loadBoundDeliveryRecords } from "../../agent-delivery/index.js";
import {
  loadBoundReconciliationAttempts,
  loadBoundReconciliationRecords,
  loadBoundRepairResultRecords
} from "../../agent-reconciliation/index.js";
import { loadStoredRepairRecords } from "../../agent-repair/repair-store.js";
import { loadHandoffHistory, type HandoffHistory } from "../../operator-handoff/index.js";
import { loadStoredVerificationResults } from "../../verification/verification-store.js";
import { loadFinalCandidateObservations } from "../../final-candidate-observation/store.js";
import { deriveTrustedGateDecision } from "../identity.js";
import {
  confirmRepairControlObservation,
  observeRepairControlLoop,
  type RepairControlObservationResult
} from "../observation.js";
import {
  deriveRepairControlDecisionFromSnapshot,
  type RepairControlReadinessRecordSnapshot
} from "./derive.js";
import type { RepairControlReadinessResult } from "./index.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../../run-records/record-paths.js";
import type { RunNormContext } from "../../run-norm-context/model.js";

type RestoredObservation = Extract<RepairControlObservationResult, { status: "ok" }>;
type AbsentObservation = Extract<RepairControlObservationResult, { status: "absent" }>;

const DURABLE_STORE_DIRECTORIES = [
  "checkpoints",
  "gate",
  "task",
  "run-norm-context",
  "completion-claim",
  "final-candidate-observations",
  "repair",
  "delivery",
  "repair-result",
  "reconciliation",
  "verification",
  "supervisor-evidence-admissions",
  "repair-control",
  "operator-handoff"
] as const;
const MAX_DURABLE_CONFIRMATION_FILES = 512;
const MAX_DURABLE_CONFIRMATION_DIRECTORIES = 256;
const MAX_DURABLE_CONFIRMATION_DEPTH = 16;
const MAX_DURABLE_CONFIRMATION_BYTES = 64 * 1024 * 1024;

type DurableFileIdentity = {
  path: string;
  device: string;
  inode: string;
  size: number;
  hash: string;
  mtimeNs: string;
  ctimeNs: string;
};

type DurableDirectoryIdentity = {
  path: string;
  device: string;
  inode: string;
  mtimeNs: string;
  ctimeNs: string;
};

type RepairControlDurableFingerprint = {
  directories: DurableDirectoryIdentity[];
  files: DurableFileIdentity[];
  totalBytes: number;
};

type RepairControlDurableFingerprintResult =
  | { status: "ok"; fingerprint: RepairControlDurableFingerprint }
  | { status: "failed"; reason: "repair_control_snapshot_changed"; message: string };

export type RepairControlDurableSnapshot = {
  normContext: Readonly<RunNormContext> | null;
  repairControl: RestoredObservation | AbsentObservation;
  readiness: RepairControlReadinessResult | null;
  repairs: Extract<Awaited<ReturnType<typeof loadStoredRepairRecords>>, { status: "ok" }>;
  deliveries: Extract<Awaited<ReturnType<typeof loadBoundDeliveryRecords>>, { status: "ok" }>;
  repairResults: Extract<Awaited<ReturnType<typeof loadBoundRepairResultRecords>>, { status: "ok" }>;
  reconciliations: Extract<Awaited<ReturnType<typeof loadBoundReconciliationRecords>>, { status: "ok" }>;
  handoffs: HandoffHistory;
  attempts: Extract<Awaited<ReturnType<typeof loadBoundReconciliationAttempts>>, { status: "ok" }>;
  verification: Extract<Awaited<ReturnType<typeof loadStoredVerificationResults>>, { status: "ok" }>;
  finalObservations: Extract<Awaited<ReturnType<typeof loadFinalCandidateObservations>>, { status: "ok" }>;
  trustedGates: Map<string, Awaited<ReturnType<typeof deriveTrustedGateDecision>>>;
  externalStores: RepairControlDurableFingerprint;
};

export type RepairControlDurableSnapshotResult =
  | { status: "ok"; snapshot: RepairControlDurableSnapshot }
  | { status: "failed"; reason: string; message: string };

function snapshotChanged(message: string): {
  status: "failed";
  reason: "repair_control_snapshot_changed";
  message: string;
} {
  return { status: "failed", reason: "repair_control_snapshot_changed", message };
}

function missingFileError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

async function observeRepairControlDurableFingerprint(
  runRoot: string
): Promise<RepairControlDurableFingerprintResult> {
  const directories: DurableDirectoryIdentity[] = [];
  const files: DurableFileIdentity[] = [];
  let totalBytes = 0;

  const visit = async (absoluteDirectory: string, relativeDirectory: string): Promise<boolean> => {
    if (
      directories.length >= MAX_DURABLE_CONFIRMATION_DIRECTORIES
      || relativeDirectory.split("/").length > MAX_DURABLE_CONFIRMATION_DEPTH
    ) return false;
    let entries;
    let beforeDirectory;
    try {
      await assertPhysicalPathContained(runRoot, absoluteDirectory);
      beforeDirectory = await lstat(absoluteDirectory, { bigint: true });
      if (!beforeDirectory.isDirectory()) return false;
      entries = await readdir(absoluteDirectory, { withFileTypes: true });
    } catch (error) {
      if (missingFileError(error)) return true;
      return false;
    }
    directories.push({
      path: relativeDirectory,
      device: beforeDirectory.dev.toString(),
      inode: beforeDirectory.ino.toString(),
      mtimeNs: beforeDirectory.mtimeNs.toString(),
      ctimeNs: beforeDirectory.ctimeNs.toString()
    });
    for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
      const relativePath = join(relativeDirectory, entry.name).replaceAll("\\", "/");
      const absolutePath = resolveContainedRecordPath(runRoot, ...relativePath.split("/"));
      if (entry.isDirectory()) {
        if (!await visit(absolutePath, relativePath)) return false;
        continue;
      }
      if (!entry.isFile() || files.length >= MAX_DURABLE_CONFIRMATION_FILES) return false;
      try {
        await assertPhysicalPathContained(runRoot, absolutePath);
        const before = await lstat(absolutePath, { bigint: true });
        if (!before.isFile()) return false;
        const bytes = await readFile(absolutePath);
        const after = await lstat(absolutePath, { bigint: true });
        if (
          before.dev !== after.dev
          || before.ino !== after.ino
          || before.size !== after.size
          || before.mtimeNs !== after.mtimeNs
          || before.ctimeNs !== after.ctimeNs
          || BigInt(bytes.byteLength) !== before.size
        ) return false;
        totalBytes += bytes.byteLength;
        if (totalBytes > MAX_DURABLE_CONFIRMATION_BYTES) return false;
        files.push({
          path: relativePath,
          device: before.dev.toString(),
          inode: before.ino.toString(),
          size: bytes.byteLength,
          hash: createHash("sha256").update(bytes).digest("hex"),
          mtimeNs: before.mtimeNs.toString(),
          ctimeNs: before.ctimeNs.toString()
        });
      } catch {
        return false;
      }
    }
    try {
      const afterDirectory = await lstat(absoluteDirectory, { bigint: true });
      return afterDirectory.isDirectory()
        && beforeDirectory.dev === afterDirectory.dev
        && beforeDirectory.ino === afterDirectory.ino
        && beforeDirectory.mtimeNs === afterDirectory.mtimeNs
        && beforeDirectory.ctimeNs === afterDirectory.ctimeNs;
    } catch {
      return false;
    }
  };

  for (const name of DURABLE_STORE_DIRECTORIES) {
    const directory = resolveContainedRecordPath(runRoot, name);
    if (!await visit(directory, name)) {
      return snapshotChanged("canonical durable file observation changed or exceeded its bound");
    }
  }
  return {
    status: "ok",
    fingerprint: {
      directories: directories.sort((left, right) => left.path.localeCompare(right.path)),
      files: files.sort((left, right) => left.path.localeCompare(right.path)),
      totalBytes
    }
  };
}

function deliveryObservationOptions(
  repairControl: RestoredObservation | AbsentObservation
): Parameters<typeof loadBoundDeliveryRecords>[2] {
  if (repairControl.status === "absent") return undefined;
  const state = repairControl.snapshot.state;
  if (state.kind === "delivery_ready") {
    return { partiallyPersistedRepairPacketId: state.repairPacketId };
  }
  const event = repairControl.snapshot.transitions.at(-1)?.event;
  return event?.type === "delivery_settled" && event.outcome === "partially_persisted"
    ? { partiallyPersistedDeliveryId: event.deliveryId }
    : undefined;
}

function readinessResult(
  decision: Awaited<ReturnType<typeof deriveRepairControlDecisionFromSnapshot>>
): RepairControlReadinessResult {
  return {
    status: decision.status,
    reason: decision.reason,
    message: decision.message,
    loopId: decision.restored?.restored.definition.loopId ?? null,
    committedSequence: decision.restored?.restored.committedSequence ?? null,
    currentStateKind: decision.currentStateKind,
    readinessKind: decision.readinessKind,
    nextControlKind: decision.nextControlKind,
    intentKind: decision.intentKind,
    requiredCanonicalIdentity: decision.requiredCanonicalIdentity,
    mutationPerformed: false,
    executionPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

async function loadTrustedGates(input: {
  runRoot: string;
  runId: string;
  repairControl: RestoredObservation | AbsentObservation;
  reconciliations: RepairControlDurableSnapshot["reconciliations"];
}): Promise<Map<string, Awaited<ReturnType<typeof deriveTrustedGateDecision>>>> {
  const trustedGates = new Map<
    string,
    Awaited<ReturnType<typeof deriveTrustedGateDecision>>
  >();
  if (input.repairControl.status === "absent") return trustedGates;
  const gateIds = new Set<string>();
  gateIds.add(input.repairControl.snapshot.definition.initialGateId);
  for (const round of input.repairControl.snapshot.rounds) {
    gateIds.add(round.sourceGateId);
    if (round.resultingGateId !== null) gateIds.add(round.resultingGateId);
  }
  for (const entry of input.reconciliations.records) {
    if (entry.record.resultingGateId !== null) gateIds.add(entry.record.resultingGateId);
  }
  for (const gateId of [...gateIds].sort()) {
    trustedGates.set(gateId, await deriveTrustedGateDecision({
      runRoot: input.runRoot,
      runId: input.runId,
      gateId
    }));
  }
  return trustedGates;
}

export async function confirmRepairControlDurableSnapshot(input: {
  runRoot: string;
  runId: string;
  expected: RepairControlDurableSnapshot;
  currentFingerprint?: RepairControlDurableFingerprint;
}): Promise<
  | { status: "ok" }
  | { status: "failed"; reason: "repair_control_snapshot_changed"; message: string }
> {
  const repairControl = await confirmRepairControlObservation({
    runRoot: input.runRoot,
    runId: input.runId,
    expected: input.expected.repairControl
  });
  if (repairControl.status !== "ok") return repairControl;
  const current = input.currentFingerprint === undefined
    ? await observeRepairControlDurableFingerprint(input.runRoot)
    : { status: "ok" as const, fingerprint: input.currentFingerprint };
  if (current.status !== "ok") return current;
  return JSON.stringify(input.expected.externalStores) === JSON.stringify(current.fingerprint)
    ? { status: "ok" }
    : snapshotChanged("canonical durable files changed after loading");
}

export function observeRepairControlDurableSnapshot(input: {
  runRoot: string;
  fingerprintOnly: true;
}): Promise<RepairControlDurableFingerprintResult>;
export function observeRepairControlDurableSnapshot(input: {
  runRoot: string;
  runId: string;
  sessionId?: string;
  normContext?: Readonly<RunNormContext> | null;
  operationTime?: string;
}): Promise<RepairControlDurableSnapshotResult>;
export function observeRepairControlDurableSnapshot(input: {
  runRoot: string;
  runId: string;
  sessionId?: string;
  normContext?: Readonly<RunNormContext> | null;
  operationTime?: string;
  initialFingerprint: RepairControlDurableFingerprint;
  onStoreLoadBoundary?: (boundary: "after_repairs" | "after_delivery" | "after_final_observations") => void | Promise<void>;
}): Promise<RepairControlDurableSnapshotResult>;
export async function observeRepairControlDurableSnapshot(input:
  | { runRoot: string; fingerprintOnly: true }
  | {
      runRoot: string;
      runId: string;
      sessionId?: string;
      normContext?: Readonly<RunNormContext> | null;
      operationTime?: string;
      initialFingerprint?: RepairControlDurableFingerprint;
      onStoreLoadBoundary?: (boundary: "after_repairs" | "after_delivery" | "after_final_observations") => void | Promise<void>;
    }
): Promise<RepairControlDurableSnapshotResult | RepairControlDurableFingerprintResult> {
  if ("fingerprintOnly" in input) {
    return observeRepairControlDurableFingerprint(input.runRoot);
  }
  const initial = input.initialFingerprint === undefined
    ? await observeRepairControlDurableFingerprint(input.runRoot)
    : { status: "ok" as const, fingerprint: input.initialFingerprint };
  if (initial.status !== "ok") return initial;
  const repairControl = await observeRepairControlLoop(input);
  if (repairControl.status === "failed") return repairControl;

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") return repairs;
  await input.onStoreLoadBoundary?.("after_repairs");
  const deliveries = await loadBoundDeliveryRecords(
    input.runRoot,
    input.runId,
    deliveryObservationOptions(repairControl)
  );
  if (deliveries.status !== "ok") return deliveries;
  await input.onStoreLoadBoundary?.("after_delivery");
  const repairResults = await loadBoundRepairResultRecords(input.runRoot, input.runId);
  if (repairResults.status !== "ok") return repairResults;
  const handoffs = await loadHandoffHistory(input.runRoot);
  if (handoffs.status !== "ok") return handoffs;
  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") return reconciliations;
  const attempts = await loadBoundReconciliationAttempts(input.runRoot, input.runId);
  if (attempts.status !== "ok") return attempts;
  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;
  const finalObservations = await loadFinalCandidateObservations(input);
  if (finalObservations.status !== "ok") return finalObservations;
  await input.onStoreLoadBoundary?.("after_final_observations");

  let readiness: RepairControlReadinessResult | null = null;
  const trustedGates = await loadTrustedGates({
    runRoot: input.runRoot,
    runId: input.runId,
    repairControl,
    reconciliations
  });
  if (repairControl.status === "ok") {
    const records: RepairControlReadinessRecordSnapshot = {
      repairs,
      deliveries,
      repairResults,
      reconciliations,
      verification,
      handoffs: handoffs.history,
      trustedGates
    };
    readiness = readinessResult(await deriveRepairControlDecisionFromSnapshot({
      runRoot: input.runRoot,
      runId: input.runId,
      repairControl: repairControl.snapshot,
      records,
      sessionId: input.sessionId,
      operationTime: input.operationTime ?? new Date().toISOString()
    }));
  }

  return {
    status: "ok",
    snapshot: {
      normContext: input.normContext ?? null,
      repairControl,
      readiness,
      repairs,
      deliveries,
      repairResults,
      reconciliations,
      handoffs: handoffs.history,
      attempts,
      verification,
      finalObservations,
      trustedGates,
      externalStores: initial.fingerprint
    }
  };
}
