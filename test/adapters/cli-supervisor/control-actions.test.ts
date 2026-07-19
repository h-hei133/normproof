import { readFile } from "node:fs/promises";
import { describe, expect, expectTypeOf, it } from "vitest";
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
  it("returns one matching completed output for every typed operation", async () => {
    const operations = [
      { kind: "status" },
      { kind: "preview" },
      { kind: "checkpoint" },
      { kind: "verify", commandId: "typecheck" },
      { kind: "gate" },
      { kind: "repair" },
      { kind: "send", packetType: "task" },
      { kind: "send", packetType: "repair" },
      { kind: "intake_repair", deliveryId: "delivery_one", resultFile: "result.json" },
      { kind: "intake_completion", claimFile: "claim.json" },
      { kind: "reconcile_repair", resultRecordId: "result_one" },
      { kind: "start" },
      { kind: "next" },
      { kind: "approve" },
      { kind: "stop" },
      { kind: "execute" },
      { kind: "run" },
      { kind: "exit" }
    ] as const;

    for (const operation of operations) {
      const result = await executeControlAction(session, operation, {});
      expect(result.operation).toBe(operation.kind);
      expect(result.output).toBe("completed");
      expect(result).not.toHaveProperty("checkpointResult");
      expect(result).not.toHaveProperty("repairControlActionResult");
    }
  });

  it("returns one discriminated result for a read-only operation", async () => {
    const result = await executeControlAction(session, { kind: "status" }, {});
    expect(result).toEqual({ operation: "status", output: "completed" });
    expect(Object.keys(result)).toEqual(["operation", "output"]);
  });

  it("returns one bounded proof preview result without configuration", async () => {
    const result = await executeControlAction(session, { kind: "preview" }, {});
    expect(result).toEqual({
      operation: "preview",
      output: "completed",
      result: {
        operation: "proof_preview",
        status: "blocked",
        reason: "not_configured",
        message: "proof preview not configured",
        previewId: null,
        runId: null,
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
        quarantineRequired: false
      }
    });
  });

  it("returns only the matching checkpoint result", async () => {
    const result = await executeControlAction(session, { kind: "checkpoint" }, {});
    expect(result).toEqual({
      operation: "checkpoint",
      output: "completed",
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
    expect(result).toEqual({
      operation: "verify",
      verificationConfigured: false,
      output: "completed"
    });
  });

  it("exposes a closed operation discriminant", () => {
    const result = { operation: "exit", output: "completed" } satisfies ControlActionResult;
    expect(result.operation).toBe("exit");
  });

  it("keeps status and exit output completed-only", async () => {
    expectTypeOf<Extract<ControlActionResult, { operation: "status" }>["output"]>()
      .toEqualTypeOf<"completed">();
    expectTypeOf<Extract<ControlActionResult, { operation: "exit" }>["output"]>()
      .toEqualTypeOf<"completed">();
    expectTypeOf<Extract<ControlActionResult, { operation: "verify"; verificationConfigured: false }>["output"]>()
      .toEqualTypeOf<"completed">();
    expectTypeOf<Extract<ControlActionResult, { operation: "gate"; verificationConfigured: false }>["output"]>()
      .toEqualTypeOf<"completed">();
    const source = await readFile("src/adapters/cli-supervisor/control-actions.ts", "utf8");
    expect(source).toContain('{ operation: "status"; output: "completed" }');
    expect(source).toContain('{ operation: "exit"; output: "completed" }');
  });
});
