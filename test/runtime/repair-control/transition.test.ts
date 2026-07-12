import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  REPAIR_CONTROL_NON_TERMINAL_STATE_KINDS,
  transitionRepairControl,
  type RepairControlCounters,
  type RepairControlEvent,
  type RepairControlPolicy,
  type RepairControlState
} from "../../../src/runtime/repair-control/index.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 2,
  maximumElapsedMs: 100,
  maximumVerificationDurationMs: 100,
  maximumRepeatedGateDecisions: 2,
  maximumConsecutiveNoProgressRounds: 2,
  maximumStorageBytes: 1000,
  approvalBoundary: "never"
};
const loopId = `repair_loop_${"a".repeat(64)}`;
const gateDecisionId = `gate_decision_${"b".repeat(64)}`;
const fingerprint = `no_progress_${"c".repeat(64)}`;
const initial: RepairControlState = {
  kind: "initialized",
  loopId,
  roundStorageId: `repair_round_record_${"d".repeat(64)}`,
  roundNumber: 1,
  gateId: "gate_start",
  gateDecisionId
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function transition(state: RepairControlState, event: Parameters<typeof transitionRepairControl>[0]["event"], counters: RepairControlCounters = EMPTY_REPAIR_CONTROL_COUNTERS, selectedPolicy = policy) {
  return transitionRepairControl({ state, event, policy: selectedPolicy, counters });
}

describe("pure repair control transitions", () => {
  it("emits deterministic intents without executing them", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-transition-pure-"));
    roots.push(root);
    const first = transition(initial, {
      type: "loop_started",
      gateId: initial.gateId,
      gateDecisionId: initial.gateDecisionId
    });
    const second = transition(initial, {
      type: "loop_started",
      gateId: initial.gateId,
      gateDecisionId: initial.gateDecisionId
    });
    expect(first).toEqual(second);
    expect(first).toMatchObject({
      status: "ok",
      state: { kind: "needs_repair" },
      actionIntents: [{ type: "prepare_repair", proofEvidence: false }]
    });
    expect(await readdir(root)).toEqual([]);
  });

  it("advances canonical identities through one manual-result boundary", () => {
    const started = transition(initial, {
      type: "loop_started",
      gateId: initial.gateId,
      gateDecisionId: initial.gateDecisionId
    });
    if (started.status !== "ok") throw new Error(started.message);
    const prepared = transition(started.state, {
      type: "repair_prepared",
      repairPacketId: "repair_one"
    }, started.counters);
    if (prepared.status !== "ok") throw new Error(prepared.message);
    expect(prepared.actionIntents).toMatchObject([{ type: "send_repair" }]);
    const delivered = transition(prepared.state, {
      type: "delivery_settled",
      deliveryId: "delivery_one",
      repairPacketId: "repair_one",
      outcome: "succeeded"
    }, prepared.counters);
    if (delivered.status !== "ok") throw new Error(delivered.message);
    expect(delivered.state.kind).toBe("waiting_for_result");
    const accepted = transition(delivered.state, {
      type: "repair_result_accepted",
      repairResultRecordId: "repair_result_one"
    }, delivered.counters);
    expect(accepted).toMatchObject({
      status: "ok",
      state: { kind: "reconciliation_required" },
      actionIntents: [{ type: "reconcile_result" }]
    });
  });

  it.each([
    ["elapsed_bound_reached", { type: "elapsed_bound_reached", elapsedMs: 100 }, "maximum_elapsed_time_reached"],
    ["verification_time_bound_reached", { type: "verification_time_bound_reached", verificationDurationMs: 100 }, "maximum_verification_time_reached"],
    ["storage_bound_reached", { type: "storage_bound_reached", storageBytes: 1000 }, "storage_budget_reached"],
    ["ownership_unconfirmed", { type: "ownership_unconfirmed" }, "ownership_unconfirmed"],
    ["durable_state_invalid", { type: "durable_state_invalid" }, "durable_state_invalid"],
    ["stop_requested", { type: "stop_requested" }, "operator_stopped"]
  ] as const)("stops deterministically for %s", (_name, event, reason) => {
    expect(transition(initial, event)).toMatchObject({
      status: "ok",
      state: { kind: "stopped", reason },
      actionIntents: [{ type: "stop", reason }]
    });
  });

  it("stops for ambiguous delivery, round, repeated-decision, and no-progress bounds", () => {
    const needsRepair: RepairControlState = { ...initial, kind: "needs_repair", repairPacketId: null };
    expect(
      transition({ ...needsRepair, repairPacketId: "repair_unknown" }, {
        type: "delivery_settled",
        deliveryId: "delivery_unknown",
        repairPacketId: "repair_unknown",
        outcome: "unknown"
      })
    ).toMatchObject({ state: { kind: "stopped", reason: "ambiguous_delivery" } });
    expect(
      transition(
        needsRepair,
        { type: "repair_prepared", repairPacketId: "repair_late" },
        { ...EMPTY_REPAIR_CONTROL_COUNTERS, roundsStarted: 2 }
      )
    ).toMatchObject({ state: { kind: "stopped", reason: "maximum_rounds_reached" } });

    const reconciliation: RepairControlState = {
      kind: "reconciliation_required",
      loopId,
      roundStorageId: initial.roundStorageId,
      roundNumber: 1,
      repairResultRecordId: "repair_result_one"
    };
    const counters = {
      ...EMPTY_REPAIR_CONTROL_COUNTERS,
      latestGateDecisionId: gateDecisionId,
      latestNoProgressFingerprint: fingerprint,
      repeatedGateDecisionCount: 1,
      consecutiveNoProgressRounds: 1
    };
    const settled = {
      type: "reconciliation_settled" as const,
      reconciliationId: "reconciliation_one",
      workflowOutcome: "needs_repair" as const,
      gateId: "gate_next",
      gateDecisionId,
      noProgressFingerprint: fingerprint,
      verificationDurationMs: 1,
      storageBytes: 1
    };
    expect(transition(reconciliation, settled, counters)).toMatchObject({
      state: { kind: "stopped", reason: "repeated_gate_decision" }
    });
    expect(
      transition(reconciliation, settled, {
        ...counters,
        repeatedGateDecisionCount: 0
      }, { ...policy, maximumRepeatedGateDecisions: 10 })
    ).toMatchObject({ state: { kind: "stopped", reason: "no_progress" } });
  });

  it("honors approval boundaries without executing an approval", () => {
    const result = transition(
      initial,
      { type: "loop_started", gateId: initial.gateId, gateDecisionId: initial.gateDecisionId },
      EMPTY_REPAIR_CONTROL_COUNTERS,
      { ...policy, approvalBoundary: "before_repair" }
    );
    expect(result).toMatchObject({
      state: { kind: "approval_required", reason: "before_repair" },
      actionIntents: [{ type: "request_approval" }],
      terminalReason: "approval_required"
    });

    const needsRepair: RepairControlState = { ...initial, kind: "needs_repair", repairPacketId: null };
    const beforeDelivery = transition(
      needsRepair,
      { type: "repair_prepared", repairPacketId: "repair_approval" },
      EMPTY_REPAIR_CONTROL_COUNTERS,
      { ...policy, approvalBoundary: "before_delivery" }
    );
    expect(beforeDelivery).toMatchObject({
      status: "ok",
      state: {
        kind: "approval_required",
        reason: "before_delivery",
        repairPacketId: "repair_approval"
      },
      actionIntents: [{ type: "request_approval", boundary: "before_delivery" }],
      terminalReason: "approval_required"
    });
    if (beforeDelivery.status !== "ok") return;
    expect(transition(beforeDelivery.state, { type: "approval_granted" }, beforeDelivery.counters)).toMatchObject({
      status: "ok",
      actionIntents: [{ type: "send_repair", repairPacketId: "repair_approval" }]
    });
  });

  it("accepts a deterministic stop from every non-terminal state", () => {
    const base = { loopId, roundStorageId: initial.roundStorageId, roundNumber: 1 };
    const states: RepairControlState[] = [
      initial,
      { ...base, kind: "waiting_for_result", repairPacketId: "repair_one", deliveryId: "delivery_one" },
      { ...base, kind: "result_available", repairResultRecordId: "result_one" },
      { ...base, kind: "reconciliation_required", repairResultRecordId: "result_one" },
      { ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null },
      { ...base, kind: "approval_required", reason: "before_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }
    ];
    expect(states.map((state) => state.kind).sort()).toEqual([...REPAIR_CONTROL_NON_TERMINAL_STATE_KINDS].sort());
    for (const state of states) {
      expect(transition(state, { type: "stop_requested" }), state.kind).toMatchObject({
        status: "ok",
        state: { kind: "stopped", reason: "operator_stopped" }
      });
    }
  });

  it("accepts one workflow transition from every non-terminal state", () => {
    const base = { loopId, roundStorageId: initial.roundStorageId, roundNumber: 1 };
    const cases: Array<[RepairControlState, RepairControlEvent]> = [
      [initial, { type: "loop_started", gateId: initial.gateId, gateDecisionId }],
      [{ ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "repair_prepared", repairPacketId: "repair_one" }],
      [{ ...base, kind: "waiting_for_result", repairPacketId: "repair_one", deliveryId: "delivery_one" }, { type: "repair_result_accepted", repairResultRecordId: "result_one" }],
      [{ ...base, kind: "result_available", repairResultRecordId: "result_one" }, { type: "repair_result_accepted", repairResultRecordId: "result_one" }],
      [{ ...base, kind: "reconciliation_required", repairResultRecordId: "result_one" }, { type: "reconciliation_settled", reconciliationId: "reconciliation_one", workflowOutcome: "blocked", gateId: null, gateDecisionId: null, noProgressFingerprint: null, verificationDurationMs: 0, storageBytes: 0 }],
      [{ ...base, kind: "approval_required", reason: "before_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "approval_granted" }]
    ];
    expect(cases.map(([state]) => state.kind).sort()).toEqual([...REPAIR_CONTROL_NON_TERMINAL_STATE_KINDS].sort());
    for (const [state, event] of cases) {
      expect(transition(state, event), `${state.kind}/${event.type}`).toMatchObject({ status: "ok" });
    }
  });

  it("rejects the complete invalid state and event matrix", () => {
    const base = { loopId, roundStorageId: initial.roundStorageId, roundNumber: 1 };
    const states: RepairControlState[] = [
      initial,
      { ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null },
      { ...base, kind: "waiting_for_result", repairPacketId: "repair_one", deliveryId: "delivery_one" },
      { ...base, kind: "result_available", repairResultRecordId: "result_one" },
      { ...base, kind: "reconciliation_required", repairResultRecordId: "result_one" },
      { ...base, kind: "approval_required", reason: "before_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }
    ];
    const events: RepairControlEvent[] = [
      { type: "loop_started", gateId: initial.gateId, gateDecisionId },
      { type: "repair_prepared", repairPacketId: "repair_one" },
      { type: "delivery_settled", deliveryId: "delivery_one", repairPacketId: "repair_one", outcome: "succeeded" },
      { type: "repair_result_accepted", repairResultRecordId: "result_one" },
      { type: "reconciliation_settled", reconciliationId: "reconciliation_one", workflowOutcome: "blocked", gateId: null, gateDecisionId: null, noProgressFingerprint: null, verificationDurationMs: 0, storageBytes: 0 },
      { type: "approval_requested", boundary: "before_repair" },
      { type: "approval_granted" },
      { type: "stop_requested" },
      { type: "elapsed_bound_reached", elapsedMs: 1 },
      { type: "verification_time_bound_reached", verificationDurationMs: 1 },
      { type: "storage_bound_reached", storageBytes: 1 },
      { type: "ownership_unconfirmed" },
      { type: "durable_state_invalid" }
    ];
    const global = new Set([
      "stop_requested",
      "elapsed_bound_reached",
      "verification_time_bound_reached",
      "storage_bound_reached",
      "ownership_unconfirmed",
      "durable_state_invalid"
    ]);
    const allowed: Record<string, Set<string>> = {
      initialized: new Set(["loop_started"]),
      needs_repair: new Set(["repair_prepared", "approval_requested"]),
      waiting_for_result: new Set(["repair_result_accepted"]),
      result_available: new Set(["repair_result_accepted"]),
      reconciliation_required: new Set(["reconciliation_settled"]),
      approval_required: new Set(["approval_granted"])
    };
    for (const state of states) {
      for (const event of events) {
        if (global.has(event.type) || allowed[state.kind]!.has(event.type)) continue;
        expect(transition(state, event), `${state.kind}/${event.type}`).toMatchObject({
          status: "failed",
          reason: "invalid_transition"
        });
      }
    }
  });

  it("rejects invalid state and event pairings with a stable reason", () => {
    const base = { loopId, roundStorageId: initial.roundStorageId, roundNumber: 1 };
    const invalid: Array<[RepairControlState, Parameters<typeof transition>[1]]> = [
      [initial, { type: "repair_prepared", repairPacketId: "repair_invalid" }],
      [{ ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "repair_result_accepted", repairResultRecordId: "result_invalid" }],
      [{ ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "approval_requested", boundary: "before_delivery" }],
      [{ ...base, kind: "needs_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "delivery_settled", deliveryId: "delivery_invalid", repairPacketId: "repair_unprepared", outcome: "succeeded" }],
      [{ ...base, kind: "waiting_for_result", repairPacketId: "repair_one", deliveryId: "delivery_one" }, { type: "repair_prepared", repairPacketId: "repair_invalid" }],
      [{ ...base, kind: "result_available", repairResultRecordId: "result_one" }, { type: "repair_prepared", repairPacketId: "repair_invalid" }],
      [{ ...base, kind: "reconciliation_required", repairResultRecordId: "result_one" }, { type: "approval_granted" }],
      [{ ...base, kind: "approval_required", reason: "before_repair", gateId: "gate_one", gateDecisionId, repairPacketId: null }, { type: "repair_prepared", repairPacketId: "repair_invalid" }]
    ];
    for (const [state, event] of invalid) {
      expect(transition(state, event), `${state.kind}/${event.type}`).toMatchObject({
        status: "failed",
        reason: "invalid_transition"
      });
    }
    expect(
      transitionRepairControl({
        state: initial,
        event: { type: "stop_requested", unexpected: true } as never,
        policy,
        counters: EMPTY_REPAIR_CONTROL_COUNTERS
      })
    ).toMatchObject({ status: "failed", reason: "transition_input_invalid" });
  });

  it("applies cumulative reconciliation bounds and blocked or failed stops", () => {
    const state: RepairControlState = {
      kind: "reconciliation_required",
      loopId,
      roundStorageId: initial.roundStorageId,
      roundNumber: 1,
      repairResultRecordId: "result_one"
    };
    const event = {
      type: "reconciliation_settled" as const,
      reconciliationId: "reconciliation_one",
      workflowOutcome: "needs_repair" as const,
      gateId: "gate_next",
      gateDecisionId: `gate_decision_${"e".repeat(64)}`,
      noProgressFingerprint: `no_progress_${"f".repeat(64)}`,
      verificationDurationMs: 6,
      storageBytes: 6
    };
    expect(transition(state, event, { ...EMPTY_REPAIR_CONTROL_COUNTERS, verificationDurationMs: 94 })).toMatchObject({
      state: { kind: "stopped", reason: "maximum_verification_time_reached" }
    });
    expect(transition(state, event, { ...EMPTY_REPAIR_CONTROL_COUNTERS, storageBytes: 994 })).toMatchObject({
      state: { kind: "stopped", reason: "storage_budget_reached" }
    });
    for (const workflowOutcome of ["blocked", "failed"] as const) {
      expect(transition(state, { ...event, workflowOutcome, gateId: null, gateDecisionId: null, noProgressFingerprint: null })).toMatchObject({
        state: { kind: "stopped", reason: workflowOutcome }
      });
    }
  });

  it("rejects invalid pairings and all terminal advancement", () => {
    for (const kind of REPAIR_CONTROL_NON_TERMINAL_STATE_KINDS) {
      expect(kind).toBeTypeOf("string");
    }
    expect(transition(initial, { type: "repair_prepared", repairPacketId: "repair_invalid" })).toMatchObject({
      status: "failed",
      reason: "invalid_transition"
    });
    const terminalBase = {
      loopId,
      roundStorageId: initial.roundStorageId,
      roundNumber: 1
    };
    for (const terminal of [
      { ...terminalBase, kind: "completion_candidate", gateId: "gate_done", gateDecisionId },
      { ...terminalBase, kind: "blocked", reason: "blocked" },
      { ...terminalBase, kind: "failed", reason: "failed" },
      { ...terminalBase, kind: "stopped", reason: "operator_stopped" }
    ] as RepairControlState[]) {
      expect(transition(terminal, { type: "stop_requested" })).toMatchObject({
        status: "failed",
        reason: "terminal_state"
      });
    }
  });
});
