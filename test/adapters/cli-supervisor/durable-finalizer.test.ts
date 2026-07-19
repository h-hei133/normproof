import { describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import type { ControlActionResult } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { classifyInputLine } from "../../../src/adapters/cli-supervisor/input-classifier.js";
import {
  createSession,
  markAttached,
  markDurableStateInvalid
} from "../../../src/adapters/cli-supervisor/session.js";
import { renderDurableMutationsBlocked } from "../../../src/adapters/cli-supervisor/control-output.js";
import type { RepairControlActionResult } from "../../../src/adapters/cli-supervisor/repair-control/action.js";
import type { RepairControlIntentExecution } from "../../../src/adapters/cli-supervisor/repair-control/execution.js";
import {
  diffDurableProjections,
  type DurableProcessProjection
} from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS
} from "../../../src/runtime/repair-control/model.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import {
  createEquivalentGateDecision,
  createInitializedRepairControlLoop
} from "../../runtime/repair-control/fixture.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import type { CompletionClaimIntakeResult } from "../../../src/runtime/agent-completion/index.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection
} from "../../../src/runtime/agent-delivery/index.js";
import { createBoundRunFixture } from "./active-run-fixture.js";

function control(line: string) {
  const classified = classifyInputLine(line);
  if (classified.kind !== "control") throw new Error("expected control");
  return classified;
}

const roots: string[] = [];
const repairControlPolicy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

const safeRepairControlFacts = {
  durableMutation: "not_committed" as const,
  releaseSettlement: "not_acquired" as const,
  recoveryRequired: false,
  proofEvidence: false as const,
  proofTruth: false as const,
  finalizationAllowed: false as const
};

function repairControlAction<Operation extends RepairControlActionResult["operation"]>(
  operation: Operation,
  result: Extract<RepairControlActionResult, { operation: Operation }>["result"]
): Extract<RepairControlActionResult, { operation: Operation }> {
  return { operation, result, executionPerformed: false } as Extract<
    RepairControlActionResult,
    { operation: Operation }
  >;
}

function completedRepairControlAction(action: RepairControlActionResult): ControlActionResult {
  switch (action.operation) {
    case "start":
      return { operation: "start", output: "completed", result: action };
    case "next":
      return { operation: "next", output: "completed", result: action };
    case "approve":
      return { operation: "approve", output: "completed", result: action };
    case "stop":
      return { operation: "stop", output: "completed", result: action };
  }
}

function repairControlExecution(
  status: RepairControlIntentExecution["result"]["status"]
): RepairControlIntentExecution {
  return {
    result: {
      operation: "execute",
      status,
      reason: `execution_${status}`,
      message: `execution ${status}`,
      readinessKind: status === "blocked" ? "advance_ready" : "execute_ready",
      actionKind: status === "blocked" ? null : "prepare_repair",
      requiredCanonicalIdentity: status === "blocked"
        ? null
        : { kind: "repair_packet", gateId: "gate_execution_finalizer" },
      executionPerformed: status === "executed" || status === "unknown",
      generationCommitted: false,
      canonicalMutation: status === "executed"
        ? "repair_created"
        : status === "already_satisfied"
          ? "repair_reused"
          : null,
      quarantineRequired: status === "unknown",
      recoveryRequired: status === "unknown",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    }
  };
}

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function sessionWithInvalidProjection(runId: string) {
  const runRoot = await mkdtemp(join(tmpdir(), "np-durable-output-"));
  roots.push(runRoot);
  const bound = await createBoundRunFixture({ runRoot, runId });
  await mkdir(join(runRoot, "gate"), { recursive: true });
  await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
  return markAttached(
    createSession({
      sessionId: `session_${runId}`,
      runId,
      agentCommand: ["node", "echo.js"],
      runRoot,
      ...bound
    })
  );
}

describe("durable finalizer and mutation block", () => {
  it("uses a completion-specific error when exact intake has no action result", async () => {
    const session = markAttached(createSession({
      sessionId: "session_completion_result_missing",
      runId: "run_completion_result_missing",
      agentCommand: ["node", "echo.js"]
    }));
    const result = await handleControlCommand(
      session,
      { operation: "intake_completion", output: "missing" }
    );

    expect(result.messages).toEqual([
      "error: completion claim intake did not return a result"
    ]);
    expect(result.messages.join("\n")).not.toContain("repair builder");
    expect(result.session.proofArtifactsWritten).toBe(false);
  });

  it("uses operation-specific errors when exact control results are missing", async () => {
    const session = markAttached(createSession({
      sessionId: "session_control_result_missing",
      runId: "run_control_result_missing",
      agentCommand: ["node", "echo.js"]
    }));
    const cases = [
      [{ operation: "execute", output: "missing" }, "error: controlled execution did not return a result"],
      [{ operation: "run", output: "missing" }, "error: bounded advancement did not return a result"],
      [{ operation: "reconcile_repair", output: "missing" }, "error: repair reconciliation did not return a result"],
      [{ operation: "intake_repair", output: "missing" }, "error: repair result intake did not return a result"],
      [{ operation: "start", output: "missing" }, "error: repair control operation did not return a result"]
    ] as const;

    for (const [action, message] of cases) {
      const result = await handleControlCommand(session, action);
      expect(result.messages).toEqual([message]);
      expect(result.messages.join("\n")).not.toContain("repair builder");
      expect(result.session.proofArtifactsWritten).toBe(false);
    }
  });

  it("keeps completion failure output safe when the shared finalizer rejects durable state", async () => {
    const session = await sessionWithInvalidProjection("run_completion_durable_invalid");
    const result = await handleControlCommand(
      session,
      {
        operation: "intake_completion",
        output: "completed", result: {
          operation: "completion_claim_intake",
          status: "failed",
          reason: "completion_claim_store_invalid",
          message: `/tmp/private/record.json\n${"c".repeat(64)} summary=private`,
          mutationPerformed: false,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      }
    );
    const output = result.messages.join("\n");

    expect(output).toContain("reason=completion_claim_store_invalid");
    expect(output).toContain("message=completion claim intake failed; inspect reason");
    expect(output).toContain("durableStateInvalidMessage=completion claim intake durable projection failed");
    expect(output).toContain("operationOutcome=failed");
    expect(output).toContain("proofArtifactsWritten=false");
    expect(output).not.toMatch(/\/tmp|\.json|[a-f0-9]{64}|summary=|private/i);
    expect(result.session.mutationsBlocked).toBe(true);
    expect(result.session.proofArtifactsWritten).toBe(false);
  });

  it("keeps every completion intake outcome safe through the shared finalizer", async () => {
    const session = await sessionWithInvalidProjection("run_completion_outcome_matrix");
    const unsafeMessage = `/tmp/private/claim.json\n${"d".repeat(64)} summary=private sessionToken=secret`;
    const cases: CompletionClaimIntakeResult[] = [
      {
        operation: "completion_claim_intake",
        status: "stored" as const,
        reason: "completion_claim_stored",
        message: unsafeMessage,
        mutationPerformed: true,
        recordId: `completion_claim_${"e".repeat(64)}`,
        claimId: "claim_stored",
        committedSequence: 4,
        gateId: "gate_stored",
        checkpointId: "checkpoint_stored",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      {
        operation: "completion_claim_intake",
        status: "reused" as const,
        reason: "completion_claim_reused",
        message: unsafeMessage,
        mutationPerformed: false,
        recordId: `completion_claim_${"f".repeat(64)}`,
        claimId: "claim_reused",
        committedSequence: 4,
        gateId: "gate_reused",
        checkpointId: "checkpoint_reused",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      {
        operation: "completion_claim_intake",
        status: "blocked" as const,
        reason: "completion_claim_conflict",
        message: unsafeMessage,
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      {
        operation: "completion_claim_intake",
        status: "failed" as const,
        reason: "completion_claim_store_invalid",
        message: unsafeMessage,
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      },
      {
        operation: "completion_claim_intake",
        status: "failed" as const,
        reason: "completion_claim_store_ambiguous",
        message: unsafeMessage,
        mutationPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    ];

    for (const entry of cases) {
      const handled = await handleControlCommand(
        session,
        {
          operation: "intake_completion",
          output: "completed", result: entry
        }
      );
      const output = handled.messages.join("\n");

      expect(output).toContain(`status=${entry.status}`);
      expect(output).toContain(`reason=${entry.reason}`);
      expect(output).toContain(`mutationPerformed=${entry.mutationPerformed}`);
      expect(output).toContain("proofEvidence=false");
      expect(output).toContain("proofTruth=false");
      expect(output).toContain("finalizationAllowed=false");
      expect(output).toContain("durableStateInvalidMessage=completion claim intake durable projection failed");
      expect(output).not.toContain(unsafeMessage);
      expect(output).not.toMatch(/\/tmp|\.json|[a-f0-9]{64}|summary=|sessionToken=|secret|recordId=/i);
      expect(handled.session.mutationsBlocked).toBe(true);
      expect(handled.session.proofArtifactsWritten).toBe(false);
    }
  });

  it("projects canonical repair-control fields after every run-mutating control branch", async () => {
    const checkpoint = {
      status: "ok",
      record: { checkpointId: "ckpt_matrix", createdAt: "2026-07-14T00:00:00.000Z", kind: "manual", parentCheckpointId: null, changedFileSummary: { changedCount: 0 } },
      observation: { diffPointer: { path: "observations/matrix.json", byteSize: 0 } },
      recordPath: "checkpoints/ckpt_matrix.json",
      proofEvidence: false
    } as never;
    const failed = { status: "failed", reason: "store_failed", message: "store failed", proofEvidence: false } as never;
    const cases: Array<{ name: string; action: ControlActionResult }> = [
      { name: "checkpoint stored", action: { operation: "checkpoint", output: "completed", result: checkpoint } },
      { name: "checkpoint failed", action: { operation: "checkpoint", output: "completed", result: failed } },
      { name: "verification stored", action: { operation: "verify", verificationConfigured: true, output: "completed", result: { status: "ok", capture: { packet: { commandId: "typecheck", exitCode: 0, durationMs: 1, checkpointId: "ckpt_matrix", stdoutPointer: "out", stderrPointer: "err", truncated: false }, meta: { recordId: "verification_matrix", commandId: "typecheck" } }, checkpoint } as never } },
      { name: "verification failed", action: { operation: "verify", verificationConfigured: true, output: "completed", result: failed } },
      { name: "gate stored", action: { operation: "gate", verificationConfigured: true, output: "completed", result: { status: "ok", built: { status: "repair_required", packet: { checkpointId: "ckpt_matrix", missingEvidenceIds: [], openObligationIds: [] } }, resultPath: "gate/gate_matrix.json" } as never } },
      { name: "gate failed", action: { operation: "gate", verificationConfigured: true, output: "completed", result: failed } },
      { name: "repair packet stored", action: { operation: "repair", output: "completed", result: { status: "ok", packet: { repairPacketId: "repair_matrix", targetCheckpointId: "ckpt_matrix", status: "open", requiredEvidenceIds: [], instructions: [] }, resultPath: "repair/repair_matrix.json" } as never } },
      { name: "repair packet failed", action: { operation: "repair", output: "completed", result: failed } },
      { name: "task delivery stored", action: { operation: "send", packetType: "task", output: "completed", result: { status: "ok", delivery: { deliveryId: "delivery_task", packetType: "task", deliveryStatus: "sent" }, packetId: "packet_matrix", packetHash: "hash", projectionHash: "projection", proofEvidence: false } as never } },
      { name: "task delivery unknown", action: { operation: "send", packetType: "task", output: "completed", result: { status: "failed", reason: "write_outcome_unknown", message: "unknown", delivery: { deliveryId: "delivery_unknown_task", packetType: "task", deliveryStatus: "unknown" }, proofEvidence: false } as never } },
      { name: "repair delivery stored", action: { operation: "send", packetType: "repair", output: "completed", result: { status: "ok", delivery: { deliveryId: "delivery_repair", packetType: "repair", deliveryStatus: "sent" }, packetId: "packet_matrix", packetHash: "hash", projectionHash: "projection", proofEvidence: false } as never } },
      { name: "repair delivery unknown", action: { operation: "send", packetType: "repair", output: "completed", result: { status: "failed", reason: "write_outcome_unknown", message: "unknown", delivery: { deliveryId: "delivery_unknown_repair", packetType: "repair", deliveryStatus: "unknown" }, proofEvidence: false } as never } },
      { name: "repair-result intake stored", action: { operation: "intake_repair", output: "completed", result: { status: "ok", record: { meta: { resultRecordId: "result_matrix", sourceDeliveryId: "delivery_matrix", repairRoundId: "round_matrix" } }, reused: false, proofEvidence: false } as never } },
      { name: "repair-result intake failed", action: { operation: "intake_repair", output: "completed", result: failed } },
      { name: "completion claim intake stored", action: { operation: "intake_completion", output: "completed", result: { operation: "completion_claim_intake", status: "stored", reason: "completion_claim_stored", message: "canonical completion claim stored", recordId: "completion_claim_matrix", claimId: "claim_matrix", committedSequence: 0, gateId: "gate_matrix", checkpointId: "ckpt_matrix", mutationPerformed: true, proofEvidence: false, proofTruth: false, finalizationAllowed: false } } },
      { name: "completion claim intake failed", action: { operation: "intake_completion", output: "completed", result: { operation: "completion_claim_intake", status: "failed", reason: "completion_claim_invalid", message: "completion claim intake fields are invalid", mutationPerformed: false, proofEvidence: false, proofTruth: false, finalizationAllowed: false } } },
      { name: "reconciliation stored", action: { operation: "reconcile_repair", output: "completed", result: { status: "ok", record: { reconciliationId: "reconciliation_matrix", resultRecordId: "result_matrix", status: "reconciled", postRepairCheckpointId: null, resultingGateId: null, resultingGateStatus: null, repairRoundId: "round_matrix", failureStage: null, failureReason: null, verificationPlanHash: "plan", verificationRecordIds: [] }, reused: false, proofEvidence: false } as never } },
      { name: "reconciliation attempt recorded", action: { operation: "reconcile_repair", output: "completed", result: { status: "attempt_recorded", attempt: { attemptId: "attempt_matrix", requestedResultRecordId: "result_matrix", status: "blocked", reason: "source_missing", failureStage: "source", repairRoundId: "round_matrix" }, reused: false, proofEvidence: false } as never } },
      { name: "reconciliation failed", action: { operation: "reconcile_repair", output: "completed", result: failed } },
      { name: "reconciliation blocked", action: { operation: "reconcile_repair", output: "completed", result: { status: "blocked", reason: "repair_source_stale", message: "source is stale", proofEvidence: false } as never } },
      { name: "repair control committed", action: { operation: "next", output: "completed", result: repairControlAction("next", {
        status: "committed",
        loopId: "loop_matrix",
        committedSequence: 1,
        previousStateKind: "initialized",
        nextStateKind: "needs_repair",
        intentKinds: ["prepare_repair"],
        durableMutation: "committed",
        releaseSettlement: "confirmed",
        recoveryRequired: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }) } },
      { name: "repair control not ready", action: { operation: "next", output: "completed", result: repairControlAction("next", {
        ...safeRepairControlFacts,
        status: "not_ready",
        reason: "repair_packet_missing",
        message: "repair packet is not ready"
      }) } },
      { name: "repair control approval required", action: { operation: "next", output: "completed", result: repairControlAction("next", {
        ...safeRepairControlFacts,
        status: "approval_required",
        reason: "explicit_approval_required",
        message: "approval is required"
      }) } },
      { name: "repair control terminal", action: { operation: "next", output: "completed", result: repairControlAction("next", {
        ...safeRepairControlFacts,
        status: "terminal",
        reason: "repair_control_terminal",
        message: "repair control is terminal"
      }) } },
      { name: "repair control failed", action: { operation: "stop", output: "completed", result: repairControlAction("stop", {
        ...safeRepairControlFacts,
        status: "failed",
        reason: "operation_failed",
        message: "operation failed"
      }) } }
      ,{ name: "repair control run paused", action: { operation: "run", output: "completed", result: {
        result: {
          operation: "run",
          status: "paused",
          stopReason: "waiting_external",
          message: "waiting for an external repair result",
          stepsPerformed: 0,
          generationsCommitted: 0,
          actionsExecuted: 0,
          actionsReused: 0,
          finalReadinessKind: "waiting_external",
          finalStateKind: "waiting_for_result",
          finalCommittedSequence: 0,
          nextOperatorControl: null,
          quarantineRequired: false,
          recoveryRequired: false,
          mutationPerformed: false,
          executionPerformed: false,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      } } as never }
    ];

    const fixture = await createInitializedRepairControlLoop("run_matrix", repairControlPolicy);
    roots.push(fixture.workspace);
    const bound = await createBoundRunFixture(fixture);
    for (const entry of cases) {
      const stale = markAttached(createSession({
        sessionId: `session_matrix_${entry.name.replaceAll(/[^a-z]+/g, "_")}`,
        runId: fixture.runId,
        agentCommand: ["node", "echo.js"],
        runRoot: fixture.runRoot,
        ...bound
      }));
      const result = await handleControlCommand(stale, entry.action);

      expect(result.session.repairControlLoopId, entry.name).toBe(fixture.definition.loopId);
      expect(result.session.repairControlCommittedSequence, entry.name).toBe(0);
      expect(result.session.repairControlActiveRoundNumber, entry.name).toBe(1);
      expect(result.session.repairControlStateKind, entry.name).toBe("initialized");
      expect(result.session.repairControlStopReason, entry.name).toBeNull();
      expect(result.session.repairControlCounters, entry.name).toEqual(EMPTY_REPAIR_CONTROL_COUNTERS);
      expect(result.session.repairControlPolicy, entry.name).toEqual(repairControlPolicy);
      expect(result.session.repairControlReadiness, entry.name).toMatchObject({
        readinessKind: "advance_ready",
        nextControlKind: "advance",
        intentKind: null,
        committedSequence: 0
      });
      expect(result.session.repairControlAdmissionState, entry.name).toBe("absent");
      expect(result.session.repairControlRestorationStatus, entry.name).toBe("restored");
      expect(result.session.durableStateRestored, entry.name).toBe(false);
      expect(result.session.durableStateValid, entry.name).toBe(true);
      expect(result.session.mutationsBlocked, entry.name).toBe(false);
      expect(result.session.proofArtifactsWritten, entry.name).toBe(false);
    }
  }, 20_000);

  it("maps repair control outcomes through the shared finalizer", async () => {
    const cases: Array<{
      name: string;
      action: RepairControlActionResult;
      outcome: string;
    }> = [
      {
        name: "committed",
        outcome: "succeeded",
        action: repairControlAction("next", {
          status: "committed",
          loopId: "loop_outcome",
          committedSequence: 1,
          previousStateKind: "initialized",
          nextStateKind: "needs_repair",
          intentKinds: ["prepare_repair"],
          durableMutation: "committed",
          releaseSettlement: "confirmed",
          recoveryRequired: false,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        })
      },
      ...(["not_ready", "approval_required", "terminal"] as const).map((status) => ({
        name: status,
        outcome: "blocked",
        action: repairControlAction("next", {
          ...safeRepairControlFacts,
          status,
          reason: `${status}_reason`,
          message: `${status} message`
        })
      })),
      {
        name: "unknown mutation",
        outcome: "unknown",
        action: repairControlAction("next", {
          ...safeRepairControlFacts,
          status: "failed",
          reason: "mutation_unknown",
          message: "mutation is unknown",
          durableMutation: "unknown"
        })
      },
      {
        name: "recovery required",
        outcome: "unknown",
        action: repairControlAction("next", {
          ...safeRepairControlFacts,
          status: "failed",
          reason: "recovery_required",
          message: "recovery is required",
          recoveryRequired: true
        })
      },
      {
        name: "definitive failure",
        outcome: "failed",
        action: repairControlAction("next", {
          ...safeRepairControlFacts,
          status: "failed",
          reason: "operation_failed",
          message: "operation failed"
        })
      }
    ];

    for (const entry of cases) {
      const result = await handleControlCommand(
        await sessionWithInvalidProjection(`run_repair_outcome_${entry.name.replaceAll(" ", "_")}`),
        completedRepairControlAction(entry.action)
      );
      expect(result.messages[0], entry.name).toContain(`operationOutcome=${entry.outcome}`);
      expect(result.messages[0], entry.name).toContain("durableStateValid=false");
      expect(result.session.mutationsBlocked, entry.name).toBe(true);
      expect(result.session.proofArtifactsWritten, entry.name).toBe(false);
    }

    for (const [status, outcome] of [
      ["executed", "succeeded"],
      ["already_satisfied", "succeeded"],
      ["blocked", "blocked"],
      ["failed", "failed"],
      ["unknown", "unknown"]
    ] as const) {
      const result = await handleControlCommand(
        await sessionWithInvalidProjection(`run_execution_outcome_${status}`),
        { operation: "execute", output: "completed", result: repairControlExecution(status) }
      );
      expect(result.messages[0], status).toContain(`operationOutcome=${outcome}`);
      expect(result.messages[0], status).toContain("durableStateValid=false");
      expect(result.session.mutationsBlocked, status).toBe(true);
      expect(result.session.proofArtifactsWritten, status).toBe(false);
    }

    const unknownAdvancement = await handleControlCommand(
      await sessionWithInvalidProjection("run_driver_unknown_mutation"),
      {
        operation: "run",
        output: "completed", result: {
          result: {
            operation: "run",
            status: "unknown",
            stopReason: "settlement_uncertain",
            message: "the generation mutation outcome is unknown",
            stepsPerformed: 0,
            generationsCommitted: 0,
            actionsExecuted: 0,
            actionsReused: 0,
            finalReadinessKind: "advance_ready",
            finalStateKind: "needs_repair",
            finalCommittedSequence: 8,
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
      }
    );
    expect(unknownAdvancement.messages[0]).toContain("status=unknown");
    expect(unknownAdvancement.messages[0]).toContain("mutationPerformed=true");
    expect(unknownAdvancement.messages[0]).toContain("operationOutcome=unknown");
    expect(unknownAdvancement.messages[0]).toContain("durableStateValid=false");
    expect(unknownAdvancement.session.mutationsBlocked).toBe(true);
    expect(unknownAdvancement.session.proofArtifactsWritten).toBe(false);
  });

  it("blocks later mutations when durable state is invalid while status and exit remain available", async () => {
    let session = markAttached(
      createSession({
        sessionId: "session_dur_invalid",
        runId: "run_dur_invalid",
        agentCommand: ["node", "echo.js"],
        runRoot: "/tmp/np-dur-invalid-run"
      })
    );
    session = markDurableStateInvalid(session, "reconciliation_store_invalid");
    expect(session.durableStateValid).toBe(false);
    expect(session.mutationsBlocked).toBe(true);
    expect(session.proofArtifactsWritten).toBe(false);

    const blockedMsg = renderDurableMutationsBlocked(session);
    expect(blockedMsg).toContain("reason=durable_state_invalid");
    expect(blockedMsg).toContain("mutationsBlocked=true");
    expect(blockedMsg).toContain("not child-input quarantine");
    expect(blockedMsg).not.toMatch(/child input is quarantined/);

    // Status and exit still work through the command handler.
    const status = await handleControlCommand(session, { operation: "status", output: "completed" });
    expect(status.messages.join("\n")).toContain("durableStateValid=false");
    expect(status.messages.join("\n")).toContain("mutationsBlocked=true");
    expect(status.messages.join("\n")).toContain("proofArtifactsWritten=false");
    expect(status.shouldStopInput).toBe(false);

    const exit = await handleControlCommand(session, { operation: "exit", output: "completed" });
    expect(exit.shouldStopInput).toBe(true);
    expect(exit.session.status).toBe("exiting");
  });

  it("projects failed readiness and blocks mutation while status remains available", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-12T04:01:00.000Z"));
    const fixture = await createInitializedRepairControlLoop(
      "run_failed_readiness_projection",
      { ...repairControlPolicy, maximumElapsedMs: 604_800_000 }
    );
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    await createEquivalentGateDecision({
      workspace: fixture.workspace,
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      gateId: "gate_failed_readiness_projection"
    });
    expect(await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    })).toMatchObject({ status: "ok" });
    const bound = await createBoundRunFixture(fixture);

    const session = markAttached(createSession({
      sessionId: "session_failed_readiness_projection",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound
    }));
    const finalized = await handleControlCommand(session, {
      operation: "checkpoint",
      output: "completed", result: {
        status: "failed",
        reason: "checkpoint_store_failed",
        message: "checkpoint store failed",
        proofEvidence: false
      } as never
    });

    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      repairControlReadiness: {
        readinessKind: "failed",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_packet_binding_invalid",
        committedSequence: 1
      },
      proofArtifactsWritten: false
    });
    const status = await handleControlCommand(finalized.session, { operation: "status", output: "completed" });
    expect(status.messages.join("\n")).toContain("repairControlReadinessKind=failed");
    expect(status.messages.join("\n")).toContain("mutationsBlocked=true");
    expect(status.shouldStopInput).toBe(false);
  }, 20_000);

  it("clears stale actionable readiness when an earlier durable loader fails", async () => {
    const session = {
      ...(await sessionWithInvalidProjection("run_stale_readiness_clear")),
      repairControlReadiness: {
        readinessKind: "execute_ready" as const,
        nextControlKind: "execute" as const,
        intentKind: "prepare_repair" as const,
        reason: "repair_packet_missing",
        committedSequence: 1
      }
    };
    const finalized = await handleControlCommand(session, {
      operation: "checkpoint",
      output: "completed", result: {
        status: "failed",
        reason: "checkpoint_store_failed",
        message: "checkpoint store failed",
        proofEvidence: false
      } as never
    });

    expect(finalized.session).toMatchObject({
      repairControlReadiness: null,
      durableStateValid: false,
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
    const status = await handleControlCommand(finalized.session, { operation: "status", output: "completed" });
    expect(status.messages.join("\n")).toContain("repairControlReadinessKind=failed");
    expect(status.messages.join("\n")).toContain("repairControlReadinessReason=gate_meta_invalid");
    expect(status.shouldStopInput).toBe(false);
  });

  it("refreshes terminal readiness after a partially persisted repair delivery", async () => {
    const fixture = await createInitializedRepairControlLoop(
      "run_partial_readiness_projection",
      { ...repairControlPolicy, maximumElapsedMs: 604_800_000 }
    );
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:02.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "delivery_ready" });
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_partial_readiness_projection",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_partial_readiness_projection",
      attemptedAt: "2026-07-12T04:00:03.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    await writeFile(delivery.resultPath, "{\"status\":", "utf8");
    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:04.000Z"
    );
    expect(advanced).toMatchObject({
      status: "committed",
      committedSequence: 3,
      nextStateKind: "stopped"
    });
    const bound = await createBoundRunFixture(fixture);

    const session = markAttached(createSession({
      sessionId: "session_partial_readiness_projection",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound
    }));
    const finalized = await handleControlCommand(session, {
      operation: "next",
      output: "completed", result: repairControlAction("next", advanced)
    });
    expect(finalized.session).toMatchObject({
      durableStateValid: true,
      mutationsBlocked: false,
      lastDeliveryStatus: "partially_persisted",
      repairControlStateKind: "stopped",
      repairControlReadiness: {
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        committedSequence: 3
      },
      proofArtifactsWritten: false
    });
    const status = await handleControlCommand(finalized.session, { operation: "status", output: "completed" });
    expect(status.messages.join("\n")).toContain("repairControlReadinessKind=terminal");
    expect(status.messages.join("\n")).toContain("proofArtifactsWritten=false");
  }, 20_000);

  it("preserves actionable readiness for an active partially persisted repair delivery", async () => {
    const fixture = await createInitializedRepairControlLoop(
      "run_active_partial_readiness_projection",
      { ...repairControlPolicy, maximumElapsedMs: 604_800_000 }
    );
    roots.push(fixture.workspace);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:01.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "needs_repair" });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    expect(await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId: fixture.runId },
      "2026-07-12T04:00:02.000Z"
    )).toMatchObject({ status: "committed", nextStateKind: "delivery_ready" });
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_active_partial_readiness_projection",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_active_partial_readiness_projection",
      attemptedAt: "2026-07-12T04:00:03.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    await writeFile(delivery.resultPath, "{\"status\":", "utf8");
    const bound = await createBoundRunFixture(fixture);

    const session = markAttached(createSession({
      sessionId: "session_active_partial_readiness_projection",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound
    }));
    const finalized = await handleControlCommand(session, {
      operation: "checkpoint",
      output: "completed", result: {
        status: "failed",
        reason: "checkpoint_store_failed",
        message: "checkpoint store failed",
        proofEvidence: false
      } as never
    });
    expect(finalized.session).toMatchObject({
      durableStateValid: true,
      mutationsBlocked: false,
      lastDeliveryId: delivery.attempt.deliveryId,
      lastDeliveryStatus: "partially_persisted",
      repairControlStateKind: "delivery_ready",
      repairControlReadiness: {
        readinessKind: "advance_ready",
        nextControlKind: "advance",
        committedSequence: 2
      },
      proofArtifactsWritten: false
    });
  }, 20_000);

  it("rejects an unattested invalid repair delivery result", async () => {
    const fixture = await createInitializedRepairControlLoop(
      "run_unattested_partial_projection",
      { ...repairControlPolicy, maximumElapsedMs: 604_800_000 }
    );
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_unattested_partial_projection",
      childProcessId: process.pid,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_unattested_partial_projection",
      attemptedAt: "2026-07-12T04:00:01.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    await writeFile(delivery.resultPath, "{\"status\":", "utf8");
    const bound = await createBoundRunFixture(fixture);

    const session = markAttached(createSession({
      sessionId: "session_unattested_partial_projection",
      runId: fixture.runId,
      agentCommand: ["node", "echo.js"],
      runRoot: fixture.runRoot,
      ...bound,
      processProjection: {
        durableStateRestored: false,
        checkpointCount: 0,
        lastCheckpoint: null,
        lastVerificationCommandId: null,
        lastVerificationRecordId: null,
        lastVerificationId: null,
        lastGateStatus: null,
        lastGateId: null,
        lastRepairPacketId: null,
        lastDeliveryId: null,
        lastDeliveryPacketType: null,
        lastDeliveryStatus: null,
        proofArtifactsWritten: false,
        repairControlReadiness: {
          readinessKind: "advance_ready",
          nextControlKind: "advance",
          intentKind: null,
          reason: "canonical_event_ready",
          committedSequence: 0
        }
      }
    }));
    const finalized = await handleControlCommand(session, {
      operation: "checkpoint",
      output: "completed", result: {
        status: "failed",
        reason: "checkpoint_store_failed",
        message: "checkpoint store failed",
        proofEvidence: false
      } as never
    });
    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      repairControlReadiness: null,
      proofArtifactsWritten: false
    });
  }, 20_000);

  it("includes checkpoint record path in durable projection equality", () => {
    const base: DurableProcessProjection = {
      durableStateRestored: false,
      checkpointCount: 1,
      lastCheckpoint: {
        id: "ckpt_a",
        createdAt: "2026-07-12T00:00:00.000Z",
        stored: true,
        recordPath: "checkpoints/ckpt_a.json"
      },
      lastVerificationCommandId: null,
      lastVerificationRecordId: null,
      lastGateStatus: null,
      lastGateId: null,
      lastRepairPacketId: null,
          lastRepairResultRecordId: null,
          currentCompletionClaimRecordId: null,
          currentCompletionClaimId: null,
          currentCompletionClaimCommittedSequence: null,
          currentCompletionClaimGateId: null,
          currentCompletionClaimCheckpointId: null,
      currentFinalObservationId: null,
      currentFinalVerificationEligibility: null,
      currentFinalObservationCheckpointId: null,
      currentFinalObservationGateId: null,
      currentFinalObservationGateStatus: null,
      lastReconciliationResultRecordId: null,
      lastReconciliationStatus: null,
      lastReconciliationCheckpointId: null,
      lastReconciliationGateStatus: null,
      lastReconciliationAttemptStatus: null,
      lastReconciliationAttemptReason: null,
      lastReconciliationAttemptId: null,
      currentRepairRoundId: null,
      repairRoundAwaitingReconciliation: false,
      repairRoundStoppedBeforeReconciliation: false,
      lastDeliveryId: null,
      lastDeliveryPacketType: null,
      lastDeliveryStatus: null,
      repairControlLoopId: null,
      repairControlCommittedSequence: null,
      repairControlActiveRoundNumber: null,
      repairControlStateKind: null,
      repairControlStopReason: null,
      repairControlCounters: null,
      repairControlPolicy: null,
      repairControlReadiness: null,
      repairControlAdmissionState: "absent",
      repairControlRestorationStatus: "absent",
      proofArtifactsWritten: false
    };
    const pathMismatch: DurableProcessProjection = {
      ...base,
      lastCheckpoint: {
        ...base.lastCheckpoint!,
        recordPath: "/abs/path/checkpoints/ckpt_a.json"
      }
    };
    expect(diffDurableProjections(base, pathMismatch)).toContain("lastCheckpoint");
    const same = { ...base };
    expect(diffDurableProjections(base, same)).toEqual([]);
  });

  it("does not erase last durable fields when marking invalid", () => {
    const session = markDurableStateInvalid(
      markAttached(
        createSession({
          sessionId: "session_keep",
          runId: "run_keep",
          agentCommand: ["node", "echo.js"],
          processProjection: {
            durableStateRestored: false,
            checkpointCount: 2,
            lastCheckpoint: {
              id: "ckpt_keep",
              createdAt: "2026-07-12T01:00:00.000Z",
              stored: true,
              recordPath: "checkpoints/ckpt_keep.json"
            },
            lastVerificationCommandId: "typecheck",
            lastVerificationRecordId: "verification_1",
            lastVerificationId: "typecheck",
            lastGateStatus: "repair_required",
            lastGateId: "gate_1",
            lastRepairPacketId: null,
            lastDeliveryId: null,
            lastDeliveryPacketType: null,
            lastDeliveryStatus: null,
            proofArtifactsWritten: false
          }
        })
      ),
      "gate_verification_mismatch"
    );
    expect(session.lastCheckpoint?.id).toBe("ckpt_keep");
    expect(session.lastCheckpoint?.recordPath).toBe("checkpoints/ckpt_keep.json");
    expect(session.lastVerificationCommandId).toBe("typecheck");
    expect(session.durableStateValid).toBe(false);
    expect(session.mutationsBlocked).toBe(true);
  });

  it("keeps failed checkpoint, intake, and reconciliation outcomes before the durable diagnostic", async () => {
    const checkpoint = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_checkpoint"),
      {
        operation: "checkpoint",
        output: "completed", result: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    expect(checkpoint.messages[0]).toContain("normproof checkpoint failed");
    expect(checkpoint.messages[0]).toContain("reason=checkpoint_write_failed");
    expect(checkpoint.messages[0]).toContain("operationOutcome=failed");
    expect(checkpoint.messages[0]).toContain("durableStateInvalidReason=gate_meta_invalid");
    expect(checkpoint.messages[0]).not.toContain("control completed");

    const intake = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_intake"),
      {
        operation: "intake_repair",
        output: "completed", result: {
          status: "failed",
          reason: "repair_delivery_missing",
          message: "repair delivery is missing",
          proofEvidence: false
        }
      }
    );
    expect(intake.messages[0]).toContain("normproof repair result intake failed");
    expect(intake.messages[0]).toContain("reason=repair_delivery_missing");
    expect(intake.messages[0]).toContain("operationOutcome=failed");

    const reconciliation = await handleControlCommand(
      await sessionWithInvalidProjection("run_blocked_reconciliation"),
      {
        operation: "reconcile_repair",
        output: "completed", result: {
          status: "blocked",
          reason: "repair_source_stale",
          message: "repair source is stale",
          proofEvidence: false
        }
      }
    );
    expect(reconciliation.messages[0]).toContain("normproof repair reconciliation failed");
    expect(reconciliation.messages[0]).toContain("reason=repair_source_stale");
    expect(reconciliation.messages[0]).toContain("operationOutcome=blocked");
  });

  it("keeps unknown and failed delivery categories in deterministic combined output", async () => {
    for (const packetType of ["task", "repair"] as const) {
      const unknown = await handleControlCommand(
        await sessionWithInvalidProjection(`run_unknown_${packetType}`),
        {
          operation: "send",
          packetType,
          output: "completed",
          result: {
            status: "failed",
            reason: "write_outcome_unknown",
            message: "partial child input cannot be ruled out",
            delivery: {
              deliveryId: `delivery_unknown_${packetType}`,
              packetType,
              deliveryStatus: "unknown"
            },
            proofEvidence: false
          }
        }
      );
      expect(unknown.messages[0]).toContain("normproof packet delivery unknown");
      expect(unknown.messages[0]).toContain("reason=write_outcome_unknown");
      expect(unknown.messages[0]).toContain(`packetType=${packetType}`);
      expect(unknown.messages[0]).toContain("deliveryStatus=unknown");
      expect(unknown.messages[0]).toContain("operationOutcome=unknown");
      expect(unknown.messages[0]).toContain("durableStateInvalidReason=gate_meta_invalid");
    }

    const failed = await handleControlCommand(
      await sessionWithInvalidProjection("run_failed_delivery"),
      {
        operation: "send",
        packetType: "task",
        output: "completed", result: {
          status: "failed",
          reason: "child_input_closed",
          message: "child input is unavailable",
          delivery: {
            deliveryId: "delivery_failed_task",
            packetType: "task",
            deliveryStatus: "failed"
          },
          proofEvidence: false
        }
      }
    );
    expect(failed.messages[0]).toContain("normproof packet delivery failed");
    expect(failed.messages[0]).toContain("operationOutcome=failed");
    expect(failed.messages[0]).not.toContain("control completed");

    const first = await handleControlCommand(
      await sessionWithInvalidProjection("run_deterministic_a"),
      {
        operation: "checkpoint",
        output: "completed", result: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    const second = await handleControlCommand(
      await sessionWithInvalidProjection("run_deterministic_b"),
      {
        operation: "checkpoint",
        output: "completed", result: {
          status: "failed",
          reason: "checkpoint_write_failed",
          message: "checkpoint write failed",
          proofEvidence: false
        }
      }
    );
    expect(first.messages).toEqual(second.messages);
  });

  it("keeps an unknown Supervisor admission publication durably invalid after a successful refresh", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-admission-unknown-"));
    roots.push(runRoot);
    const runId = "run_admission_unknown";
    const bound = await createBoundRunFixture({ runRoot, runId });
    const session = markAttached(createSession({
      sessionId: "session_admission_unknown",
      runId,
      agentCommand: ["node", "echo.js"],
      runRoot,
      ...bound
    }));
    const finalized = await handleControlCommand(session, {
      operation: "admit",
      output: "completed",
      result: {
        operation: "supervisor_admission",
        status: "failed",
        reason: "supervisor_admission_write_unknown",
        message: "publication outcome is unknown",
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
    });
    expect(finalized.messages[0]).toContain("operationOutcome=unknown");
    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "supervisor_admission_write_unknown",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
  });
});
