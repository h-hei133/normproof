import { describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  validateRepairPacket,
  type GateResult
} from "../../../src/contracts/v2/agent-protocol/index.js";
import { buildRepairPacket } from "../../../src/runtime/agent-repair/repair-packet-builder.js";

const revision = {
  headSha: "abcdef1",
  dirtyDiffHash: "1111111111111111111111111111111111111111111111111111111111111111"
};

function gate(status: GateResult["status"], missing: string[] = []): GateResult {
  return {
    type: "normproof.gate_result",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_r",
    checkpointId: "ckpt_verification_1",
    status,
    openObligationIds: missing.map((id) => `missing_${id}`),
    missingEvidenceIds: missing
  };
}

describe("repair packet builder", () => {
  it("rejects a malformed provided repair id before packet construction", () => {
    const built = buildRepairPacket({
      runId: "run_r",
      gate: gate("repair_required", ["typecheck"]),
      targetCheckpointId: "ckpt_verification_1",
      targetWorkspaceRevision: revision,
      missingEvidenceIds: ["typecheck"],
      failedEvidenceIds: [],
      openObligationIds: ["missing_typecheck"],
      repairPacketId: "../bad"
    });

    expect(built).toMatchObject({ status: "failed", reason: "invalid_repair_id" });
  });

  it("builds a validated repair_packet from repair_required gate data", () => {
    const built = buildRepairPacket({
      runId: "run_r",
      gate: gate("repair_required", ["typecheck", "unit_tests"]),
      targetCheckpointId: "ckpt_verification_1",
      targetWorkspaceRevision: revision,
      missingEvidenceIds: ["typecheck"],
      failedEvidenceIds: ["unit_tests"],
      openObligationIds: ["missing_typecheck", "failed_unit_tests"]
    });
    expect(built.status).toBe("ok");
    if (built.status !== "ok") return;
    const packet = validateRepairPacket(built.packet);
    expect(packet.runId).toBe("run_r");
    expect(packet.targetCheckpointId).toBe("ckpt_verification_1");
    expect(packet.targetWorkspaceRevision).toEqual(revision);
    expect(packet.requiredEvidenceIds).toEqual(expect.arrayContaining(["typecheck", "unit_tests"]));
    expect(packet.instructions.length).toBeGreaterThan(0);
    expect(packet.status).toBe("ready");
    expect(packet.constraints).toEqual([
      "explicit_delivery_only",
      "do_not_auto_execute",
      "not_proof_truth",
      "requires_later_reconciliation"
    ]);
    expect(packet.constraints).not.toContain("do_not_inject_agent");
    expect(built.proofEvidence).toBe(false);
    expect(JSON.stringify(packet)).not.toMatch(/"stdout"|"stderr"|diff --git/);
  });

  it("rejects continue_allowed gates with a controlled failure", () => {
    const built = buildRepairPacket({
      runId: "run_r",
      gate: gate("continue_allowed", []),
      targetCheckpointId: "ckpt_verification_1",
      targetWorkspaceRevision: revision,
      missingEvidenceIds: [],
      failedEvidenceIds: [],
      openObligationIds: []
    });
    expect(built.status).toBe("failed");
    if (built.status !== "failed") return;
    expect(built.reason).toBe("gate_not_repair_required");
  });
});
