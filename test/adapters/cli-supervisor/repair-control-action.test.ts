import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RepairControlPolicy } from "../../../src/runtime/repair-control/index.js";

const operations = vi.hoisted(() => ({
  start: vi.fn(),
  next: vi.fn(),
  approve: vi.fn(),
  stop: vi.fn()
}));

vi.mock("../../../src/runtime/repair-control/index.js", () => ({
  startRepairControl: operations.start,
  advanceRepairControl: operations.next,
  approveRepairControl: operations.approve,
  stopRepairControl: operations.stop
}));

import { executeRepairControlAction } from "../../../src/adapters/cli-supervisor/repair-control/action.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { createSession, markAttached } from "../../../src/adapters/cli-supervisor/session.js";

const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

const committed = {
  status: "committed" as const,
  loopId: "loop_action",
  committedSequence: 1,
  previousStateKind: "initialized" as const,
  nextStateKind: "needs_repair" as const,
  intentKinds: ["prepare_repair" as const],
  durableMutation: "committed" as const,
  releaseSettlement: "confirmed" as const,
  recoveryRequired: false,
  proofEvidence: false as const,
  proofTruth: false as const,
  finalizationAllowed: false as const
};

function control(...args: string[]) {
  return { kind: "control" as const, command: "/np", args, raw: ["/np", ...args].join(" ") };
}

describe("repair control supervisor action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const operation of Object.values(operations)) operation.mockResolvedValue(committed);
  });

  it("calls one stable operation for each exact command without supplying time", async () => {
    const cases = [
      ["start", operations.start, { runRoot: "/run", runId: "run_action", policy }],
      ["next", operations.next, { runRoot: "/run", runId: "run_action" }],
      ["approve", operations.approve, { runRoot: "/run", runId: "run_action" }],
      ["stop", operations.stop, { runRoot: "/run", runId: "run_action" }]
    ] as const;

    for (const [name, operation, expectedInput] of cases) {
      vi.clearAllMocks();
      const result = await executeRepairControlAction({
        control: control(name),
        runRoot: "/run",
        runId: "run_action",
        policy
      });
      expect(result).toMatchObject({ operation: name, result: committed, executionPerformed: false });
      expect(operation).toHaveBeenCalledTimes(1);
      expect(operation).toHaveBeenCalledWith(expectedInput);
      expect(Object.values(operations).reduce((total, item) => total + item.mock.calls.length, 0)).toBe(1);
    }
  });

  it("rejects additional arguments and ignores a missing action before runtime", async () => {
    for (const name of ["start", "next", "approve", "stop"] as const) {
      const result = await executeRepairControlAction({
        control: control(name, "extra"),
        runRoot: "/run",
        runId: "run_action",
        policy
      });
      expect(result).toMatchObject({
        operation: name,
        result: { status: "failed", reason: "repair_control_command_invalid", durableMutation: "not_committed" },
        executionPerformed: false
      });
    }
    expect(await executeRepairControlAction({
      control: control(),
      runRoot: "/run",
      runId: "run_action",
      policy
    })).toBeUndefined();
    expect(Object.values(operations).every((operation) => operation.mock.calls.length === 0)).toBe(true);
  });

  it("returns a bounded failure without mutation when start has no configured policy", async () => {
    const result = await executeRepairControlAction({
      control: control("start"),
      runRoot: "/run",
      runId: "run_action"
    });
    expect(result).toMatchObject({
      operation: "start",
      result: {
        status: "failed",
        reason: "repair_control_not_configured",
        durableMutation: "not_committed",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      executionPerformed: false
    });
    expect(operations.start).not.toHaveBeenCalled();
  });

  it("uses the current session run root without requiring a workspace root", async () => {
    const session = markAttached(createSession({
      sessionId: "session_action_root",
      runId: "run_action_root",
      runRoot: "/current-run",
      agentCommand: ["agent"]
    }));
    const results = await executeControlAction(session, { kind: "next" }, {});
    expect(results.operation).toBe("next");
    if (results.operation !== "next") return;
    expect(results.result).toMatchObject({
      operation: "next",
      result: { status: "committed" }
    });
    expect(operations.next).toHaveBeenCalledWith({
      runRoot: "/current-run",
      runId: "run_action_root"
    });
  });
});
