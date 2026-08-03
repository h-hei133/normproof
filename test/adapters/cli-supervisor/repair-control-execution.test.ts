import { beforeEach, describe, expect, it, vi } from "vitest";

const operations = vi.hoisted(() => ({
  readiness: vi.fn(),
  repair: vi.fn(),
  send: vi.fn(),
  loadDeliveries: vi.fn(),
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
vi.mock("../../../src/runtime/agent-delivery/index.js", () => ({
  loadBoundDeliveryRecords: operations.loadDeliveries
}));
vi.mock("../../../src/runtime/agent-reconciliation/index.js", () => ({
  reconcileRepairResult: operations.reconcile,
  loadBoundReconciliationForResult: operations.loadReconciliation
}));

import {
  executeRepairControlIntent,
  executeSelectedRepairControlIntent
} from "../../../src/adapters/cli-supervisor/repair-control/execution.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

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
    currentStateKind: "needs_repair" as const,
    readinessKind: input.readinessKind ?? "execute_ready",
    nextControlKind: "execute" as const,
    intentKind: input.intentKind ?? null,
    requiredCanonicalIdentity: input.requiredCanonicalIdentity ?? null,
    mutationPerformed: false as const,
    executionPerformed: false as const,
    proofEvidence: false as const,
    proofTruth: false as const,
    finalizationAllowed: false as const
  };
}

function input(..._args: string[]) {
  return {
    operation: { kind: "execute" as const },
    runRoot: "/run",
    runId: "run_execute",
    workspaceRoot: "/workspace",
    taskManifestHash: "a".repeat(64),
    verification: { allowlist: { commands: [] }, requiredEvidenceIds: [] },
    session: createSession({ sessionId: "session_execute", runId: "run_execute", agentCommand: ["agent"] }),
    deliveryOwnership: null,
    childStdin: null,
    childInputAvailable: false,
    agentSessionTransport: {
      kind: "pipe" as const,
      inputOwnership: "supervisor_line_input" as const
    }
  };
}

function nativeInput(...args: string[]) {
  return {
    ...input(...args),
    agentSessionTransport: {
      kind: "terminal" as const,
      inputOwnership: "terminal_bytes" as const
    }
  };
}

function deliveryRecord(input: {
  deliveryId: string;
  packetId: string;
  outcome: "sent" | "unknown";
  sessionId?: string;
}) {
  return {
    attempt: {
      deliveryId: input.deliveryId,
      runId: "run_execute",
      sessionId: input.sessionId ?? "session_execute",
      packetType: "repair",
      packetId: input.packetId
    },
    result: input.outcome === "sent" ? { status: "sent" } : null,
    outcome: input.outcome,
    attemptPath: "/internal/attempt.json",
    resultPath: "/internal/result.json"
  };
}

describe("repair control controlled execution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    operations.loadDeliveries.mockResolvedValue({ status: "ok", records: [] });
    operations.loadReconciliation.mockResolvedValue({ status: "missing" });
  });

  it("executes one selected readiness without observing another decision", async () => {
    const selected = readiness({
      intentKind: "prepare_repair",
      requiredCanonicalIdentity: { kind: "repair_packet", gateId: "gate_selected" }
    });
    operations.repair.mockResolvedValue({
      status: "ok",
      packet: { repairPacketId: "repair_selected" },
      reused: false,
      proofEvidence: false,
      proofTruth: false
    });
    const { operation: _operation, ...executionInput } = input();

    const result = await executeSelectedRepairControlIntent({
      ...executionInput,
      readiness: selected
    });

    expect(operations.readiness).not.toHaveBeenCalled();
    expect(operations.repair).toHaveBeenCalledWith({
      runId: "run_execute",
      runRoot: "/run",
      workspaceRoot: "/workspace",
      expectedGateId: "gate_selected"
    });
    expect(result.result).toMatchObject({
      status: "executed",
      actionKind: "prepare_repair",
      executionPerformed: true,
      canonicalMutation: "repair_created"
    });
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
    expect(operations.readiness).toHaveBeenCalledWith({
      runRoot: "/run",
      runId: "run_execute",
      sessionId: "session_execute"
    });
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

    const results = await executeControlAction(stale, { kind: "execute" }, {});

    expect(operations.readiness).toHaveBeenCalledTimes(1);
    expect(results.operation).toBe("execute");
    if (results.operation !== "execute" || results.output !== "completed") return;
    expect(results.result.result).toMatchObject({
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

  it("requires an explicit repair handoff for native terminal delivery without sending bytes", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "send_repair",
      requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: "repair_native" }
    }));

    const result = await executeRepairControlIntent(nativeInput("execute"));

    expect(operations.send).not.toHaveBeenCalled();
    expect(result?.result).toMatchObject({
      status: "blocked",
      reason: "repair_handoff_required",
      actionKind: "send_repair",
      executionPerformed: false,
      canonicalMutation: null,
      nextControl: "/np handoff repair",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  });

  it("reuses one exact sent delivery after the send decision", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "send_repair",
      requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: "repair_selected" }
    }));
    operations.send.mockResolvedValue({
      status: "failed",
      reason: "packet_already_sent",
      message: "packet was already sent",
      proofEvidence: false
    });
    operations.loadDeliveries.mockResolvedValue({
      status: "ok",
      records: [deliveryRecord({
        deliveryId: "delivery_sent",
        packetId: "repair_selected",
        outcome: "sent"
      })]
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.readiness).toHaveBeenCalledTimes(1);
    expect(operations.send).toHaveBeenCalledTimes(1);
    expect(operations.loadDeliveries).toHaveBeenCalledWith("/run", "run_execute");
    expect(result).toMatchObject({
      result: {
        status: "already_satisfied",
        executionPerformed: false,
        canonicalMutation: "repair_delivery_reused_sent",
        nextControl: "/np next",
        quarantineRequired: false,
        recoveryRequired: false,
        generationCommitted: false
      },
      sessionUpdate: {
        kind: "delivery",
        delivery: { deliveryId: "delivery_sent", packetType: "repair", deliveryStatus: "sent" }
      }
    });
    expect(JSON.stringify(result)).not.toMatch(/attemptPath|resultPath|packetHash|projectionHash/);
    const finalized = await handleControlCommand(
      input("execute").session,
      { operation: "execute", output: "completed", result: result! }
    );
    expect(finalized.session).toMatchObject({
      lastDeliveryId: "delivery_sent",
      lastDeliveryStatus: "sent",
      childInputQuarantined: false
    });
  });

  it("reuses one exact unknown delivery after the send decision", async () => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "send_repair",
      requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: "repair_selected" }
    }));
    operations.send.mockResolvedValue({
      status: "failed",
      reason: "packet_delivery_unknown",
      message: "packet delivery is unknown",
      proofEvidence: false
    });
    operations.loadDeliveries.mockResolvedValue({
      status: "ok",
      records: [deliveryRecord({
        deliveryId: "delivery_unknown",
        packetId: "repair_selected",
        outcome: "unknown"
      })]
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.readiness).toHaveBeenCalledTimes(1);
    expect(operations.send).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      result: {
        status: "unknown",
        executionPerformed: false,
        canonicalMutation: "repair_delivery_reused_unknown",
        quarantineRequired: true,
        recoveryRequired: true,
        generationCommitted: false
      },
      sessionUpdate: {
        kind: "delivery",
        delivery: { deliveryId: "delivery_unknown", packetType: "repair", deliveryStatus: "unknown" }
      }
    });
    expect(result?.result).not.toHaveProperty("nextControl");
    const finalized = await handleControlCommand(
      input("execute").session,
      { operation: "execute", output: "completed", result: result! }
    );
    expect(finalized.session).toMatchObject({
      lastDeliveryId: "delivery_unknown",
      lastDeliveryStatus: "unknown",
      childInputQuarantined: true
    });
  });

  it.each([
    {
      name: "an unrelated packet",
      loaded: {
        status: "ok",
        records: [deliveryRecord({ deliveryId: "delivery_other", packetId: "repair_other", outcome: "sent" })]
      }
    },
    {
      name: "multiple exact records",
      loaded: {
        status: "ok",
        records: [
          deliveryRecord({ deliveryId: "delivery_one", packetId: "repair_selected", outcome: "sent" }),
          deliveryRecord({ deliveryId: "delivery_two", packetId: "repair_selected", outcome: "sent" })
        ]
      }
    },
    {
      name: "conflicting exact records",
      loaded: {
        status: "ok",
        records: [
          deliveryRecord({ deliveryId: "delivery_sent", packetId: "repair_selected", outcome: "sent" }),
          deliveryRecord({ deliveryId: "delivery_unknown", packetId: "repair_selected", outcome: "unknown" })
        ]
      }
    },
    {
      name: "invalid delivery storage",
      loaded: { status: "failed", reason: "delivery_record_invalid", message: "delivery record is invalid" }
    }
  ])("fails closed for $name after a sender reuse result", async ({ loaded }) => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "send_repair",
      requiredCanonicalIdentity: { kind: "repair_delivery", repairPacketId: "repair_selected" }
    }));
    operations.send.mockResolvedValue({
      status: "failed",
      reason: "packet_already_sent",
      message: "packet was already sent",
      proofEvidence: false
    });
    operations.loadDeliveries.mockResolvedValue(loaded);

    const result = await executeRepairControlIntent(input("execute"));

    expect(operations.send).toHaveBeenCalledTimes(1);
    expect(result?.result).toMatchObject({
      status: "failed",
      executionPerformed: false,
      canonicalMutation: null,
      quarantineRequired: false,
      recoveryRequired: false,
      generationCommitted: false
    });
    expect(result).not.toHaveProperty("sessionUpdate");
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

  it.each([
    {
      reused: false,
      status: "executed",
      executionPerformed: true,
      canonicalMutation: "reconciliation_attempt_stored",
      message: "one exact-bound reconciliation attempt was stored"
    },
    {
      reused: true,
      status: "already_satisfied",
      executionPerformed: false,
      canonicalMutation: "reconciliation_attempt_reused",
      message: "the exact reconciliation attempt already exists"
    }
  ])("maps reconciliation attempt reuse=$reused accurately", async (expected) => {
    operations.readiness.mockResolvedValue(readiness({
      intentKind: "reconcile_result",
      requiredCanonicalIdentity: {
        kind: "reconciliation",
        repairResultRecordId: "repair_result_selected"
      }
    }));
    operations.reconcile.mockResolvedValue({
      status: "attempt_recorded",
      attempt: {
        attemptId: "attempt_selected",
        status: "blocked",
        reason: "verification_blocked",
        requestedResultRecordId: "repair_result_selected",
        repairRoundId: "round_selected"
      },
      reused: expected.reused,
      proofEvidence: false
    });

    const result = await executeRepairControlIntent(input("execute"));

    expect(result).toMatchObject({
      result: {
        status: expected.status,
        executionPerformed: expected.executionPerformed,
        canonicalMutation: expected.canonicalMutation,
        message: expected.message,
        generationCommitted: false
      },
      sessionUpdate: {
        kind: "reconciliation_attempt",
        attemptId: "attempt_selected",
        requestedResultRecordId: "repair_result_selected"
      }
    });
    const finalized = await handleControlCommand(
      input("execute").session,
      { operation: "execute", output: "completed", result: result! }
    );
    expect(finalized.session).toMatchObject({
      lastReconciliationAttemptId: "attempt_selected",
      lastReconciliationAttemptStatus: "blocked",
      lastReconciliationAttemptReason: "verification_blocked"
    });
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
