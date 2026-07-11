import { describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  validateRepairPacket,
  type TaskPacket
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  buildRepairProjection,
  buildTaskProjection
} from "../../../src/runtime/agent-delivery/index.js";
import { hashTaskPacket } from "../../../src/runtime/agent-task/index.js";

function taskPacket(overrides: Partial<TaskPacket> = {}): TaskPacket {
  return {
    type: "normproof.task_packet",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_delivery",
    task: {
      goal: "Deliver the validated task packet.",
      domain: "software-dev",
      allowedMutationPaths: ["src/**", "test/**"],
      forbiddenMutationPaths: ["src/contracts/**"]
    },
    requiredEvidenceIds: ["verify_typecheck"],
    allowedVerificationCommands: ["verify_typecheck"],
    completionRule: "Do not claim completion until the gate and final proof pass.",
    ...overrides
  };
}

function repairPacket() {
  return validateRepairPacket({
    type: "normproof.repair_packet",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_delivery",
    repairPacketId: "repair_delivery_1",
    targetCheckpointId: "checkpoint_delivery_1",
    targetWorkspaceRevision: {
      headSha: "abcdef1",
      dirtyDiffHash: "1".repeat(64)
    },
    status: "ready",
    instructions: [{ kind: "run_verification_command", target: "verify_typecheck" }],
    requiredEvidenceIds: ["verify_typecheck"],
    constraints: ["process_record_only", "not_proof_truth"],
    completionRule: "do_not_claim_complete_until_gate_passes"
  });
}

describe("packet projections", () => {
  it("builds byte-identical deterministic task projections from canonical packets", () => {
    const packet = taskPacket();
    const first = buildTaskProjection(packet);
    const second = buildTaskProjection({
      completionRule: packet.completionRule,
      allowedVerificationCommands: packet.allowedVerificationCommands,
      requiredEvidenceIds: packet.requiredEvidenceIds,
      task: packet.task,
      runId: packet.runId,
      version: packet.version,
      type: packet.type
    });

    expect(first).toEqual(second);
    expect(first).toMatchObject({
      status: "ok",
      packetType: "task",
      packetId: "run_delivery",
      packetHash: hashTaskPacket(packet),
      proofEvidence: false,
      proofTruth: false
    });
    if (first.status !== "ok") return;
    expect(first.projection.startsWith("NORMPROOF TASK PACKET runId=run_delivery\n")).toBe(true);
    expect(first.projection.endsWith("\n")).toBe(true);
    expect(first.projection.endsWith("\n\n")).toBe(false);
    expect(first.projection).toContain(JSON.stringify(packet, null, 2));
    expect(first.projectionByteSize).toBe(Buffer.byteLength(first.projection, "utf8"));
  });

  it("builds deterministic repair projections with the existing repair packet id", () => {
    const packet = repairPacket();
    const first = buildRepairProjection(packet);
    const second = buildRepairProjection(packet);

    expect(second).toEqual(first);
    expect(first).toMatchObject({
      status: "ok",
      packetType: "repair",
      packetId: "repair_delivery_1",
      proofEvidence: false,
      proofTruth: false
    });
    if (first.status !== "ok") return;
    expect(first.projection.startsWith("NORMPROOF REPAIR PACKET repairPacketId=repair_delivery_1\n")).toBe(true);
    expect(first.projection).toContain(JSON.stringify(packet, null, 2));
  });

  it("changes the projection hash when validated packet content changes", () => {
    const first = buildTaskProjection(taskPacket());
    const changed = buildTaskProjection(taskPacket({
      task: { ...taskPacket().task, goal: "A different validated goal." }
    }));
    expect(first.status).toBe("ok");
    expect(changed.status).toBe("ok");
    if (first.status !== "ok" || changed.status !== "ok") return;
    expect(changed.projectionHash).not.toBe(first.projectionHash);
  });

  it("rejects unknown packet fields through the existing validators", () => {
    expect(buildTaskProjection({ ...taskPacket(), taskMeta: { secretFixture: "hidden" } })).toMatchObject({
      status: "failed",
      reason: "task_packet_invalid"
    });
    expect(buildRepairProjection({ ...repairPacket(), commandOutput: "hidden" })).toMatchObject({
      status: "failed",
      reason: "repair_packet_invalid"
    });
  });

  it("does not add meta, lease, output, diff, or secret carriers to valid projections", () => {
    const task = buildTaskProjection(taskPacket());
    const repair = buildRepairProjection(repairPacket());
    expect(task.status).toBe("ok");
    expect(repair.status).toBe("ok");
    if (task.status !== "ok" || repair.status !== "ok") return;
    for (const projection of [task.projection, repair.projection]) {
      expect(projection).not.toMatch(/taskMeta|repairMeta|session-lease|diff --git|stdout|stderr|secretFixture/);
    }
  });

  it("rejects an oversized validated projection at the configured byte ceiling", () => {
    const result = buildTaskProjection(
      taskPacket({ task: { ...taskPacket().task, goal: "x".repeat(1024) } }),
      { maxProjectionBytes: 128 }
    );
    expect(result).toMatchObject({ status: "failed", reason: "projection_oversized" });
  });
});
