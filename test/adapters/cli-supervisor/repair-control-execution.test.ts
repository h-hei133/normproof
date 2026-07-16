import { beforeEach, describe, expect, it, vi } from "vitest";

const operations = vi.hoisted(() => ({
  readiness: vi.fn(),
  repair: vi.fn(),
  send: vi.fn(),
  reconcile: vi.fn(),
  loadReconciliation: vi.fn()
}));

vi.mock("../../../src/runtime/repair-control/index.js", () => ({
  observeRepairControlReadiness: operations.readiness
}));
vi.mock("../../../src/runtime/agent-repair/index.js", () => ({
  buildAndStoreRepairFromLatestGate: operations.repair
}));
vi.mock("../../../src/adapters/cli-supervisor/packet-delivery/send.js", () => ({
  sendPacketToChild: operations.send
}));
vi.mock("../../../src/runtime/agent-reconciliation/index.js", () => ({
  reconcileRepairResult: operations.reconcile,
  loadBoundReconciliationForResult: operations.loadReconciliation
}));

import { executeRepairControlIntent } from "../../../src/adapters/cli-supervisor/repair-control/execution.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

function control(...args: string[]) {
  return { kind: "control" as const, command: "/np", args, raw: ["/np", ...args].join(" ") };
}

function readiness(input: {
  readinessKind?: "advance_ready" | "execute_ready" | "waiting_external" | "approval_required" | "terminal" | "failed";
  intentKind?: "prepare_repair" | "send_repair" | "reconcile_result" | null;
  requiredCanonicalIdentity?:
    | { kind: "repair_packet"; gateId: string }
    | { kind: "repair_delivery"; repairPacketId: string; deliveryId?: string }
    | { kind: "reconciliation"; repairResultRecordId: string }
    | null;
  status?: "ok" | "failed";
  reason?: string;
}) {
  return {
    status: input.status ?? "ok",
    reason: input.reason ?? "ready",
    message: "fresh canonical decision",
    loopId: "loop_execute",
    committedSequence: 7,
    currentStateKind: "needs_repair",
    readinessKind: input.readinessKind ?? "execute_ready",
    nextControlKind: "execute",
    intentKind: input.intentKind ?? null,
    requiredCanonicalIdentity: input.requiredCanonicalIdentity ?? null,
    mutationPerformed: false,
    executionPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

function input(...args: string[]) {
  return {
    control: control(...args),
    runRoot: "/run",
    runId: "run_execute",
    workspaceRoot: "/workspace",
    taskManifestHash: "a".repeat(64),
    verification: { allowlist: { commands: [] }, requiredEvidenceIds: [] },
    session: createSession({ sessionId: "session_execute", runId: "run_execute", agentCommand: ["agent"] }),
    deliveryOwnership: null,
    childStdin: null,
    childInputAvailable: false
  };
}

describe("repair control controlled execution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    operations.loadReconciliation.mockResolvedValue({ status: "missing" });
  });

  it("rejects arguments before deriving readiness or invoking an action", async () => {
    const result = await executeRepairControlIntent(input("execute", "extra"));

    expect(result?.result).toMatchObject({
      operation: "execute",
      status: "failed",
      reason: "repair_control_command_invalid",
      executionPerformed: false,
      generationCommitted: false
    });
    expect(operations.readiness).not.toHaveBeenCalled();
    expect(operations.repair).not.toHaveBeenCalled();
    expect(operations.send).not.toHaveBeenCalled();
    expect(operations.reconcile).not.toHaveBeenCalled();
  });

  it("derives fresh readiness and prepares only the exact selected Gate", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "prepare_repair",
      requiredCanonicalIdentity: { kind: "repair_packet", gateId: "gate_selected" }
    }));
    operations.repair.mockResolvedValue({
      status: "ok",
      packet: { repairPacketId: "repair_selected" },
      reused: false,
      proofEvidence: false,
      proofTruth: false
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.readiness).toHaveBeenCalledTimes(1);
    expect(operations.readiness).toHaveBeenCalledWith({ runRoot: "/run", runId: "run_execute" });
    expect(operations.repair).toHaveBeenCalledWith({
      runId: "run_execute",
      runRoot: "/run",
      workspaceRoot: "/workspace",
      expectedGateId: "gate_selected"
    });
    expect(result?.result).toMatchObject({
      status: "executed",
      actionKind: "prepare_repair",
      requiredCanonicalIdentity: { kind: "repair_packet", gateId: "gate_selected" },
      executionPerformed: true,
      generationCommitted: false,
      canonicalMutation: "repair_created",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(Object.keys(result ?? {}).sort()).toEqual(["result", "sessionUpdate"]);
    expect(JSON.stringify(result)).not.toMatch(/resultPath|metaPath|canonicalRecord|packetBody/);
  });

  it("extends the existing control action result without using cached session readiness", async () => {
    operations.readiness.mockResolvedValue(readiness({ readinessKind: "advance_ready" }));
    const stale = {
      ...createSession({ sessionId: "session_cached", runId: "run_execute", agentCommand: ["agent"] }),
      workspaceRoot: "/workspace",
      runRoot: "/run",
      repairControlReadiness: {
        readinessKind: "execute_ready" as const,
        nextControlKind: "execute" as const,
        intentKind: "prepare_repair" as const,
        reason: "stale_cached_value",
        committedSequence: 1
      }
    };

    const results = await executeControlAction(stale, control("execute"), {});

    expect(operations.readiness).toHaveBeenCalledTimes(1);
    expect(results.repairControlExecution?.result).toMatchObject({
      status: "blocked",
      readinessKind: "advance_ready",
      nextControl: "/np next"
    });
    expect(operations.repair).not.toHaveBeenCalled();
  });

  it("reports an exact repair packet reuse as already satisfied", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "prepare_repair",
      requiredCanonicalIdentity: { kind: "repair_packet", gateId: "gate_reused" }
    }));
    operations.repair.mockResolvedValue({
      status: "ok",
      packet: { repairPacketId: "repair_reused" },
      reused: true,
      proofEvidence: false,
      proofTruth: false
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(result?.result).toMatchObject({
      status: "already_satisfied",
      actionKind: "prepare_repair",
      executionPerformed: false,
      canonicalMutation: "repair_reused"
    });
  });

  it("sends only the exact selected packet and preserves unknown settlement", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "send_repair",
      requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: "repair_selected" }
    }));
    operations.send.mockResolvedValue({
      status: "failed",
      reason: "child_write_timeout",
      message: "write outcome is unknown",
      delivery: { deliveryId: "delivery_selected", packetType: "repair", deliveryStatus: "unknown" },
      proofEvidence: false
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.send).toHaveBeenCalledWith(expect.objectContaining({
      packetType: "repair",
      expectedRepairPacketId: "repair_selected"
    }));
    expect(operations.send).toHaveBeenCalledTimes(1);
    expect(result?.result).toMatchObject({
      status: "unknown",
      actionKind: "send_repair",
      executionPerformed: true,
      generationCommitted: false,
      quarantineRequired: true,
      recoveryRequired: true
    });
  });

  it("reconciles only the selected result identity and reports canonical reuse", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "reconcile_result",
      requiredCanonicalIdentity: {
        kind: "reconciliation",
        repairResultRecordId: "repair_result_selected"
      }
    }));
    operations.reconcile.mockResolvedValue({
      status: "ok",
      record: {
        resultRecordId: "repair_result_selected",
        status: "accepted_for_next_decision",
        postRepairCheckpointId: "checkpoint_selected",
        resultingGateStatus: "continue_allowed",
        verificationRecordIds: ["verification_selected"],
        resultingGateId: "gate_result_selected",
        repairRoundId: "round_selected"
      },
      reused: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.readiness).toHaveBeenCalledTimes(2);
    expect(operations.reconcile).toHaveBeenCalledWith(expect.objectContaining({
      resultRecordId: "repair_result_selected"
    }));
    expect(result?.result).toMatchObject({
      status: "already_satisfied",
      actionKind: "reconcile_result",
      executionPerformed: false,
      canonicalMutation: "reconciliation_reused"
    });
    expect(Object.keys(result ?? {}).sort()).toEqual(["result", "sessionUpdate"]);
    expect(JSON.stringify(result)).not.toMatch(/path|verificationRecordIds|canonicalRecord/);
  });

  it("fails closed when reconciliation readiness changes before the action begins", async () => {
    operations.readiness
      .mockResolvedValueOnce(readiness({
        intentKind: "reconcile_result",
        requiredCanonicalIdentity: {
          kind: "reconciliation",
          repairResultRecordId: "repair_result_selected"
        }
      }))
      .mockResolvedValueOnce(readiness({
        readinessKind: "advance_ready",
        reason: "canonical_reconciliation_ready"
      }));

    const result = await executeRepairControlIntent(input("execute"));

    expect(result?.result).toMatchObject({
      status: "failed",
      reason: "reconciliation_binding_changed",
      actionKind: "reconcile_result",
      executionPerformed: false,
      generationCommitted: false
    });
    expect(operations.reconcile).not.toHaveBeenCalled();
  });

  it.each([
    ["advance_ready", "advance_required", "/np next"],
    ["waiting_external", "waiting_external", null],
    ["approval_required", "approval_required", "/np approve"],
    ["terminal", "repair_control_terminal", null],
    ["failed", "readiness_failed", null]
  ] as const)("blocks %s without invoking any controlled action", async (
    readinessKind,
    reason,
    nextControl
  ) => {
    operations.readiness.mockResolvedValue(readiness({
      readinessKind,
      status: readinessKind === "failed" ? "failed" : "ok",
      reason
    }));

    const result = await executeRepairControlIntent(input("execute"));

    expect(result?.result).toMatchObject({
      status: readinessKind === "failed" ? "failed" : "blocked",
      readinessKind,
      executionPerformed: false,
      generationCommitted: false,
      ...(nextControl === null ? {} : { nextControl })
    });
    expect(operations.repair).not.toHaveBeenCalled();
    expect(operations.send).not.toHaveBeenCalled();
    expect(operations.reconcile).not.toHaveBeenCalled();
  });
});
