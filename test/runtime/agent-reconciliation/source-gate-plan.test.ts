import { describe, expect, it } from "vitest";
import { buildRepairVerificationPlan } from "../../../src/runtime/agent-reconciliation/verification-plan.js";
import { deriveRepairRoundId } from "../../../src/runtime/agent-reconciliation/index.js";

describe("source Gate participation in verification plan", () => {
  it("changes plan hash when source Gate identity changes", () => {
    const base = {
      requirementIds: ["typecheck"],
      allowlist: {
        commands: [{ commandId: "typecheck", argv: ["node", "-e", "process.exit(0)"] }]
      },
      repairPacketId: "repair_packet_1",
      sourceDeliveryId: "delivery_1",
      targetCheckpointId: "ckpt_1",
      sourceGateCheckpointId: "ckpt_1"
    };
    const a = buildRepairVerificationPlan({ ...base, sourceGateId: "gate_source_a" });
    const b = buildRepairVerificationPlan({ ...base, sourceGateId: "gate_source_b" });
    expect(a.sourceIdentities.sourceGateId).toBe("gate_source_a");
    expect(b.sourceIdentities.sourceGateId).toBe("gate_source_b");
    expect(a.planHash).not.toBe(b.planHash);
    expect(a.selectedCommandIds).toEqual(["typecheck"]);
  });

  it("keeps repair-round identity bound to the exact source Gate", () => {
    const roundA = deriveRepairRoundId({
      runId: "run_x",
      sourceGateId: "gate_a",
      repairPacketId: "repair_1",
      sourceDeliveryId: "delivery_1"
    });
    const roundB = deriveRepairRoundId({
      runId: "run_x",
      sourceGateId: "gate_b",
      repairPacketId: "repair_1",
      sourceDeliveryId: "delivery_1"
    });
    expect(roundA).not.toBe(roundB);
  });
});
