import { createRepairControlTransitionRecord } from "../records.js";
import { loadStoredRepairRecords } from "../../agent-repair/repair-store.js";
import { loadBoundDeliveryRecords } from "../../agent-delivery/delivery-store.js";
import {
  loadBoundRepairResultRecords,
  loadBoundReconciliationRecords,
  loadBoundReconciliationForResult
} from "../../agent-reconciliation/index.js";
import { loadStoredVerificationResults } from "../../verification/verification-store.js";
import {
  deriveTrustedGateDecision,
  hasSubstantiveGateProgress
} from "../identity.js";
import { deriveElapsedMs } from "../measurements.js";
import type {
  RepairControlActionIntent,
  RepairControlEvent,
  RepairControlStateKind
} from "../model.js";
import { observeRepairControlLoop } from "../observation.js";
import { restoreRepairControlLoop } from "../restoration.js";
import { commitRepairControlTransition } from "../store.js";
import { isTerminalRepairControlState, transitionRepairControl } from "../transition.js";

export type RepairControlOperationInput = {
  runRoot: string;
  runId: string;
};

type SafeFacts = {
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type SafeDurableMutation = "committed" | "not_committed" | "unknown";
type SafeReleaseSettlement =
  | "confirmed"
  | "not_acquired"
  | "existing_recovery_retained"
  | "acquisition_recovery_retained"
  | "acquisition_recovery_unconfirmed"
  | "unconfirmed"
  | "ownership_lost"
  | "retained_for_recovery";

export type RepairControlOperationResult =
  | (SafeFacts & {
      status: "committed";
      loopId: string;
      committedSequence: number;
      previousStateKind: RepairControlStateKind | null;
      nextStateKind: RepairControlStateKind;
      intentKinds: Array<RepairControlActionIntent["type"]>;
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    })
  | (SafeFacts & {
      status: "not_ready" | "approval_required" | "terminal" | "failed";
      reason: string;
      message: string;
      loopId?: string;
      committedSequence?: number;
      previousStateKind?: RepairControlStateKind | null;
      nextStateKind?: RepairControlStateKind;
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    });

const SAFE_REPAIR_CONTROL_FACTS = {
  proofEvidence: false,
  proofTruth: false,
  finalizationAllowed: false
} as const;

type Restored = Awaited<ReturnType<typeof restoreRepairControlLoop>> & { status: "ok" };

type EventDerivation =
  | { status: "ok"; event: RepairControlEvent }
  | { status: "not_ready"; reason: string; message: string }
  | { status: "failed"; reason: string; message: string };

function noMutation(
  status: "not_ready" | "approval_required" | "terminal" | "failed",
  reason: string,
  message: string,
  facts: Partial<RepairControlOperationResult> = {}
): RepairControlOperationResult {
  return {
    ...SAFE_REPAIR_CONTROL_FACTS,
    status,
    reason,
    message,
    durableMutation: "not_committed",
    releaseSettlement: "not_acquired",
    recoveryRequired: false,
    ...facts
  } as RepairControlOperationResult;
}

async function restoreStable(input: RepairControlOperationInput): Promise<Restored | RepairControlOperationResult> {
  const observed = await observeRepairControlLoop({ runRoot: input.runRoot, runId: input.runId });
  if (observed.status === "absent") {
    return noMutation("failed", "repair_control_absent", "repair control loop is absent");
  }
  if (observed.status !== "ok") {
    return noMutation("failed", observed.reason, observed.message);
  }
  const restored = await restoreRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: observed.loopId
  });
  if (restored.status !== "ok") {
    return noMutation("failed", restored.reason, restored.message, { loopId: observed.loopId });
  }
  return restored as Restored;
}

async function commitOne(
  input: RepairControlOperationInput,
  restored: Restored,
  event: RepairControlEvent,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const current = restored.restored;
  const elapsedLimitReached = deriveElapsedMs(current.definition.createdAt, createdAt)
    >= current.definition.policy.maximumElapsedMs;
  const transitioned = transitionRepairControl({
    state: current.state,
    event,
    policy: current.definition.policy,
    counters: current.counters,
    elapsedLimitReached
  });
  if (transitioned.status !== "ok") {
    return noMutation("failed", transitioned.reason, transitioned.message, {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  const record = createRepairControlTransitionRecord({
    loopId: current.definition.loopId,
    runId: input.runId,
    sequence: current.committedSequence + 1,
    previousState: current.state,
    event,
    nextState: transitioned.state,
    actionIntents: transitioned.actionIntents,
    outcomes: transitioned.outcomes,
    counters: transitioned.counters,
    stopReason: transitioned.terminalReason,
    createdAt
  });
  const committed = await commitRepairControlTransition({
    runRoot: input.runRoot,
    record,
    expectedHeadHash: current.expectedCommittedHeadHash
  });
  if (committed.status !== "ok") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: committed.reason,
      message: committed.message,
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind,
      durableMutation: committed.durableMutation,
      releaseSettlement: committed.releaseSettlement,
      recoveryRequired: committed.recoveryRequired
    };
  }
  return {
    ...SAFE_REPAIR_CONTROL_FACTS,
    status: "committed",
    loopId: current.definition.loopId,
    committedSequence: record.sequence,
    previousStateKind: current.state.kind,
    nextStateKind: transitioned.state.kind,
    intentKinds: transitioned.actionIntents.map((intent) => intent.type),
    durableMutation: committed.durableMutation,
    releaseSettlement: committed.releaseSettlement,
    recoveryRequired: committed.recoveryRequired
  };
}

async function deriveCanonicalEvent(
  input: RepairControlOperationInput,
  restored: Restored
): Promise<EventDerivation> {
  const current = restored.restored;
  const state = current.state;
  if (state.kind === "initialized") {
    return {
      status: "ok",
      event: { type: "loop_started", gateId: state.gateId, gateDecisionId: state.gateDecisionId }
    };
  }
  if (state.kind === "needs_repair") {
    if (
      state.roundNumber > 1 &&
      current.definition.policy.approvalBoundary === "before_repair" &&
      current.transitions.at(-1)?.event.type !== "approval_granted"
    ) {
      return { status: "ok", event: { type: "approval_requested", boundary: "before_repair" } };
    }
    const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
    if (repairs.status !== "ok") return repairs;
    const selected = repairs.records.filter((record) => record.meta.gateId === state.gateId).at(-1);
    if (!selected) {
      const historicalGateIds = new Set(
        current.rounds.flatMap((round) =>
          round.roundStorageId === state.roundStorageId ? [] : [round.sourceGateId]
        )
      );
      if (repairs.records.some(
        (record) => record.meta.gateId === undefined || !historicalGateIds.has(record.meta.gateId)
      )) {
        return {
          status: "failed",
          reason: "repair_packet_binding_invalid",
          message: "canonical repair packets do not bind to the active source Gate"
        };
      }
      return {
        status: "not_ready",
        reason: "repair_packet_missing",
        message: "canonical repair packet bound to the active source Gate is not ready"
      };
    }
    return {
      status: "ok",
      event: { type: "repair_prepared", repairPacketId: selected.packet.repairPacketId }
    };
  }
  if (state.kind === "delivery_ready") {
    const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
    if (deliveries.status !== "ok") return deliveries;
    const repairDeliveries = deliveries.records.filter(
      (record) => record.attempt.packetType === "repair"
    );
    const selected = repairDeliveries.filter(
      (record) => record.attempt.packetId === state.repairPacketId
    ).at(-1);
    if (!selected) {
      const historicalRepairPacketIds = new Set(
        current.rounds.flatMap((round) =>
          round.roundStorageId === state.roundStorageId || round.repairPacketId === null
            ? []
            : [round.repairPacketId]
        )
      );
      if (repairDeliveries.some((record) => !historicalRepairPacketIds.has(record.attempt.packetId))) {
        return {
          status: "failed",
          reason: "delivery_attempt_binding_invalid",
          message: "canonical delivery attempts do not bind to the active repair packet"
        };
      }
      return {
        status: "not_ready",
        reason: "delivery_attempt_missing",
        message: "canonical delivery attempt bound to the active repair packet is not ready"
      };
    }
    return {
      status: "ok",
      event: {
        type: "delivery_settled",
        deliveryId: selected.attempt.deliveryId,
        repairPacketId: state.repairPacketId,
        outcome: selected.outcome === "sent" ? "succeeded" : selected.outcome
      }
    };
  }
  if (state.kind === "waiting_for_result") {
    const round = current.rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
    if (!round?.repairRoundId) {
      return {
        status: "failed",
        reason: "active_round_binding_invalid",
        message: "active durable round has no repair identity"
      };
    }
    const results = await loadBoundRepairResultRecords(input.runRoot, input.runId);
    if (results.status !== "ok") return results;
    const selected = results.records.filter(
      (entry) =>
        entry.record.meta.sourceDeliveryId === state.deliveryId &&
        entry.repairRoundId === round.repairRoundId &&
        entry.repair.packet.repairPacketId === state.repairPacketId
    ).at(-1);
    if (!selected) {
      const historicalRepairRoundIds = new Set(
        current.rounds.flatMap((entry) =>
          entry.roundStorageId === state.roundStorageId || entry.repairRoundId === null
            ? []
            : [entry.repairRoundId]
        )
      );
      if (results.records.some((entry) => !historicalRepairRoundIds.has(entry.repairRoundId))) {
        return {
          status: "failed",
          reason: "repair_result_binding_invalid",
          message: "canonical repair results do not bind to the active delivery and round"
        };
      }
      return {
        status: "not_ready",
        reason: "repair_result_missing",
        message: "canonical repair result bound to the active delivery and round is not ready"
      };
    }
    return {
      status: "ok",
      event: {
        type: "repair_result_accepted",
        repairResultRecordId: selected.record.meta.resultRecordId
      }
    };
  }
  if (state.kind === "reconciliation_required") {
    const reconciliation = await loadBoundReconciliationForResult({
      runRoot: input.runRoot,
      runId: input.runId,
      resultRecordId: state.repairResultRecordId
    });
    if (reconciliation.status === "missing") {
      const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
      if (reconciliations.status !== "ok") return reconciliations;
      const historicalResultIds = new Set(
        current.rounds.flatMap((round) =>
          round.roundStorageId === state.roundStorageId || round.repairResultRecordId === null
            ? []
            : [round.repairResultRecordId]
        )
      );
      if (reconciliations.records.some(
        (entry) => !historicalResultIds.has(entry.record.resultRecordId)
      )) {
        return {
          status: "failed",
          reason: "reconciliation_binding_invalid",
          message: "canonical reconciliations do not bind to the current repair result"
        };
      }
      return {
        status: "not_ready",
        reason: "reconciliation_missing",
        message: "canonical reconciliation bound to the accepted result is not ready"
      };
    }
    if (reconciliation.status !== "ok") return reconciliation;
    const round = current.rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
    if (!round) {
      return {
        status: "failed",
        reason: "active_round_binding_invalid",
        message: "active durable round is missing"
      };
    }
    const source = await deriveTrustedGateDecision({
      runRoot: input.runRoot,
      runId: input.runId,
      gateId: round.sourceGateId
    });
    if (source.status !== "ok") return source;
    const record = reconciliation.bound.record;
    const resulting = record.resultingGateId === null
      ? null
      : await deriveTrustedGateDecision({
          runRoot: input.runRoot,
          runId: input.runId,
          gateId: record.resultingGateId
        });
    if (resulting !== null && resulting.status !== "ok") return resulting;
    const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
      pointerValidation: "metadata"
    });
    if (verification.status !== "ok") return verification;
    const selected = record.verificationRecordIds.map((recordId) =>
      verification.records.find((entry) => entry.meta.recordId === recordId)
    );
    if (selected.some((entry) => entry === undefined)) {
      return {
        status: "failed",
        reason: "reconciliation_accounting_invalid",
        message: "bound reconciliation verification record is missing"
      };
    }
    const nextDecision = resulting?.decision ?? null;
    const workflowOutcome = record.status === "accepted_for_next_decision"
      ? "completion_candidate"
      : record.status;
    return {
      status: "ok",
      event: {
        type: "reconciliation_settled",
        reconciliationId: record.reconciliationId,
        workflowOutcome,
        gateId: nextDecision?.gateId ?? null,
        gateDecisionId: nextDecision?.decisionId ?? null,
        gateEquivalenceFingerprint: nextDecision?.equivalenceFingerprint ?? null,
        substantiveProgressFingerprint: nextDecision?.substantiveProgressFingerprint ?? null,
        substantiveProgress: nextDecision === null
          ? false
          : hasSubstantiveGateProgress(source.decision.semanticSnapshot, nextDecision.semanticSnapshot),
        verificationDurationDeltaMs: selected.reduce(
          (total, entry) => total + entry!.packet.durationMs,
          0
        )
      }
    };
  }
  return {
    status: "not_ready",
    reason: "canonical_record_missing",
    message: "canonical prerequisite is not ready"
  };
}

export async function advanceRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return advanceRepairControlAt(input, new Date().toISOString());
}

export async function advanceRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const restored = await restoreStable(input);
  if (restored.status !== "ok") return restored;
  const current = restored.restored;
  if (isTerminalRepairControlState(current.state)) {
    return noMutation("terminal", "repair_control_terminal", "repair control loop is terminal", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  if (current.state.kind === "approval_required") {
    return noMutation("approval_required", "approval_required", "explicit approval is required", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  if (deriveElapsedMs(current.definition.createdAt, createdAt) >= current.definition.policy.maximumElapsedMs) {
    return commitOne(input, restored, { type: "elapsed_limit_reached" }, createdAt);
  }
  const derived = await deriveCanonicalEvent(input, restored);
  if (derived.status !== "ok") {
    return noMutation(derived.status, derived.reason, derived.message, {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  return commitOne(input, restored, derived.event, createdAt);
}

export async function approveRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return approveRepairControlAt(input, new Date().toISOString());
}

export async function approveRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const restored = await restoreStable(input);
  if (restored.status !== "ok") return restored;
  const current = restored.restored;
  if (current.state.kind !== "approval_required") {
    return noMutation("failed", "approval_not_required", "repair control is not awaiting approval", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  const event: RepairControlEvent = deriveElapsedMs(current.definition.createdAt, createdAt)
    >= current.definition.policy.maximumElapsedMs
    ? { type: "elapsed_limit_reached" }
    : { type: "approval_granted" };
  return commitOne(input, restored, event, createdAt);
}

export async function stopRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return stopRepairControlAt(input, new Date().toISOString());
}

export async function stopRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const restored = await restoreStable(input);
  if (restored.status !== "ok") return restored;
  const current = restored.restored;
  if (isTerminalRepairControlState(current.state)) {
    return noMutation("terminal", "repair_control_terminal", "repair control loop is terminal", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  return commitOne(input, restored, { type: "stop_requested" }, createdAt);
}
