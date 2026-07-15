import { readdir } from "node:fs/promises";
import { readContainedValidatedJsonFile } from "../run-records/json-files.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { deriveTrustedGateDecision } from "./identity.js";
import { EMPTY_REPAIR_CONTROL_COUNTERS, type RepairControlState } from "./model.js";
import {
  deriveRepairControlCountersHash,
  deriveRepairControlStateId,
  validateRepairControlCommittedHead,
  validateRepairControlLoopDefinition,
  validateRepairControlRoundRecord,
  validateRepairControlTransitionRecord,
  type RepairControlLoopDefinition,
  type RepairControlRoundRecord,
  type RepairControlTransitionRecord
} from "./records.js";
import {
  replayMatches,
  roundFieldsAreJustified,
  transitionRoundBindingsMatch,
  validateRoundBindings
} from "./binding.js";
import { loopRoot, loopPath, headPath } from "./layout.js";
import { transitionRepairControl } from "./transition.js";
import { deriveElapsedMs, snapshotRepairControlOwnedStorage } from "./measurements.js";
import { inspectRepairControlAdmission } from "./admission.js";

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

export type RestoredRepairControlLoop = {
  definition: RepairControlLoopDefinition;
  rounds: RepairControlRoundRecord[];
  transitions: RepairControlTransitionRecord[];
  committedSequence: number;
  expectedCommittedHeadHash: string;
  state: RepairControlTransitionRecord["nextState"];
  counters: RepairControlTransitionRecord["counters"];
};

async function restoreRepairControlLoopInternal(input: {
  runRoot: string;
  runId: string;
  loopId: string;
}, inspectAdmission: boolean): Promise<
  | { status: "ok"; restored: RestoredRepairControlLoop }
  | { status: "failed"; reason: string; message: string }
> {
  if (inspectAdmission) {
    const admission = await inspectRepairControlAdmission({ runRoot: input.runRoot, loopId: input.loopId });
    if (admission.status === "busy") {
      return { status: "failed", reason: "repair_control_busy", message: "repair control admission is active" };
    }
    if (admission.status === "recovery_required") {
      return { status: "failed", reason: "repair_control_recovery_required", message: "repair control admission requires manual recovery" };
    }
  }
  const root = loopRoot(input.runRoot, input.loopId);
  const rootEntries = await readDirectoryFiles(input.runRoot, root, ["rounds", "transitions"]);
  if (rootEntries.status !== "ok") return rootEntries;
  const rootFiles = inspectAdmission
    ? rootEntries.files
    : rootEntries.files.filter((name) => name !== ".admission.json");
  if (!rootFiles.includes("head.json")) {
    return {
      status: "failed",
      reason: "committed_head_missing",
      message: "repair control loop committed head is missing"
    };
  }
  if (JSON.stringify(rootFiles) !== JSON.stringify(["head.json", "loop.json"])) {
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
  const deferredRoundBindingIds = new Set<string>();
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
    if (binding.status !== "ok") {
      if (read.value.deliveryId !== null && binding.reason === "delivery_record_invalid") {
        deferredRoundBindingIds.add(read.value.roundStorageId);
      } else {
        return binding;
      }
    }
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
  let priorCreatedAt: string | null = null;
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
    let elapsedDurationMs: number;
    try {
      elapsedDurationMs = deriveElapsedMs(definition.createdAt, record.createdAt);
    } catch {
      return { status: "failed", reason: "transition_timestamp_invalid", message: "transition timestamp is before loop creation" };
    }
    if (priorCreatedAt !== null && Date.parse(record.createdAt) < Date.parse(priorCreatedAt)) {
      return { status: "failed", reason: "transition_timestamp_invalid", message: "transition timestamp is not monotonic" };
    }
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
      counters,
      elapsedLimitReached: elapsedDurationMs >= definition.policy.maximumElapsedMs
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
    priorCreatedAt = record.createdAt;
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
  for (const round of rounds) {
    if (!deferredRoundBindingIds.has(round.roundStorageId)) continue;
    const deliveryTransition = transitions.find(
      (transition) =>
        transition.previousState.roundStorageId === round.roundStorageId
        && transition.event.type === "delivery_settled"
    );
    const binding = await validateRoundBindings({
      runRoot: input.runRoot,
      record: round,
      ...(deliveryTransition?.event.type === "delivery_settled"
        ? { deliveryOutcome: deliveryTransition.event.outcome }
        : {})
    });
    if (binding.status !== "ok") return binding;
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
  let snapshot;
  try {
    snapshot = await snapshotRepairControlOwnedStorage({ runRoot: input.runRoot, loopId: input.loopId });
  } catch (error) {
    return { status: "failed", reason: "repair_control_layout_invalid", message: String(error) };
  }
  if (snapshot.totalBytes > definition.policy.maximumStorageBytes) {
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
      committedSequence: head.latestCommittedSequence,
      expectedCommittedHeadHash: head.headHash,
      state: finalState,
      counters
    }
  };
}

export function restoreRepairControlLoop(input: {
  runRoot: string;
  runId: string;
  loopId: string;
}) {
  return restoreRepairControlLoopInternal(input, true);
}

export function restoreRepairControlLoopDuringAdmission(input: {
  runRoot: string;
  runId: string;
  loopId: string;
}) {
  return restoreRepairControlLoopInternal(input, false);
}
