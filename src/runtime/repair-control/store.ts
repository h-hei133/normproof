import { readdir, stat } from "node:fs/promises";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import {
  loadBoundReconciliationForResult,
  loadBoundRepairResultRecord
} from "../agent-reconciliation/index.js";
import { deriveRepairRoundId } from "../agent-reconciliation/reconciliation-attempt.js";
import { loadStoredVerificationResults } from "../verification/verification-store.js";
import {
  deriveWorkspaceDeltaContextHash,
  deriveRoundStorageId,
  deriveTrustedGateDecision,
  hasSubstantiveGateProgress,
  type TrustedGateDecision
} from "./identity.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  validateRepairControlActionIntent,
  validateRepairControlCounters,
  validateRepairControlOutcomes,
  validateRepairControlState,
  type RepairControlState
} from "./model.js";
import {
  createRepairControlCommittedHead,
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
import { transitionRepairControl } from "./transition.js";

type StoreResult<T> =
  | { status: "ok"; record: T; path: string; reused: boolean }
  | { status: "failed"; reason: string; message: string };

function replayMatches(
  record: RepairControlTransitionRecord,
  replayed: ReturnType<typeof transitionRepairControl>
): boolean {
  return (
    replayed.status === "ok" &&
    JSON.stringify(validateRepairControlState(replayed.state)) ===
      JSON.stringify(record.nextState) &&
    JSON.stringify(replayed.actionIntents.map(validateRepairControlActionIntent)) ===
      JSON.stringify(record.actionIntents) &&
    JSON.stringify(validateRepairControlOutcomes(replayed.outcomes)) ===
      JSON.stringify(record.outcomes) &&
    JSON.stringify(validateRepairControlCounters(replayed.counters)) ===
      JSON.stringify(record.counters) &&
    replayed.terminalReason === record.stopReason
  );
}

function stateRoundMatches(
  state: RepairControlTransitionRecord["previousState"],
  rounds: RepairControlRoundRecord[]
): boolean {
  const round = rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
  if (
    !round ||
    round.loopId !== state.loopId ||
    round.roundNumber !== state.roundNumber
  ) {
    return false;
  }
  switch (state.kind) {
    case "initialized":
    case "needs_repair":
      return (
        round.sourceGateId === state.gateId &&
        round.sourceGateDecisionId === state.gateDecisionId &&
        (state.kind !== "needs_repair" || state.repairPacketId === null)
      );
    case "approval_required":
      return state.reason === "before_repair"
        ? round.sourceGateId === state.gateId &&
            round.sourceGateDecisionId === state.gateDecisionId &&
            state.repairPacketId === null
        : round.repairPacketId === state.repairPacketId;
    case "delivery_ready":
      return round.repairPacketId === state.repairPacketId;
    case "waiting_for_result":
      return (
        round.repairPacketId === state.repairPacketId && round.deliveryId === state.deliveryId
      );
    case "reconciliation_required":
      return round.repairResultRecordId === state.repairResultRecordId;
    case "completion_candidate":
      return (
        round.resultingGateId === state.gateId &&
        round.resultingGateDecisionId === state.gateDecisionId
      );
    case "stopped":
      return true;
  }
}

function intentRoundMatches(
  intent: RepairControlTransitionRecord["actionIntents"][number],
  round: RepairControlRoundRecord
): boolean {
  if (intent.loopId !== round.loopId || intent.roundStorageId !== round.roundStorageId) {
    return false;
  }
  switch (intent.type) {
    case "prepare_repair":
      return (
        intent.sourceGateId === round.sourceGateId &&
        intent.sourceGateDecisionId === round.sourceGateDecisionId
      );
    case "send_repair":
      return intent.repairPacketId === round.repairPacketId;
    case "wait_for_result":
      return intent.deliveryId === round.deliveryId;
    case "reconcile_result":
      return intent.repairResultRecordId === round.repairResultRecordId;
    case "request_approval":
      return intent.boundary === "before_repair"
        ? round.repairPacketId === null
        : round.repairPacketId !== null && round.deliveryId === null;
    case "stop":
      return true;
  }
}

function eventRoundMatches(
  record: RepairControlTransitionRecord,
  round: RepairControlRoundRecord
): boolean {
  const event = record.event;
  switch (event.type) {
    case "loop_started":
      return (
        event.gateId === round.sourceGateId &&
        event.gateDecisionId === round.sourceGateDecisionId
      );
    case "repair_prepared":
      return event.repairPacketId === round.repairPacketId;
    case "delivery_settled":
      return (
        event.repairPacketId === round.repairPacketId && event.deliveryId === round.deliveryId
      );
    case "repair_result_accepted":
      return event.repairResultRecordId === round.repairResultRecordId;
    case "reconciliation_settled": {
      const expectedOutcome =
        round.resultingGateId === null
          ? record.nextState.kind === "stopped" && record.nextState.reason === "blocked"
            ? "blocked"
            : "failed"
          : record.nextState.kind === "completion_candidate"
            ? "completion_candidate"
            : "needs_repair";
      return (
        event.reconciliationId === round.reconciliationId &&
        event.workflowOutcome === expectedOutcome &&
        event.gateId === round.resultingGateId &&
        event.gateDecisionId === round.resultingGateDecisionId &&
        event.gateEquivalenceFingerprint === round.resultingGateEquivalenceFingerprint &&
        event.substantiveProgressFingerprint ===
          round.resultingSubstantiveProgressFingerprint &&
        event.verificationDurationDeltaMs === round.verificationDurationDeltaMs &&
        event.storageDeltaBytes === round.storageDeltaBytes
      );
    }
    case "approval_requested":
      return event.boundary === "before_repair"
        ? round.repairPacketId === null
        : round.repairPacketId !== null && round.deliveryId === null;
    case "approval_granted":
    case "stop_requested":
    case "elapsed_bound_reached":
    case "verification_time_bound_reached":
    case "storage_bound_reached":
    case "ownership_unconfirmed":
    case "durable_state_invalid":
      return true;
  }
}

function transitionRoundMatches(
  record: RepairControlTransitionRecord,
  rounds: RepairControlRoundRecord[]
): boolean {
  const eventRound = rounds.find(
    (round) => round.roundStorageId === record.previousState.roundStorageId
  );
  return (
    stateRoundMatches(record.previousState, rounds) &&
    stateRoundMatches(record.nextState, rounds) &&
    eventRound !== undefined &&
    eventRoundMatches(record, eventRound) &&
    record.actionIntents.every((intent) => {
      const round = rounds.find((entry) => entry.roundStorageId === intent.roundStorageId);
      return round !== undefined && intentRoundMatches(intent, round);
    })
  );
}

async function transitionRoundBindingsMatch(
  runRoot: string,
  record: RepairControlTransitionRecord,
  rounds: RepairControlRoundRecord[]
): Promise<boolean> {
  if (!transitionRoundMatches(record, rounds)) return false;
  if (record.event.type !== "reconciliation_settled") return true;
  const round = rounds.find(
    (entry) => entry.roundStorageId === record.previousState.roundStorageId
  );
  if (!round || round.repairResultRecordId === null || round.reconciliationId === null) {
    return false;
  }
  const reconciliation = await loadBoundReconciliationForResult({
    runRoot,
    runId: round.runId,
    resultRecordId: round.repairResultRecordId
  });
  if (
    reconciliation.status !== "ok" ||
    reconciliation.bound.record.reconciliationId !== round.reconciliationId
  ) {
    return false;
  }
  const canonicalWorkflowOutcome =
    reconciliation.bound.record.status === "accepted_for_next_decision"
      ? "completion_candidate"
      : reconciliation.bound.record.status;
  if (record.event.workflowOutcome !== canonicalWorkflowOutcome) return false;
  if (round.resultingGateId === null) return record.event.substantiveProgress === false;
  const [source, resulting] = await Promise.all([
    deriveTrustedGateDecision({ runRoot, runId: round.runId, gateId: round.sourceGateId }),
    deriveTrustedGateDecision({ runRoot, runId: round.runId, gateId: round.resultingGateId })
  ]);
  return (
    source.status === "ok" &&
    resulting.status === "ok" &&
    record.event.substantiveProgress ===
      hasSubstantiveGateProgress(source.decision.semanticSnapshot, resulting.decision.semanticSnapshot)
  );
}

function roundFieldsAreJustified(
  round: RepairControlRoundRecord,
  transitions: RepairControlTransitionRecord[]
): boolean {
  const packetIds = new Set<string>();
  const deliveryIds = new Set<string>();
  const resultIds = new Set<string>();
  const reconciliationIds = new Set<string>();
  const resultingGateIds = new Set<string>();
  const resultingDecisionIds = new Set<string>();
  const collectState = (state: RepairControlState) => {
    if (
      state.kind === "delivery_ready" ||
      state.kind === "waiting_for_result" ||
      (state.kind === "approval_required" && state.reason === "before_delivery")
    ) {
      packetIds.add(state.repairPacketId);
    }
    if (state.kind === "waiting_for_result") deliveryIds.add(state.deliveryId);
    if (state.kind === "reconciliation_required") resultIds.add(state.repairResultRecordId);
    if (state.kind === "completion_candidate") {
      resultingGateIds.add(state.gateId);
      resultingDecisionIds.add(state.gateDecisionId);
    }
  };
  for (const transition of transitions) {
    collectState(transition.previousState);
    collectState(transition.nextState);
    const event = transition.event;
    if (event.type === "repair_prepared" || event.type === "delivery_settled") {
      packetIds.add(event.repairPacketId);
    }
    if (event.type === "delivery_settled") deliveryIds.add(event.deliveryId);
    if (event.type === "repair_result_accepted") resultIds.add(event.repairResultRecordId);
    if (event.type === "reconciliation_settled") {
      reconciliationIds.add(event.reconciliationId);
      if (event.gateId !== null) resultingGateIds.add(event.gateId);
      if (event.gateDecisionId !== null) resultingDecisionIds.add(event.gateDecisionId);
    }
    for (const intent of transition.actionIntents) {
      if (intent.type === "send_repair") packetIds.add(intent.repairPacketId);
      if (intent.type === "wait_for_result") deliveryIds.add(intent.deliveryId);
      if (intent.type === "reconcile_result") resultIds.add(intent.repairResultRecordId);
    }
  }
  const absentOrReferenced = (value: string | null, references: Set<string>) =>
    value === null || references.has(value);
  const reconciliationJustified = absentOrReferenced(
    round.reconciliationId,
    reconciliationIds
  );
  return (
    absentOrReferenced(round.repairPacketId, packetIds) &&
    absentOrReferenced(round.deliveryId, deliveryIds) &&
    absentOrReferenced(round.repairResultRecordId, resultIds) &&
    reconciliationJustified &&
    absentOrReferenced(round.resultingGateId, resultingGateIds) &&
    absentOrReferenced(round.resultingGateDecisionId, resultingDecisionIds) &&
    (round.repairRoundId === null ||
      (round.repairPacketId !== null &&
        packetIds.has(round.repairPacketId) &&
        round.deliveryId !== null &&
        deliveryIds.has(round.deliveryId))) &&
    (round.workspaceDeltaContextHash === null || reconciliationJustified) &&
    ((round.verificationDurationDeltaMs === 0 && round.storageDeltaBytes === 0) ||
      (round.reconciliationId !== null && reconciliationIds.has(round.reconciliationId)))
  );
}

function loopRoot(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId);
}

function loopPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "loop.json");
}

function headPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "head.json");
}

function roundPath(runRoot: string, loopId: string, roundStorageId: string): string {
  return resolveContainedRecordPath(
    runRoot,
    "repair-control",
    loopId,
    "rounds",
    `${roundStorageId}.json`
  );
}

function transitionPath(runRoot: string, loopId: string, sequence: number): string {
  return resolveContainedRecordPath(
    runRoot,
    "repair-control",
    loopId,
    "transitions",
    `${String(sequence).padStart(8, "0")}.json`
  );
}

async function storeImmutable<T>(input: {
  runRoot: string;
  path: string;
  record: T;
  validate: (value: unknown) => T;
  conflictReason: string;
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
    await writeContainedJsonFileExclusive(input.runRoot, input.path, input.record);
  } catch (error) {
    const raced = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
    if (raced.status === "ok" && JSON.stringify(raced.value) === JSON.stringify(input.record)) {
      return { status: "ok", record: raced.value, path: input.path, reused: true };
    }
    return { status: "failed", reason: input.conflictReason, message: String(error) };
  }
  return { status: "ok", record: input.record, path: input.path, reused: false };
}

export async function storeRepairControlLoopDefinition(input: {
  runRoot: string;
  record: RepairControlLoopDefinition;
}): Promise<StoreResult<RepairControlLoopDefinition>> {
  let record: RepairControlLoopDefinition;
  try {
    record = validateRepairControlLoopDefinition(input.record);
  } catch (error) {
    return { status: "failed", reason: "loop_definition_invalid", message: String(error) };
  }
  const decision = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: record.runId,
    gateId: record.initialGateId
  });
  if (decision.status !== "ok") return decision;
  if (decision.decision.decisionId !== record.initialGateDecisionId) {
    return {
      status: "failed",
      reason: "gate_decision_mismatch",
      message: "loop definition initial Gate decision identity is invalid"
    };
  }
  return storeImmutable({
    runRoot: input.runRoot,
    path: loopPath(input.runRoot, record.loopId),
    record,
    validate: validateRepairControlLoopDefinition,
    conflictReason: "loop_definition_conflict"
  });
}

export async function storeRepairControlCommittedHead(input: {
  runRoot: string;
  record: RepairControlCommittedHead;
  expectedHeadHash: string | null;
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
  if (existing.status === "ok") {
    if (JSON.stringify(existing.value) === JSON.stringify(record)) {
      return { status: "ok", record: existing.value, path, reused: true };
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
    await writeContainedJsonFileAtomic(input.runRoot, path, record);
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
    return { status: "ok", record: confirmed.value, path, reused: false };
  }
  if (existing.status === "invalid" || input.expectedHeadHash !== null) {
    return {
      status: "failed",
      reason: "committed_head_conflict",
      message: existing.status === "invalid" ? existing.message : "committed head is missing"
    };
  }
  if (record.latestCommittedSequence !== 0) {
    return {
      status: "failed",
      reason: "committed_head_conflict",
      message: "first committed head must represent sequence zero"
    };
  }
  return storeImmutable({
    runRoot: input.runRoot,
    path,
    record,
    validate: validateRepairControlCommittedHead,
    conflictReason: "committed_head_conflict"
  });
}

function monotonicRoundUpdate(
  previous: RepairControlRoundRecord,
  next: RepairControlRoundRecord
): boolean {
  const immutable = [
    "roundStorageId",
    "loopId",
    "runId",
    "roundNumber",
    "sourceGateId",
    "sourceGateDecisionId",
    "sourceGateEquivalenceFingerprint",
    "sourceSubstantiveProgressFingerprint",
    "createdAt",
    "proofEvidence",
    "proofTruth",
    "finalizationAllowed"
  ] as const;
  if (immutable.some((key) => previous[key] !== next[key])) return false;
  const bindings = [
    "repairRoundId",
    "repairPacketId",
    "deliveryId",
    "repairResultRecordId",
    "reconciliationId",
    "resultingGateId",
    "resultingGateDecisionId",
    "resultingGateEquivalenceFingerprint",
    "resultingSubstantiveProgressFingerprint",
    "workspaceDeltaContextHash"
  ] as const;
  if (bindings.some((key) => previous[key] !== null && previous[key] !== next[key])) return false;
  if (
    next.verificationDurationDeltaMs < previous.verificationDurationDeltaMs ||
    next.storageDeltaBytes < previous.storageDeltaBytes
  ) return false;
  return true;
}

export async function storeRepairControlRoundRecord(input: {
  runRoot: string;
  record: RepairControlRoundRecord;
}): Promise<StoreResult<RepairControlRoundRecord>> {
  let record: RepairControlRoundRecord;
  try {
    record = validateRepairControlRoundRecord(input.record);
  } catch (error) {
    return { status: "failed", reason: "round_record_invalid", message: String(error) };
  }
  const loop = await readContainedValidatedJsonFile(
    input.runRoot,
    loopPath(input.runRoot, record.loopId),
    validateRepairControlLoopDefinition
  );
  if (loop.status !== "ok" || loop.value.runId !== record.runId) {
    return {
      status: "failed",
      reason: "round_loop_invalid",
      message: loop.status === "invalid" ? loop.message : "round loop definition is missing"
    };
  }
  if (record.roundNumber > 1) {
    const prior = await readContainedValidatedJsonFile(
      input.runRoot,
      roundPath(
        input.runRoot,
        record.loopId,
        deriveRoundStorageId(record.loopId, record.roundNumber - 1)
      ),
      validateRepairControlRoundRecord
    );
    if (
      prior.status !== "ok" ||
      prior.value.loopId !== record.loopId ||
      prior.value.runId !== record.runId ||
      prior.value.roundNumber !== record.roundNumber - 1
    ) {
      return {
        status: "failed",
        reason: "round_sequence_invalid",
        message: "prior repair control round is missing or inconsistent"
      };
    }
  }
  const binding = await validateRoundBindings({ runRoot: input.runRoot, record });
  if (binding.status !== "ok") return binding;
  const path = roundPath(input.runRoot, record.loopId, record.roundStorageId);
  const existing = await readContainedValidatedJsonFile(
    input.runRoot,
    path,
    validateRepairControlRoundRecord
  );
  if (existing.status === "ok") {
    if (JSON.stringify(existing.value) === JSON.stringify(record)) {
      return { status: "ok", record: existing.value, path, reused: true };
    }
    if (!monotonicRoundUpdate(existing.value, record)) {
      return {
        status: "failed",
        reason: "round_record_conflict",
        message: "round record bindings conflict with durable content"
      };
    }
    await writeContainedJsonFileAtomic(input.runRoot, path, record);
    return { status: "ok", record, path, reused: false };
  }
  if (existing.status === "invalid") {
    return { status: "failed", reason: "round_record_conflict", message: existing.message };
  }
  try {
    await writeContainedJsonFileExclusive(input.runRoot, path, record);
    return { status: "ok", record, path, reused: false };
  } catch (error) {
    return { status: "failed", reason: "round_record_conflict", message: String(error) };
  }
}

export async function storeRepairControlTransitionRecord(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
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
  const referencedRoundIds = [
    record.previousState.roundStorageId,
    record.nextState.roundStorageId,
    ...record.actionIntents.map((intent) => intent.roundStorageId)
  ];
  const referencedRounds: RepairControlRoundRecord[] = [];
  for (const roundStorageId of [...new Set(referencedRoundIds)]) {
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
    counters: priorCounters
  });
  if (!replayMatches(record, replayed)) {
    return {
      status: "failed",
      reason: "transition_replay_mismatch",
      message: "transition record differs from pure transition output"
    };
  }
  if (committedExisting !== null) {
    return {
      status: "ok",
      record: committedExisting,
      path: transitionPath(input.runRoot, record.loopId, record.sequence),
      reused: true
    };
  }
  const stored = await storeImmutable({
    runRoot: input.runRoot,
    path: transitionPath(input.runRoot, record.loopId, record.sequence),
    record,
    validate: validateRepairControlTransitionRecord,
    conflictReason: "transition_record_conflict"
  });
  if (stored.status !== "ok") return stored;
  const nextHead = createRepairControlCommittedHead({
    loopId: record.loopId,
    runId: record.runId,
    latestCommittedSequence: record.sequence,
    latestTransitionHash: record.transitionHash,
    state: record.nextState,
    counters: record.counters,
    updatedAt: record.createdAt
  });
  const committed = await storeRepairControlCommittedHead({
    runRoot: input.runRoot,
    record: nextHead,
    expectedHeadHash: head.value.headHash
  });
  if (committed.status !== "ok") {
    return {
      status: "failed",
      reason: committed.reason,
      message: committed.message
    };
  }
  return stored;
}

async function readDirectoryFiles(
  runRoot: string,
  directory: string,
  allowedDirectories: string[] = []
): Promise<{ status: "ok"; files: string[] } | { status: "failed"; reason: string; message: string }> {
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return { status: "ok", files: [] };
    }
    return { status: "failed", reason: "repair_control_layout_invalid", message: String(error) };
  }
  if (
    entries.some(
      (entry) =>
        !(entry.isFile() && entry.name.endsWith(".json")) &&
        !(entry.isDirectory() && allowedDirectories.includes(entry.name))
    )
  ) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: "repair control directory layout is invalid"
    };
  }
  return {
    status: "ok",
    files: entries.filter((entry) => entry.isFile()).map((entry) => entry.name).sort()
  };
}

async function validateRoundBindings(input: {
  runRoot: string;
  record: RepairControlRoundRecord;
}): Promise<{ status: "ok" } | { status: "failed"; reason: string; message: string }> {
  const sourceDecision = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: input.record.runId,
    gateId: input.record.sourceGateId
  });
  if (sourceDecision.status !== "ok") return sourceDecision;
  if (sourceDecision.decision.decisionId !== input.record.sourceGateDecisionId) {
    return {
      status: "failed",
      reason: "gate_decision_mismatch",
      message: "round source Gate decision identity changed"
    };
  }
  if (
    sourceDecision.decision.equivalenceFingerprint !==
      input.record.sourceGateEquivalenceFingerprint ||
    sourceDecision.decision.substantiveProgressFingerprint !==
      input.record.sourceSubstantiveProgressFingerprint
  ) {
    return {
      status: "failed",
      reason: "gate_semantic_binding_mismatch",
      message: "round source Gate semantic fingerprints changed"
    };
  }
  let resultingDecision: TrustedGateDecision | null = null;
  if (input.record.resultingGateId !== null) {
    const resulting = await deriveTrustedGateDecision({
      runRoot: input.runRoot,
      runId: input.record.runId,
      gateId: input.record.resultingGateId
    });
    if (resulting.status !== "ok") return resulting;
    if (resulting.decision.decisionId !== input.record.resultingGateDecisionId) {
      return {
        status: "failed",
        reason: "gate_decision_mismatch",
        message: "round resulting Gate decision identity changed"
      };
    }
    resultingDecision = resulting.decision;
    if (
      resulting.decision.equivalenceFingerprint !==
        input.record.resultingGateEquivalenceFingerprint ||
      resulting.decision.substantiveProgressFingerprint !==
        input.record.resultingSubstantiveProgressFingerprint ||
      input.record.workspaceDeltaContextHash !==
        deriveWorkspaceDeltaContextHash({
          source: sourceDecision.decision.workspaceRevision,
          resulting: resulting.decision.workspaceRevision
        })
    ) {
      return {
        status: "failed",
        reason: "gate_semantic_binding_mismatch",
        message: "round resulting Gate semantic or workspace context binding changed"
      };
    }
  }
  if (resultingDecision !== null && input.record.reconciliationId === null) {
    return {
      status: "failed",
      reason: "round_binding_incomplete",
      message: "resulting Gate binding requires a canonical reconciliation record"
    };
  }
  if (
    input.record.reconciliationId === null &&
    (input.record.verificationDurationDeltaMs !== 0 || input.record.storageDeltaBytes !== 0)
  ) {
    return {
      status: "failed",
      reason: "round_accounting_binding_invalid",
      message: "round accounting deltas require a canonical reconciliation record"
    };
  }
  if (input.record.repairPacketId === null) {
    if (
      input.record.deliveryId !== null ||
      input.record.repairResultRecordId !== null ||
      input.record.reconciliationId !== null ||
      input.record.repairRoundId !== null
    ) {
      return {
        status: "failed",
        reason: "round_binding_incomplete",
        message: "round has downstream identities without a repair packet"
      };
    }
    return { status: "ok" };
  }
  const repair = await loadStoredRepairRecord(input.runRoot, input.record.repairPacketId);
  if (
    repair.status !== "ok" ||
    repair.record.packet.runId !== input.record.runId ||
    repair.record.meta.gateId !== input.record.sourceGateId
  ) {
    return {
      status: "failed",
      reason: "round_repair_binding_invalid",
      message: "round repair packet binding is invalid"
    };
  }
  if (input.record.deliveryId === null) {
    if (
      input.record.repairRoundId !== null ||
      input.record.repairResultRecordId !== null ||
      input.record.reconciliationId !== null
    ) {
      return {
        status: "failed",
        reason: "round_binding_incomplete",
        message: "canonical repair round, result, and reconciliation bindings require a delivery"
      };
    }
    return { status: "ok" };
  }
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.record.runId);
  if (deliveries.status !== "ok") return deliveries;
  const delivery = deliveries.records.find(
    (entry) =>
      entry.attempt.deliveryId === input.record.deliveryId &&
      entry.attempt.packetType === "repair" &&
      entry.attempt.packetId === input.record.repairPacketId
  );
  if (!delivery) {
    return {
      status: "failed",
      reason: "round_delivery_binding_invalid",
      message: "round delivery binding is invalid"
    };
  }
  const repairRoundId = deriveRepairRoundId({
    runId: input.record.runId,
    sourceGateId: input.record.sourceGateId,
    repairPacketId: input.record.repairPacketId,
    sourceDeliveryId: input.record.deliveryId
  });
  if (
    (input.record.repairRoundId !== null || input.record.repairResultRecordId !== null) &&
    delivery.outcome !== "sent"
  ) {
    return {
      status: "failed",
      reason: "round_delivery_binding_invalid",
      message: "canonical repair round binding requires a sent delivery"
    };
  }
  if (input.record.repairResultRecordId !== null && input.record.repairRoundId === null) {
    return {
      status: "failed",
      reason: "repair_round_binding_required",
      message: "accepted repair result requires the canonical repair round identity"
    };
  }
  if (input.record.repairRoundId !== null && input.record.repairRoundId !== repairRoundId) {
    return {
      status: "failed",
      reason: "repair_round_mismatch",
      message: "round canonical repair identity conflicts with source chain"
    };
  }
  if (input.record.repairResultRecordId !== null) {
    const result = await loadBoundRepairResultRecord({
      runRoot: input.runRoot,
      runId: input.record.runId,
      resultRecordId: input.record.repairResultRecordId
    });
    if (
      result.status !== "ok" ||
      result.record.meta.sourceDeliveryId !== input.record.deliveryId ||
      result.bound.repairRoundId !== repairRoundId
    ) {
      return {
        status: "failed",
        reason: "round_result_binding_invalid",
        message: "round repair result binding is invalid"
      };
    }
  }
  if (input.record.reconciliationId !== null) {
    if (input.record.repairResultRecordId === null) {
      return {
        status: "failed",
        reason: "round_binding_incomplete",
        message: "reconciliation requires a repair result"
      };
    }
    const reconciliation = await loadBoundReconciliationForResult({
      runRoot: input.runRoot,
      runId: input.record.runId,
      resultRecordId: input.record.repairResultRecordId
    });
    if (
      reconciliation.status !== "ok" ||
      reconciliation.bound.record.reconciliationId !== input.record.reconciliationId
    ) {
      return {
        status: "failed",
        reason: "round_reconciliation_binding_invalid",
        message: "round reconciliation binding is invalid"
      };
    }
    const verification = await loadStoredVerificationResults(
      input.runRoot,
      input.record.runId,
      { pointerValidation: "metadata" }
    );
    if (verification.status !== "ok") return verification;
    const selected = reconciliation.bound.record.verificationRecordIds.map((recordId) =>
      verification.records.find((entry) => entry.meta.recordId === recordId)
    );
    if (selected.some((entry) => entry === undefined)) {
      return {
        status: "failed",
        reason: "round_accounting_binding_invalid",
        message: "reconciliation verification accounting source is missing"
      };
    }
    const verificationDurationDeltaMs = selected.reduce(
      (total, entry) => total + entry!.packet.durationMs,
      0
    );
    const storageDeltaBytes = (await stat(reconciliation.bound.path)).size;
    if (
      input.record.verificationDurationDeltaMs !== verificationDurationDeltaMs ||
      input.record.storageDeltaBytes !== storageDeltaBytes
    ) {
      return {
        status: "failed",
        reason: "round_accounting_binding_invalid",
        message: "round duration or storage delta does not match canonical reconciliation data"
      };
    }
  }
  return { status: "ok" };
}

export type RestoredRepairControlLoop = {
  definition: RepairControlLoopDefinition;
  rounds: RepairControlRoundRecord[];
  transitions: RepairControlTransitionRecord[];
  state: RepairControlTransitionRecord["nextState"];
  counters: RepairControlTransitionRecord["counters"];
};

export async function restoreRepairControlLoop(input: {
  runRoot: string;
  runId: string;
  loopId: string;
}): Promise<
  | { status: "ok"; restored: RestoredRepairControlLoop }
  | { status: "failed"; reason: string; message: string }
> {
  const root = loopRoot(input.runRoot, input.loopId);
  const rootEntries = await readDirectoryFiles(input.runRoot, root, ["rounds", "transitions"]);
  if (rootEntries.status !== "ok") return rootEntries;
  if (!rootEntries.files.includes("head.json")) {
    return {
      status: "failed",
      reason: "committed_head_missing",
      message: "repair control loop committed head is missing"
    };
  }
  if (JSON.stringify(rootEntries.files) !== JSON.stringify(["head.json", "loop.json"])) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: "loop directory must contain exactly head.json, loop.json, and bounded record directories"
    };
  }
  const loopRead = await readContainedValidatedJsonFile(
    input.runRoot,
    loopPath(input.runRoot, input.loopId),
    validateRepairControlLoopDefinition
  );
  if (loopRead.status !== "ok") {
    return {
      status: "failed",
      reason: "loop_definition_invalid",
      message: loopRead.status === "invalid" ? loopRead.message : "loop definition is missing"
    };
  }
  const definition = loopRead.value;
  if (definition.runId !== input.runId || definition.loopId !== input.loopId) {
    return {
      status: "failed",
      reason: "loop_definition_mismatch",
      message: "loop definition belongs to another run or identity"
    };
  }
  const initialDecision = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: definition.initialGateId
  });
  if (initialDecision.status !== "ok") return initialDecision;
  if (initialDecision.decision.decisionId !== definition.initialGateDecisionId) {
    return {
      status: "failed",
      reason: "gate_decision_mismatch",
      message: "initial Gate decision identity changed"
    };
  }

  const roundDirectory = resolveContainedRecordPath(root, "rounds");
  const roundFiles = await readDirectoryFiles(input.runRoot, roundDirectory);
  if (roundFiles.status !== "ok") return roundFiles;
  const rounds: RepairControlRoundRecord[] = [];
  for (const name of roundFiles.files) {
    const path = resolveContainedRecordPath(roundDirectory, name);
    const read = await readContainedValidatedJsonFile(
      input.runRoot,
      path,
      validateRepairControlRoundRecord
    );
    if (read.status !== "ok" || name !== `${read.value?.roundStorageId}.json`) {
      return {
        status: "failed",
        reason: "round_record_invalid",
        message: read.status === "invalid" ? read.message : "round record is missing or misnamed"
      };
    }
    if (read.value.loopId !== input.loopId || read.value.runId !== input.runId) {
      return {
        status: "failed",
        reason: "round_record_mismatch",
        message: "round record belongs to another loop or run"
      };
    }
    const binding = await validateRoundBindings({ runRoot: input.runRoot, record: read.value });
    if (binding.status !== "ok") return binding;
    rounds.push(read.value);
  }
  rounds.sort((a, b) => a.roundNumber - b.roundNumber);
  for (let index = 0; index < rounds.length; index += 1) {
    if (rounds[index]!.roundNumber !== index + 1) {
      return {
        status: "failed",
        reason: "round_sequence_invalid",
        message: "round numbers are not continuous"
      };
    }
    if (index > 0) {
      const prior = rounds[index - 1]!;
      const current = rounds[index]!;
      if (
        prior.resultingGateId !== current.sourceGateId ||
        prior.resultingGateDecisionId !== current.sourceGateDecisionId
      ) {
        return {
          status: "failed",
          reason: "round_sequence_invalid",
          message: "round source Gate does not continue the prior resulting Gate"
        };
      }
    }
  }
  const firstRound = rounds[0];
  if (
    !firstRound ||
    firstRound.sourceGateId !== definition.initialGateId ||
    firstRound.sourceGateDecisionId !== definition.initialGateDecisionId
  ) {
    return {
      status: "failed",
      reason: "round_sequence_invalid",
      message: "first durable round is missing or not bound to the loop definition"
    };
  }
  const initializedState: RepairControlState = {
    kind: "initialized",
    loopId: definition.loopId,
    roundStorageId: firstRound.roundStorageId,
    roundNumber: firstRound.roundNumber,
    gateId: definition.initialGateId,
    gateDecisionId: definition.initialGateDecisionId
  };
  const headRead = await readContainedValidatedJsonFile(
    input.runRoot,
    headPath(input.runRoot, input.loopId),
    validateRepairControlCommittedHead
  );
  if (
    headRead.status !== "ok" ||
    headRead.value.loopId !== input.loopId ||
    headRead.value.runId !== input.runId
  ) {
    return {
      status: "failed",
      reason: "committed_head_invalid",
      message: headRead.status === "invalid" ? headRead.message : "committed head is missing"
    };
  }
  const head = headRead.value;

  const transitionDirectory = resolveContainedRecordPath(root, "transitions");
  const transitionFiles = await readDirectoryFiles(input.runRoot, transitionDirectory);
  if (transitionFiles.status !== "ok") return transitionFiles;
  if (transitionFiles.files.length !== head.latestCommittedSequence) {
    return {
      status: "failed",
      reason: "committed_head_history_mismatch",
      message: "committed head sequence does not match stored transition history"
    };
  }
  const transitions: RepairControlTransitionRecord[] = [];
  const referencedRoundIds = new Set<string>([firstRound.roundStorageId]);
  let currentState: RepairControlTransitionRecord["previousState"] | null = null;
  let counters = { ...EMPTY_REPAIR_CONTROL_COUNTERS };
  for (let index = 0; index < transitionFiles.files.length; index += 1) {
    const expectedSequence = index + 1;
    const expectedName = `${String(expectedSequence).padStart(8, "0")}.json`;
    const name = transitionFiles.files[index]!;
    if (name !== expectedName) {
      return {
        status: "failed",
        reason: "transition_sequence_invalid",
        message: "transition sequence is missing or reordered"
      };
    }
    const path = resolveContainedRecordPath(transitionDirectory, name);
    const read = await readContainedValidatedJsonFile(
      input.runRoot,
      path,
      validateRepairControlTransitionRecord
    );
    if (read.status !== "ok") {
      return {
        status: "failed",
        reason: "transition_record_invalid",
        message: read.status === "invalid" ? read.message : "transition record is missing"
      };
    }
    const record = read.value;
    referencedRoundIds.add(record.previousState.roundStorageId);
    referencedRoundIds.add(record.nextState.roundStorageId);
    for (const intent of record.actionIntents) referencedRoundIds.add(intent.roundStorageId);
    if (
      record.sequence !== expectedSequence ||
      record.loopId !== input.loopId ||
      record.runId !== input.runId
    ) {
      return {
        status: "failed",
        reason: "transition_record_mismatch",
        message: "transition record identity is inconsistent"
      };
    }
    if (!(await transitionRoundBindingsMatch(input.runRoot, record, rounds))) {
      return {
        status: "failed",
        reason: "transition_round_binding_invalid",
        message: "transition state or action intent is not bound to a durable round record"
      };
    }
    if (currentState !== null && JSON.stringify(record.previousState) !== JSON.stringify(currentState)) {
      return {
        status: "failed",
        reason: "transition_continuity_invalid",
        message: "transition previous state does not match prior next state"
      };
    }
    if (currentState === null) {
      if (
        record.previousState.loopId !== definition.loopId ||
        record.previousState.kind !== "initialized" ||
        record.previousState.gateId !== definition.initialGateId ||
        record.previousState.gateDecisionId !== definition.initialGateDecisionId
      ) {
        return {
          status: "failed",
          reason: "transition_initial_state_invalid",
          message: "first transition is not bound to the loop definition"
        };
      }
    }
    const replayed = transitionRepairControl({
      state: record.previousState,
      event: record.event,
      policy: definition.policy,
      counters
    });
    if (!replayMatches(record, replayed)) {
      return {
        status: "failed",
        reason: "transition_replay_mismatch",
        message: "stored transition differs from pure replay"
      };
    }
    transitions.push(record);
    currentState = record.nextState;
    counters = record.counters;
  }
  const finalState = currentState ?? initializedState;
  if (
    rounds.some((round) => !referencedRoundIds.has(round.roundStorageId)) ||
    [...referencedRoundIds].some(
      (roundStorageId) => !rounds.some((round) => round.roundStorageId === roundStorageId)
    )
  ) {
    return {
      status: "failed",
      reason: "round_reachability_invalid",
      message: "durable rounds must be exactly those referenced by committed history"
    };
  }
  if (rounds.some((round) => !roundFieldsAreJustified(round, transitions))) {
    return {
      status: "failed",
      reason: "round_reachability_invalid",
      message: "durable round fields must be justified by committed transition history"
    };
  }
  const finalTransition = transitions.at(-1) ?? null;
  if (
    head.latestStateId !== deriveRepairControlStateId(finalState) ||
    head.latestCountersHash !== deriveRepairControlCountersHash(counters) ||
    head.latestTransitionHash !== (finalTransition?.transitionHash ?? null)
  ) {
    return {
      status: "failed",
      reason: "committed_head_history_mismatch",
      message: "committed head does not match replayed state, counters, or final transition"
    };
  }
  let totalBytes = 0;
  for (const file of [loopPath(input.runRoot, input.loopId), headPath(input.runRoot, input.loopId), ...roundFiles.files.map((name) => resolveContainedRecordPath(roundDirectory, name)), ...transitionFiles.files.map((name) => resolveContainedRecordPath(transitionDirectory, name))]) {
    totalBytes += (await stat(file)).size;
  }
  if (totalBytes > definition.policy.maximumStorageBytes) {
    return {
      status: "failed",
      reason: "storage_budget_reached",
      message: "repair control records exceed the immutable storage budget"
    };
  }
  return {
    status: "ok",
    restored: {
      definition,
      rounds,
      transitions,
      state: finalState,
      counters
    }
  };
}
