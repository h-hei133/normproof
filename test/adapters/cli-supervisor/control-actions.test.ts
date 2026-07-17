import { describe, expect, it } from "vitest";
import {
  executeControlAction,
  type ControlActionResult
} from "../../../src/adapters/cli-supervisor/control-actions.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const session = createSession({
  sessionId: "session_action_result",
  runId: "run_action_result",
  agentCommand: ["node", "agent.js"]
});

describe("supervisor control action result", () => {
  it("returns one discriminated result for a read-only operation", async () => {
    const result = await executeControlAction(session, { kind: "status" }, {});
    expect(result).toEqual({ operation: "status" });
    expect(Object.keys(result)).toEqual(["operation"]);
  });

  it("returns only the matching checkpoint result", async () => {
    const result = await executeControlAction(session, { kind: "checkpoint" }, {});
    expect(result).toEqual({
      operation: "checkpoint",
      result: {
        status: "failed",
        reason: "workspace_root_missing",
        message: "workspaceRoot is required for checkpoint storage",
        proofEvidence: false
      }
    });
    expect(result).not.toHaveProperty("verificationResult");
    expect(result).not.toHaveProperty("repairControlActionResult");
  });

  it("keeps configuration state inside the matching verification result", async () => {
    const result = await executeControlAction(
      session,
      { kind: "verify", commandId: "typecheck" },
      {}
    );
    expect(result).toEqual({ operation: "verify", verificationConfigured: false });
  });

  it("exposes a closed operation discriminant", () => {
    const result = { operation: "exit" } satisfies ControlActionResult;
    expect(result.operation).toBe("exit");
  });
});
