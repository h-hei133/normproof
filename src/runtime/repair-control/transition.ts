import { deriveRoundStorageId } from "./identity.js";
import {
  REPAIR_CONTROL_STATE_KINDS,
  validateRepairControlCounters,
  validateRepairControlEvent,
  validateRepairControlState,
  type RepairControlActionIntent,
  type RepairControlCounters,
  type RepairControlEvent,
  type RepairControlOutcomes,
  type RepairControlState,
  type RepairControlStopReason
} from "./model.js";
import { validateRepairControlPolicy, type RepairControlPolicy } from "./policy.js";

export type RepairControlTransitionResult =
  | {
      status: "ok";
      state: RepairControlState;
      actionIntents: RepairControlActionIntent[];
      outcomes: RepairControlOutcomes;
      counters: RepairControlCounters;
      terminalReason: RepairControlStopReason | null;
    }
  | { status: "failed"; reason: string; message: string };

type CoreTransitionResult =
  | {
      status: "ok";
      state: RepairControlState;
      actionIntents: RepairControlActionIntent[];
      counters: RepairControlCounters;
      terminalReason: RepairControlStopReason | null;
    }
  | { status: "failed"; reason: string; message: string };

export function isTerminalRepairControlState(state: RepairControlState): boolean {
  return (
    state.kind === "completion_candidate" ||
    state.kind === "stopped"
  );
}

function stopResult(
  state: RepairControlState,
  counters: RepairControlCounters,
  reason: RepairControlStopReason
): CoreTransitionResult {
  const stopped: RepairControlState = {
    kind: "stopped",
    loopId: state.loopId,
    roundStorageId: state.roundStorageId,
    roundNumber: state.roundNumber,
    reason
  };
  return {
    status: "ok",
    state: stopped,
    actionIntents: [
      {
        type: "stop",
        loopId: state.loopId,
        roundStorageId: state.roundStorageId,
        reason,
        proofEvidence: false
      }
    ],
    counters,
    terminalReason: reason
  };
}

function invalidTransition(
  state: RepairControlState,
  event: RepairControlEvent
): CoreTransitionResult {
  return {
    status: "failed",
    reason: "invalid_transition",
    message: `event ${event.type} is invalid for state ${state.kind}`
  };
}

function counterRollback(field: string): CoreTransitionResult {
  return {
    status: "failed",
    reason: "counter_rollback",
    message: `${field} must not decrease`
  };
}

function baseIntent(state: RepairControlState) {
  return { loopId: state.loopId, roundStorageId: state.roundStorageId, proofEvidence: false as const };
}

function applyGlobalEvent(
  state: RepairControlState,
  event: RepairControlEvent,
  counters: RepairControlCounters,
  policy: RepairControlPolicy
): CoreTransitionResult | null {
  switch (event.type) {
    case "stop_requested":
      return stopResult(state, counters, "operator_stopped");
    case "ownership_unconfirmed":
      return stopResult(state, counters, "ownership_unconfirmed");
    case "durable_state_invalid":
      return stopResult(state, counters, "durable_state_invalid");
    case "elapsed_bound_reached": {
      if (event.elapsedMs < counters.elapsedMs) return counterRollback("elapsedMs");
      const next = { ...counters, elapsedMs: event.elapsedMs };
      return event.elapsedMs >= policy.maximumElapsedMs
        ? stopResult(state, next, "maximum_elapsed_time_reached")
        : { status: "ok", state, actionIntents: [], counters: next, terminalReason: null };
    }
    case "verification_time_bound_reached": {
      if (event.verificationDurationMs < counters.verificationDurationMs) {
        return counterRollback("verificationDurationMs");
      }
      const next = { ...counters, verificationDurationMs: event.verificationDurationMs };
      return event.verificationDurationMs >= policy.maximumVerificationDurationMs
        ? stopResult(state, next, "maximum_verification_time_reached")
        : { status: "ok", state, actionIntents: [], counters: next, terminalReason: null };
    }
    case "storage_bound_reached": {
      if (event.storageBytes < counters.storageBytes) return counterRollback("storageBytes");
      const next = { ...counters, storageBytes: event.storageBytes };
      return event.storageBytes >= policy.maximumStorageBytes
        ? stopResult(state, next, "storage_budget_reached")
        : { status: "ok", state, actionIntents: [], counters: next, terminalReason: null };
    }
    default:
      return null;
  }
}

function transitionRepairControlCore(input: {
  state: RepairControlState;
  event: RepairControlEvent;
  policy: RepairControlPolicy;
  counters: RepairControlCounters;
}): CoreTransitionResult {
  let state: RepairControlState;
  let event: RepairControlEvent;
  let policy: RepairControlPolicy;
  let counters: RepairControlCounters;
  try {
    state = validateRepairControlState(input.state);
    event = validateRepairControlEvent(input.event);
    policy = validateRepairControlPolicy(input.policy);
    counters = validateRepairControlCounters(input.counters);
  } catch (error) {
    return {
      status: "failed",
      reason: "transition_input_invalid",
      message: error instanceof Error ? error.message : String(error)
    };
  }
  if (isTerminalRepairControlState(state)) {
    return {
      status: "failed",
      reason: "terminal_state",
      message: `state ${state.kind} does not accept further workflow events`
    };
  }
  const global = applyGlobalEvent(state, event, counters, policy);
  if (global !== null) return global;

  switch (state.kind) {
    case "initialized": {
      if (
        event.type !== "loop_started" ||
        event.gateId !== state.gateId ||
        event.gateDecisionId !== state.gateDecisionId
      ) {
        return invalidTransition(state, event);
      }
      if (policy.approvalBoundary === "before_repair") {
        const next: RepairControlState = {
          ...state,
          kind: "approval_required",
          reason: "before_repair",
          gateId: state.gateId,
          gateDecisionId: state.gateDecisionId,
          repairPacketId: null
        };
        return {
          status: "ok",
          state: next,
          actionIntents: [
            { ...baseIntent(state), type: "request_approval", boundary: "before_repair" }
          ],
          counters,
          terminalReason: null
        };
      }
      const next: RepairControlState = { ...state, kind: "needs_repair", repairPacketId: null };
      return {
        status: "ok",
        state: next,
        actionIntents: [
          {
            ...baseIntent(state),
            type: "prepare_repair",
            sourceGateId: state.gateId,
            sourceGateDecisionId: state.gateDecisionId
          }
        ],
        counters,
        terminalReason: null
      };
    }
    case "needs_repair": {
      if (event.type === "approval_requested") {
        if (
          event.boundary !== "before_repair" ||
          policy.approvalBoundary !== "before_repair"
        ) {
          return invalidTransition(state, event);
        }
        const next: RepairControlState = {
          ...state,
          kind: "approval_required",
          reason: "before_repair",
          gateId: state.gateId,
          gateDecisionId: state.gateDecisionId,
          repairPacketId: null
        };
        return {
          status: "ok",
          state: next,
          actionIntents: [
            { ...baseIntent(state), type: "request_approval", boundary: event.boundary }
          ],
          counters,
          terminalReason: null
        };
      }
      if (event.type !== "repair_prepared") return invalidTransition(state, event);
      const nextCounters = { ...counters, roundsStarted: counters.roundsStarted + 1 };
      if (nextCounters.roundsStarted > policy.maximumRounds) {
        return stopResult(state, nextCounters, "maximum_rounds_reached");
      }
      if (policy.approvalBoundary === "before_delivery") {
        const next: RepairControlState = {
          ...state,
          kind: "approval_required",
          reason: "before_delivery",
          gateId: null,
          gateDecisionId: null,
          repairPacketId: event.repairPacketId
        };
        return {
          status: "ok",
          state: next,
          actionIntents: [
            { ...baseIntent(state), type: "request_approval", boundary: "before_delivery" }
          ],
          counters: nextCounters,
          terminalReason: null
        };
      }
      return {
        status: "ok",
        state: {
          kind: "delivery_ready",
          loopId: state.loopId,
          roundStorageId: state.roundStorageId,
          roundNumber: state.roundNumber,
          repairPacketId: event.repairPacketId
        },
        actionIntents: [
          { ...baseIntent(state), type: "send_repair", repairPacketId: event.repairPacketId }
        ],
        counters: nextCounters,
        terminalReason: null
      };
    }
    case "approval_required": {
      if (event.type !== "approval_granted") return invalidTransition(state, event);
      if (state.reason === "before_repair") {
        const next: RepairControlState = {
          kind: "needs_repair",
          loopId: state.loopId,
          roundStorageId: state.roundStorageId,
          roundNumber: state.roundNumber,
          gateId: state.gateId,
          gateDecisionId: state.gateDecisionId,
          repairPacketId: null
        };
        return {
          status: "ok",
          state: next,
          actionIntents: [
            {
              ...baseIntent(state),
              type: "prepare_repair",
              sourceGateId: state.gateId,
              sourceGateDecisionId: state.gateDecisionId
            }
          ],
          counters,
          terminalReason: null
        };
      }
      return {
        status: "ok",
        state: {
          kind: "delivery_ready",
          loopId: state.loopId,
          roundStorageId: state.roundStorageId,
          roundNumber: state.roundNumber,
          repairPacketId: state.repairPacketId
        },
        actionIntents: [
          { ...baseIntent(state), type: "send_repair", repairPacketId: state.repairPacketId }
        ],
        counters,
        terminalReason: null
      };
    }
    case "delivery_ready":
      if (
        event.type !== "delivery_settled" ||
        event.repairPacketId !== state.repairPacketId
      ) {
        return invalidTransition(state, event);
      }
      return settleDelivery(state, event, counters);
    case "waiting_for_result":
      if (event.type !== "repair_result_accepted") return invalidTransition(state, event);
      return {
        status: "ok",
        state: {
          kind: "reconciliation_required",
          loopId: state.loopId,
          roundStorageId: state.roundStorageId,
          roundNumber: state.roundNumber,
          repairResultRecordId: event.repairResultRecordId
        },
        actionIntents: [
          {
            ...baseIntent(state),
            type: "reconcile_result",
            repairResultRecordId: event.repairResultRecordId
          }
        ],
        counters,
        terminalReason: null
      };
    case "reconciliation_required": {
      if (event.type !== "reconciliation_settled") return invalidTransition(state, event);
      const sameGate =
        event.gateEquivalenceFingerprint !== null &&
        event.gateEquivalenceFingerprint === counters.latestGateEquivalenceFingerprint;
      const nextCounters: RepairControlCounters = {
        ...counters,
        verificationDurationMs:
          counters.verificationDurationMs + event.verificationDurationDeltaMs,
        storageBytes: counters.storageBytes,
        repeatedGateDecisionCount: sameGate ? counters.repeatedGateDecisionCount + 1 : 1,
        consecutiveNoProgressRounds: event.substantiveProgress
          ? 0
          : counters.consecutiveNoProgressRounds + 1,
        latestGateEquivalenceFingerprint: event.gateEquivalenceFingerprint,
        latestSubstantiveProgressFingerprint: event.substantiveProgressFingerprint
      };
      if (nextCounters.verificationDurationMs >= policy.maximumVerificationDurationMs) {
        return stopResult(state, nextCounters, "maximum_verification_time_reached");
      }
      if (nextCounters.storageBytes >= policy.maximumStorageBytes) {
        return stopResult(state, nextCounters, "storage_budget_reached");
      }
      if (
        sameGate &&
        nextCounters.repeatedGateDecisionCount >= policy.maximumRepeatedGateDecisions
      ) {
        return stopResult(state, nextCounters, "repeated_gate_decision");
      }
      if (
        nextCounters.consecutiveNoProgressRounds >= policy.maximumConsecutiveNoProgressRounds
      ) {
        return stopResult(state, nextCounters, "no_progress");
      }
      if (event.workflowOutcome === "blocked") return stopResult(state, nextCounters, "blocked");
      if (event.workflowOutcome === "failed") return stopResult(state, nextCounters, "failed");
      if (event.gateId === null || event.gateDecisionId === null) {
        return {
          status: "failed",
          reason: "reconciliation_gate_missing",
          message: "reconciliation workflow outcome requires trusted Gate identities"
        };
      }
      if (event.workflowOutcome === "completion_candidate") {
        return {
          status: "ok",
          state: {
            kind: "completion_candidate",
            loopId: state.loopId,
            roundStorageId: state.roundStorageId,
            roundNumber: state.roundNumber,
            gateId: event.gateId,
            gateDecisionId: event.gateDecisionId
          },
          actionIntents: [],
          counters: nextCounters,
          terminalReason: null
        };
      }
      if (nextCounters.roundsStarted >= policy.maximumRounds) {
        return stopResult(state, nextCounters, "maximum_rounds_reached");
      }
      const nextRoundNumber = state.roundNumber + 1;
      const nextRoundStorageId = deriveRoundStorageId(state.loopId, nextRoundNumber);
      const next: RepairControlState = {
        kind: "needs_repair",
        loopId: state.loopId,
        roundStorageId: nextRoundStorageId,
        roundNumber: nextRoundNumber,
        gateId: event.gateId,
        gateDecisionId: event.gateDecisionId,
        repairPacketId: null
      };
      return {
        status: "ok",
        state: next,
        actionIntents: [
          {
            ...baseIntent(next),
            type: "prepare_repair",
            sourceGateId: event.gateId,
            sourceGateDecisionId: event.gateDecisionId
          }
        ],
        counters: nextCounters,
        terminalReason: null
      };
    }
    case "completion_candidate":
    case "stopped":
      return invalidTransition(state, event);
  }
}

function transitionOutcomes(
  event: RepairControlEvent,
  state: RepairControlState,
  terminalReason: RepairControlStopReason | null
): RepairControlOutcomes {
  let action: RepairControlOutcomes["action"] = "not_started";
  let durableValidation: RepairControlOutcomes["durableValidation"] = "valid";
  if (event.type === "delivery_settled") {
    action = event.outcome;
    if (event.outcome === "unknown") durableValidation = "ambiguous";
    if (event.outcome === "partially_persisted") durableValidation = "invalid";
  } else if (
    event.type === "repair_prepared" ||
    event.type === "repair_result_accepted" ||
    event.type === "reconciliation_settled" ||
    event.type === "approval_granted"
  ) {
    action = "succeeded";
  } else if (event.type === "ownership_unconfirmed") {
    action = "unknown";
    durableValidation = "ambiguous";
  } else if (event.type === "durable_state_invalid") {
    action = "partially_persisted";
    durableValidation = "invalid";
  }
  const workflow = event.type === "reconciliation_settled" &&
    (event.workflowOutcome === "blocked" || event.workflowOutcome === "failed")
    ? event.workflowOutcome
    : terminalReason === "operator_stopped" || terminalReason === "maximum_rounds_reached"
      ? "stopped"
      : state.kind;
  return {
    action,
    workflow,
    durableValidation
  };
}

export function transitionRepairControl(input: {
  state: RepairControlState;
  event: RepairControlEvent;
  policy: RepairControlPolicy;
  counters: RepairControlCounters;
}): RepairControlTransitionResult {
  const result = transitionRepairControlCore(input);
  if (result.status !== "ok") return result;
  return {
    ...result,
    outcomes: transitionOutcomes(
      validateRepairControlEvent(input.event),
      result.state,
      result.terminalReason
    )
  };
}

function settleDelivery(
  state: RepairControlState,
  event: Extract<RepairControlEvent, { type: "delivery_settled" }>,
  counters: RepairControlCounters
): CoreTransitionResult {
  if (event.outcome === "unknown") {
    return stopResult(state, counters, "ambiguous_delivery");
  }
  if (event.outcome === "partially_persisted") {
    return stopResult(state, counters, "durable_state_invalid");
  }
  if (event.outcome === "failed") return stopResult(state, counters, "failed");
  const next: RepairControlState = {
    kind: "waiting_for_result",
    loopId: state.loopId,
    roundStorageId: state.roundStorageId,
    roundNumber: state.roundNumber,
    repairPacketId: event.repairPacketId,
    deliveryId: event.deliveryId
  };
  return {
    status: "ok",
    state: next,
    actionIntents: [
      {
        ...baseIntent(state),
        type: "wait_for_result",
        deliveryId: event.deliveryId
      }
    ],
    counters,
    terminalReason: null
  };
}

export const REPAIR_CONTROL_NON_TERMINAL_STATE_KINDS = REPAIR_CONTROL_STATE_KINDS.filter(
  (kind) => !["completion_candidate", "stopped"].includes(kind)
);
