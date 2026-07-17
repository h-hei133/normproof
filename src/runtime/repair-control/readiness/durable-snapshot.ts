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

type RestoredObservation = Extract<RepairControlObservationResult, { status: "ok" }>;
type AbsentObservation = Extract<RepairControlObservationResult, { status: "absent" }>;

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

function sameLoadedRecords(
  expected: RepairControlDurableSnapshot,
  current: RepairControlDurableSnapshot
): boolean {
  const comparable = (snapshot: RepairControlDurableSnapshot) => ({
    repairs: snapshot.repairs,
    deliveries: snapshot.deliveries,
    repairResults: snapshot.repairResults,
    reconciliations: snapshot.reconciliations,
    attempts: snapshot.attempts,
    verification: snapshot.verification,
    trustedGates: [...snapshot.trustedGates.entries()]
  });
  return JSON.stringify(comparable(expected)) === JSON.stringify(comparable(current));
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

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") return snapshotChanged("canonical repair records changed after loading");
  const deliveries = await loadBoundDeliveryRecords(
    input.runRoot,
    input.runId,
    deliveryObservationOptions(input.expected.repairControl)
  );
  if (deliveries.status !== "ok") return snapshotChanged("canonical delivery records changed after loading");
  const repairResults = await loadBoundRepairResultRecords(input.runRoot, input.runId);
  if (repairResults.status !== "ok") return snapshotChanged("canonical repair result records changed after loading");
  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") return snapshotChanged("canonical reconciliation records changed after loading");
  const attempts = await loadBoundReconciliationAttempts(input.runRoot, input.runId);
  if (attempts.status !== "ok") return snapshotChanged("canonical reconciliation attempts changed after loading");
  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return snapshotChanged("canonical verification records changed after loading");
  const trustedGates = await loadTrustedGates({
    runRoot: input.runRoot,
    runId: input.runId,
    repairControl: input.expected.repairControl,
    reconciliations
  });
  const current: RepairControlDurableSnapshot = {
    repairControl: input.expected.repairControl,
    readiness: input.expected.readiness,
    repairs,
    deliveries,
    repairResults,
    reconciliations,
    attempts,
    verification,
    trustedGates
  };
  return sameLoadedRecords(input.expected, current)
    ? { status: "ok" }
    : snapshotChanged("canonical process records changed after loading");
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
      trustedGates
    }
  };
}
