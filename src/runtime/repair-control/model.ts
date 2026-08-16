import {
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireInt,
  requireObj,
  requireStr
} from "../../contracts/v2/common.js";
import {
  validateRepairDispatchBinding,
  type RepairDispatchBinding
} from "../agent-reconciliation/dispatch.js";

/**
 * Which repair-control loop an operation addresses.
 *
 * It sits with the model rather than with the advancement step that first needed it. While advancement
 * owned it, deriving readiness meant importing advancement to name the loop being read, and advancement
 * imports readiness to decide whether to advance — a cycle over three fields that identify a run.
 */
export type RepairControlOperationInput = {
  runRoot: string;
  runId: string;
  sessionId?: string;
};

export const REPAIR_CONTROL_STATE_KINDS = [
  "initialized",
  "delivery_ready",
  "waiting_for_result",
  "reconciliation_required",
  "needs_repair",
  "completion_candidate",
  "approval_required",
  "stopped"
] as const;
export type RepairControlStateKind = (typeof REPAIR_CONTROL_STATE_KINDS)[number];

export const REPAIR_ACTION_OUTCOMES = [
  "not_started",
  "succeeded",
  "failed",
  "unknown",
  "partially_persisted"
] as const;
export type RepairActionOutcome = (typeof REPAIR_ACTION_OUTCOMES)[number];

export const REPAIR_WORKFLOW_OUTCOMES = [
  "initialized",
  "delivery_ready",
  "waiting_for_result",
  "reconciliation_required",
  "needs_repair",
  "completion_candidate",
  "blocked",
  "failed",
  "approval_required",
  "stopped"
] as const;
export type RepairWorkflowOutcome = (typeof REPAIR_WORKFLOW_OUTCOMES)[number];

export const DURABLE_VALIDATION_OUTCOMES = ["valid", "invalid", "ambiguous"] as const;
export type DurableValidationOutcome = (typeof DURABLE_VALIDATION_OUTCOMES)[number];

export type RepairControlOutcomes = {
  action: RepairActionOutcome;
  workflow: RepairWorkflowOutcome;
  durableValidation: DurableValidationOutcome;
};

type StateBase = {
  kind: RepairControlStateKind;
  loopId: string;
  roundStorageId: string;
  roundNumber: number;
};

export type RepairControlState =
  | (StateBase & { kind: "initialized"; gateId: string; gateDecisionId: string })
  | (StateBase & { kind: "delivery_ready"; repairPacketId: string })
  | (StateBase & {
      kind: "waiting_for_result";
      repairPacketId: string;
      deliveryId: string | null;
      dispatch?: RepairDispatchBinding;
    })
  | (StateBase & { kind: "reconciliation_required"; repairResultRecordId: string })
  | (StateBase & {
      kind: "needs_repair";
      gateId: string;
      gateDecisionId: string;
      repairPacketId: null;
    })
  | (StateBase & { kind: "completion_candidate"; gateId: string; gateDecisionId: string })
  | (StateBase & {
      kind: "approval_required";
      reason: "before_repair";
      gateId: string;
      gateDecisionId: string;
      repairPacketId: null;
    })
  | (StateBase & {
      kind: "approval_required";
      reason: "before_delivery";
      gateId: null;
      gateDecisionId: null;
      repairPacketId: string;
    })
  | (StateBase & { kind: "stopped"; reason: RepairControlStopReason });

export const REPAIR_CONTROL_EVENT_TYPES = [
  "loop_started",
  "repair_prepared",
  "delivery_settled",
  "dispatch_bound",
  "repair_result_accepted",
  "reconciliation_settled",
  "approval_requested",
  "approval_granted",
  "stop_requested",
  "elapsed_limit_reached",
  "ownership_unconfirmed",
  "durable_state_invalid"
] as const;

export type RepairControlEvent =
  | { type: "loop_started"; gateId: string; gateDecisionId: string }
  | { type: "repair_prepared"; repairPacketId: string }
  | {
      type: "delivery_settled";
      deliveryId: string;
      repairPacketId: string;
      outcome: Exclude<RepairActionOutcome, "not_started">;
    }
  | {
      type: "dispatch_bound";
      dispatch: Extract<RepairDispatchBinding, { kind: "operator_handoff" }>;
      repairPacketId: string;
      repairRoundId: string;
      sessionId: string;
      packetHash: string;
    }
  | { type: "repair_result_accepted"; repairResultRecordId: string }
  | {
      type: "reconciliation_settled";
      reconciliationId: string;
      workflowOutcome: Extract<
        RepairWorkflowOutcome,
        "needs_repair" | "completion_candidate" | "blocked" | "failed"
      >;
      gateId: string | null;
      gateDecisionId: string | null;
      gateEquivalenceFingerprint: string | null;
      substantiveProgressFingerprint: string | null;
      substantiveProgress: boolean;
      verificationDurationDeltaMs: number;
    }
  | { type: "approval_requested"; boundary: "before_repair" | "before_delivery" }
  | { type: "approval_granted" }
  | { type: "stop_requested" }
  | { type: "elapsed_limit_reached" }
  | { type: "ownership_unconfirmed" }
  | { type: "durable_state_invalid" };

export const REPAIR_CONTROL_STOP_REASONS = [
  "maximum_rounds_reached",
  "maximum_elapsed_time_reached",
  "maximum_verification_time_reached",
  "repeated_gate_decision",
  "no_progress",
  "ambiguous_delivery",
  "ownership_unconfirmed",
  "durable_state_invalid",
  "blocked",
  "failed",
  "operator_stopped"
] as const;
export type RepairControlStopReason = (typeof REPAIR_CONTROL_STOP_REASONS)[number];

export type RepairControlCounters = {
  roundsStarted: number;
  verificationDurationMs: number;
  repeatedGateDecisionCount: number;
  consecutiveNoProgressRounds: number;
  latestGateEquivalenceFingerprint: string | null;
  latestSubstantiveProgressFingerprint: string | null;
};

export const EMPTY_REPAIR_CONTROL_COUNTERS: RepairControlCounters = {
  roundsStarted: 0,
  verificationDurationMs: 0,
  repeatedGateDecisionCount: 0,
  consecutiveNoProgressRounds: 0,
  latestGateEquivalenceFingerprint: null,
  latestSubstantiveProgressFingerprint: null
};

export type RepairControlActionIntent =
  | {
      type: "prepare_repair";
      loopId: string;
      roundStorageId: string;
      sourceGateId: string;
      sourceGateDecisionId: string;
      proofEvidence: false;
    }
  | {
      type: "send_repair";
      loopId: string;
      roundStorageId: string;
      repairPacketId: string;
      proofEvidence: false;
    }
  | {
      type: "wait_for_result";
      loopId: string;
      roundStorageId: string;
      deliveryId: string | null;
      dispatch?: RepairDispatchBinding;
      proofEvidence: false;
    }
  | {
      type: "reconcile_result";
      loopId: string;
      roundStorageId: string;
      repairResultRecordId: string;
      proofEvidence: false;
    }
  | {
      type: "request_approval";
      loopId: string;
      roundStorageId: string;
      boundary: "before_repair" | "before_delivery";
      proofEvidence: false;
    }
  | {
      type: "stop";
      loopId: string;
      roundStorageId: string;
      reason: RepairControlStopReason;
      proofEvidence: false;
    };

const STATE_BASE_KEYS = ["kind", "loopId", "roundStorageId", "roundNumber"] as const;
const STATE_EXTRA_KEYS: Record<RepairControlStateKind, string[]> = {
  initialized: ["gateId", "gateDecisionId"],
  delivery_ready: ["repairPacketId"],
  waiting_for_result: ["repairPacketId", "deliveryId", "dispatch"],
  reconciliation_required: ["repairResultRecordId"],
  needs_repair: ["gateId", "gateDecisionId", "repairPacketId"],
  completion_candidate: ["gateId", "gateDecisionId"],
  approval_required: ["reason", "gateId", "gateDecisionId", "repairPacketId"],
  stopped: ["reason"]
};

function positiveInt(value: unknown, label: string): number {
  const parsed = requireInt(value, label);
  if (parsed <= 0) throw new Error(`${label} must be positive`);
  return parsed;
}

function nonNegativeInt(value: unknown, label: string): number {
  const parsed = requireInt(value, label);
  if (parsed < 0) throw new Error(`${label} must be non-negative`);
  return parsed;
}

function nullableCompactId(value: unknown, label: string): string | null {
  return value === null ? null : requireCompactId(value, label);
}

export function validateRepairControlState(value: unknown): RepairControlState {
  const obj = requireObj(value, "RepairControlState");
  const kind = requireEnum(obj.kind, REPAIR_CONTROL_STATE_KINDS, "RepairControlState.kind");
  rejectUnknown(
    obj,
    new Set([...STATE_BASE_KEYS, ...STATE_EXTRA_KEYS[kind]]),
    "RepairControlState"
  );
  const base = {
    kind,
    loopId: requireCompactId(obj.loopId, "RepairControlState.loopId"),
    roundStorageId: requireCompactId(obj.roundStorageId, "RepairControlState.roundStorageId"),
    roundNumber: positiveInt(obj.roundNumber, "RepairControlState.roundNumber")
  };
  switch (kind) {
    case "initialized":
    case "completion_candidate":
      return {
        ...base,
        kind,
        gateId: requireCompactId(obj.gateId, "RepairControlState.gateId"),
        gateDecisionId: requireCompactId(
          obj.gateDecisionId,
          "RepairControlState.gateDecisionId"
        )
      };
    case "needs_repair":
      return {
        ...base,
        kind,
        gateId: requireCompactId(obj.gateId, "RepairControlState.gateId"),
        gateDecisionId: requireCompactId(
          obj.gateDecisionId,
          "RepairControlState.gateDecisionId"
        ),
        repairPacketId: obj.repairPacketId === null
          ? null
          : (() => {
              throw new Error("needs_repair state must not contain a prepared packet");
            })()
      };
    case "delivery_ready":
      return {
        ...base,
        kind,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlState.repairPacketId"
        )
      };
    case "waiting_for_result":
      {
        const deliveryId = obj.deliveryId === null
          ? null
          : requireCompactId(obj.deliveryId, "RepairControlState.deliveryId");
        const dispatch = obj.dispatch === undefined
          ? deliveryId === null
            ? (() => { throw new Error("waiting_for_result requires a dispatch binding"); })()
            : { kind: "supervisor_delivery" as const, deliveryId }
          : validateRepairDispatchBinding(obj.dispatch);
        if (
          (dispatch.kind === "supervisor_delivery" && dispatch.deliveryId !== deliveryId)
          || (dispatch.kind === "operator_handoff" && deliveryId !== null)
        ) {
          throw new Error("waiting_for_result dispatch and delivery identities conflict");
        }
      return {
        ...base,
        kind,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlState.repairPacketId"
        ),
        deliveryId,
        dispatch
      };
      }
    case "reconciliation_required":
      return {
        ...base,
        kind,
        repairResultRecordId: requireCompactId(
          obj.repairResultRecordId,
          "RepairControlState.repairResultRecordId"
        )
      };
    case "approval_required":
      if (obj.reason === "before_repair") {
        if (obj.repairPacketId !== null) {
          throw new Error("before_repair approval must not contain a repair packet id");
        }
        return {
          ...base,
          kind,
          reason: "before_repair",
          gateId: requireCompactId(obj.gateId, "RepairControlState.gateId"),
          gateDecisionId: requireCompactId(
            obj.gateDecisionId,
            "RepairControlState.gateDecisionId"
          ),
          repairPacketId: null
        };
      }
      if (obj.reason === "before_delivery") {
        if (obj.gateId !== null || obj.gateDecisionId !== null) {
          throw new Error("before_delivery approval must not contain Gate identities");
        }
        return {
          ...base,
          kind,
          reason: "before_delivery",
          gateId: null,
          gateDecisionId: null,
          repairPacketId: requireCompactId(
            obj.repairPacketId,
            "RepairControlState.repairPacketId"
          )
        };
      }
      throw new Error("RepairControlState.reason is invalid");
    case "stopped":
      return {
        ...base,
        kind,
        reason: requireEnum(
          obj.reason,
          REPAIR_CONTROL_STOP_REASONS,
          "RepairControlState.reason"
        )
      };
  }
}

const EVENT_KEYS: Record<RepairControlEvent["type"], string[]> = {
  loop_started: ["type", "gateId", "gateDecisionId"],
  repair_prepared: ["type", "repairPacketId"],
  delivery_settled: ["type", "deliveryId", "repairPacketId", "outcome"],
  dispatch_bound: ["type", "dispatch", "repairPacketId", "repairRoundId", "sessionId", "packetHash"],
  repair_result_accepted: ["type", "repairResultRecordId"],
  reconciliation_settled: [
    "type",
    "reconciliationId",
    "workflowOutcome",
    "gateId",
    "gateDecisionId",
    "gateEquivalenceFingerprint",
    "substantiveProgressFingerprint",
    "substantiveProgress",
    "verificationDurationDeltaMs"
  ],
  approval_requested: ["type", "boundary"],
  approval_granted: ["type"],
  stop_requested: ["type"],
  elapsed_limit_reached: ["type"],
  ownership_unconfirmed: ["type"],
  durable_state_invalid: ["type"]
};

export function validateRepairControlEvent(value: unknown): RepairControlEvent {
  const obj = requireObj(value, "RepairControlEvent");
  const type = requireEnum(obj.type, REPAIR_CONTROL_EVENT_TYPES, "RepairControlEvent.type");
  rejectUnknown(obj, new Set(EVENT_KEYS[type]), "RepairControlEvent");
  switch (type) {
    case "loop_started":
      return {
        type,
        gateId: requireCompactId(obj.gateId, "RepairControlEvent.gateId"),
        gateDecisionId: requireCompactId(
          obj.gateDecisionId,
          "RepairControlEvent.gateDecisionId"
        )
      };
    case "repair_prepared":
      return {
        type,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlEvent.repairPacketId"
        )
      };
    case "delivery_settled":
      return {
        type,
        deliveryId: requireCompactId(obj.deliveryId, "RepairControlEvent.deliveryId"),
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlEvent.repairPacketId"
        ),
        outcome: requireEnum(
          obj.outcome,
          REPAIR_ACTION_OUTCOMES.filter(
            (entry): entry is Exclude<RepairActionOutcome, "not_started"> =>
              entry !== "not_started"
          ),
          "RepairControlEvent.outcome"
        )
      };
    case "dispatch_bound": {
      const dispatch = validateRepairDispatchBinding(obj.dispatch);
      if (dispatch.kind !== "operator_handoff") {
        throw new Error("RepairControlEvent.dispatch_bound requires an operator handoff");
      }
      return {
        type,
        dispatch,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlEvent.repairPacketId"
        ),
        repairRoundId: requireCompactId(
          obj.repairRoundId,
          "RepairControlEvent.repairRoundId"
        ),
        sessionId: requireCompactId(obj.sessionId, "RepairControlEvent.sessionId"),
        packetHash: requireHash(obj.packetHash, "RepairControlEvent.packetHash")
      };
    }
    case "repair_result_accepted":
      return {
        type,
        repairResultRecordId: requireCompactId(
          obj.repairResultRecordId,
          "RepairControlEvent.repairResultRecordId"
        )
      };
    case "reconciliation_settled": {
      const gateId = nullableCompactId(obj.gateId, "RepairControlEvent.gateId");
      const gateDecisionId = nullableCompactId(
        obj.gateDecisionId,
        "RepairControlEvent.gateDecisionId"
      );
      if ((gateId === null) !== (gateDecisionId === null)) {
        throw new Error("reconciliation Gate id and decision id must be both present or both null");
      }
      const workflowOutcome = requireEnum(
        obj.workflowOutcome,
        ["needs_repair", "completion_candidate", "blocked", "failed"] as const,
        "RepairControlEvent.workflowOutcome"
      );
      const gateEquivalenceFingerprint = nullableCompactId(
        obj.gateEquivalenceFingerprint,
        "RepairControlEvent.gateEquivalenceFingerprint"
      );
      const substantiveProgressFingerprint = nullableCompactId(
        obj.substantiveProgressFingerprint,
        "RepairControlEvent.substantiveProgressFingerprint"
      );
      const substantiveProgress = requireBoolean(
        obj.substantiveProgress,
        "RepairControlEvent.substantiveProgress"
      );
      const requiresGate =
        workflowOutcome === "needs_repair" || workflowOutcome === "completion_candidate";
      if (
        requiresGate !== (gateId !== null) ||
        requiresGate !== (gateEquivalenceFingerprint !== null) ||
        requiresGate !== (substantiveProgressFingerprint !== null)
      ) {
        throw new Error("reconciliation semantic identities must match its workflow outcome");
      }
      if (!requiresGate && substantiveProgress) {
        throw new Error("blocked or failed reconciliation cannot claim substantive progress");
      }
      return {
        type,
        reconciliationId: requireCompactId(
          obj.reconciliationId,
          "RepairControlEvent.reconciliationId"
        ),
        workflowOutcome,
        gateId,
        gateDecisionId,
        gateEquivalenceFingerprint,
        substantiveProgressFingerprint,
        substantiveProgress,
        verificationDurationDeltaMs: nonNegativeInt(
          obj.verificationDurationDeltaMs,
          "RepairControlEvent.verificationDurationDeltaMs"
        )
      };
    }
    case "approval_requested":
      return {
        type,
        boundary: requireEnum(
          obj.boundary,
          ["before_repair", "before_delivery"] as const,
          "RepairControlEvent.boundary"
        )
      };
    case "approval_granted":
    case "stop_requested":
    case "ownership_unconfirmed":
    case "durable_state_invalid":
      return { type };
    case "elapsed_limit_reached":
      return { type };
  }
}

const COUNTER_KEYS = new Set([
  "roundsStarted",
  "verificationDurationMs",
  "repeatedGateDecisionCount",
  "consecutiveNoProgressRounds",
  "latestGateEquivalenceFingerprint",
  "latestSubstantiveProgressFingerprint"
]);

export function validateRepairControlCounters(value: unknown): RepairControlCounters {
  const obj = requireObj(value, "RepairControlCounters");
  rejectUnknown(obj, COUNTER_KEYS, "RepairControlCounters");
  return {
    roundsStarted: nonNegativeInt(obj.roundsStarted, "RepairControlCounters.roundsStarted"),
    verificationDurationMs: nonNegativeInt(
      obj.verificationDurationMs,
      "RepairControlCounters.verificationDurationMs"
    ),
    repeatedGateDecisionCount: nonNegativeInt(
      obj.repeatedGateDecisionCount,
      "RepairControlCounters.repeatedGateDecisionCount"
    ),
    consecutiveNoProgressRounds: nonNegativeInt(
      obj.consecutiveNoProgressRounds,
      "RepairControlCounters.consecutiveNoProgressRounds"
    ),
    latestGateEquivalenceFingerprint: nullableCompactId(
      obj.latestGateEquivalenceFingerprint,
      "RepairControlCounters.latestGateEquivalenceFingerprint"
    ),
    latestSubstantiveProgressFingerprint: nullableCompactId(
      obj.latestSubstantiveProgressFingerprint,
      "RepairControlCounters.latestSubstantiveProgressFingerprint"
    )
  };
}

const OUTCOME_KEYS = new Set(["action", "workflow", "durableValidation"]);

export function validateRepairControlOutcomes(value: unknown): RepairControlOutcomes {
  const obj = requireObj(value, "RepairControlOutcomes");
  rejectUnknown(obj, OUTCOME_KEYS, "RepairControlOutcomes");
  const outcomes: RepairControlOutcomes = {
    action: requireEnum(obj.action, REPAIR_ACTION_OUTCOMES, "RepairControlOutcomes.action"),
    workflow: requireEnum(
      obj.workflow,
      REPAIR_WORKFLOW_OUTCOMES,
      "RepairControlOutcomes.workflow"
    ),
    durableValidation: requireEnum(
      obj.durableValidation,
      DURABLE_VALIDATION_OUTCOMES,
      "RepairControlOutcomes.durableValidation"
    )
  };
  if (outcomes.action === "unknown" && outcomes.durableValidation !== "ambiguous") {
    throw new Error("unknown action outcome requires ambiguous durable validation");
  }
  if (outcomes.action === "partially_persisted" && outcomes.durableValidation !== "invalid") {
    throw new Error("partially persisted action requires invalid durable validation");
  }
  if (
    (outcomes.action === "failed" ||
      outcomes.action === "unknown" ||
      outcomes.action === "partially_persisted") &&
    outcomes.workflow !== "stopped"
  ) {
    throw new Error("failed, unknown, or partially persisted actions require stopped workflow");
  }
  if (outcomes.action === "failed" && outcomes.durableValidation !== "valid") {
    throw new Error("failed action requires valid durable validation");
  }
  if (outcomes.durableValidation === "invalid" && outcomes.action !== "partially_persisted") {
    throw new Error("invalid durable validation requires partially persisted action outcome");
  }
  if (outcomes.durableValidation === "ambiguous" && outcomes.action !== "unknown") {
    throw new Error("ambiguous durable validation requires unknown action outcome");
  }
  if (
    outcomes.workflow === "completion_candidate" &&
    (outcomes.action !== "succeeded" || outcomes.durableValidation !== "valid")
  ) {
    throw new Error("completion candidate requires succeeded action and valid durable state");
  }
  return outcomes;
}

export function validateRepairControlActionIntent(value: unknown): RepairControlActionIntent {
  const obj = requireObj(value, "RepairControlActionIntent");
  const type = requireEnum(
    obj.type,
    ["prepare_repair", "send_repair", "wait_for_result", "reconcile_result", "request_approval", "stop"] as const,
    "RepairControlActionIntent.type"
  );
  const extra: Record<typeof type, string[]> = {
    prepare_repair: ["sourceGateId", "sourceGateDecisionId"],
    send_repair: ["repairPacketId"],
    wait_for_result: ["deliveryId", "dispatch"],
    reconcile_result: ["repairResultRecordId"],
    request_approval: ["boundary"],
    stop: ["reason"]
  };
  rejectUnknown(
    obj,
    new Set(["type", "loopId", "roundStorageId", "proofEvidence", ...extra[type]]),
    "RepairControlActionIntent"
  );
  const base = {
    type,
    loopId: requireCompactId(obj.loopId, "RepairControlActionIntent.loopId"),
    roundStorageId: requireCompactId(
      obj.roundStorageId,
      "RepairControlActionIntent.roundStorageId"
    ),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairControlActionIntent.proofEvidence")
  };
  switch (type) {
    case "prepare_repair":
      return {
        ...base,
        type,
        sourceGateId: requireCompactId(
          obj.sourceGateId,
          "RepairControlActionIntent.sourceGateId"
        ),
        sourceGateDecisionId: requireCompactId(
          obj.sourceGateDecisionId,
          "RepairControlActionIntent.sourceGateDecisionId"
        )
      };
    case "send_repair":
      return {
        ...base,
        type,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlActionIntent.repairPacketId"
        )
      };
    case "wait_for_result":
      {
        const deliveryId = obj.deliveryId === null
          ? null
          : requireCompactId(obj.deliveryId, "RepairControlActionIntent.deliveryId");
        const dispatch = obj.dispatch === undefined
          ? deliveryId === null
            ? (() => { throw new Error("wait_for_result requires a dispatch binding"); })()
            : { kind: "supervisor_delivery" as const, deliveryId }
          : validateRepairDispatchBinding(obj.dispatch);
        if (
          (dispatch.kind === "supervisor_delivery" && dispatch.deliveryId !== deliveryId)
          || (dispatch.kind === "operator_handoff" && deliveryId !== null)
        ) {
          throw new Error("wait_for_result dispatch and delivery identities conflict");
        }
      return {
        ...base,
        type,
        deliveryId,
        dispatch
      };
      }
    case "reconcile_result":
      return {
        ...base,
        type,
        repairResultRecordId: requireCompactId(
          obj.repairResultRecordId,
          "RepairControlActionIntent.repairResultRecordId"
        )
      };
    case "request_approval":
      return {
        ...base,
        type,
        boundary: requireEnum(
          obj.boundary,
          ["before_repair", "before_delivery"] as const,
          "RepairControlActionIntent.boundary"
        )
      };
    case "stop":
      return {
        ...base,
        type,
        reason: requireEnum(
          obj.reason,
          REPAIR_CONTROL_STOP_REASONS,
          "RepairControlActionIntent.reason"
        )
      };
  }
}
