import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, markAttached, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorControl,
  type ControlExecutionRuntime
} from "../../../src/adapters/cli-supervisor/control-execution.js";
import type { ControlActionResult } from "../../../src/adapters/cli-supervisor/control-actions.js";
import type { SupervisorPublicationCommandResult } from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";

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
});
