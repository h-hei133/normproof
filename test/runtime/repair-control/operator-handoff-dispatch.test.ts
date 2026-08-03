import { describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  type RepairControlState
} from "../../../src/runtime/repair-control/model.js";
import { transitionRepairControl } from "../../../src/runtime/repair-control/transition.js";

const policy = {
  maximumRounds: 2,
  maximumElapsedMs: 100,
  maximumVerificationDurationMs: 100,
  maximumRepeatedGateDecisions: 2,
  maximumConsecutiveNoProgressRounds: 2,
  maximumStorageBytes: 100_000,
  approvalBoundary: "never" as const
};

const deliveryReady: RepairControlState = {
  kind: "delivery_ready",
  loopId: "repair_loop_dispatch",
  roundStorageId: "repair_round_record_dispatch",
  roundNumber: 1,
  repairPacketId: "repair_packet_dispatch"
};

const handoff = {
  kind: "operator_handoff" as const,
  handoffId: `handoff_${"a".repeat(64)}`,
  confirmationId: `confirmation_${"b".repeat(64)}`
};

describe("repair-control operator dispatch transition", () => {
  it("binds a confirmed operator handoff without creating a delivery identity", () => {
    const result = transitionRepairControl({
      state: deliveryReady,
      event: {
        type: "dispatch_bound",
        dispatch: handoff,
        repairPacketId: deliveryReady.repairPacketId,
        repairRoundId: "repair_round_dispatch_id",
        sessionId: "session_dispatch",
        packetHash: "c".repeat(64)
      },
      policy,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS
    });

    expect(result).toMatchObject({
      status: "ok",
      state: {
        kind: "waiting_for_result",
        repairPacketId: deliveryReady.repairPacketId,
        deliveryId: null,
        dispatch: handoff
      },
      actionIntents: [{
        type: "wait_for_result",
        deliveryId: null,
        dispatch: handoff,
        proofEvidence: false
      }],
      outcomes: {
        action: "succeeded",
        workflow: "waiting_for_result",
        durableValidation: "valid"
      }
    });
  });
});
