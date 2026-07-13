import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";
import { deriveRoundStorageId, deriveTrustedGateDecision } from "./identity.js";
import { EMPTY_REPAIR_CONTROL_COUNTERS, type RepairControlState } from "./model.js";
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
import {
  replayMatches,
  transitionRoundBindingsMatch,
  validateRoundBindings,
  type StoreResult
} from "./binding.js";
import { transitionRepairControl } from "./transition.js";
import { deriveElapsedMs, serializedRecordByteSize, snapshotRepairControlOwnedStorage } from "./measurements.js";
import { withRepairControlAdmission } from "./admission.js";

type RecordMutation<T> =
  | { kind: "reuse"; record: T }
  | { kind: "create" }
  | { kind: "replace"; record: T };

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
  additionalCreates?: Array<{ path: string; record: unknown }>;
}): Promise<StoreResult<never> | null> {
  const snapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: input.loopId });
  const priorSize = input.mutation.kind === "replace" ? snapshot.sizes.get(input.path) : undefined;
  if (input.mutation.kind === "replace" && priorSize === undefined) {
    return { status: "failed", reason: "repair_control_layout_invalid", message: "replacement record changed before storage admission" };
  }
  let prospective = snapshot.totalBytes;
  if (input.mutation.kind === "create") prospective += serializedRecordByteSize(input.record);
  if (input.mutation.kind === "replace") prospective += serializedRecordByteSize(input.record) - priorSize!;
  if (input.additionalReplacement !== undefined) {
    const oldSize = snapshot.sizes.get(input.additionalReplacement.path);
    if (oldSize === undefined) {
      return { status: "failed", reason: "committed_head_invalid", message: "committed head changed before storage admission" };
    }
    prospective += serializedRecordByteSize(input.additionalReplacement.record) - oldSize;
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

function admitted<T>(result: Awaited<ReturnType<typeof withRepairControlAdmission<StoreResult<T>>>>): StoreResult<T> {
  if (result.status === "settled") return result.value;
  if (result.status === "failed") return { status: "failed", reason: result.reason, message: result.message };
  const durableMutation = result.value.status === "ok" ? "committed" : "not_committed";
  return {
    status: "failed",
    reason: result.status === "ownership_lost"
      ? "repair_control_admission_ownership_lost"
      : "repair_control_release_unconfirmed",
    message: `durable mutation=${durableMutation}; release=${result.releaseSettlement}; ${result.message}`,
    durableMutation,
    releaseSettlement: result.releaseSettlement
  };
}

export function loopRoot(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId);
}

export function loopPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "loop.json");
}

export function headPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "head.json");
}

export function roundPath(runRoot: string, loopId: string, roundStorageId: string): string {
  return resolveContainedRecordPath(
    runRoot,
    "repair-control",
    loopId,
    "rounds",
    `${roundStorageId}.json`
  );
}

export function transitionPath(runRoot: string, loopId: string, sequence: number): string {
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
  const confirmed = await readContainedValidatedJsonFile(input.runRoot, input.path, input.validate);
  if (confirmed.status !== "ok" || JSON.stringify(confirmed.value) !== JSON.stringify(input.record)) {
    return { status: "failed", reason: input.conflictReason, message: "exclusive record creation could not be confirmed" };
  }
  return { status: "ok", record: confirmed.value, path: input.path, reused: false };
}

export async function storeRepairControlLoopDefinition(input: {
  runRoot: string;
  record: RepairControlLoopDefinition;
}): Promise<StoreResult<RepairControlLoopDefinition>> {
  return admitted(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlLoopDefinitionWithinAdmission(input)
  }));
}

async function storeRepairControlLoopDefinitionWithinAdmission(input: {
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
  const path = loopPath(input.runRoot, record.loopId);
  const mutation = await classifyRecordMutation({
    runRoot: input.runRoot,
    path: loopPath(input.runRoot, record.loopId),
    record,
    validate: validateRepairControlLoopDefinition,
    invalidReason: "loop_definition_conflict"
  });
  if (isStoreFailure(mutation)) return mutation;
  if (mutation.kind === "replace") {
    return { status: "failed", reason: "loop_definition_conflict", message: "stored deterministic record conflicts with requested content" };
  }
  if (mutation.kind === "create") {
    const existingSnapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: record.loopId });
    if (existingSnapshot.paths.length > 0) {
      return { status: "failed", reason: "repair_control_layout_invalid", message: "partial repair control loop initialization already exists" };
    }
  }
  const budget = await preflightMutation({
    runRoot: input.runRoot,
    loopId: record.loopId,
    maximumStorageBytes: record.policy.maximumStorageBytes,
    path,
    record,
    mutation
  });
  if (budget !== null) return budget;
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
  return admitted(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlCommittedHeadWithinAdmission(input)
  }));
}

async function storeRepairControlCommittedHeadWithinAdmission(input: {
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
    const budget = await preflightMutation({
      runRoot: input.runRoot,
      loopId: record.loopId,
      maximumStorageBytes: loop.value.policy.maximumStorageBytes,
      path,
      record,
      mutation
    });
    if (budget !== null) return budget;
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
  if (next.verificationDurationDeltaMs < previous.verificationDurationDeltaMs) return false;
  return true;
}

export async function storeRepairControlInitialRoundRecord(input: {
  runRoot: string;
  record: RepairControlRoundRecord;
}): Promise<StoreResult<RepairControlRoundRecord>> {
  return admitted(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlRoundRecordWithinAdmission({ ...input, expectedHeadHash: null, initialization: true })
  }));
}

async function storeRepairControlRoundRecordWithinAdmission(input: {
  runRoot: string;
  record: RepairControlRoundRecord;
  expectedHeadHash: string | null;
  initialization: boolean;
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
  const currentHead = await readContainedValidatedJsonFile(
    input.runRoot,
    headPath(input.runRoot, record.loopId),
    validateRepairControlCommittedHead
  );
  if (input.initialization) {
    if (record.roundNumber !== 1 || currentHead.status !== "missing") {
      return { status: "failed", reason: "round_initialization_invalid", message: "initial round requires sequence-zero initialization without a committed head" };
    }
    const snapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: record.loopId });
    if (snapshot.paths.some((path) => path !== loopPath(input.runRoot, record.loopId))) {
      return { status: "failed", reason: "repair_control_layout_invalid", message: "initial round requires an otherwise empty loop layout" };
    }
    if (record.sourceGateId !== loop.value.initialGateId || record.sourceGateDecisionId !== loop.value.initialGateDecisionId) {
      return { status: "failed", reason: "round_initialization_invalid", message: "initial round must bind the loop definition Gate" };
    }
  } else if (currentHead.status !== "ok" || currentHead.value.runId !== record.runId) {
    return { status: "failed", reason: "committed_head_invalid", message: "round mutation requires a valid committed head" };
  } else if (input.expectedHeadHash !== currentHead.value.headHash) {
    return { status: "failed", reason: "committed_head_conflict", message: "round update uses an obsolete committed head" };
  } else {
    let activeRoundStorageId: string | null = deriveRoundStorageId(record.loopId, 1);
    if (currentHead.value.latestCommittedSequence > 0) {
      const latest = await readContainedValidatedJsonFile(
        input.runRoot,
        transitionPath(input.runRoot, record.loopId, currentHead.value.latestCommittedSequence),
        validateRepairControlTransitionRecord
      );
      activeRoundStorageId = latest.status === "ok" ? latest.value.nextState.roundStorageId : null;
    }
    if (activeRoundStorageId === null || record.roundStorageId !== activeRoundStorageId) {
      return { status: "failed", reason: "round_record_conflict", message: "round mutation is not bound to the committed active round" };
    }
  }
  if (!input.initialization && record.roundNumber > 1) {
    return { status: "failed", reason: "future_round_creation_forbidden", message: "future rounds are committed only with their entering transition" };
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
  const mutation: RecordMutation<RepairControlRoundRecord> = existing.status === "ok"
    ? JSON.stringify(existing.value) === JSON.stringify(record)
      ? { kind: "reuse", record: existing.value }
      : { kind: "replace", record: existing.value }
    : existing.status === "missing"
      ? { kind: "create" }
      : { kind: "create" };
  if (existing.status === "invalid") {
    return { status: "failed", reason: "round_record_conflict", message: existing.message };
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
  if (!input.initialization) {
    const confirmedHead = await readContainedValidatedJsonFile(
      input.runRoot,
      headPath(input.runRoot, record.loopId),
      validateRepairControlCommittedHead
    );
    if (confirmedHead.status !== "ok" || confirmedHead.value.headHash !== input.expectedHeadHash) {
      return { status: "failed", reason: "committed_head_conflict", message: "round generation changed before mutation" };
    }
  }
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
    const confirmed = await readContainedValidatedJsonFile(input.runRoot, path, validateRepairControlRoundRecord);
    if (confirmed.status !== "ok" || JSON.stringify(confirmed.value) !== JSON.stringify(record)) {
      return { status: "failed", reason: "round_record_conflict", message: "round replacement could not be confirmed" };
    }
    return { status: "ok", record: confirmed.value, path, reused: false };
  }
  try {
    await writeContainedJsonFileExclusive(input.runRoot, path, record);
    return { status: "ok", record, path, reused: false };
  } catch (error) {
    return { status: "failed", reason: "round_record_conflict", message: String(error) };
  }
}

export async function storeRepairControlRoundRecord(input: {
  runRoot: string;
  record: RepairControlRoundRecord;
  expectedHeadHash: string;
}): Promise<StoreResult<RepairControlRoundRecord>> {
  return admitted(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlRoundRecordWithinAdmission({ ...input, initialization: false })
  }));
}

export async function storeRepairControlTransitionRecord(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
}): Promise<StoreResult<RepairControlTransitionRecord>> {
  return admitted(await withRepairControlAdmission({
    runRoot: input.runRoot,
    loopId: input.record.loopId,
    mutate: () => storeRepairControlTransitionRecordWithinAdmission(input)
  }));
}

async function storeRepairControlTransitionRecordWithinAdmission(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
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
    additionalCreates: enteringRound !== null && committedExisting === null
      ? [{ path: roundPath(input.runRoot, record.loopId, enteringRound.roundStorageId), record: enteringRound }]
      : undefined
  });
  if (budget !== null) return budget;
  if (committedExisting !== null) {
    return {
      status: "ok",
      record: committedExisting,
      path: transitionPath(input.runRoot, record.loopId, record.sequence),
      reused: true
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
  if (enteringRound !== null) {
    const storedRound = await storeImmutable({
      runRoot: input.runRoot,
      path: roundPath(input.runRoot, record.loopId, enteringRound.roundStorageId),
      record: enteringRound,
      validate: validateRepairControlRoundRecord,
      conflictReason: "future_round_conflict"
    });
    if (storedRound.status !== "ok") return storedRound;
  }
  const stored = await storeImmutable({
    runRoot: input.runRoot,
    path: transitionPath(input.runRoot, record.loopId, record.sequence),
    record,
    validate: validateRepairControlTransitionRecord,
    conflictReason: "transition_record_conflict"
  });
  if (stored.status !== "ok") {
    return enteringRound === null ? stored : { status: "failed", reason: "repair_control_partial_mutation", message: "future round may be durable while transition creation failed" };
  }
  const committed = await storeRepairControlCommittedHeadWithinAdmission({
    runRoot: input.runRoot,
    record: nextHead,
    expectedHeadHash: head.value.headHash
  });
  if (committed.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_control_partial_mutation",
      message: `transition may be durable while committed head advancement failed: ${committed.reason}:${committed.message}`
    };
  }
  return stored;
}
