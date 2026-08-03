import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, markAttached, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorControl,
  type ControlExecutionRuntime
} from "../../../src/adapters/cli-supervisor/control-execution.js";
import type { ControlActionResult } from "../../../src/adapters/cli-supervisor/control-actions.js";
import type { SupervisorPublicationCommandResult } from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import type { SupervisorProofPreviewResult } from "../../../src/adapters/cli-supervisor/proof-preview/execution.js";
import type { RepairControlDriverExecution } from "../../../src/adapters/cli-supervisor/repair-control/driver.js";

const mocks = vi.hoisted(() => ({
  executeControlAction: vi.fn()
}));

vi.mock("../../../src/adapters/cli-supervisor/control-actions.js", () => ({
  executeControlAction: mocks.executeControlAction
}));

type PublicationOperation = "publish" | "recover_publication";
type PublicationAction = Extract<ControlActionResult, { operation: PublicationOperation }>;

function runtime(session: SupervisorSession): ControlExecutionRuntime {
  return {
    session,
    agentSession: null,
    isInputClosed: () => false,
    isSettled: () => false,
    childInputFailed: () => false,
    childSettlementSignal: new AbortController().signal,
    runMutation: async <T>(work: () => Promise<T>) => work(),
    options: { allowMissingOwnershipForTests: true }
  };
}

function publicationAction(
  operation: PublicationOperation,
  session: SupervisorSession,
  operationOutcome: SupervisorPublicationCommandResult["operationOutcome"],
  durableMutationPerformed: boolean
): PublicationAction {
  return {
    operation,
    output: "completed",
    result: {
      operation,
      operationOutcome,
      storeStatus: operationOutcome === "succeeded" ? "published" : "not_attempted",
      storeReason: null,
      inspectionStatus: "not_inspected",
      mutationRestriction: "none",
      recoveryRequired: false,
      message: `publication_${operationOutcome}`,
      session,
      durableMutationPerformed
    }
  };
}

function previewAction(
  status: SupervisorProofPreviewResult["status"],
  quarantineRequired = false
): Extract<ControlActionResult, { operation: "preview" }> {
  return {
    operation: "preview",
    output: "completed",
    result: {
      operation: "proof_preview",
      status,
      reason: status === "evaluated"
        ? null
        : status === "stale"
          ? "preview_became_stale"
          : status === "blocked"
            ? "not_configured"
            : "proof_evaluation_failed",
      message: `preview_${status}`,
      previewId: null,
      runId: "run_preview_mapping",
      admissionSourceId: null,
      admissionAttemptId: null,
      projectedEvidenceCount: 0,
      blockedEvidenceCount: 0,
      baselineVerdictStatus: null,
      integratedVerdictStatus: null,
      newlySatisfiedObligationIds: [],
      stillOpenObligationIds: [],
      regressedObligationIds: [],
      previewAuditStatus: "not_run",
      canonicalDurableFailureReason: null,
      mutationPerformed: false,
      proofArtifactsWritten: false,
      finalizationAllowed: false,
      quarantineRequired
    }
  };
}

function driverAction(input: {
  status: RepairControlDriverExecution["result"]["status"];
  mutationPerformed: boolean;
  stopReason: RepairControlDriverExecution["result"]["stopReason"];
}): Extract<ControlActionResult, { operation: "run" }> {
  return {
    operation: "run",
    output: "completed",
    result: {
      result: {
        operation: "run",
        status: input.status,
        stopReason: input.stopReason,
        message: `driver_${input.status}`,
        stepsPerformed: input.mutationPerformed ? 1 : 0,
        generationsCommitted: input.mutationPerformed ? 1 : 0,
        actionsExecuted: 0,
        actionsReused: 0,
        finalReadinessKind: "advance_ready",
        finalStateKind: "needs_repair",
        finalCommittedSequence: input.mutationPerformed ? 1 : 0,
        nextOperatorControl: null,
        quarantineRequired: false,
        recoveryRequired: input.status === "unknown",
        mutationPerformed: input.mutationPerformed,
        executionPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    }
  };
}

describe("shared Supervisor publication control execution", () => {
  beforeEach(() => {
    mocks.executeControlAction.mockReset();
  });

  it.each([
    ["succeeded with durable mutation", "succeeded", true, "completed", "completed"],
    ["succeeded without durable mutation", "succeeded", false, "completed", "not_started"],
    ["blocked before publication", "blocked", false, "blocked", "not_started"],
    ["failed before publication", "failed", false, "execution_failed", "not_started"],
    ["failed after durable mutation", "failed", true, "execution_failed", "completed"],
    ["restricted before durable mutation", "restricted", false, "execution_uncertain", "not_started"],
    ["restricted after a possible durable mutation", "restricted", true, "execution_uncertain", "may_have_occurred"]
  ] as const)(
    "projects publication outcome: %s",
    async (_label, operationOutcome, durableMutationPerformed, status, mutation) => {
      const session = markAttached(createSession({
        sessionId: "session_publication_mapping",
        runId: "run_publication_mapping",
        agentCommand: ["agent"]
      }));
      mocks.executeControlAction.mockResolvedValueOnce(
        publicationAction("publish", session, operationOutcome, durableMutationPerformed)
      );

      const result = await executeSupervisorControl({
        request: { kind: "command", command: "/np", args: ["publish"] },
        runtime: runtime(session)
      });

      expect(result).toMatchObject({
        kind: "control",
        operation: "publish",
        status,
        mutation
      });
    }
  );

  it("projects recover publication uncertainty through the same boundary", async () => {
    const session = markAttached(createSession({
      sessionId: "session_recover_mapping",
      runId: "run_recover_mapping",
      agentCommand: ["agent"]
    }));
    mocks.executeControlAction.mockResolvedValueOnce(
      publicationAction("recover_publication", session, "restricted", true)
    );

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["recover", "publication"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "recover_publication",
      status: "execution_uncertain",
      mutation: "may_have_occurred"
    });
  });

  it.each([
    ["evaluated", "completed", "not_started"],
    ["blocked", "blocked", "not_started"],
    ["failed", "execution_failed", "not_started"],
    ["stale", "blocked", "not_started"]
  ] as const)("projects proof preview %s without durable mutation", async (previewStatus, status, mutation) => {
    const session = markAttached(createSession({
      sessionId: `session_preview_mapping_${previewStatus}`,
      runId: `run_preview_mapping_${previewStatus}`,
      agentCommand: ["agent"]
    }));
    mocks.executeControlAction.mockResolvedValueOnce(previewAction(previewStatus));

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["preview"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "preview",
      status,
      mutation,
      durableMutationOutcome: "not_started"
    });
    expect(result.messages[0]).toContain(`previewStatus=${previewStatus}`);
  });

  it("keeps proof preview quarantine separate from durable mutation", async () => {
    const session = markAttached(createSession({
      sessionId: "session_preview_quarantine_mapping",
      runId: "run_preview_quarantine_mapping",
      agentCommand: ["agent"]
    }));
    mocks.executeControlAction.mockResolvedValueOnce(previewAction("failed", true));

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["preview"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      status: "execution_failed",
      mutation: "not_started",
      sessionProjectionChanged: true
    });
    expect(result.session.durableStateValid).toBe(false);
  });

  it("preserves a known operation for command-invalid handling", async () => {
    const session = markAttached(createSession({
      sessionId: "session_command_invalid_mapping",
      runId: "run_command_invalid_mapping",
      agentCommand: ["agent"]
    }));

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["run", "unexpected"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      status: "rejected",
      operation: "run",
      mutation: "not_started"
    });
  });

  it.each([
    ["paused", false, "waiting_external", "blocked", "not_started"],
    ["terminal", false, "terminal", "blocked", "not_started"],
    ["failed", false, "action_failed", "execution_failed", "not_started"],
    ["unknown", true, "unknown_delivery", "execution_uncertain", "may_have_occurred"],
    ["limit_reached", false, "step_ceiling", "blocked", "not_started"],
    ["limit_reached", true, "step_ceiling", "blocked", "completed"],
    ["paused", true, "waiting_external", "blocked", "completed"],
    ["terminal", true, "terminal", "blocked", "completed"],
    ["failed", true, "action_failed", "execution_failed", "completed"],
    ["failed", true, "settlement_uncertain", "execution_failed", "uncertain"]
  ] as const)("projects bounded repair result %s with mutation=%s", async (driverStatus, mutationPerformed, stopReason, status, mutation) => {
    const session = markAttached(createSession({
      sessionId: `session_driver_mapping_${driverStatus}_${mutationPerformed}_${stopReason}`,
      runId: `run_driver_mapping_${driverStatus}_${mutationPerformed}_${stopReason}`,
      agentCommand: ["agent"]
    }));
    mocks.executeControlAction.mockResolvedValueOnce(driverAction({
      status: driverStatus,
      mutationPerformed,
      stopReason
    }));

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["run"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "run",
      status,
      mutation,
      durableMutationOutcome: mutation
    });
  });

  it("does not project a missing mutating action as a completed mutation", async () => {
    const session = markAttached(createSession({
      sessionId: "session_missing_action",
      runId: "run_missing_action",
      agentCommand: ["agent"]
    }));
    const action: ControlActionResult = { operation: "checkpoint", output: "missing" };
    mocks.executeControlAction.mockResolvedValueOnce(action);

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["checkpoint"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "checkpoint",
      status: "blocked",
      mutation: "not_started"
    });
  });

  it("does not project a failed pre-write action as a completed mutation", async () => {
    const session = markAttached(createSession({
      sessionId: "session_failed_action",
      runId: "run_failed_action",
      agentCommand: ["agent"]
    }));
    const action: ControlActionResult = {
      operation: "checkpoint",
      output: "completed",
      result: {
        status: "failed",
        reason: "checkpoint_write_failed",
        message: "checkpoint write failed",
        proofEvidence: false
      }
    };
    mocks.executeControlAction.mockResolvedValueOnce(action);

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["checkpoint"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "checkpoint",
      status: "execution_failed",
      mutation: "not_started"
    });
  });

  it("projects an unknown admission write as possibly occurred, not completed", async () => {
    const session = markAttached(createSession({
      sessionId: "session_admission_unknown_mapping",
      runId: "run_admission_unknown_mapping",
      agentCommand: ["agent"]
    }));
    const action: ControlActionResult = {
      operation: "admit",
      output: "completed",
      result: {
        operation: "supervisor_admission",
        status: "failed",
        reason: "supervisor_admission_write_unknown",
        message: "admission write outcome is unknown",
        attemptId: null,
        decision: null,
        eligibility: null,
        admittedCount: 0,
        rejectedCount: 0,
        auditStatus: null,
        mutationPerformed: true,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    };
    mocks.executeControlAction.mockResolvedValueOnce(action);

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["admit"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "admit",
      status: "execution_uncertain",
      mutation: "may_have_occurred"
    });
  });

  it("projects an unknown repair-control generation write as possibly occurred", async () => {
    const session = markAttached(createSession({
      sessionId: "session_repair_driver_unknown_mapping",
      runId: "run_repair_driver_unknown_mapping",
      agentCommand: ["agent"]
    }));
    const action: ControlActionResult = {
      operation: "run",
      output: "completed",
      result: {
        result: {
          operation: "run",
          status: "unknown",
          stopReason: "settlement_uncertain",
          message: "generation write outcome is unknown",
          stepsPerformed: 1,
          generationsCommitted: 1,
          actionsExecuted: 0,
          actionsReused: 0,
          finalReadinessKind: "advance_ready",
          finalStateKind: "needs_repair",
          finalCommittedSequence: 1,
          nextOperatorControl: null,
          quarantineRequired: false,
          recoveryRequired: true,
          mutationPerformed: true,
          executionPerformed: false,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      }
    };
    mocks.executeControlAction.mockResolvedValueOnce(action);

    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["run"] },
      runtime: runtime(session)
    });

    expect(result).toMatchObject({
      kind: "control",
      operation: "run",
      status: "execution_uncertain",
      mutation: "may_have_occurred"
    });
  });
});
