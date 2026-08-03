import { loadBoundDeliveryRecords } from "../../agent-delivery/delivery-store.js";
import {
  loadBoundReconciliationForResult,
  loadBoundReconciliationRecords,
  loadBoundRepairResultRecords
} from "../../agent-reconciliation/index.js";
import { loadStoredRepairRecords, type LoadedRepairRecord } from "../../agent-repair/repair-store.js";
import { hashRepairPacket } from "../../agent-repair/repair-packet-builder.js";
import { loadStoredVerificationResults } from "../../verification/verification-store.js";
import {
  loadHandoffHistory,
  readHandoffPacketBytesHash,
  type HandoffHistory
} from "../../operator-handoff/index.js";
import {
  repairDispatchEqual,
  type RepairDispatchBinding
} from "../../agent-reconciliation/dispatch.js";
import type { RepairControlOperationInput } from "../advancement/advance.js";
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
import { isTerminalRepairControlState } from "../transition.js";

type Restored = Awaited<ReturnType<typeof restoreRepairControlLoop>> & { status: "ok" };

type RepairRecords = Awaited<ReturnType<typeof loadStoredRepairRecords>>;
type DeliveryRecords = Awaited<ReturnType<typeof loadBoundDeliveryRecords>>;
type RepairResultRecords = Awaited<ReturnType<typeof loadBoundRepairResultRecords>>;
type ReconciliationRecords = Awaited<ReturnType<typeof loadBoundReconciliationRecords>>;
type ReconciliationForResult = Awaited<ReturnType<typeof loadBoundReconciliationForResult>>;
type VerificationRecords = Awaited<ReturnType<typeof loadStoredVerificationResults>>;
type TrustedGateDecision = Awaited<ReturnType<typeof deriveTrustedGateDecision>>;

export type RepairControlReadinessRecordSnapshot = {
  repairs: RepairRecords;
  deliveries: DeliveryRecords;
  repairResults: RepairResultRecords;
  reconciliations: ReconciliationRecords;
  verification: VerificationRecords;
  handoffs?: HandoffHistory;
  trustedGates: ReadonlyMap<string, TrustedGateDecision>;
};

type CanonicalRecordSource = {
  repairs: () => Promise<RepairRecords>;
  deliveries: (options?: Parameters<typeof loadBoundDeliveryRecords>[2]) => Promise<DeliveryRecords>;
  repairResults: () => Promise<RepairResultRecords>;
  reconciliations: () => Promise<ReconciliationRecords>;
  reconciliationForResult: (resultRecordId: string) => Promise<ReconciliationForResult>;
  verification: () => Promise<VerificationRecords>;
  handoffs: () => Promise<
    | { status: "ok"; history: HandoffHistory }
    | { status: "failed"; reason: string; message: string }
  >;
  trustedGate: (gateId: string) => Promise<TrustedGateDecision>;
};

function filesystemSource(input: RepairControlOperationInput): CanonicalRecordSource {
  return {
    repairs: () => loadStoredRepairRecords(input.runRoot, input.runId),
    deliveries: (options) => loadBoundDeliveryRecords(input.runRoot, input.runId, options),
    repairResults: () => loadBoundRepairResultRecords(input.runRoot, input.runId),
    reconciliations: () => loadBoundReconciliationRecords(input.runRoot, input.runId),
    reconciliationForResult: (resultRecordId) => loadBoundReconciliationForResult({
      runRoot: input.runRoot,
      runId: input.runId,
      resultRecordId
    }),
    verification: () => loadStoredVerificationResults(input.runRoot, input.runId, {
      pointerValidation: "metadata"
    }),
    handoffs: () => loadHandoffHistory(input.runRoot),
    trustedGate: (gateId) => deriveTrustedGateDecision({
      runRoot: input.runRoot,
      runId: input.runId,
      gateId
    })
  };
}

function snapshotSource(snapshot: RepairControlReadinessRecordSnapshot): CanonicalRecordSource {
  return {
    repairs: async () => snapshot.repairs,
    deliveries: async () => snapshot.deliveries,
    repairResults: async () => snapshot.repairResults,
    reconciliations: async () => snapshot.reconciliations,
    reconciliationForResult: async (resultRecordId) => {
      if (snapshot.reconciliations.status !== "ok") return snapshot.reconciliations;
      const matches = snapshot.reconciliations.records.filter(
        (entry) => entry.record.resultRecordId === resultRecordId
      );
      if (matches.length === 0) return { status: "missing" };
      if (matches.length === 1) return { status: "ok", bound: matches[0]! };
      return {
        status: "failed",
        reason: "reconciliation_binding_ambiguous",
        message: "multiple canonical reconciliations bind to one repair result"
      };
    },
    verification: async () => snapshot.verification,
    handoffs: async () => ({
      status: "ok" as const,
      history: snapshot.handoffs ?? { preparations: [], confirmations: [] }
    }),
    trustedGate: async (gateId) => snapshot.trustedGates.get(gateId) ?? {
      status: "failed",
      reason: "gate_missing",
      message: "trusted Gate decision is missing from the canonical snapshot"
    }
  };
}

export type RepairControlRequiredCanonicalIdentity =
  | { kind: "repair_packet"; gateId: string }
  | { kind: "repair_delivery"; repairPacketId: string; deliveryId?: string }
  | { kind: "repair_dispatch"; repairPacketId: string; dispatch: RepairDispatchBinding }
  | {
      kind: "repair_result";
      deliveryId: string | null;
      dispatch?: RepairDispatchBinding;
      repairPacketId: string;
      roundNumber: number;
    }
  | { kind: "reconciliation"; repairResultRecordId: string };

export type RepairControlCanonicalDecision = {
  status: "ok" | "failed";
  readinessKind:
    | "advance_ready"
    | "execute_ready"
    | "waiting_external"
    | "approval_required"
    | "terminal"
    | "failed";
  nextControlKind: "advance" | "execute" | "approve" | "wait" | "none";
  reason: string;
  message: string;
  restored: Restored | null;
  currentStateKind: RepairControlStateKind | null;
  intentKind: RepairControlActionIntent["type"] | null;
  requiredCanonicalIdentity: RepairControlRequiredCanonicalIdentity | null;
  event: RepairControlEvent | null;
  operationTime: string;
};

type DecisionBoundary = "after_candidate";

function failed(
  operationTime: string,
  reason: string,
  message: string,
  restored: Restored | null = null
): RepairControlCanonicalDecision {
  return {
    status: "failed",
    readinessKind: "failed",
    nextControlKind: "none",
    reason,
    message,
    restored,
    currentStateKind: restored?.restored.state.kind ?? null,
    intentKind: null,
    requiredCanonicalIdentity: null,
    event: null,
    operationTime
  };
}

async function restoreStable(
  input: RepairControlOperationInput,
  operationTime: string
): Promise<Restored | RepairControlCanonicalDecision> {
  const observed = await observeRepairControlLoop({ runRoot: input.runRoot, runId: input.runId });
  if (observed.status === "absent") {
    return failed(operationTime, "repair_control_absent", "repair control loop is absent");
  }
  if (observed.status !== "ok") {
    return failed(operationTime, observed.reason, observed.message);
  }
  const restored = await restoreRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: observed.loopId
  });
  if (restored.status !== "ok") {
    return failed(operationTime, restored.reason, restored.message);
  }
  return restored as Restored;
}

function sameRestoration(left: Restored, right: Restored): boolean {
  return left.restored.expectedCommittedHeadHash === right.restored.expectedCommittedHeadHash
    && JSON.stringify(left.restored.definition) === JSON.stringify(right.restored.definition)
    && JSON.stringify(left.restored.state) === JSON.stringify(right.restored.state)
    && JSON.stringify(left.restored.counters) === JSON.stringify(right.restored.counters)
    && JSON.stringify(left.restored.rounds) === JSON.stringify(right.restored.rounds)
    && JSON.stringify(left.restored.transitions) === JSON.stringify(right.restored.transitions);
}

function sameCandidate(
  left: RepairControlCanonicalDecision,
  right: RepairControlCanonicalDecision
): boolean {
  return left.status === right.status
    && left.readinessKind === right.readinessKind
    && left.nextControlKind === right.nextControlKind
    && left.reason === right.reason
    && left.message === right.message
    && left.currentStateKind === right.currentStateKind
    && left.intentKind === right.intentKind
    && JSON.stringify(left.requiredCanonicalIdentity) === JSON.stringify(right.requiredCanonicalIdentity)
    && JSON.stringify(left.event) === JSON.stringify(right.event);
}

async function confirmSnapshot(
  input: RepairControlOperationInput,
  decision: RepairControlCanonicalDecision,
  onBoundary?: (boundary: DecisionBoundary) => Promise<void> | void
): Promise<RepairControlCanonicalDecision> {
  if (decision.restored === null) return decision;
  await onBoundary?.("after_candidate");
  const repeated = await deriveCurrentDecision(
    input,
    decision.restored,
    decision.operationTime,
    filesystemSource(input)
  );
  if (!sameCandidate(decision, repeated)) {
    return failed(
      decision.operationTime,
      "repair_control_snapshot_changed",
      "canonical repair-control inputs changed while deriving readiness",
      decision.restored
    );
  }
  const confirmed = await restoreStable(input, decision.operationTime);
  if ("readinessKind" in confirmed) {
    return failed(
      decision.operationTime,
      "repair_control_snapshot_changed",
      "repair control durable snapshot changed while deriving readiness",
      decision.restored
    );
  }
  if (!sameRestoration(decision.restored, confirmed)) {
    return failed(
      decision.operationTime,
      "repair_control_snapshot_changed",
      "repair control durable snapshot changed while deriving readiness",
      decision.restored
    );
  }
  return decision;
}

function latestIntent(restored: Restored): RepairControlActionIntent["type"] | null {
  const state = restored.restored.state;
  if (state.kind === "initialized" || isTerminalRepairControlState(state)) return null;
  return restored.restored.transitions.at(-1)?.actionIntents.at(-1)?.type ?? null;
}

function advanceDecision(
  restored: Restored,
  event: RepairControlEvent,
  operationTime: string,
  reason = "canonical_event_ready",
  message = "canonical repair-control event is ready for one generation-bound transition",
  intentKind = latestIntent(restored),
  requiredCanonicalIdentity: RepairControlRequiredCanonicalIdentity | null = null
): RepairControlCanonicalDecision {
  return {
    status: "ok",
    readinessKind: "advance_ready",
    nextControlKind: "advance",
    reason,
    message,
    restored,
    currentStateKind: restored.restored.state.kind,
    intentKind,
    requiredCanonicalIdentity,
    event,
    operationTime
  };
}

function pendingDecision(input: {
  restored: Restored;
  readinessKind: "execute_ready" | "waiting_external";
  nextControlKind: "execute" | "wait";
  reason: string;
  message: string;
  intentKind: RepairControlActionIntent["type"];
  requiredCanonicalIdentity: RepairControlRequiredCanonicalIdentity;
  operationTime: string;
}): RepairControlCanonicalDecision {
  return {
    status: "ok",
    readinessKind: input.readinessKind,
    nextControlKind: input.nextControlKind,
    reason: input.reason,
    message: input.message,
    restored: input.restored,
    currentStateKind: input.restored.restored.state.kind,
    intentKind: input.intentKind,
    requiredCanonicalIdentity: input.requiredCanonicalIdentity,
    event: null,
    operationTime: input.operationTime
  };
}

async function currentRepairHandoff(input: {
  operation: RepairControlOperationInput;
  source: CanonicalRecordSource;
  restored: Restored;
  repair: LoadedRepairRecord;
  repairPacketId: string;
}): Promise<
  | { status: "none" }
  | { status: "ok"; dispatch: Extract<RepairDispatchBinding, { kind: "operator_handoff" }>; packetHash: string }
  | { status: "failed"; reason: string; message: string }
> {
  if (input.operation.sessionId === undefined) return { status: "none" };
  const history = await input.source.handoffs();
  if (history.status !== "ok") return history;
  const round = input.restored.restored.rounds.find(
    (entry) => entry.roundStorageId === input.restored.restored.state.roundStorageId
  );
  if (round?.repairRoundId === null || round?.repairRoundId === undefined) {
    return {
      status: "failed",
      reason: "repair_dispatch_round_missing",
      message: "active repair round has no canonical repair identity"
    };
  }
  const packetHash = hashRepairPacket(input.repair.packet);
  const packetBytes = await readHandoffPacketBytesHash({
    runRoot: input.operation.runRoot,
    packetPath: input.repair.meta.resultPath,
    handoffKind: "repair",
    packetId: input.repair.packet.repairPacketId,
    packetHash
  });
  if (packetBytes.status !== "ok") return { status: "none" };
  const matching = history.history.confirmations.filter(({ record }) => {
    const binding = record.repairBinding;
    return record.handoffKind === "repair"
      && record.runId === input.operation.runId
      && record.sessionId === input.operation.sessionId
      && record.packetId === input.repairPacketId
      && record.packetHash === packetHash
      && record.packetPath === input.repair.meta.resultPath
      && record.packetBytesHash === packetBytes.packetBytesHash
      && binding !== null
      && binding.loopId === round.loopId
      && binding.roundStorageId === round.roundStorageId
      && binding.roundNumber === round.roundNumber
      && binding.repairRoundId === round.repairRoundId;
  });
  if (matching.length > 1) {
    return {
      status: "failed",
      reason: "repair_dispatch_ambiguous",
      message: "multiple current operator handoff confirmations bind to the active repair packet"
    };
  }
  const confirmation = matching[0]?.record;
  return confirmation === undefined
    ? { status: "none" }
    : {
        status: "ok",
        dispatch: {
          kind: "operator_handoff",
          handoffId: confirmation.handoffId,
          confirmationId: confirmation.confirmationId
        },
        packetHash
      };
}

async function deriveFromCanonicalRecords(
  input: RepairControlOperationInput,
  restored: Restored,
  operationTime: string,
  source: CanonicalRecordSource
): Promise<RepairControlCanonicalDecision> {
  const current = restored.restored;
  const state = current.state;
  if (state.kind === "initialized") {
    return advanceDecision(
      restored,
      { type: "loop_started", gateId: state.gateId, gateDecisionId: state.gateDecisionId },
      operationTime,
      undefined,
      undefined,
      null
    );
  }
  if (state.kind === "needs_repair") {
    if (
      state.roundNumber > 1
      && current.definition.policy.approvalBoundary === "before_repair"
      && current.transitions.at(-1)?.event.type !== "approval_granted"
    ) {
      return advanceDecision(
        restored,
        { type: "approval_requested", boundary: "before_repair" },
        operationTime,
        undefined,
        undefined,
        "request_approval"
      );
    }
    const repairs = await source.repairs();
    if (repairs.status !== "ok") return failed(operationTime, repairs.reason, repairs.message, restored);
    const historicalGateIds = new Set(current.rounds.flatMap((round) =>
      round.roundStorageId === state.roundStorageId ? [] : [round.sourceGateId]
    ));
    if (repairs.records.some(
      (record) =>
        record.meta.gateId === undefined
        || (record.meta.gateId !== state.gateId && !historicalGateIds.has(record.meta.gateId))
    )) {
      return failed(
        operationTime,
        "repair_packet_binding_invalid",
        "canonical repair packets do not bind to the active or historical source Gate",
        restored
      );
    }
    const activeRepairs = repairs.records.filter((record) => record.meta.gateId === state.gateId);
    if (activeRepairs.length > 1) {
      return failed(
        operationTime,
        "repair_packet_binding_ambiguous",
        "multiple canonical repair packets bind to the active source Gate",
        restored
      );
    }
    const selected = activeRepairs[0];
    if (!selected) {
      return pendingDecision({
        restored,
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        reason: "repair_packet_missing",
        message: "canonical repair packet bound to the active source Gate is not ready",
        intentKind: "prepare_repair",
        requiredCanonicalIdentity: { kind: "repair_packet", gateId: state.gateId },
        operationTime
      });
    }
    return advanceDecision(
      restored,
      { type: "repair_prepared", repairPacketId: selected.packet.repairPacketId },
      operationTime
    );
  }
  if (state.kind === "delivery_ready") {
    const deliveries = await source.deliveries({
      partiallyPersistedRepairPacketId: state.repairPacketId
    });
    if (deliveries.status !== "ok") return failed(operationTime, deliveries.reason, deliveries.message, restored);
    const repairDeliveries = deliveries.records.filter((record) => record.attempt.packetType === "repair");
    const historicalRepairPacketIds = new Set(current.rounds.flatMap((round) =>
      round.roundStorageId === state.roundStorageId || round.repairPacketId === null
        ? []
        : [round.repairPacketId]
    ));
    if (repairDeliveries.some(
      (record) =>
        record.attempt.packetId !== state.repairPacketId
        && !historicalRepairPacketIds.has(record.attempt.packetId)
    )) {
      return failed(
        operationTime,
        "delivery_attempt_binding_invalid",
        "canonical delivery attempts do not bind to the active or historical repair packet",
        restored
      );
    }
    const activeDeliveries = repairDeliveries.filter(
      (record) => record.attempt.packetId === state.repairPacketId
    );
    if (
      activeDeliveries.length > 1
      && activeDeliveries.some((record) => record.outcome === "partially_persisted")
    ) {
      return failed(
        operationTime,
        "delivery_attempt_binding_ambiguous",
        "a partially persisted delivery cannot coexist with another active repair delivery",
        restored
      );
    }
    const activeRepairs = await source.repairs();
    if (activeRepairs.status !== "ok") {
      return failed(operationTime, activeRepairs.reason, activeRepairs.message, restored);
    }
    const currentRepairs = activeRepairs.records.filter(
      (record) => record.packet.repairPacketId === state.repairPacketId
    );
    if (currentRepairs.length !== 1) {
      return failed(
        operationTime,
        "repair_packet_binding_invalid",
        "the active repair packet is missing or ambiguous",
        restored
      );
    }
    const handoff = await currentRepairHandoff({
      operation: input,
      source,
      restored,
      repair: currentRepairs[0]!,
      repairPacketId: state.repairPacketId
    });
    if (handoff.status === "failed") {
      return failed(operationTime, handoff.reason, handoff.message, restored);
    }
    const supervisedDispatch = activeDeliveries.find(
      (record) => record.outcome === "sent" || record.outcome === "unknown" || record.outcome === "partially_persisted"
    );
    if (handoff.status === "ok" && supervisedDispatch !== undefined) {
      return failed(
        operationTime,
        "repair_dispatch_conflict",
        "operator handoff confirmation conflicts with a current Supervisor delivery",
        restored
      );
    }
    const selected = activeDeliveries.at(-1);
    if (!selected || (handoff.status === "ok" && selected.outcome === "failed")) {
      if (handoff.status === "ok") {
        const round = current.rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
        if (round?.repairRoundId === null || round?.repairRoundId === undefined || input.sessionId === undefined) {
          return failed(
            operationTime,
            "repair_dispatch_binding_invalid",
            "operator handoff confirmation is missing the active session or repair round binding",
            restored
          );
        }
        return advanceDecision(
          restored,
          {
            type: "dispatch_bound",
            dispatch: handoff.dispatch,
            repairPacketId: state.repairPacketId,
            repairRoundId: round.repairRoundId,
            sessionId: input.sessionId,
            packetHash: handoff.packetHash
          },
          operationTime,
          "operator_handoff_confirmed",
          "current operator handoff confirmation is ready to bind as repair dispatch",
          "wait_for_result",
          { kind: "repair_dispatch", repairPacketId: state.repairPacketId, dispatch: handoff.dispatch }
        );
      }
      return pendingDecision({
        restored,
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        reason: "delivery_attempt_missing",
        message: "canonical delivery attempt bound to the active repair packet is not ready",
        intentKind: "send_repair",
        requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: state.repairPacketId },
        operationTime
      });
    }
    return advanceDecision(
      restored,
      {
        type: "delivery_settled",
        deliveryId: selected.attempt.deliveryId,
        repairPacketId: state.repairPacketId,
        outcome: selected.outcome === "sent" ? "succeeded" : selected.outcome
      },
      operationTime,
      undefined,
      undefined,
      undefined,
      selected.outcome === "partially_persisted"
        ? {
            kind: "repair_delivery",
            repairPacketId: state.repairPacketId,
            deliveryId: selected.attempt.deliveryId
          }
        : null
    );
  }
  if (state.kind === "waiting_for_result") {
    const round = current.rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
    if (!round?.repairRoundId) {
      return failed(
        operationTime,
        "active_round_binding_invalid",
        "active durable round has no repair identity",
        restored
      );
    }
    const activeDispatch = state.dispatch
      ?? (state.deliveryId === null
        ? null
        : { kind: "supervisor_delivery" as const, deliveryId: state.deliveryId });
    if (activeDispatch === null) {
      return failed(
        operationTime,
        "repair_dispatch_binding_invalid",
        "waiting repair state has no dispatch binding",
        restored
      );
    }
    const results = await source.repairResults();
    if (results.status !== "ok") return failed(operationTime, results.reason, results.message, restored);
    const historicalRepairRoundIds = new Set(current.rounds.flatMap((entry) =>
      entry.roundStorageId === state.roundStorageId || entry.repairRoundId === null
        ? []
        : [entry.repairRoundId]
    ));
    const activeResults = results.records.filter((entry) =>
      (repairDispatchEqual(entry.record.meta.sourceDispatch, activeDispatch)
        && entry.repairRoundId === round.repairRoundId
        && entry.repair.packet.repairPacketId === state.repairPacketId)
    );
    if (results.records.some(
      (entry) => !activeResults.includes(entry) && !historicalRepairRoundIds.has(entry.repairRoundId)
    )) {
      return failed(
        operationTime,
        "repair_result_binding_invalid",
        "canonical repair results do not bind to the active or historical delivery and round",
        restored
      );
    }
    if (activeResults.length > 1) {
      return failed(
        operationTime,
        "repair_result_binding_ambiguous",
        "multiple canonical repair results bind to the active delivery and round",
        restored
      );
    }
    const selected = activeResults[0];
    if (!selected) {
      const staleOperatorDispatch = activeDispatch.kind === "operator_handoff"
        && (input.sessionId === undefined || round.dispatchSessionId !== input.sessionId);
      if (staleOperatorDispatch) {
        const repairs = await source.repairs();
        if (repairs.status !== "ok") return failed(operationTime, repairs.reason, repairs.message, restored);
        const currentRepairs = repairs.records.filter(
          (entry) => entry.packet.repairPacketId === state.repairPacketId
        );
        if (currentRepairs.length !== 1) {
          return failed(
            operationTime,
            "repair_packet_binding_invalid",
            "the active repair packet is missing or ambiguous",
            restored
          );
        }
        const handoff = await currentRepairHandoff({
          operation: input,
          source,
          restored,
          repair: currentRepairs[0]!,
          repairPacketId: state.repairPacketId
        });
        if (handoff.status === "failed") {
          return failed(operationTime, handoff.reason, handoff.message, restored);
        }
        if (handoff.status === "ok" && input.sessionId !== undefined) {
          return advanceDecision(
            restored,
            {
              type: "dispatch_bound",
              dispatch: handoff.dispatch,
              repairPacketId: state.repairPacketId,
              repairRoundId: round.repairRoundId,
              sessionId: input.sessionId,
              packetHash: handoff.packetHash
            },
            operationTime,
            "operator_handoff_confirmed",
            "current operator handoff confirmation is ready to replace the stale repair dispatch",
            "wait_for_result",
            { kind: "repair_dispatch", repairPacketId: state.repairPacketId, dispatch: handoff.dispatch }
          );
        }
        return pendingDecision({
          restored,
          readinessKind: "execute_ready",
          nextControlKind: "execute",
          reason: "repair_handoff_required",
          message: "the prior operator handoff is stale; an explicit handoff is required for the current session",
          intentKind: "send_repair",
          requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: state.repairPacketId },
          operationTime
        });
      }
      return pendingDecision({
        restored,
        readinessKind: "waiting_external",
        nextControlKind: "wait",
        reason: "repair_result_missing",
        message: "canonical repair result bound to the active delivery and round is not ready",
        intentKind: "wait_for_result",
        requiredCanonicalIdentity: {
          kind: "repair_result",
          deliveryId: activeDispatch.kind === "supervisor_delivery" ? activeDispatch.deliveryId : null,
          dispatch: activeDispatch,
          repairPacketId: state.repairPacketId,
          roundNumber: state.roundNumber
        },
        operationTime
      });
    }
    return advanceDecision(
      restored,
      { type: "repair_result_accepted", repairResultRecordId: selected.record.meta.resultRecordId },
      operationTime
    );
  }
  if (state.kind === "reconciliation_required") {
    const reconciliations = await source.reconciliations();
    if (reconciliations.status !== "ok") {
      return failed(operationTime, reconciliations.reason, reconciliations.message, restored);
    }
    const historicalResultIds = new Set(current.rounds.flatMap((round) =>
      round.roundStorageId === state.roundStorageId || round.repairResultRecordId === null
        ? []
        : [round.repairResultRecordId]
    ));
    if (reconciliations.records.some(
      (entry) =>
        entry.record.resultRecordId !== state.repairResultRecordId
        && !historicalResultIds.has(entry.record.resultRecordId)
    )) {
      return failed(
        operationTime,
        "reconciliation_binding_invalid",
        "canonical reconciliations do not bind to the current or historical repair result",
        restored
      );
    }
    const results = await source.repairResults();
    if (results.status !== "ok") {
      return failed(operationTime, results.reason, results.message, restored);
    }
    const historicalRepairRoundIds = new Set(current.rounds.flatMap((round) =>
      round.roundStorageId === state.roundStorageId || round.repairRoundId === null
        ? []
        : [round.repairRoundId]
    ));
    const selectedResults = results.records.filter(
      (entry) => entry.record.meta.resultRecordId === state.repairResultRecordId
    );
    if (results.records.some(
      (entry) => !selectedResults.includes(entry) && !historicalRepairRoundIds.has(entry.repairRoundId)
    )) {
      return failed(
        operationTime,
        "repair_result_binding_invalid",
        "canonical repair results do not bind to the current or historical repair-control round",
        restored
      );
    }
    if (selectedResults.length !== 1) {
      return failed(
        operationTime,
        "repair_result_binding_invalid",
        "the accepted repair result is not uniquely bound to the current repair-control round",
        restored
      );
    }
    const reconciliation = await source.reconciliationForResult(state.repairResultRecordId);
    if (reconciliation.status === "missing") {
      return pendingDecision({
        restored,
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        reason: "reconciliation_missing",
        message: "canonical reconciliation bound to the accepted result is not ready",
        intentKind: "reconcile_result",
        requiredCanonicalIdentity: {
          kind: "reconciliation",
          repairResultRecordId: state.repairResultRecordId
        },
        operationTime
      });
    }
    if (reconciliation.status !== "ok") {
      return failed(operationTime, reconciliation.reason, reconciliation.message, restored);
    }
    const round = current.rounds.find((entry) => entry.roundStorageId === state.roundStorageId);
    if (!round) {
      return failed(operationTime, "active_round_binding_invalid", "active durable round is missing", restored);
    }
    const sourceGate = await source.trustedGate(round.sourceGateId);
    if (sourceGate.status !== "ok") {
      return failed(operationTime, sourceGate.reason, sourceGate.message, restored);
    }
    const record = reconciliation.bound.record;
    const resulting = record.resultingGateId === null
      ? null
      : await source.trustedGate(record.resultingGateId);
    if (resulting !== null && resulting.status !== "ok") {
      return failed(operationTime, resulting.reason, resulting.message, restored);
    }
    const verification = await source.verification();
    if (verification.status !== "ok") {
      return failed(operationTime, verification.reason, verification.message, restored);
    }
    const selected = record.verificationRecordIds.map((recordId) =>
      verification.records.find((entry) => entry.meta.recordId === recordId)
    );
    if (selected.some((entry) => entry === undefined)) {
      return failed(
        operationTime,
        "reconciliation_accounting_invalid",
        "bound reconciliation verification record is missing",
        restored
      );
    }
    const nextDecision = resulting?.decision ?? null;
    return advanceDecision(restored, {
      type: "reconciliation_settled",
      reconciliationId: record.reconciliationId,
      workflowOutcome: record.status === "accepted_for_next_decision"
        ? "completion_candidate"
        : record.status,
      gateId: nextDecision?.gateId ?? null,
      gateDecisionId: nextDecision?.decisionId ?? null,
      gateEquivalenceFingerprint: nextDecision?.equivalenceFingerprint ?? null,
      substantiveProgressFingerprint: nextDecision?.substantiveProgressFingerprint ?? null,
      substantiveProgress: nextDecision === null
        ? false
        : hasSubstantiveGateProgress(sourceGate.decision.semanticSnapshot, nextDecision.semanticSnapshot),
      verificationDurationDeltaMs: selected.reduce(
        (total, entry) => total + entry!.packet.durationMs,
        0
      )
    }, operationTime);
  }
  return failed(
    operationTime,
    "canonical_record_missing",
    "canonical prerequisite is not ready",
    restored
  );
}

async function deriveCurrentDecision(
  input: RepairControlOperationInput,
  restored: Restored,
  operationTime: string,
  source: CanonicalRecordSource
): Promise<RepairControlCanonicalDecision> {
  const current = restored.restored;
  if (isTerminalRepairControlState(current.state)) {
    const terminalEvent = current.transitions.at(-1)?.event;
    const requiredCanonicalIdentity =
      terminalEvent?.type === "delivery_settled"
      && terminalEvent.outcome === "partially_persisted"
        ? {
            kind: "repair_delivery" as const,
            repairPacketId: terminalEvent.repairPacketId,
            deliveryId: terminalEvent.deliveryId
          }
        : null;
    return {
      status: "ok",
      readinessKind: "terminal",
      nextControlKind: "none",
      reason: "repair_control_terminal",
      message: "repair control loop is terminal",
      restored,
      currentStateKind: current.state.kind,
      intentKind: null,
      requiredCanonicalIdentity,
      event: null,
      operationTime
    };
  }
  if (
    deriveElapsedMs(current.definition.createdAt, operationTime)
      >= current.definition.policy.maximumElapsedMs
  ) {
    return advanceDecision(
      restored,
      { type: "elapsed_limit_reached" },
      operationTime,
      "elapsed_limit_reached",
      "elapsed boundary requires one generation-bound transition",
      null
    );
  }
  if (current.state.kind === "approval_required") {
    return {
      status: "ok",
      readinessKind: "approval_required",
      nextControlKind: "approve",
      reason: "approval_required",
      message: "explicit approval is required",
      restored,
      currentStateKind: current.state.kind,
      intentKind: "request_approval",
      requiredCanonicalIdentity: null,
      event: null,
      operationTime
    };
  }
  return deriveFromCanonicalRecords(input, restored, operationTime, source);
}

export async function deriveRepairControlDecisionFromSnapshot(input: {
  runRoot: string;
  runId: string;
  sessionId?: string;
  repairControl: Restored["restored"];
  records: RepairControlReadinessRecordSnapshot;
  operationTime: string;
}): Promise<RepairControlCanonicalDecision> {
  const restored = { status: "ok" as const, restored: input.repairControl } as Restored;
  return deriveCurrentDecision(
    { runRoot: input.runRoot, runId: input.runId, sessionId: input.sessionId },
    restored,
    input.operationTime,
    snapshotSource(input.records)
  );
}

export async function deriveRepairControlDecisionAt(
  input: RepairControlOperationInput,
  operationTime: string,
  options: { onBoundary?: (boundary: DecisionBoundary) => Promise<void> | void } = {}
): Promise<RepairControlCanonicalDecision> {
  const restored = await restoreStable(input, operationTime);
  if ("readinessKind" in restored) return restored;
  const decision = await deriveCurrentDecision(
    input,
    restored,
    operationTime,
    filesystemSource(input)
  );
  return confirmSnapshot(input, decision, options.onBoundary);
}
