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
import { loadStoredVerificationResults } from "../../verification/verification-store.js";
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

type RestoredObservation = Extract<RepairControlObservationResult, { status: "ok" }>;
type AbsentObservation = Extract<RepairControlObservationResult, { status: "absent" }>;

const DURABLE_STORE_DIRECTORIES = [
  "checkpoints",
  "gate",
  "completion-claim",
  "repair",
  "delivery",
  "repair-result",
  "reconciliation",
  "verification"
] as const;
const MAX_DURABLE_CONFIRMATION_FILES = 512;
const MAX_DURABLE_CONFIRMATION_DIRECTORIES = 256;
const MAX_DURABLE_CONFIRMATION_DEPTH = 16;
const MAX_DURABLE_CONFIRMATION_BYTES = 64 * 1024 * 1024;

type DurableFileIdentity = {
  path: string;
  identity: string;
  size: number;
  hash: string;
};

type DurableFileSetSnapshot = {
  directories: string[];
  files: DurableFileIdentity[];
  totalBytes: number;
};

export type RepairControlDurableSnapshot = {
  repairControl: RestoredObservation | AbsentObservation;
  readiness: RepairControlReadinessResult | null;
  repairs: Extract<Awaited<ReturnType<typeof loadStoredRepairRecords>>, { status: "ok" }>;
  deliveries: Extract<Awaited<ReturnType<typeof loadBoundDeliveryRecords>>, { status: "ok" }>;
  repairResults: Extract<Awaited<ReturnType<typeof loadBoundRepairResultRecords>>, { status: "ok" }>;
  reconciliations: Extract<Awaited<ReturnType<typeof loadBoundReconciliationRecords>>, { status: "ok" }>;
  attempts: Extract<Awaited<ReturnType<typeof loadBoundReconciliationAttempts>>, { status: "ok" }>;
  verification: Extract<Awaited<ReturnType<typeof loadStoredVerificationResults>>, { status: "ok" }>;
  trustedGates: Map<string, Awaited<ReturnType<typeof deriveTrustedGateDecision>>>;
  externalStores: DurableFileSetSnapshot;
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

async function observeDurableFileSet(runRoot: string): Promise<
  | { status: "ok"; snapshot: DurableFileSetSnapshot }
  | { status: "failed"; reason: "repair_control_snapshot_changed"; message: string }
> {
  const directories: string[] = [];
  const files: DurableFileIdentity[] = [];
  let totalBytes = 0;

  const visit = async (absoluteDirectory: string, relativeDirectory: string): Promise<boolean> => {
    if (
      directories.length >= MAX_DURABLE_CONFIRMATION_DIRECTORIES
      || relativeDirectory.split("/").length > MAX_DURABLE_CONFIRMATION_DEPTH
    ) return false;
    let entries;
    try {
      await assertPhysicalPathContained(runRoot, absoluteDirectory);
      entries = await readdir(absoluteDirectory, { withFileTypes: true });
    } catch (error) {
      if (missingFileError(error)) return true;
      return false;
    }
    directories.push(relativeDirectory);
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
        ) return false;
        totalBytes += bytes.byteLength;
        if (totalBytes > MAX_DURABLE_CONFIRMATION_BYTES) return false;
        files.push({
          path: relativePath,
          identity: `${before.dev}:${before.ino}`,
          size: bytes.byteLength,
          hash: createHash("sha256").update(bytes).digest("hex")
        });
      } catch {
        return false;
      }
    }
    return true;
  };

  for (const name of DURABLE_STORE_DIRECTORIES) {
    const directory = resolveContainedRecordPath(runRoot, name);
    if (!await visit(directory, name)) {
      return snapshotChanged("canonical durable file observation changed or exceeded its bound");
    }
  }
  return {
    status: "ok",
    snapshot: {
      directories: directories.sort(),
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
  const current = await observeDurableFileSet(input.runRoot);
  if (current.status !== "ok") return current;
  return JSON.stringify(input.expected.externalStores) === JSON.stringify(current.snapshot)
    ? { status: "ok" }
    : snapshotChanged("canonical durable files changed after loading");
}

export async function observeRepairControlDurableSnapshot(input: {
  runRoot: string;
  runId: string;
  operationTime?: string;
}): Promise<RepairControlDurableSnapshotResult> {
  const repairControl = await observeRepairControlLoop(input);
  if (repairControl.status === "failed") return repairControl;

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") return repairs;
  const deliveries = await loadBoundDeliveryRecords(
    input.runRoot,
    input.runId,
    deliveryObservationOptions(repairControl)
  );
  if (deliveries.status !== "ok") return deliveries;
  const repairResults = await loadBoundRepairResultRecords(input.runRoot, input.runId);
  if (repairResults.status !== "ok") return repairResults;
  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") return reconciliations;
  const attempts = await loadBoundReconciliationAttempts(input.runRoot, input.runId);
  if (attempts.status !== "ok") return attempts;
  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;
  const externalStores = await observeDurableFileSet(input.runRoot);
  if (externalStores.status !== "ok") return externalStores;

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
      trustedGates
    };
    readiness = readinessResult(await deriveRepairControlDecisionFromSnapshot({
      runRoot: input.runRoot,
      runId: input.runId,
      repairControl: repairControl.snapshot,
      records,
      operationTime: input.operationTime ?? new Date().toISOString()
    }));
  }

  return {
    status: "ok",
    snapshot: {
      repairControl,
      readiness,
      repairs,
      deliveries,
      repairResults,
      reconciliations,
      attempts,
      verification,
      trustedGates,
      externalStores: externalStores.snapshot
    }
  };
}
