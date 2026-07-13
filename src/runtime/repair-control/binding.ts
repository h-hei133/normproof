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
  deriveRepairControlCountersHash,
  validateRepairControlLoopDefinition,
  validateRepairControlRoundRecord,
  validateRepairControlTransitionRecord,
  type RepairControlRoundRecord,
  type RepairControlTransitionRecord
} from "./records.js";
import { transitionRepairControl } from "./transition.js";

export type StoreResult<T> =
  | {
      status: "ok";
      record: T;
      path: string;
      reused: boolean;
      durableMutation?: "committed";
      releaseSettlement?: "confirmed";
      recoveryRequired?: false;
    }
  | {
      status: "failed";
      reason: string;
      message: string;
      durableMutation?: "committed" | "not_committed" | "unknown";
      releaseSettlement?: "confirmed" | "unconfirmed" | "ownership_lost" | "retained_for_recovery";
      recoveryRequired?: boolean;
    };

export type RepairControlMutationResult<T> =
  | {
      status: "ok";
      record: T;
      path: string;
      reused: boolean;
      durableMutation: "committed";
      releaseSettlement: "confirmed";
      recoveryRequired: false;
    }
  | {
      status: "failed";
      reason: string;
      message: string;
      durableMutation: "committed" | "not_committed" | "unknown";
      releaseSettlement: "confirmed" | "unconfirmed" | "ownership_lost" | "retained_for_recovery";
      recoveryRequired: boolean;
    };

export function replayMatches(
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
        ? true
        : round.repairPacketId !== null;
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
        event.verificationDurationDeltaMs === round.verificationDurationDeltaMs
      );
    }
    case "approval_requested":
      return event.boundary === "before_repair"
        ? true
        : round.repairPacketId !== null;
    case "approval_granted":
    case "stop_requested":
    case "elapsed_limit_reached":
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
  const nextState = record.nextState;
  const stoppedStateBound = (() => {
    if (nextState.kind !== "stopped") return true;
    return nextState.loopId === record.previousState.loopId &&
      nextState.roundStorageId === record.previousState.roundStorageId &&
      nextState.roundNumber === record.previousState.roundNumber &&
      record.stopReason === nextState.reason &&
      record.actionIntents.filter((intent) => intent.type === "stop").length === 1 &&
      record.actionIntents.some(
        (intent) => intent.type === "stop" &&
          intent.loopId === nextState.loopId &&
          intent.roundStorageId === nextState.roundStorageId &&
          intent.reason === nextState.reason
      );
  })();
  return (
    stateRoundMatches(record.previousState, rounds) &&
    stateRoundMatches(record.nextState, rounds) &&
    stoppedStateBound &&
    eventRound !== undefined &&
    eventRoundMatches(record, eventRound) &&
    record.actionIntents.every((intent) => {
      const round = rounds.find((entry) => entry.roundStorageId === intent.roundStorageId);
      return round !== undefined && intentRoundMatches(intent, round);
    })
  );
}

export async function transitionRoundBindingsMatch(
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

export function roundFieldsAreJustified(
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
        packetIds.has(round.repairPacketId))) &&
    (round.workspaceDeltaContextHash === null || reconciliationJustified) &&
    (round.verificationDurationDeltaMs === 0 ||
      (round.reconciliationId !== null && reconciliationIds.has(round.reconciliationId)))
  );
}

export async function validateRoundBindings(input: {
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
    input.record.verificationDurationDeltaMs !== 0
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
      input.record.repairResultRecordId !== null ||
      input.record.reconciliationId !== null
    ) {
      return {
        status: "failed",
        reason: "round_binding_incomplete",
        message: "canonical repair round, result, and reconciliation bindings require a delivery"
      };
    }
    if (input.record.repairRoundId !== deriveRepairRoundId({
      runId: input.record.runId,
      sourceGateId: input.record.sourceGateId,
      repairPacketId: input.record.repairPacketId
    })) {
      return { status: "failed", reason: "repair_round_mismatch", message: "round canonical repair identity conflicts with its prepared packet" };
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
    input.record.repairResultRecordId !== null &&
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
    if (
      input.record.verificationDurationDeltaMs !== verificationDurationDeltaMs
    ) {
      return {
        status: "failed",
        reason: "round_accounting_binding_invalid",
        message: "round verification duration does not match canonical reconciliation data"
      };
    }
  }
  return { status: "ok" };
}
