import { describe, expect, it } from "vitest";
import {
  renderRepairControlActionResult,
  renderRepairControlDriverResult,
  renderRepairControlExecutionResult
} from "../../../src/adapters/cli-supervisor/repair-control/output.js";
import { renderRepairIntakeResult } from "../../../src/adapters/cli-supervisor/control-output.js";
import type { StoreRepairResultResult } from "../../../src/runtime/agent-reconciliation/repair-result-store.js";

describe("repair control supervisor output", () => {
  it("renders only bounded aggregate driver fields", () => {
    const output = renderRepairControlDriverResult({
      operation: "run",
      status: "paused",
      stopReason: "waiting_external",
      message: "waiting for an external repair result",
      stepsPerformed: 5,
      generationsCommitted: 3,
      actionsExecuted: 2,
      actionsReused: 0,
      finalReadinessKind: "waiting_external",
      finalStateKind: "waiting_for_result",
      finalCommittedSequence: 3,
      nextOperatorControl: null,
      quarantineRequired: false,
      recoveryRequired: false,
      mutationPerformed: true,
      executionPerformed: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });

    expect(output).toContain("operation=run");
    expect(output).toContain("stepsPerformed=5");
    expect(output).toContain("generationsCommitted=3");
    expect(output).toContain("finalReadinessKind=waiting_external");
    expect(output).toContain("proofEvidence=false");
    expect(output).not.toMatch(/requiredCanonicalIdentity|event|transition|committedHead|canonicalRecord|packetBody|path=|hash=/);
  });

  it("renders only bounded controlled execution fields", () => {
    const output = renderRepairControlExecutionResult({
      operation: "execute",
      status: "executed",
      reason: "repair_created",
      message: "one exact-bound repair packet was created",
      readinessKind: "execute_ready",
      actionKind: "prepare_repair",
      requiredCanonicalIdentity: { kind: "repair_packet", gateId: "gate_output" },
      executionPerformed: true,
      generationCommitted: false,
      canonicalMutation: "repair_created",
      nextControl: "/np next",
      quarantineRequired: false,
      recoveryRequired: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });

    expect(output).toContain("operation=execute");
    expect(output).toContain("status=executed");
    expect(output).toContain("readinessKind=execute_ready");
    expect(output).toContain("actionKind=prepare_repair");
    expect(output).toContain("requiredCanonicalIdentity=repair_packet:gate_output");
    expect(output).toContain("generationCommitted=false");
    expect(output).toContain("nextControl=/np next");
    expect(output).toContain("proofEvidence=false");
    expect(output).toContain("proofTruth=false");
    expect(output).toContain("finalizationAllowed=false");
    expect(output).not.toMatch(/event|transition|committedHead|canonicalRecord|packetBody|path=/);
  });

  it("renders bounded committed fields and states that intents were not executed", () => {
    const output = renderRepairControlActionResult({
      operation: "next",
      executionPerformed: false,
      result: {
        status: "committed",
        loopId: "loop_output",
        committedSequence: 2,
        previousStateKind: "needs_repair",
        nextStateKind: "delivery_ready",
        intentKinds: ["send_repair"],
        durableMutation: "committed",
        releaseSettlement: "confirmed",
        recoveryRequired: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    });

    expect(output).toContain("operation=next");
    expect(output).toContain("status=committed");
    expect(output).toContain("loopId=loop_output");
    expect(output).toContain("committedSequence=2");
    expect(output).toContain("previousStateKind=needs_repair");
    expect(output).toContain("nextStateKind=delivery_ready");
    expect(output).toContain("intentKinds=send_repair; process guidance only; not executed");
    expect(output).toContain("executionPerformed=false");
    expect(output).toContain("proofEvidence=false");
    expect(output).toContain("proofTruth=false");
    expect(output).toContain("finalizationAllowed=false");
    expect(output).not.toMatch(/event|transition|committedHead|canonicalRecord|policy=/);
  });

  it("renders prerequisites, approval control, terminal facts, and structured failures", () => {
    const base = {
      durableMutation: "not_committed" as const,
      releaseSettlement: "not_acquired" as const,
      recoveryRequired: false,
      proofEvidence: false as const,
      proofTruth: false as const,
      finalizationAllowed: false as const
    };
    const notReady = renderRepairControlActionResult({
      operation: "next",
      executionPerformed: false,
      result: { ...base, status: "not_ready", reason: "repair_packet_missing", message: "canonical repair packet is not ready" }
    });
    const approval = renderRepairControlActionResult({
      operation: "next",
      executionPerformed: false,
      result: { ...base, status: "approval_required", reason: "explicit_approval_required", message: "approval is required" }
    });
    const terminal = renderRepairControlActionResult({
      operation: "next",
      executionPerformed: false,
      result: { ...base, status: "terminal", reason: "repair_control_terminal", message: "loop is terminal", loopId: "loop_terminal", nextStateKind: "stopped" }
    });
    const failed = renderRepairControlActionResult({
      operation: "stop",
      executionPerformed: false,
      result: { ...base, status: "failed", reason: "head_invalid", message: "committed head is invalid", durableMutation: "unknown", recoveryRequired: true }
    });

    expect(notReady).toContain("reason=repair_packet_missing");
    expect(notReady).toContain("message=canonical repair packet is not ready");
    expect(notReady).not.toContain("executed prerequisite");
    expect(approval).toContain("nextControl=/np approve");
    expect(terminal).toContain("nextStateKind=stopped");
    expect(failed).toContain("durableMutation=unknown");
    expect(failed).toContain("recoveryRequired=true");
  });

  it("renders the dispatch identity for an operator-handoff repair result", () => {
    const output = renderRepairIntakeResult({
      status: "ok",
      reused: false,
      record: {
        meta: {
          resultRecordId: "repair_result_confirmation_output",
          sourceDeliveryId: null,
          sourceDispatch: {
            kind: "operator_handoff",
            handoffId: "handoff_output",
            confirmationId: "confirmation_output"
          }
        }
      }
    } as StoreRepairResultResult);

    expect(output).toContain("handoffId=handoff_output");
    expect(output).toContain("confirmationId=confirmation_output");
    expect(output).not.toContain("deliveryId=null");
  });
});
