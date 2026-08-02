import { describe, expect, it } from "vitest";
import { createSession, markAttached } from "../../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorControl,
  type ControlExecutionRuntime
} from "../../../src/adapters/cli-supervisor/control-execution.js";

function runtime(): ControlExecutionRuntime {
  const session = markAttached(createSession({
    sessionId: "session_shared",
    runId: "run_shared",
    agentCommand: ["agent"]
  }));
  return {
    session,
    agentSession: null,
    isInputClosed: () => false,
    isSettled: () => false,
    childInputFailed: () => false,
    childSettlementSignal: new AbortController().signal,
    runMutation: async <T>(work: () => Promise<T>) => work(),
    options: {}
  };
}

describe("shared Supervisor control execution", () => {
  it("uses the same parser and action boundary for a pipe line and local command", async () => {
    const pipe = await executeSupervisorControl({
      request: { kind: "line", line: "/np status\n" },
      runtime: runtime()
    });
    const local = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["status"] },
      runtime: runtime()
    });
    expect(pipe.kind).toBe("control");
    expect(local.kind).toBe("control");
    if (pipe.kind !== "control" || local.kind !== "control") return;
    expect(pipe.actionResult?.operation).toBe("status");
    expect(local.actionResult?.operation).toBe("status");
    expect(pipe.messages).toEqual(local.messages);
  });

  it("rejects malformed local commands before any mutation entry", async () => {
    let mutations = 0;
    const current = runtime();
    current.runMutation = async <T>(work: () => Promise<T>) => {
      mutations += 1;
      return work();
    };
    const result = await executeSupervisorControl({
      request: { kind: "command", command: "/np", args: ["unknown"] },
      runtime: current
    });
    expect(result.kind).toBe("control");
    if (result.kind !== "control") return;
    expect(result.status).toBe("rejected");
    expect(mutations).toBe(0);
  });

  it("does not forward ordinary input after durable mutation blocking", async () => {
    const current = runtime();
    current.session = { ...current.session, mutationsBlocked: true };

    const result = await executeSupervisorControl({
      request: { kind: "line", line: "ordinary input\n" },
      runtime: current
    });

    expect(result.kind).toBe("agent");
    if (result.kind !== "agent") return;
    expect(result.messages[0]).toContain("mutationsBlocked=true");
    expect(result.forward).toBe(false);
  });
});
