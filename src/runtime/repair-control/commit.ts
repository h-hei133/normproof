import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { hashRepairPacket } from "../agent-repair/repair-packet-builder.js";
import { loadBoundReconciliationForResult, loadBoundRepairResultRecord } from "../agent-reconciliation/index.js";
import { repairDispatchEqual } from "../agent-reconciliation/dispatch.js";
import { deriveRepairRoundId } from "../agent-reconciliation/reconciliation-attempt.js";
import { loadHandoffConfirmation } from "../operator-handoff/index.js";
import { loadStoredVerificationResults } from "../verification/verification-store.js";
import { deriveRoundStorageId, deriveTrustedGateDecision, deriveWorkspaceDeltaContextHash } from "./identity.js";
import { EMPTY_REPAIR_CONTROL_COUNTERS, type RepairControlState } from "./model.js";
import {
  createRepairControlCommittedHead,
  createRepairControlLoopDefinition,
  deriveRepairControlCountersHash,
  deriveRepairControlStateId,
  validateRepairControlCommittedHead,
  validateRepairControlLoopDefinition,
  validateRepairControlRoundRecord,
  validateRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlLoopDefinition,
  type RepairControlRoundRecord,
  type RepairControlTransitionRecord
} from "./records.js";
import {
  replayMatches,
  transitionRoundBindingsMatch,
  validateRoundBindings
} from "./binding.js";
import { isTerminalRepairControlState, transitionRepairControl } from "./transition.js";
import { deriveElapsedMs, serializedRecordByteSize, snapshotRepairControlOwnedStorage } from "./measurements.js";
import { withRepairControlAdmission, type RepairControlAdmissionIo } from "./admission.js";
import { headPath, loopPath, loopRoot, roundPath, transitionPath } from "./layout.js";
import { restoreRepairControlLoopDuringAdmission } from "./restoration.js";
import {
  settleRepairControlMutation,
  type RepairControlMutationResult,
  type StoreResult
} from "./settlement.js";

type RecordMutation<T> =
  | { kind: "reuse"; record: T }
  | { kind: "create" }
  | { kind: "replace"; record: T };

export type RepairControlCommitIo = {
  writeExclusive?: typeof writeContainedJsonFileExclusive;
  writeAtomic?: typeof writeContainedJsonFileAtomic;
  admission?: RepairControlAdmissionIo;
};

async function classifyRecordMutation<T>(input: {
  runRoot: string;
  path: string;
  record: T;
  validate: (value: unknown) => T;
  invalidReason: string;
}): Promise<RecordMutation<T> | StoreResult<never>> {
  const existing = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
  if (existing.status === "missing") return { kind: "create" };
  if (existing.status === "invalid") {
    return { status: "failed", reason: input.invalidReason, message: existing.message };
  }
  return JSON.stringify(existing.value) === JSON.stringify(input.record)
    ? { kind: "reuse", record: existing.value }
    : { kind: "replace", record: existing.value };
}

function isStoreFailure<T>(value: RecordMutation<T> | StoreResult<never>): value is StoreResult<never> {
  return "status" in value;
}

async function preflightMutation(input: {
  runRoot: string;
  loopId: string;
  maximumStorageBytes: number;
  path: string;
  record: unknown;
  mutation: RecordMutation<unknown>;
  additionalReplacement?: { path: string; record: unknown };
  additionalReplacements?: Array<{ path: string; record: unknown }>;
  additionalCreates?: Array<{ path: string; record: unknown }>;
}): Promise<StoreResult<never> | null> {
  let snapshot;
  try {
    snapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: input.loopId });
  } catch (error) {
    return { status: "failed", reason: "repair_control_layout_invalid", message: String(error) };
  }
  const priorSize = input.mutation.kind === "replace" ? snapshot.sizes.get(input.path) : undefined;
  if (input.mutation.kind === "replace" && priorSize === undefined) {
    return { status: "failed", reason: "repair_control_layout_invalid", message: "replacement record changed before storage admission" };
  }
  let prospective = snapshot.totalBytes;
  if (input.mutation.kind === "create") prospective += serializedRecordByteSize(input.record);
  if (input.mutation.kind === "replace") prospective += serializedRecordByteSize(input.record) - priorSize!;
  for (const replacement of [
    ...(input.additionalReplacement === undefined ? [] : [input.additionalReplacement]),
    ...(input.additionalReplacements ?? [])
  ]) {
    const oldSize = snapshot.sizes.get(replacement.path);
    if (oldSize === undefined) {
      return { status: "failed", reason: "committed_head_invalid", message: "committed head changed before storage admission" };
    }
    prospective += serializedRecordByteSize(replacement.record) - oldSize;
  }
  for (const candidate of input.additionalCreates ?? []) {
    if (snapshot.sizes.has(candidate.path)) {
      return { status: "failed", reason: "repair_control_layout_invalid", message: "candidate record already exists before storage admission" };
    }
    prospective += serializedRecordByteSize(candidate.record);
  }
  return prospective > input.maximumStorageBytes
    ? { status: "failed", reason: "storage_budget_reached", message: "repair control records exceed the immutable storage budget" }
    : null;
}

async function storeImmutable<T>(input: {
  runRoot: string;
  path: string;
  record: T;
  validate: (value: unknown) => T;
  conflictReason: string;
  io?: RepairControlCommitIo;
}): Promise<StoreResult<T>> {
  const existing = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
  if (existing.status === "ok") {
    if (JSON.stringify(existing.value) === JSON.stringify(input.record)) {
      return { status: "ok", record: existing.value, path: input.path, reused: true };
    }
    return {
      status: "failed",
      reason: input.conflictReason,
      message: "stored deterministic record conflicts with requested content"
    };
  }
  if (existing.status === "invalid") {
    return { status: "failed", reason: input.conflictReason, message: existing.message };
  }
  try {
    await (input.io?.writeExclusive ?? writeContainedJsonFileExclusive)(input.runRoot, input.path, input.record);
  } catch (error) {
    const raced = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
    if (raced.status === "ok" && JSON.stringify(raced.value) === JSON.stringify(input.record)) {
      return { status: "ok", record: raced.value, path: input.path, reused: true };
    }
    return { status: "failed", reason: input.conflictReason, message: String(error) };
  }
  const confirmed = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
  if (confirmed.status !== "ok" || JSON.stringify(confirmed.value) !== JSON.stringify(input.record)) {
    return { status: "failed", reason: input.conflictReason, message: "exclusive record creation could not be confirmed" };
  }
  return { status: "ok", record: confirmed.value, path: input.path, reused: false };
}

export type InitializedRepairControlRecords = {
  definition: RepairControlLoopDefinition;
  round: RepairControlRoundRecord;
  head: RepairControlCommittedHead;
};

export async function initializeRepairControlLoopCommit(input: {
  runRoot: string;
  runId: string;
  initialGateId: string;
  policy: RepairControlLoopDefinition["policy"];
  createdAt: string;
  io?: RepairControlCommitIo;
}): Promise<RepairControlMutationResult<InitializedRepairControlRecords>> {
  const trusted = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: input.initialGateId
  });
  if (trusted.status !== "ok") {
    return { status: "failed", reason: trusted.reason, message: trusted.message, durableMutation: "not_committed", releaseSettlement: "confirmed", recoveryRequired: false };
  }
  let definition: RepairControlLoopDefinition;
  try {
    definition = createRepairControlLoopDefinition({
      runId: input.runId,
      initialGateId: trusted.decision.gateId,
      initialGateDecisionId: trusted.decision.decisionId,
      policy: input.policy,
      createdAt: input.createdAt
    });
  } catch (error) {
    return { status: "failed", reason: "repair_control_initialization_invalid", message: String(error), durableMutation: "not_committed", releaseSettlement: "confirmed", recoveryRequired: false };
  }
  const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
  const round: RepairControlRoundRecord = validateRepairControlRoundRecord({
    roundStorageId,
    loopId: definition.loopId,
    runId: input.runId,
    roundNumber: 1,
    sourceGateId: trusted.decision.gateId,
    sourceGateDecisionId: trusted.decision.decisionId,
    sourceGateEquivalenceFingerprint: trusted.decision.equivalenceFingerprint,
    sourceSubstantiveProgressFingerprint: trusted.decision.substantiveProgressFingerprint,
    repairRoundId: null,
    repairPacketId: null,
    deliveryId: null,
    repairResultRecordId: null,
    reconciliationId: null,
    resultingGateId: null,
    resultingGateDecisionId: null,
    resultingGateEquivalenceFingerprint: null,
    resultingSubstantiveProgressFingerprint: null,
    workspaceDeltaContextHash: null,
    verificationDurationDeltaMs: 0,
    createdAt: input.createdAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  });
  const state: RepairControlState = {
    kind: "initialized", loopId: definition.loopId, roundStorageId, roundNumber: 1,
    gateId: trusted.decision.gateId, gateDecisionId: trusted.decision.decisionId
  };
  const head = createRepairControlCommittedHead({
    loopId: definition.loopId,
    runId: input.runId,
    latestCommittedSequence: 0,
    latestTransitionHash: null,
    state,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS,
    updatedAt: input.createdAt
  });
  const records = { definition, round, head };
  const admittedResult = await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: definition.loopId,
    durableMutation: (value) => value.durableMutation ?? "not_committed",
    io: input.io?.admission,
    mutate: async (): Promise<StoreResult<InitializedRepairControlRecords>> => {
      let snapshot;
      try {
        snapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: definition.loopId });
      } catch (error) {
        return { status: "failed", reason: "repair_control_layout_invalid", message: String(error), durableMutation: "not_committed" };
      }
      if (snapshot.totalBytes !== 0 || snapshot.paths.length !== 0) {
        return { status: "failed", reason: "repair_control_initialization_conflict", message: "repair control initialization requires an absent owned layout", durableMutation: "not_committed" };
      }
      const prospective = serializedRecordByteSize(definition) + serializedRecordByteSize(round) + serializedRecordByteSize(head);
      if (prospective > definition.policy.maximumStorageBytes) {
        return { status: "failed", reason: "storage_budget_reached", message: "repair control records exceed the immutable storage budget", durableMutation: "not_committed" };
      }
      const candidates: Array<{ path: string; record: unknown; validate: (value: unknown) => unknown }> = [
        { path: loopPath(input.runRoot, definition.loopId), record: definition, validate: validateRepairControlLoopDefinition },
        { path: roundPath(input.runRoot, definition.loopId, roundStorageId), record: round, validate: validateRepairControlRoundRecord },
        { path: headPath(input.runRoot, definition.loopId), record: head, validate: validateRepairControlCommittedHead }
      ];
      for (const candidate of candidates) {
        try {
          await (input.io?.writeExclusive ?? writeContainedJsonFileExclusive)(input.runRoot, candidate.path, candidate.record);
        } catch (error) {
          return { status: "failed", reason: "repair_control_initialization_failed", message: String(error), durableMutation: "unknown", recoveryRequired: true };
        }
        const confirmed = await readContainedValidatedJsonFile(input.runRoot, candidate.path, candidate.validate);
        if (confirmed.status !== "ok" || JSON.stringify(confirmed.value) !== JSON.stringify(candidate.record)) {
          return { status: "failed", reason: "repair_control_initialization_failed", message: "repair control initialization record could not be confirmed", durableMutation: "unknown", recoveryRequired: true };
        }
      }
      const restored = await restoreRepairControlLoopDuringAdmission({
        runRoot: input.runRoot,
        runId: input.runId,
        loopId: definition.loopId
      });
      if (
        restored.status !== "ok" ||
        JSON.stringify(restored.restored.definition) !== JSON.stringify(definition) ||
        JSON.stringify(restored.restored.rounds) !== JSON.stringify([round]) ||
        restored.restored.transitions.length !== 0 ||
        JSON.stringify(restored.restored.state) !== JSON.stringify(state) ||
        JSON.stringify(restored.restored.counters) !== JSON.stringify(EMPTY_REPAIR_CONTROL_COUNTERS)
      ) {
        return {
          status: "failed",
          reason: restored.status === "ok" ? "repair_control_restoration_mismatch" : restored.reason,
          message: restored.status === "ok" ? "initialized repair control state did not restore exactly" : restored.message,
          durableMutation: "unknown",
          recoveryRequired: true
        };
      }
      return { status: "ok", record: records, path: loopRoot(input.runRoot, definition.loopId), reused: false, durableMutation: "committed" };
    }
  });
  return settleRepairControlMutation(admittedResult);
}



async function storeRepairControlCommittedHeadWithinAdmission(input: {
  runRoot: string;
  record: RepairControlCommittedHead;
  expectedHeadHash: string | null;
  io?: RepairControlCommitIo;
}): Promise<StoreResult<RepairControlCommittedHead>> {
  let record: RepairControlCommittedHead;
  try {
    record = validateRepairControlCommittedHead(input.record);
  } catch (error) {
    return { status: "failed", reason: "committed_head_invalid", message: String(error) };
  }
  const loop = await readContainedValidatedJsonFile(
    input.runRoot,
    loopPath(input.runRoot, record.loopId),
    validateRepairControlLoopDefinition
  );
  if (loop.status !== "ok" || loop.value.runId !== record.runId) {
    return {
      status: "failed",
      reason: "committed_head_loop_invalid",
      message: loop.status === "invalid" ? loop.message : "committed head loop is missing"
    };
  }
  if (record.latestCommittedSequence === 0) {
    const firstRound = await readContainedValidatedJsonFile(
      input.runRoot,
      roundPath(input.runRoot, record.loopId, deriveRoundStorageId(record.loopId, 1)),
      validateRepairControlRoundRecord
    );
    if (firstRound.status !== "ok") {
      return {
        status: "failed",
        reason: "committed_head_round_invalid",
        message: "sequence-zero committed head requires the initial durable round"
      };
    }
    const initialState: RepairControlState = {
      kind: "initialized",
      loopId: record.loopId,
      roundStorageId: firstRound.value.roundStorageId,
      roundNumber: 1,
      gateId: loop.value.initialGateId,
      gateDecisionId: loop.value.initialGateDecisionId
    };
    if (
      record.latestStateId !== deriveRepairControlStateId(initialState) ||
      record.latestCountersHash !== deriveRepairControlCountersHash(EMPTY_REPAIR_CONTROL_COUNTERS)
    ) {
      return {
        status: "failed",
        reason: "committed_head_binding_invalid",
        message: "sequence-zero committed head is not bound to the initial state and counters"
      };
    }
    const initializationSnapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: record.loopId });
    const initialRoundPath = roundPath(input.runRoot, record.loopId, deriveRoundStorageId(record.loopId, 1));
    if (initializationSnapshot.paths.some((path) => path !== loopPath(input.runRoot, record.loopId) && path !== initialRoundPath && path !== headPath(input.runRoot, record.loopId))) {
      return { status: "failed", reason: "repair_control_layout_invalid", message: "sequence-zero head requires only the initial durable round" };
    }
  } else {
    const transition = await readContainedValidatedJsonFile(
      input.runRoot,
      transitionPath(input.runRoot, record.loopId, record.latestCommittedSequence),
      validateRepairControlTransitionRecord
    );
    if (
      transition.status !== "ok" ||
      transition.value.transitionHash !== record.latestTransitionHash ||
      transition.value.nextStateId !== record.latestStateId ||
      deriveRepairControlCountersHash(transition.value.counters) !== record.latestCountersHash
    ) {
      return {
        status: "failed",
        reason: "committed_head_binding_invalid",
        message: "committed head does not match its final transition"
      };
    }
  }
  const path = headPath(input.runRoot, record.loopId);
  const existing = await readContainedValidatedJsonFile(
    input.runRoot,
    path,
    validateRepairControlCommittedHead
  );
  const mutation: RecordMutation<RepairControlCommittedHead> = existing.status === "ok"
    ? JSON.stringify(existing.value) === JSON.stringify(record)
      ? { kind: "reuse", record: existing.value }
      : { kind: "replace", record: existing.value }
    : existing.status === "missing"
      ? { kind: "create" }
      : { kind: "create" };
  if (existing.status === "invalid") {
    return { status: "failed", reason: "committed_head_conflict", message: existing.message };
  }
  if (existing.status === "ok") {
    if (JSON.stringify(existing.value) === JSON.stringify(record)) {
      if (input.expectedHeadHash !== existing.value.headHash) {
        return { status: "failed", reason: "committed_head_conflict", message: "committed head reuse uses an obsolete generation" };
      }
      const budget = await preflightMutation({
        runRoot: input.runRoot,
        loopId: record.loopId,
        maximumStorageBytes: loop.value.policy.maximumStorageBytes,
        path,
        record,
        mutation
      });
      if (budget !== null) return budget;
      return { status: "ok", record: existing.value, path, reused: true, durableMutation: "committed" };
    }
    if (
      input.expectedHeadHash !== existing.value.headHash ||
      record.latestCommittedSequence !== existing.value.latestCommittedSequence + 1
    ) {
      return {
        status: "failed",
        reason: "committed_head_conflict",
        message: "committed head update is stale, conflicting, or non-monotonic"
      };
    }
    const budget = await preflightMutation({
      runRoot: input.runRoot,
      loopId: record.loopId,
      maximumStorageBytes: loop.value.policy.maximumStorageBytes,
      path,
      record,
      mutation
    });
    if (budget !== null) return budget;
    await (input.io?.writeAtomic ?? writeContainedJsonFileAtomic)(input.runRoot, path, record);
    const confirmed = await readContainedValidatedJsonFile(
      input.runRoot,
      path,
      validateRepairControlCommittedHead
    );
    if (confirmed.status !== "ok" || confirmed.value.headHash !== record.headHash) {
      return {
        status: "failed",
        reason: "committed_head_update_unconfirmed",
        message: "committed head update could not be confirmed"
      };
    }
    return { status: "ok", record: confirmed.value, path, reused: false, durableMutation: "committed" };
  }
  if (input.expectedHeadHash !== null) {
    return {
      status: "failed",
      reason: "committed_head_conflict",
      message: "committed head is missing"
    };
  }
  if (record.latestCommittedSequence !== 0) {
    return {
      status: "failed",
      reason: "committed_head_conflict",
      message: "first committed head must represent sequence zero"
    };
  }
  const budget = await preflightMutation({
    runRoot: input.runRoot,
    loopId: record.loopId,
    maximumStorageBytes: loop.value.policy.maximumStorageBytes,
    path,
    record,
    mutation
  });
  if (budget !== null) return budget;
  const stored = await storeImmutable({
    runRoot: input.runRoot,
    path,
    record,
    validate: validateRepairControlCommittedHead,
    conflictReason: "committed_head_conflict"
  });
  return stored.status === "ok" ? { ...stored, durableMutation: "committed" } : stored;
}





export async function commitRepairControlTransitionCommit(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
  io?: RepairControlCommitIo;
}): Promise<RepairControlMutationResult<RepairControlTransitionRecord>> {
  return settleRepairControlMutation(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlTransitionRecordWithinAdmission(input),
    durableMutation: (value) => value.durableMutation ?? "not_committed",
    recoveryRequired: (value) => value.status === "failed" && value.recoveryRequired === true,
    io: input.io?.admission
  }));
}

async function deriveCurrentRoundReplacement(input: {
  runRoot: string;
  transition: RepairControlTransitionRecord;
  current: RepairControlRoundRecord;
}): Promise<RepairControlRoundRecord | StoreResult<never>> {
  const { event } = input.transition;
  let replacement = input.current;
  if (event.type === "repair_prepared") {
    const repair = await loadStoredRepairRecord(input.runRoot, event.repairPacketId);
    if (
      repair.status !== "ok" ||
      repair.record.packet.runId !== input.current.runId ||
      repair.record.meta.gateId !== input.current.sourceGateId
    ) return { status: "failed", reason: "round_repair_binding_invalid", message: "repair preparation is not bound to the active round" };
    replacement = {
      ...input.current,
      repairRoundId: deriveRepairRoundId({
        runId: input.current.runId,
        sourceGateId: input.current.sourceGateId,
        repairPacketId: event.repairPacketId
      }),
      repairPacketId: event.repairPacketId
    };
  } else if (event.type === "delivery_settled") {
    const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.current.runId, {
      partiallyPersistedDeliveryId: event.deliveryId
    });
    const delivery = deliveries.status === "ok" ? deliveries.records.find((entry) =>
      entry.attempt.deliveryId === event.deliveryId &&
      entry.attempt.packetType === "repair" &&
      entry.attempt.packetId === event.repairPacketId
    ) : undefined;
    const canonicalOutcome = delivery?.outcome === "sent" ? "succeeded" : delivery?.outcome;
    if (!delivery || input.current.repairPacketId !== event.repairPacketId || event.outcome !== canonicalOutcome) {
      return { status: "failed", reason: "round_delivery_binding_invalid", message: "delivery settlement is not bound to the active repair packet" };
    }
    replacement = {
      ...input.current,
      deliveryId: event.deliveryId,
      dispatch: { kind: "supervisor_delivery", deliveryId: event.deliveryId }
    };
  } else if (event.type === "dispatch_bound") {
    const confirmation = await loadHandoffConfirmation(
      input.runRoot,
      event.dispatch.handoffId
    );
    const repair = await loadStoredRepairRecord(input.runRoot, event.repairPacketId);
    const expectedRepairRoundId = deriveRepairRoundId({
      runId: input.current.runId,
      sourceGateId: input.current.sourceGateId,
      repairPacketId: event.repairPacketId
    });
    const binding = confirmation.status === "ok" ? confirmation.record.repairBinding : null;
    if (
      confirmation.status !== "ok"
      || confirmation.record.confirmationId !== event.dispatch.confirmationId
      || confirmation.record.handoffKind !== "repair"
      || confirmation.record.runId !== input.current.runId
      || confirmation.record.sessionId !== event.sessionId
      || confirmation.record.packetId !== event.repairPacketId
      || confirmation.record.packetHash !== event.packetHash
      || repair.status !== "ok"
      || repair.record.packet.runId !== input.current.runId
      || repair.record.meta.gateId !== input.current.sourceGateId
      || hashRepairPacket(repair.record.packet) !== event.packetHash
      || input.current.repairPacketId !== event.repairPacketId
      || input.current.repairRoundId !== event.repairRoundId
      || event.repairRoundId !== expectedRepairRoundId
      || binding === null
      || binding.loopId !== input.current.loopId
      || binding.roundStorageId !== input.current.roundStorageId
      || binding.roundNumber !== input.current.roundNumber
      || binding.repairRoundId !== expectedRepairRoundId
    ) {
      return {
        status: "failed",
        reason: "round_dispatch_binding_invalid",
        message: "operator handoff dispatch is not bound to the active repair round"
      };
    }
    replacement = {
      ...input.current,
      deliveryId: null,
      dispatch: event.dispatch,
      dispatchSessionId: event.sessionId
    };
  } else if (event.type === "repair_result_accepted") {
    const currentDispatch = input.current.dispatch
      ?? (input.current.deliveryId === null
        ? null
        : { kind: "supervisor_delivery" as const, deliveryId: input.current.deliveryId });
    const result = await loadBoundRepairResultRecord({
      runRoot: input.runRoot,
      runId: input.current.runId,
      resultRecordId: event.repairResultRecordId
    });
    if (
      result.status !== "ok" ||
      currentDispatch === null ||
      !repairDispatchEqual(result.record.meta.sourceDispatch, currentDispatch) ||
      (currentDispatch.kind === "operator_handoff" &&
        result.record.meta.sourceSessionId !== input.current.dispatchSessionId) ||
      result.bound.repairRoundId !== input.current.repairRoundId
    ) return { status: "failed", reason: "round_result_binding_invalid", message: "repair result is not bound to the active round" };
    replacement = { ...input.current, repairResultRecordId: event.repairResultRecordId };
  } else if (event.type === "reconciliation_settled") {
    if (input.current.repairResultRecordId === null) {
      return { status: "failed", reason: "round_reconciliation_binding_invalid", message: "reconciliation requires an accepted repair result" };
    }
    const reconciliation = await loadBoundReconciliationForResult({
      runRoot: input.runRoot,
      runId: input.current.runId,
      resultRecordId: input.current.repairResultRecordId
    });
    if (reconciliation.status !== "ok" || reconciliation.bound.record.reconciliationId !== event.reconciliationId) {
      return { status: "failed", reason: "round_reconciliation_binding_invalid", message: "reconciliation is not bound to the active result" };
    }
    const verification = await loadStoredVerificationResults(input.runRoot, input.current.runId, { pointerValidation: "metadata" });
    if (verification.status !== "ok") return verification;
    const selected = reconciliation.bound.record.verificationRecordIds.map((recordId) =>
      verification.records.find((entry) => entry.meta.recordId === recordId)
    );
    if (selected.some((entry) => entry === undefined)) {
      return { status: "failed", reason: "round_accounting_binding_invalid", message: "reconciliation verification accounting source is missing" };
    }
    const verificationDurationDeltaMs = selected.reduce((total, entry) => total + entry!.packet.durationMs, 0);
    let resulting = null;
    const source = await deriveTrustedGateDecision({
      runRoot: input.runRoot,
      runId: input.current.runId,
      gateId: input.current.sourceGateId
    });
    if (source.status !== "ok") return source;
    if (reconciliation.bound.record.resultingGateId !== null) {
      const trusted = await deriveTrustedGateDecision({
        runRoot: input.runRoot,
        runId: input.current.runId,
        gateId: reconciliation.bound.record.resultingGateId
      });
      if (trusted.status !== "ok") return trusted;
      resulting = trusted.decision;
    }
    replacement = {
      ...input.current,
      reconciliationId: reconciliation.bound.record.reconciliationId,
      resultingGateId: resulting?.gateId ?? null,
      resultingGateDecisionId: resulting?.decisionId ?? null,
      resultingGateEquivalenceFingerprint: resulting?.equivalenceFingerprint ?? null,
      resultingSubstantiveProgressFingerprint: resulting?.substantiveProgressFingerprint ?? null,
      workspaceDeltaContextHash: resulting === null ? null : deriveWorkspaceDeltaContextHash({
        source: source.decision.workspaceRevision,
        resulting: resulting.workspaceRevision
      }),
      verificationDurationDeltaMs
    };
  }
  try {
    replacement = validateRepairControlRoundRecord(replacement);
  } catch (error) {
    return { status: "failed", reason: "round_record_invalid", message: String(error) };
  }
  const binding = await validateRoundBindings({
    runRoot: input.runRoot,
    record: replacement,
    ...(event.type === "delivery_settled" ? { deliveryOutcome: event.outcome } : {})
  });
  return binding.status === "ok" ? replacement : binding;
}

async function storeRepairControlTransitionRecordWithinAdmission(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
  io?: RepairControlCommitIo;
}): Promise<StoreResult<RepairControlTransitionRecord>> {
  let record: RepairControlTransitionRecord;
  try {
    record = validateRepairControlTransitionRecord(input.record);
  } catch (error) {
    return { status: "failed", reason: "transition_record_invalid", message: String(error) };
  }
  const loop = await readContainedValidatedJsonFile(
    input.runRoot,
    loopPath(input.runRoot, record.loopId),
    validateRepairControlLoopDefinition
  );
  if (loop.status !== "ok" || loop.value.runId !== record.runId) {
    return {
      status: "failed",
      reason: "transition_loop_invalid",
      message: loop.status === "invalid" ? loop.message : "transition loop definition is missing"
    };
  }
  const head = await readContainedValidatedJsonFile(
    input.runRoot,
    headPath(input.runRoot, record.loopId),
    validateRepairControlCommittedHead
  );
  if (head.status !== "ok") {
    return {
      status: "failed",
      reason: "committed_head_invalid",
      message: head.status === "invalid" ? head.message : "committed head is missing"
    };
  }
  if (input.expectedHeadHash !== head.value.headHash) {
    return { status: "failed", reason: "committed_head_conflict", message: "transition append uses an obsolete committed head" };
  }
  if (
    head.value.latestCommittedSequence !== record.sequence &&
    head.value.latestCommittedSequence !== record.sequence - 1
  ) {
    return { status: "failed", reason: "committed_head_conflict", message: "transition append does not extend the current committed head" };
  }
  if (isTerminalRepairControlState(record.previousState)) {
    return { status: "failed", reason: "terminal_state", message: "terminal repair control state is immutable" };
  }
  const currentRoundRead = await readContainedValidatedJsonFile(
    input.runRoot,
    roundPath(input.runRoot, record.loopId, record.previousState.roundStorageId),
    validateRepairControlRoundRecord
  );
  if (currentRoundRead.status !== "ok") {
    return { status: "failed", reason: "transition_round_binding_invalid", message: "current active round is missing or invalid" };
  }
  const derivedRound = await deriveCurrentRoundReplacement({
    runRoot: input.runRoot,
    transition: record,
    current: currentRoundRead.value
  });
  if ("status" in derivedRound) return derivedRound;
  const currentRoundReplacement = JSON.stringify(derivedRound) === JSON.stringify(currentRoundRead.value)
    ? null
    : derivedRound;
  let committedExisting: RepairControlTransitionRecord | null = null;
  if (head.value.latestCommittedSequence === record.sequence) {
    const existing = await readContainedValidatedJsonFile(
      input.runRoot,
      transitionPath(input.runRoot, record.loopId, record.sequence),
      validateRepairControlTransitionRecord
    );
    if (
      existing.status === "ok" &&
      JSON.stringify(existing.value) === JSON.stringify(record) &&
      head.value.latestTransitionHash === record.transitionHash &&
      head.value.latestStateId === record.nextStateId &&
      head.value.latestCountersHash === deriveRepairControlCountersHash(record.counters)
    ) {
      committedExisting = existing.value;
    } else {
      return {
        status: "failed",
        reason: "transition_record_conflict",
        message: "committed sequence conflicts with the requested transition"
      };
    }
  } else if (
    head.value.latestCommittedSequence !== record.sequence - 1 ||
    head.value.latestStateId !== record.previousStateId
  ) {
    return {
      status: "failed",
      reason: "committed_head_conflict",
      message: "transition append does not extend the current committed head"
    };
  }
  let enteringRound: RepairControlRoundRecord | null = null;
  if (record.nextState.kind === "needs_repair" && record.nextState.roundNumber === record.previousState.roundNumber + 1) {
    if (record.event.type !== "reconciliation_settled" || record.event.gateId === null || record.event.gateDecisionId === null) {
      return { status: "failed", reason: "future_round_binding_invalid", message: "future round requires a reconciliation Gate" };
    }
    const expectedRoundStorageId = deriveRoundStorageId(record.loopId, record.nextState.roundNumber);
    if (record.nextState.roundStorageId !== expectedRoundStorageId) {
      return { status: "failed", reason: "future_round_binding_invalid", message: "future round identity is not canonical" };
    }
    const source = await deriveTrustedGateDecision({ runRoot: input.runRoot, runId: record.runId, gateId: record.event.gateId });
    if (source.status !== "ok" || source.decision.decisionId !== record.event.gateDecisionId) {
      return { status: "failed", reason: "future_round_binding_invalid", message: "future round Gate is not trusted" };
    }
    enteringRound = {
      roundStorageId: expectedRoundStorageId,
      loopId: record.loopId,
      runId: record.runId,
      roundNumber: record.nextState.roundNumber,
      sourceGateId: source.decision.gateId,
      sourceGateDecisionId: source.decision.decisionId,
      sourceGateEquivalenceFingerprint: source.decision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: source.decision.substantiveProgressFingerprint,
      repairRoundId: null,
      repairPacketId: null,
      deliveryId: null,
      repairResultRecordId: null,
      reconciliationId: null,
      resultingGateId: null,
      resultingGateDecisionId: null,
      resultingGateEquivalenceFingerprint: null,
      resultingSubstantiveProgressFingerprint: null,
      workspaceDeltaContextHash: null,
      verificationDurationDeltaMs: 0,
      createdAt: record.createdAt,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  }
  const referencedRoundIds = [
    record.previousState.roundStorageId,
    record.nextState.roundStorageId,
    ...record.actionIntents.map((intent) => intent.roundStorageId)
  ];
  const referencedRounds: RepairControlRoundRecord[] = [];
  for (const roundStorageId of [...new Set(referencedRoundIds)]) {
    if (roundStorageId === derivedRound.roundStorageId) {
      referencedRounds.push(derivedRound);
      continue;
    }
    if (enteringRound !== null && roundStorageId === enteringRound.roundStorageId) {
      referencedRounds.push(enteringRound);
      continue;
    }
    const loaded = await readContainedValidatedJsonFile(
      input.runRoot,
      roundPath(input.runRoot, record.loopId, roundStorageId),
      validateRepairControlRoundRecord
    );
    if (loaded.status !== "ok") {
      return {
        status: "failed",
        reason: "transition_round_binding_invalid",
        message: "transition references a missing or invalid durable round record"
      };
    }
    const binding = await validateRoundBindings({ runRoot: input.runRoot, record: loaded.value });
    if (binding.status !== "ok") return binding;
    referencedRounds.push(loaded.value);
  }
  if (!(await transitionRoundBindingsMatch(input.runRoot, record, referencedRounds))) {
    return {
      status: "failed",
      reason: "transition_round_binding_invalid",
      message: "transition state or action intent is not bound to a durable round record"
    };
  }
  let priorCounters = { ...EMPTY_REPAIR_CONTROL_COUNTERS };
  if (record.sequence === 1) {
    if (
      record.previousState.kind !== "initialized" ||
      record.previousState.gateId !== loop.value.initialGateId ||
      record.previousState.gateDecisionId !== loop.value.initialGateDecisionId
    ) {
      return {
        status: "failed",
        reason: "transition_initial_state_invalid",
        message: "first transition is not bound to the loop definition"
      };
    }
  } else {
    const prior = await readContainedValidatedJsonFile(
      input.runRoot,
      transitionPath(input.runRoot, record.loopId, record.sequence - 1),
      validateRepairControlTransitionRecord
    );
    if (
      prior.status !== "ok" ||
      JSON.stringify(prior.value.nextState) !== JSON.stringify(record.previousState)
    ) {
      return {
        status: "failed",
        reason: "transition_sequence_invalid",
        message: "prior transition is missing or does not bind the next sequence"
      };
    }
    priorCounters = prior.value.counters;
    if (Date.parse(record.createdAt) < Date.parse(prior.value.createdAt)) {
      return {
        status: "failed",
        reason: "transition_timestamp_invalid",
        message: "transition timestamp must not precede the prior committed transition"
      };
    }
  }
  let elapsedDurationMs: number;
  try {
    elapsedDurationMs = deriveElapsedMs(loop.value.createdAt, record.createdAt);
  } catch {
    return {
      status: "failed",
      reason: "transition_timestamp_invalid",
      message: "transition timestamp must not precede loop creation"
    };
  }
  if (
    committedExisting === null &&
    head.value.latestCountersHash !== deriveRepairControlCountersHash(priorCounters)
  ) {
    return {
      status: "failed",
      reason: "committed_head_binding_invalid",
      message: "committed head counters do not match the prior transition"
    };
  }
  const replayed = transitionRepairControl({
    state: record.previousState,
    event: record.event,
    policy: loop.value.policy,
    counters: priorCounters,
    elapsedLimitReached: elapsedDurationMs >= loop.value.policy.maximumElapsedMs
  });
  if (!replayMatches(record, replayed)) {
    return {
      status: "failed",
      reason: "transition_replay_mismatch",
      message: "transition record differs from pure transition output"
    };
  }
  const nextHead = createRepairControlCommittedHead({
    loopId: record.loopId,
    runId: record.runId,
    latestCommittedSequence: record.sequence,
    latestTransitionHash: record.transitionHash,
    state: record.nextState,
    counters: record.counters,
    updatedAt: record.createdAt
  });
  const transitionCandidatePath = transitionPath(input.runRoot, record.loopId, record.sequence);
  const mutation = await classifyRecordMutation({
    runRoot: input.runRoot,
    path: transitionCandidatePath,
    record,
    validate: validateRepairControlTransitionRecord,
    invalidReason: "transition_record_conflict"
  });
  if (isStoreFailure(mutation)) return mutation;
  if (mutation.kind === "replace") {
    return { status: "failed", reason: "transition_record_conflict", message: "transition sequence already has different durable content" };
  }
  if (mutation.kind === "reuse" && committedExisting === null) {
    return {
      status: "failed",
      reason: "repair_control_recovery_required",
      message: "uncommitted transition content requires manual recovery",
      durableMutation: "not_committed",
      recoveryRequired: true
    };
  }
  const budget = await preflightMutation({
    runRoot: input.runRoot,
    loopId: record.loopId,
    maximumStorageBytes: loop.value.policy.maximumStorageBytes,
    path: transitionCandidatePath,
    record,
    mutation,
    additionalReplacement: committedExisting === null
      ? { path: headPath(input.runRoot, record.loopId), record: nextHead }
      : undefined,
    additionalReplacements: currentRoundReplacement !== null && committedExisting === null
      ? [{ path: roundPath(input.runRoot, record.loopId, currentRoundReplacement.roundStorageId), record: currentRoundReplacement }]
      : undefined,
    additionalCreates: enteringRound !== null && committedExisting === null
      ? [{ path: roundPath(input.runRoot, record.loopId, enteringRound.roundStorageId), record: enteringRound }]
      : undefined
  });
  if (budget !== null) return budget;
  if (committedExisting !== null) {
    const confirmation = await confirmRestoredTransition({
      runRoot: input.runRoot,
      record: committedExisting
    });
    if (confirmation.status !== "ok") {
      return { ...confirmation, durableMutation: "unknown", recoveryRequired: true };
    }
    return {
      status: "ok",
      record: committedExisting,
      path: transitionPath(input.runRoot, record.loopId, record.sequence),
      reused: true,
      durableMutation: "committed"
    };
  }
  const confirmedHead = await readContainedValidatedJsonFile(
    input.runRoot,
    headPath(input.runRoot, record.loopId),
    validateRepairControlCommittedHead
  );
  if (confirmedHead.status !== "ok" || confirmedHead.value.headHash !== input.expectedHeadHash) {
    return { status: "failed", reason: "committed_head_conflict", message: "transition generation changed before mutation" };
  }
  if (currentRoundReplacement !== null) {
    const path = roundPath(input.runRoot, record.loopId, currentRoundReplacement.roundStorageId);
    try {
      await (input.io?.writeAtomic ?? writeContainedJsonFileAtomic)(input.runRoot, path, currentRoundReplacement);
    } catch (error) {
      return { status: "failed", reason: "repair_control_partial_mutation", message: String(error), durableMutation: "unknown", recoveryRequired: true };
    }
    const confirmed = await readContainedValidatedJsonFile(input.runRoot, path, validateRepairControlRoundRecord);
    if (confirmed.status !== "ok" || JSON.stringify(confirmed.value) !== JSON.stringify(currentRoundReplacement)) {
      return { status: "failed", reason: "repair_control_partial_mutation", message: "current round replacement could not be confirmed", durableMutation: "unknown", recoveryRequired: true };
    }
  }
  if (enteringRound !== null) {
    const storedRound = await storeImmutable({
      runRoot: input.runRoot,
      path: roundPath(input.runRoot, record.loopId, enteringRound.roundStorageId),
      record: enteringRound,
      validate: validateRepairControlRoundRecord,
      conflictReason: "future_round_conflict",
      io: input.io
    });
    if (storedRound.status !== "ok") return { ...storedRound, durableMutation: "unknown", recoveryRequired: true };
  }
  const stored = await storeImmutable({
    runRoot: input.runRoot,
    path: transitionPath(input.runRoot, record.loopId, record.sequence),
    record,
    validate: validateRepairControlTransitionRecord,
    conflictReason: "transition_record_conflict",
    io: input.io
  });
  if (stored.status !== "ok") {
    return { status: "failed", reason: "repair_control_partial_mutation", message: "transition creation could not be confirmed after mutation began", durableMutation: "unknown", recoveryRequired: true };
  }
  const committed = await storeRepairControlCommittedHeadWithinAdmission({
    runRoot: input.runRoot,
    record: nextHead,
    expectedHeadHash: head.value.headHash,
    io: input.io
  });
  if (committed.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_control_partial_mutation",
      message: `transition may be durable while committed head advancement failed: ${committed.reason}:${committed.message}`,
      durableMutation: "unknown",
      recoveryRequired: true
    };
  }
  const confirmation = await confirmRestoredTransition({ runRoot: input.runRoot, record });
  if (confirmation.status !== "ok") {
    return { ...confirmation, durableMutation: "unknown", recoveryRequired: true };
  }
  return { ...stored, durableMutation: "committed" };
}

async function confirmRestoredTransition(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
}): Promise<{ status: "ok" } | { status: "failed"; reason: string; message: string }> {
  const restored = await restoreRepairControlLoopDuringAdmission({
    runRoot: input.runRoot,
    runId: input.record.runId,
    loopId: input.record.loopId
  });
  if (restored.status !== "ok") return restored;
  const latest = restored.restored.transitions.at(-1);
  if (
    latest === undefined ||
    JSON.stringify(latest) !== JSON.stringify(input.record) ||
    JSON.stringify(restored.restored.state) !== JSON.stringify(input.record.nextState) ||
    JSON.stringify(restored.restored.counters) !== JSON.stringify(input.record.counters)
  ) {
    return {
      status: "failed",
      reason: "repair_control_restoration_mismatch",
      message: "committed repair control transition did not restore exactly"
    };
  }
  return { status: "ok" };
}
