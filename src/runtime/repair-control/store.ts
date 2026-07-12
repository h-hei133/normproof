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
import {
  deriveRoundStorageId,
  deriveTrustedGateDecision,
  type TrustedGateDecision
} from "./identity.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  validateRepairControlActionIntent,
  validateRepairControlCounters,
  validateRepairControlState,
  type RepairControlState
} from "./model.js";
import {
  validateRepairControlLoopDefinition,
  validateRepairControlRoundRecord,
  validateRepairControlTransitionRecord,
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
  if (state.kind === "initialized" || state.kind === "needs_repair") {
    return (
      round.sourceGateId === state.gateId &&
      round.sourceGateDecisionId === state.gateDecisionId
    );
  }
  if (state.kind === "completion_candidate") {
    return (
      round.resultingGateId === state.gateId &&
      round.resultingGateDecisionId === state.gateDecisionId
    );
  }
  return true;
}

function loopRoot(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId);
}

function loopPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "loop.json");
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
    "noProgressFingerprint"
  ] as const;
  if (bindings.some((key) => previous[key] !== null && previous[key] !== next[key])) return false;
  if (
    previous.noProgressInput !== null &&
    JSON.stringify(previous.noProgressInput) !== JSON.stringify(next.noProgressInput)
  ) {
    return false;
  }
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
  if (
    !stateRoundMatches(record.previousState, referencedRounds) ||
    !stateRoundMatches(record.nextState, referencedRounds) ||
    record.actionIntents.some(
      (intent) =>
        intent.loopId !== record.loopId ||
        !referencedRounds.some((round) => round.roundStorageId === intent.roundStorageId)
    )
  ) {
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
  return storeImmutable({
    runRoot: input.runRoot,
    path: transitionPath(input.runRoot, record.loopId, record.sequence),
    record,
    validate: validateRepairControlTransitionRecord,
    conflictReason: "transition_record_conflict"
  });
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
  }
  if (resultingDecision !== null && input.record.reconciliationId === null) {
    return {
      status: "failed",
      reason: "round_binding_incomplete",
      message: "resulting Gate binding requires a canonical reconciliation record"
    };
  }
  if (input.record.noProgressInput !== null) {
    const expected = resultingDecision?.identityInput;
    const failedVerificationCommandIds = expected
      ? [...new Set(
          expected.verificationOutcomes
            .filter((outcome) => outcome.exitCode !== 0)
            .map((outcome) => outcome.commandId)
        )].sort((a, b) => a.localeCompare(b))
      : [];
    if (
      !expected ||
      input.record.noProgressInput.gateDecisionId !== resultingDecision?.decisionId ||
      input.record.noProgressInput.gateStatus !== expected.status ||
      JSON.stringify(input.record.noProgressInput.openObligationIds) !==
        JSON.stringify(expected.openObligationIds) ||
      JSON.stringify(input.record.noProgressInput.missingEvidenceIds) !==
        JSON.stringify(expected.missingEvidenceIds) ||
      JSON.stringify(input.record.noProgressInput.failedVerificationCommandIds) !==
        JSON.stringify(failedVerificationCommandIds)
    ) {
      return {
        status: "failed",
        reason: "no_progress_binding_invalid",
        message: "no-progress input is not bound to the resulting trusted Gate decision"
      };
    }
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
  if (JSON.stringify(rootEntries.files) !== JSON.stringify(["loop.json"])) {
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: "loop directory must contain exactly loop.json and bounded record directories"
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

  const transitionDirectory = resolveContainedRecordPath(root, "transitions");
  const transitionFiles = await readDirectoryFiles(input.runRoot, transitionDirectory);
  if (transitionFiles.status !== "ok") return transitionFiles;
  const transitions: RepairControlTransitionRecord[] = [];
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
    if (
      !stateRoundMatches(record.previousState, rounds) ||
      !stateRoundMatches(record.nextState, rounds) ||
      record.actionIntents.some(
        (intent) =>
          intent.loopId !== input.loopId ||
          !rounds.some((round) => round.roundStorageId === intent.roundStorageId)
      )
    ) {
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
  let totalBytes = 0;
  for (const file of [loopPath(input.runRoot, input.loopId), ...roundFiles.files.map((name) => resolveContainedRecordPath(roundDirectory, name)), ...transitionFiles.files.map((name) => resolveContainedRecordPath(transitionDirectory, name))]) {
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
      state: currentState ?? initializedState,
      counters
    }
  };
}
