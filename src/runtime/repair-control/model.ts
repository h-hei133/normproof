import {
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireInt,
  requireObj,
  requireStr
} from "../../contracts/v2/common.js";

export const REPAIR_CONTROL_STATE_KINDS = [
  "initialized",
  "waiting_for_result",
  "result_available",
  "reconciliation_required",
  "needs_repair",
  "completion_candidate",
  "approval_required",
  "blocked",
  "failed",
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
  "waiting_for_result",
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

type StateBase = {
  kind: RepairControlStateKind;
  loopId: string;
  roundStorageId: string;
  roundNumber: number;
};

export type RepairControlState =
  | (StateBase & { kind: "initialized"; gateId: string; gateDecisionId: string })
  | (StateBase & {
      kind: "waiting_for_result";
      repairPacketId: string;
      deliveryId: string;
    })
  | (StateBase & { kind: "result_available"; repairResultRecordId: string })
  | (StateBase & { kind: "reconciliation_required"; repairResultRecordId: string })
  | (StateBase & {
      kind: "needs_repair";
      gateId: string;
      gateDecisionId: string;
      repairPacketId: string | null;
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
  | (StateBase & { kind: "blocked"; reason: string })
  | (StateBase & { kind: "failed"; reason: string })
  | (StateBase & { kind: "stopped"; reason: RepairControlStopReason });

export const REPAIR_CONTROL_EVENT_TYPES = [
  "loop_started",
  "repair_prepared",
  "delivery_settled",
  "repair_result_accepted",
  "reconciliation_settled",
  "approval_requested",
  "approval_granted",
  "stop_requested",
  "elapsed_bound_reached",
  "verification_time_bound_reached",
  "storage_bound_reached",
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
      noProgressFingerprint: string | null;
      verificationDurationMs: number;
      storageBytes: number;
    }
  | { type: "approval_requested"; boundary: "before_repair" | "before_delivery" }
  | { type: "approval_granted" }
  | { type: "stop_requested" }
  | { type: "elapsed_bound_reached"; elapsedMs: number }
  | { type: "verification_time_bound_reached"; verificationDurationMs: number }
  | { type: "storage_bound_reached"; storageBytes: number }
  | { type: "ownership_unconfirmed" }
  | { type: "durable_state_invalid" };

export const REPAIR_CONTROL_STOP_REASONS = [
  "maximum_rounds_reached",
  "maximum_elapsed_time_reached",
  "maximum_verification_time_reached",
  "repeated_gate_decision",
  "no_progress",
  "storage_budget_reached",
  "approval_required",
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
  elapsedMs: number;
  verificationDurationMs: number;
  repeatedGateDecisionCount: number;
  consecutiveNoProgressRounds: number;
  storageBytes: number;
  latestGateDecisionId: string | null;
  latestNoProgressFingerprint: string | null;
};

export const EMPTY_REPAIR_CONTROL_COUNTERS: RepairControlCounters = {
  roundsStarted: 0,
  elapsedMs: 0,
  verificationDurationMs: 0,
  repeatedGateDecisionCount: 0,
  consecutiveNoProgressRounds: 0,
  storageBytes: 0,
  latestGateDecisionId: null,
  latestNoProgressFingerprint: null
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
      deliveryId: string;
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
  waiting_for_result: ["repairPacketId", "deliveryId"],
  result_available: ["repairResultRecordId"],
  reconciliation_required: ["repairResultRecordId"],
  needs_repair: ["gateId", "gateDecisionId", "repairPacketId"],
  completion_candidate: ["gateId", "gateDecisionId"],
  approval_required: ["reason", "gateId", "gateDecisionId", "repairPacketId"],
  blocked: ["reason"],
  failed: ["reason"],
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
        repairPacketId: nullableCompactId(
          obj.repairPacketId,
          "RepairControlState.repairPacketId"
        )
      };
    case "waiting_for_result":
      return {
        ...base,
        kind,
        repairPacketId: requireCompactId(
          obj.repairPacketId,
          "RepairControlState.repairPacketId"
        ),
        deliveryId: requireCompactId(obj.deliveryId, "RepairControlState.deliveryId")
      };
    case "result_available":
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
    case "blocked":
    case "failed":
      return { ...base, kind, reason: requireStr(obj.reason, "RepairControlState.reason") };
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
  repair_result_accepted: ["type", "repairResultRecordId"],
  reconciliation_settled: [
    "type",
    "reconciliationId",
    "workflowOutcome",
    "gateId",
    "gateDecisionId",
    "noProgressFingerprint",
    "verificationDurationMs",
    "storageBytes"
  ],
  approval_requested: ["type", "boundary"],
  approval_granted: ["type"],
  stop_requested: ["type"],
  elapsed_bound_reached: ["type", "elapsedMs"],
  verification_time_bound_reached: ["type", "verificationDurationMs"],
  storage_bound_reached: ["type", "storageBytes"],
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
      return {
        type,
        reconciliationId: requireCompactId(
          obj.reconciliationId,
          "RepairControlEvent.reconciliationId"
        ),
        workflowOutcome: requireEnum(
          obj.workflowOutcome,
          ["needs_repair", "completion_candidate", "blocked", "failed"] as const,
          "RepairControlEvent.workflowOutcome"
        ),
        gateId,
        gateDecisionId,
        noProgressFingerprint:
          obj.noProgressFingerprint === null
            ? null
            : requireCompactId(
                obj.noProgressFingerprint,
                "RepairControlEvent.noProgressFingerprint"
              ),
        verificationDurationMs: nonNegativeInt(
          obj.verificationDurationMs,
          "RepairControlEvent.verificationDurationMs"
        ),
        storageBytes: nonNegativeInt(obj.storageBytes, "RepairControlEvent.storageBytes")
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
    case "elapsed_bound_reached":
      return { type, elapsedMs: nonNegativeInt(obj.elapsedMs, "RepairControlEvent.elapsedMs") };
    case "verification_time_bound_reached":
      return {
        type,
        verificationDurationMs: nonNegativeInt(
          obj.verificationDurationMs,
          "RepairControlEvent.verificationDurationMs"
        )
      };
    case "storage_bound_reached":
      return {
        type,
        storageBytes: nonNegativeInt(obj.storageBytes, "RepairControlEvent.storageBytes")
      };
  }
}

const COUNTER_KEYS = new Set([
  "roundsStarted",
  "elapsedMs",
  "verificationDurationMs",
  "repeatedGateDecisionCount",
  "consecutiveNoProgressRounds",
  "storageBytes",
  "latestGateDecisionId",
  "latestNoProgressFingerprint"
]);

export function validateRepairControlCounters(value: unknown): RepairControlCounters {
  const obj = requireObj(value, "RepairControlCounters");
  rejectUnknown(obj, COUNTER_KEYS, "RepairControlCounters");
  return {
    roundsStarted: nonNegativeInt(obj.roundsStarted, "RepairControlCounters.roundsStarted"),
    elapsedMs: nonNegativeInt(obj.elapsedMs, "RepairControlCounters.elapsedMs"),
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
    storageBytes: nonNegativeInt(obj.storageBytes, "RepairControlCounters.storageBytes"),
    latestGateDecisionId: nullableCompactId(
      obj.latestGateDecisionId,
      "RepairControlCounters.latestGateDecisionId"
    ),
    latestNoProgressFingerprint: nullableCompactId(
      obj.latestNoProgressFingerprint,
      "RepairControlCounters.latestNoProgressFingerprint"
    )
  };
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
    wait_for_result: ["deliveryId"],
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
      return {
        ...base,
        type,
        deliveryId: requireCompactId(obj.deliveryId, "RepairControlActionIntent.deliveryId")
      };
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
