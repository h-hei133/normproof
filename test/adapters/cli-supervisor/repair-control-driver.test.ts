import { beforeEach, describe, expect, it, vi } from "vitest";

const operations = vi.hoisted(() => ({
  observe: vi.fn(),
  advance: vi.fn(),
  execute: vi.fn()
}));

vi.mock("../../../src/runtime/repair-control/index.js", () => ({
  observeRepairControlReadiness: operations.observe,
  advanceRepairControl: operations.advance
}));
vi.mock("../../../src/adapters/cli-supervisor/repair-control/execution.js", () => ({
  executeSelectedRepairControlIntent: operations.execute
}));

import { runRepairControlDriver } from "../../../src/adapters/cli-supervisor/repair-control/driver.js";
import type { RepairControlIntentExecution } from "../../../src/adapters/cli-supervisor/repair-control/execution.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

function readiness(input: {
  sequence?: number | null;
  readinessKind?: "advance_ready" | "execute_ready" | "waiting_external" | "approval_required" | "terminal" | "failed";
  intentKind?: "prepare_repair" | "send_repair" | "reconcile_result" | null;
  identity?:
    | { kind: "repair_packet"; gateId: string }
    | { kind: "repair_delivery"; repairPacketId: string; deliveryId?: string }
    | { kind: "reconciliation"; repairResultRecordId: string }
    | null;
  status?: "ok" | "failed";
  reason?: string;
  stateKind?: "initialized" | "needs_repair" | "waiting_for_result" | "reconciliation_required" | "completion_candidate" | "stopped" | null;
}) {
  const readinessKind = input.readinessKind ?? "advance_ready";
  return {
    status: input.status ?? "ok",
    reason: input.reason ?? "ready",
    message: "fresh canonical decision",
    loopId: input.sequence === null ? null : "loop_run",
    committedSequence: input.sequence === undefined ? 0 : input.sequence,
    currentStateKind: input.stateKind === undefined ? "initialized" : input.stateKind,
    readinessKind,
    nextControlKind: readinessKind === "execute_ready" ? "execute" : "next",
    intentKind: input.intentKind ?? null,
    requiredCanonicalIdentity: input.identity ?? null,
    mutationPerformed: false,
    executionPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

function input(..._args: string[]) {
  return {
    operation: { kind: "run" as const },
    runRoot: "/run",
    runId: "run_driver",
    workspaceRoot: "/workspace",
    taskManifestHash: "a".repeat(64),
    verification: { allowlist: { commands: [] }, requiredEvidenceIds: [] },
    session: createSession({ sessionId: "session_driver", runId: "run_driver", agentCommand: ["agent"] }),
    deliveryOwnership: null,
    childStdin: null,
    childInputAvailable: false
  };
}

function committed(
  sequence: number,
  nextStateKind: "needs_repair" | "waiting_for_result" | "reconciliation_required" | "completion_candidate" = "needs_repair"
) {
  return {
    status: "committed",
    loopId: "loop_run",
    committedSequence: sequence,
    previousStateKind: "initialized",
    nextStateKind,
    intentKinds: [],
    durableMutation: "committed",
    releaseSettlement: "confirmed",
    recoveryRequired: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

function action(input: {
  status: "executed" | "already_satisfied" | "failed" | "unknown";
  identity?: { kind: "repair_packet"; gateId: string };
  canonicalMutation?: NonNullable<RepairControlIntentExecution["result"]["canonicalMutation"]>;
  executionPerformed?: boolean;
  quarantineRequired?: boolean;
  recoveryRequired?: boolean;
}) {
  return {
    result: {
      operation: "execute",
      status: input.status,
      reason: input.status,
      message: "one bounded action result",
      readinessKind: "execute_ready",
      actionKind: "prepare_repair",
      requiredCanonicalIdentity: input.identity ?? { kind: "repair_packet", gateId: "gate_one" },
      executionPerformed: input.executionPerformed ?? input.status === "executed",
      generationCommitted: false,
      canonicalMutation: input.canonicalMutation ?? null,
      quarantineRequired: input.quarantineRequired ?? false,
      recoveryRequired: input.recoveryRequired ?? false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    }
  };
}

describe("bounded repair control driver", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("extends the existing control action result for the exact run command", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: 2,
      readinessKind: "waiting_external",
      stateKind: "waiting_for_result"
    }));
    const session = {
      ...createSession({ sessionId: "session_control", runId: "run_driver", agentCommand: ["agent"] }),
      runRoot: "/run",
      workspaceRoot: "/workspace"
    };

    const results = await executeControlAction(session, { kind: "run" }, {});

    expect(results.operation).toBe("run");
    if (results.operation !== "run" || results.output !== "completed") return;
    expect(results.result?.result).toMatchObject({
      operation: "run",
      status: "paused",
      stopReason: "waiting_external"
    });
    expect(Object.keys(results).sort()).toEqual(["operation", "output", "result"]);
  });

  it("pauses an absent loop and directs the operator to start", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: null,
      readinessKind: "failed",
      status: "failed",
      reason: "repair_control_absent",
      stateKind: null
    }));

    const result = await runRepairControlDriver(input("run"));

    expect(result.result).toMatchObject({
      status: "paused",
      stopReason: "start_required",
      nextOperatorControl: "/np start",
      stepsPerformed: 0,
      finalCommittedSequence: null
    });
    expect(operations.advance).not.toHaveBeenCalled();
    expect(operations.execute).not.toHaveBeenCalled();
  });

  it("commits one generation and restores fresh readiness before pausing", async () => {
    operations.observe
      .mockResolvedValueOnce(readiness({ sequence: 4, readinessKind: "advance_ready" }))
      .mockResolvedValueOnce(readiness({
        sequence: 5,
        readinessKind: "waiting_external",
        stateKind: "waiting_for_result"
      }));
    operations.advance.mockResolvedValue(committed(5, "waiting_for_result"));

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(2);
    expect(operations.advance).toHaveBeenCalledTimes(1);
    expect(result.result).toMatchObject({
      status: "paused",
      stopReason: "waiting_external",
      stepsPerformed: 1,
      generationsCommitted: 1,
      finalCommittedSequence: 5
    });
  });

  it("fails closed when a successful action leaves the same exact identity active", async () => {
    const selected = readiness({
      sequence: 7,
      readinessKind: "execute_ready",
      intentKind: "prepare_repair",
      identity: { kind: "repair_packet", gateId: "gate_one" },
      stateKind: "needs_repair"
    });
    operations.observe.mockResolvedValue(selected);
    operations.execute.mockResolvedValue(action({
      status: "executed",
      canonicalMutation: "repair_created"
    }));

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(2);
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(result.result).toMatchObject({
      status: "failed",
      stopReason: "no_progress",
      stepsPerformed: 1,
      actionsExecuted: 1,
      finalCommittedSequence: 7
    });
  });

  it.each([
    {
      name: "different execute identity",
      next: readiness({
        sequence: 7,
        readinessKind: "execute_ready",
        intentKind: "prepare_repair",
        identity: { kind: "repair_packet", gateId: "gate_two" },
        stateKind: "needs_repair"
      }),
      execution: action({ status: "executed", canonicalMutation: "repair_created" }),
      actionsExecuted: 1,
      actionsReused: 0
    },
    {
      name: "external wait",
      next: readiness({ sequence: 7, readinessKind: "waiting_external", stateKind: "waiting_for_result" }),
      execution: action({ status: "executed", canonicalMutation: "repair_created" }),
      actionsExecuted: 1,
      actionsReused: 0
    },
    {
      name: "approval pause",
      next: readiness({ sequence: 7, readinessKind: "approval_required", stateKind: "needs_repair" }),
      execution: action({ status: "executed", canonicalMutation: "repair_created" }),
      actionsExecuted: 1,
      actionsReused: 0
    },
    {
      name: "terminal state",
      next: readiness({ sequence: 7, readinessKind: "terminal", stateKind: "completion_candidate" }),
      execution: action({ status: "executed", canonicalMutation: "repair_created" }),
      actionsExecuted: 1,
      actionsReused: 0
    },
    {
      name: "failed readiness",
      next: readiness({
        sequence: 7,
        readinessKind: "failed",
        status: "failed",
        reason: "repair_control_snapshot_changed",
        stateKind: "needs_repair"
      }),
      execution: action({ status: "executed", canonicalMutation: "repair_created" }),
      actionsExecuted: 1,
      actionsReused: 0
    },
    {
      name: "canonical reuse without advancement readiness",
      next: readiness({ sequence: 7, readinessKind: "waiting_external", stateKind: "waiting_for_result" }),
      execution: action({
        status: "already_satisfied",
        canonicalMutation: "repair_reused",
        executionPerformed: false
      }),
      actionsExecuted: 0,
      actionsReused: 1
    }
  ])("fails closed after a completed action followed by $name", async (entry) => {
    const selected = readiness({
      sequence: 7,
      readinessKind: "execute_ready",
      intentKind: "prepare_repair",
      identity: { kind: "repair_packet", gateId: "gate_one" },
      stateKind: "needs_repair"
    });
    operations.observe
      .mockResolvedValueOnce(selected)
      .mockResolvedValueOnce(entry.next);
    operations.execute.mockResolvedValue(entry.execution);

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(2);
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(operations.advance).not.toHaveBeenCalled();
    expect(result.result).toMatchObject({
      status: "failed",
      stopReason: "no_progress",
      stepsPerformed: 1,
      actionsExecuted: entry.actionsExecuted,
      actionsReused: entry.actionsReused,
      finalCommittedSequence: 7
    });
  });

  it("counts a failed action as one step and does not try again", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: 3,
      readinessKind: "execute_ready",
      intentKind: "prepare_repair",
      identity: { kind: "repair_packet", gateId: "gate_one" },
      stateKind: "needs_repair"
    }));
    operations.execute.mockResolvedValue(action({ status: "failed" }));

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(1);
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(result.result).toMatchObject({
      status: "failed",
      stopReason: "action_failed",
      stepsPerformed: 1,
      actionsExecuted: 0,
      actionsReused: 0
    });
  });

  it("fails closed when advancement does not return the next exact sequence", async () => {
    operations.observe.mockResolvedValue(readiness({ sequence: 9, readinessKind: "advance_ready" }));
    operations.advance.mockResolvedValue(committed(11));

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(1);
    expect(operations.advance).toHaveBeenCalledTimes(1);
    expect(result.result).toMatchObject({
      status: "failed",
      stopReason: "no_progress",
      stepsPerformed: 1,
      generationsCommitted: 1,
      finalCommittedSequence: 9
    });
  });

  it("stops after a committed generation when release settlement is uncertain", async () => {
    operations.observe.mockResolvedValue(readiness({ sequence: 5, readinessKind: "advance_ready" }));
    operations.advance.mockResolvedValue({
      ...committed(6),
      releaseSettlement: "ownership_lost",
      recoveryRequired: false
    });

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(1);
    expect(operations.advance).toHaveBeenCalledTimes(1);
    expect(result.result).toMatchObject({
      status: "failed",
      stopReason: "ownership_lost",
      stepsPerformed: 1,
      generationsCommitted: 1,
      mutationPerformed: true
    });
  });

  it("pauses for explicit approval and terminates a stopped loop without operations", async () => {
    operations.observe.mockResolvedValueOnce(readiness({
      sequence: 4,
      readinessKind: "approval_required",
      stateKind: "needs_repair"
    }));
    const approval = await runRepairControlDriver(input("run"));

    expect(approval.result).toMatchObject({
      status: "paused",
      stopReason: "approval_required",
      nextOperatorControl: "/np approve",
      stepsPerformed: 0
    });

    operations.observe.mockResolvedValueOnce(readiness({
      sequence: 5,
      readinessKind: "terminal",
      stateKind: "stopped"
    }));
    const terminal = await runRepairControlDriver(input("run"));

    expect(terminal.result).toMatchObject({
      status: "terminal",
      stopReason: "terminal",
      finalStateKind: "stopped",
      stepsPerformed: 0
    });
    expect(operations.advance).not.toHaveBeenCalled();
    expect(operations.execute).not.toHaveBeenCalled();
  });

  it("stops on a reconciliation attempt including canonical reuse", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: 6,
      readinessKind: "execute_ready",
      intentKind: "reconcile_result",
      identity: { kind: "reconciliation", repairResultRecordId: "result_one" },
      stateKind: "reconciliation_required"
    }));
    operations.execute.mockResolvedValueOnce(action({
      status: "executed",
      canonicalMutation: "reconciliation_attempt_stored",
      executionPerformed: true
    }));

    const stored = await runRepairControlDriver(input("run"));

    expect(stored.result).toMatchObject({
      status: "paused",
      stopReason: "reconciliation_attempt",
      stepsPerformed: 1,
      actionsExecuted: 1
    });
    expect(operations.observe).toHaveBeenCalledTimes(1);

    operations.observe.mockClear();
    operations.observe.mockResolvedValue(readiness({
      sequence: 6,
      readinessKind: "execute_ready",
      intentKind: "reconcile_result",
      identity: { kind: "reconciliation", repairResultRecordId: "result_one" },
      stateKind: "reconciliation_required"
    }));
    const reusedExecution = action({
      status: "already_satisfied",
      canonicalMutation: "repair_reused",
      executionPerformed: false
    });
    reusedExecution.result.canonicalMutation = "reconciliation_attempt_reused";
    operations.execute.mockResolvedValueOnce(reusedExecution);

    const reused = await runRepairControlDriver(input("run"));

    expect(reused.result).toMatchObject({
      status: "paused",
      stopReason: "reconciliation_attempt",
      stepsPerformed: 1,
      actionsReused: 1
    });
    expect(operations.observe).toHaveBeenCalledTimes(1);
  });

  it("preserves an unknown delivery update and stops after one action", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: 2,
      readinessKind: "execute_ready",
      intentKind: "send_repair",
      identity: { kind: "repair_delivery", repairPacketId: "repair_one", deliveryId: "delivery_one" },
      stateKind: "needs_repair"
    }));
    operations.execute.mockResolvedValue({
      result: {
        operation: "execute",
        status: "unknown",
        reason: "exact_delivery_unknown",
        message: "the exact delivery outcome is unknown",
        readinessKind: "execute_ready",
        actionKind: "send_repair",
        requiredCanonicalIdentity: {
          kind: "repair_delivery",
          repairPacketId: "repair_one",
          deliveryId: "delivery_one"
        },
        executionPerformed: false,
        generationCommitted: false,
        canonicalMutation: "repair_delivery_reused_unknown",
        quarantineRequired: true,
        recoveryRequired: true,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      sessionUpdate: {
        kind: "delivery",
        delivery: { deliveryId: "delivery_one", packetType: "repair", deliveryStatus: "unknown" }
      }
    });

    const result = await runRepairControlDriver(input("run"));

    expect(result).toMatchObject({
      result: {
        status: "unknown",
        stopReason: "unknown_delivery",
        stepsPerformed: 1,
        actionsReused: 1,
        quarantineRequired: true,
        recoveryRequired: true
      },
      sessionUpdate: {
        kind: "delivery",
        delivery: { deliveryId: "delivery_one", deliveryStatus: "unknown" }
      }
    });
    expect(operations.observe).toHaveBeenCalledTimes(1);
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(operations.advance).not.toHaveBeenCalled();
  });

  it("alternates one selected action and one generation using fresh readiness", async () => {
    const selected = readiness({
      sequence: 1,
      readinessKind: "execute_ready",
      intentKind: "prepare_repair",
      identity: { kind: "repair_packet", gateId: "gate_one" },
      stateKind: "needs_repair"
    });
    operations.observe
      .mockResolvedValueOnce(selected)
      .mockResolvedValueOnce(readiness({
        sequence: 1,
        readinessKind: "advance_ready",
        stateKind: "needs_repair"
      }))
      .mockResolvedValueOnce(readiness({
        sequence: 2,
        readinessKind: "waiting_external",
        stateKind: "waiting_for_result"
      }));
    operations.execute.mockResolvedValue(action({
      status: "executed",
      canonicalMutation: "repair_created"
    }));
    operations.advance.mockResolvedValue(committed(2, "waiting_for_result"));

    const result = await runRepairControlDriver(input("run"));

    expect(operations.execute).toHaveBeenCalledWith(expect.objectContaining({ readiness: selected }));
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(operations.advance).toHaveBeenCalledTimes(1);
    expect(operations.observe).toHaveBeenCalledTimes(3);
    expect(result.result).toMatchObject({
      status: "paused",
      stopReason: "waiting_external",
      stepsPerformed: 2,
      actionsExecuted: 1,
      generationsCommitted: 1,
      finalCommittedSequence: 2
    });
  });

  it("threads the active session into readiness and exposes the native repair handoff action", async () => {
    operations.observe.mockResolvedValue(readiness({
      sequence: 2,
      readinessKind: "execute_ready",
      intentKind: "send_repair",
      identity: { kind: "repair_delivery", repairPacketId: "repair_native" },
      stateKind: "needs_repair"
    }));
    operations.execute.mockResolvedValue({
      result: {
        operation: "execute",
        status: "blocked",
        reason: "repair_handoff_required",
        message: "native terminal repair delivery requires an explicit operator handoff",
        readinessKind: "execute_ready",
        actionKind: "send_repair",
        requiredCanonicalIdentity: {
          kind: "repair_delivery",
          repairPacketId: "repair_native"
        },
        executionPerformed: false,
        generationCommitted: false,
        canonicalMutation: null,
        nextControl: "/np handoff repair",
        quarantineRequired: false,
        recoveryRequired: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    });

    const native = {
      ...input("run"),
      agentSessionTransport: {
        kind: "terminal" as const,
        inputOwnership: "terminal_bytes" as const
      }
    };
    const result = await runRepairControlDriver(native);

    expect(operations.observe).toHaveBeenCalledWith({
      runRoot: "/run",
      runId: "run_driver",
      sessionId: "session_driver"
    });
    expect(result.result).toMatchObject({
      status: "paused",
      stopReason: "action_blocked",
      nextOperatorControl: "/np handoff repair",
      stepsPerformed: 1,
      actionsExecuted: 0,
      mutationPerformed: false,
      executionPerformed: false
    });
  });

  it("continues an accepted result through reconciliation to a completion candidate", async () => {
    const reconcileReady = readiness({
      sequence: 4,
      readinessKind: "execute_ready",
      intentKind: "reconcile_result",
      identity: { kind: "reconciliation", repairResultRecordId: "result_one" },
      stateKind: "reconciliation_required"
    });
    operations.observe
      .mockResolvedValueOnce(readiness({
        sequence: 3,
        readinessKind: "advance_ready",
        stateKind: "waiting_for_result"
      }))
      .mockResolvedValueOnce(reconcileReady)
      .mockResolvedValueOnce(readiness({
        sequence: 4,
        readinessKind: "advance_ready",
        stateKind: "reconciliation_required"
      }))
      .mockResolvedValueOnce(readiness({
        sequence: 5,
        readinessKind: "terminal",
        stateKind: "completion_candidate"
      }));
    operations.advance
      .mockResolvedValueOnce({
        ...committed(4, "reconciliation_required"),
        previousStateKind: "waiting_for_result",
        nextStateKind: "reconciliation_required"
      })
      .mockResolvedValueOnce({
        ...committed(5),
        previousStateKind: "reconciliation_required",
        nextStateKind: "completion_candidate"
      });
    const reconciliation = action({
      status: "executed",
      canonicalMutation: "repair_created",
      executionPerformed: true
    });
    reconciliation.result.actionKind = "reconcile_result";
    reconciliation.result.canonicalMutation = "reconciliation_stored";
    operations.execute.mockResolvedValue(reconciliation);

    const result = await runRepairControlDriver(input("run"));

    expect(result.result).toMatchObject({
      status: "terminal",
      stopReason: "terminal",
      stepsPerformed: 3,
      generationsCommitted: 2,
      actionsExecuted: 1,
      finalStateKind: "completion_candidate",
      finalCommittedSequence: 5,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    expect(operations.advance).toHaveBeenCalledTimes(2);
    expect(operations.execute).toHaveBeenCalledTimes(1);
    expect(operations.execute).toHaveBeenCalledWith(expect.objectContaining({ readiness: reconcileReady }));
  });

  it("stops once on busy, ownership loss, recovery, and failed readiness", async () => {
    const cases = [
      { reason: "repair_control_busy", recoveryRequired: false, status: "not_ready" as const },
      { reason: "ownership_lost", recoveryRequired: false, status: "failed" as const },
      { reason: "admission_settlement_unconfirmed", recoveryRequired: true, status: "failed" as const }
    ];
    for (const entry of cases) {
      vi.resetAllMocks();
      operations.observe.mockResolvedValue(readiness({ sequence: 2, readinessKind: "advance_ready" }));
      operations.advance.mockResolvedValue({
        status: entry.status,
        reason: entry.reason,
        message: entry.reason,
        durableMutation: "not_committed",
        releaseSettlement: "not_acquired",
        recoveryRequired: entry.recoveryRequired,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      });

      const result = await runRepairControlDriver(input("run"));

      expect(operations.advance, entry.reason).toHaveBeenCalledTimes(1);
      expect(operations.observe, entry.reason).toHaveBeenCalledTimes(1);
      expect(operations.execute, entry.reason).not.toHaveBeenCalled();
      expect(result.result, entry.reason).toMatchObject({
        status: entry.status === "not_ready" ? "paused" : "failed",
        stepsPerformed: 0,
        recoveryRequired: entry.recoveryRequired
      });
    }

    vi.resetAllMocks();
    operations.observe.mockResolvedValue(readiness({
      sequence: 2,
      readinessKind: "failed",
      status: "failed",
      reason: "repair_control_snapshot_changed"
    }));
    const failed = await runRepairControlDriver(input("run"));
    expect(failed.result).toMatchObject({
      status: "failed",
      stopReason: "readiness_failed",
      stepsPerformed: 0
    });
    expect(operations.advance).not.toHaveBeenCalled();
    expect(operations.execute).not.toHaveBeenCalled();

    vi.resetAllMocks();
    operations.observe.mockResolvedValue(readiness({
      sequence: 2,
      readinessKind: "failed",
      status: "failed",
      reason: "repair_control_recovery_retention_unconfirmed"
    }));
    const uncertain = await runRepairControlDriver(input("run"));
    expect(uncertain.result).toMatchObject({
      status: "failed",
      stopReason: "settlement_uncertain",
      recoveryRequired: true,
      stepsPerformed: 0
    });
  });

  it("reports an unknown non-committed advancement without retrying", async () => {
    operations.observe.mockResolvedValue(readiness({ sequence: 8, readinessKind: "advance_ready" }));
    operations.advance.mockResolvedValue({
      status: "failed",
      reason: "repair_control_mutation_unknown",
      message: "the generation mutation outcome is unknown",
      durableMutation: "unknown",
      releaseSettlement: "confirmed",
      recoveryRequired: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });

    const result = await runRepairControlDriver(input("run"));

    expect(operations.observe).toHaveBeenCalledTimes(1);
    expect(operations.advance).toHaveBeenCalledTimes(1);
    expect(operations.execute).not.toHaveBeenCalled();
    expect(result.result).toMatchObject({
      status: "unknown",
      stopReason: "settlement_uncertain",
      stepsPerformed: 0,
      generationsCommitted: 0,
      mutationPerformed: true,
      recoveryRequired: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
  });

  it("stops at sixteen committed steps after a final fresh observation", async () => {
    let sequence = 0;
    operations.observe.mockImplementation(async () => readiness({
      sequence,
      readinessKind: "advance_ready",
      stateKind: sequence === 0 ? "initialized" : "needs_repair"
    }));
    operations.advance.mockImplementation(async () => {
      sequence += 1;
      return committed(sequence);
    });

    const result = await runRepairControlDriver(input("run"));

    expect(operations.advance).toHaveBeenCalledTimes(16);
    expect(operations.execute).not.toHaveBeenCalled();
    expect(operations.observe).toHaveBeenCalledTimes(17);
    expect(result.result).toMatchObject({
      status: "limit_reached",
      stopReason: "step_ceiling",
      stepsPerformed: 16,
      generationsCommitted: 16,
      finalCommittedSequence: 16
    });
  });

  it("reports a mandatory pause reached by the sixteenth step before the ceiling", async () => {
    let sequence = 0;
    operations.observe.mockImplementation(async () => sequence === 16
      ? readiness({
          sequence,
          readinessKind: "waiting_external",
          stateKind: "waiting_for_result"
        })
      : readiness({
          sequence,
          readinessKind: "advance_ready",
          stateKind: sequence === 0 ? "initialized" : "needs_repair"
        }));
    operations.advance.mockImplementation(async () => {
      sequence += 1;
      return committed(
        sequence,
        sequence === 16 ? "waiting_for_result" : "needs_repair"
      );
    });

    const result = await runRepairControlDriver(input("run"));

    expect(operations.advance).toHaveBeenCalledTimes(16);
    expect(operations.observe).toHaveBeenCalledTimes(17);
    expect(result.result).toMatchObject({
      status: "paused",
      stopReason: "waiting_external",
      stepsPerformed: 16,
      finalCommittedSequence: 16
    });
  });
});
