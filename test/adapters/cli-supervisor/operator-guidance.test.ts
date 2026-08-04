import { describe, expect, it } from "vitest";
import {
  deriveOperatorGuidance,
  validateOperatorGuidance,
  type OperatorGuidance
} from "../../../src/adapters/cli-supervisor/operator-guidance/projection.js";
import { renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
import {
  encodeLocalControlResponse,
  parseLocalControlResponse
} from "../../../src/adapters/cli-supervisor/local-control/protocol.js";
import { emptyHandoffStatusProjection } from "../../../src/adapters/cli-supervisor/operator-handoff/status.js";
import { createSession, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";

function attached(overrides: Partial<SupervisorSession> = {}): SupervisorSession {
  return {
    ...createSession({
      sessionId: "session_guidance",
      runId: "run_guidance",
      agentCommand: ["codex"],
      workspaceRoot: "/workspace",
      runRoot: "/workspace/.normproof/runs/run_guidance",
      verificationAliases: [{ alias: 1, commandId: "typecheck" }]
    }),
    status: "attached",
    operatorHandoffStatus: emptyHandoffStatusProjection(),
    ...overrides
  };
}

function withTaskHandoff(
  session: SupervisorSession,
  state: "none" | "prepared" | "confirmed" | "stale" | "invalid" | "conflicting",
  values: Partial<NonNullable<SupervisorSession["operatorHandoffStatus"]>["task"]> = {}
): SupervisorSession {
  const handoff = session.operatorHandoffStatus ?? emptyHandoffStatusProjection();
  return {
    ...session,
    operatorHandoffStatus: {
      ...handoff,
      task: { ...handoff.task, state, ...values }
    }
  };
}

function withRepairReadiness(
  session: SupervisorSession,
  values: Partial<NonNullable<SupervisorSession["repairControlReadiness"]>> & {
    stateKind: NonNullable<SupervisorSession["repairControlStateKind"]>;
  }
): SupervisorSession {
  return {
    ...session,
    repairControlRestorationStatus: "restored",
    repairControlLoopId: "repair_loop_guidance",
    repairControlCommittedSequence: values.committedSequence ?? 2,
    repairControlStateKind: values.stateKind,
    repairControlReadiness: {
      readinessKind: values.readinessKind ?? "advance_ready",
      nextControlKind: values.nextControlKind ?? "advance",
      intentKind: values.intentKind ?? null,
      reason: values.reason ?? "canonical_event_ready",
      committedSequence: values.committedSequence ?? 2
    }
  };
}

function expectGuidance(
  session: SupervisorSession,
  expected: Pick<OperatorGuidance, "workflowPhase" | "operatorCondition" | "actionKind" | "recommendedCommand" | "requiresExternalInput" | "blockingClass" | "sourceOwner">
): OperatorGuidance {
  const guidance = deriveOperatorGuidance(session);
  expect(guidance).toMatchObject(expected);
  expect(guidance.proofEvidence).toBe(false);
  expect(guidance.proofTruth).toBe(false);
  expect(guidance.finalizationAllowed).toBe(false);
  return guidance;
}

describe("unified operator guidance projection", () => {
  it("fails closed for an empty or mutation-blocked session", () => {
    expectGuidance(createSession({ agentCommand: ["codex"] }), {
      workflowPhase: "unavailable",
      operatorCondition: "session_not_configured",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "lifecycle",
      sourceOwner: "session-lifecycle"
    });
    expectGuidance(attached({ mutationsBlocked: true }), {
      workflowPhase: "blocked",
      operatorCondition: "mutations_blocked",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "durable_state",
      sourceOwner: "session-lifecycle"
    });
  });

  it("derives the first task handoff command from an attached session", () => {
    expectGuidance(attached(), {
      workflowPhase: "task_handoff",
      operatorCondition: "task_handoff_required",
      actionKind: "run_command",
      recommendedCommand: "/np handoff task",
      requiresExternalInput: false,
      blockingClass: "operator_input",
      sourceOwner: "operator-handoff"
    });
  });

  it.each([
    ["prepared task handoff", "task_handoff", "task_handoff_prepared", "transfer_packet", null, true, "handoff", "operator-handoff"],
    ["confirmed task handoff", "agent_work", "task_handoff_confirmed", "wait_for_agent", null, true, "agent", "operator-handoff"],
    ["checkpoint required", "checkpoint", "checkpoint_required", "run_command", "/np checkpoint", false, "checkpoint", "checkpoint"],
    ["verification required", "verification", "verification_required", "run_command", "/np verify 1", false, "verification", "verification"],
    ["Gate required", "gate", "gate_required", "run_command", "/np gate", false, "gate", "gate"],
    ["repair-control start", "repair_control", "repair_control_start_required", "run_command", "/np start", false, "repair_control", "repair-control"],
    ["repair packet required", "repair_control", "repair_packet_required", "run_command", "/np execute", false, "repair_control", "repair-control"],
    ["repair handoff required", "repair_handoff", "repair_handoff_required", "run_command", "/np handoff repair", false, "handoff", "operator-handoff"],
    ["prepared repair handoff", "repair_handoff", "repair_handoff_prepared", "transfer_packet", null, true, "handoff", "operator-handoff"],
    ["confirmed repair handoff", "repair_control", "repair_handoff_confirmed", "run_command", "/np next", false, "repair_control", "repair-control"],
    ["repair result required", "repair_result", "repair_result_required", "provide_agent_result", null, true, "agent", "repair-control"],
    ["reconciliation required", "reconciliation", "reconciliation_required", "run_command", "/np reconcile repair repair_result_guidance", false, "repair_control", "repair-control"],
    ["completion claim required", "completion_claim", "completion_claim_required", "provide_completion_claim", "/np intake completion <claim-file>", true, "completion", "completion"],
    ["final observation required", "final_observation", "final_observation_required", "run_command", "/np observe final", false, "final_observation", "final-observation"],
    ["admission required", "admission", "admission_required", "run_command", "/np admit", false, "admission", "supervisor-admission"],
    ["publication available", "publication", "publication_available", "run_command", "/np publish", false, "publication", "proof-publication"]
  ] as const)("covers %s", (
    _label,
    workflowPhase,
    operatorCondition,
    actionKind,
    recommendedCommand,
    requiresExternalInput,
    blockingClass,
    sourceOwner
  ) => {
    let session = attached({ checkpointCount: 1, lastVerificationRecordId: "verification_guidance" });
    if (_label === "prepared task handoff") {
      session = withTaskHandoff(attached(), "prepared", {
        handoffId: "handoff_task_guidance",
        nextOperatorAction: "transfer task/task-packet.json to the Agent, then run /np confirm handoff handoff_task_guidance"
      });
    } else if (_label === "confirmed task handoff") {
      session = withTaskHandoff(attached(), "confirmed", {
        handoffId: "handoff_task_guidance",
        confirmationId: "confirmation_task_guidance"
      });
    } else if (_label === "checkpoint required") {
      session = attached({
        checkpointCount: 0,
        status: "exited",
        agentExitCode: 0,
        childExitKind: "normal",
        lastDeliveryPacketType: "task",
        lastDeliveryStatus: "sent"
      });
    } else if (workflowPhase === "verification") session = attached({ checkpointCount: 1 });
    else if (workflowPhase === "gate") session = attached({ checkpointCount: 1, lastVerificationRecordId: "verification_guidance" });
    if (workflowPhase === "repair_control" && operatorCondition === "repair_control_start_required") {
      session = attached({
        checkpointCount: 1,
        lastVerificationRecordId: "verification_guidance",
        lastGateId: "gate_guidance",
        lastGateStatus: "repair_required"
      });
    }
    if ([
      "repair_packet_required",
      "repair_handoff_required",
      "repair_handoff_prepared",
      "repair_handoff_confirmed",
      "repair_result_required",
      "reconciliation_required",
      "completion_claim_required",
      "final_observation_required",
      "admission_required"
    ].includes(operatorCondition)) {
      session = {
        ...session,
        lastGateId: "gate_guidance",
        lastGateStatus: "repair_required"
      };
    }
    if (operatorCondition === "repair_packet_required") {
      session = withRepairReadiness(session, {
        stateKind: "needs_repair",
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        intentKind: "prepare_repair",
        reason: "repair_packet_missing"
      });
    } else if (operatorCondition === "repair_handoff_required") {
      session = withRepairReadiness(session, {
        stateKind: "delivery_ready",
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        intentKind: "send_repair",
        reason: "delivery_attempt_missing"
      });
      session = {
        ...session,
        lastRepairPacketId: "repair_packet_guidance",
        operatorHandoffStatus: {
          ...(session.operatorHandoffStatus ?? emptyHandoffStatusProjection()),
          repair: {
            ...(session.operatorHandoffStatus ?? emptyHandoffStatusProjection()).repair,
            state: "none"
          }
        }
      };
    } else if (operatorCondition === "repair_handoff_prepared" || operatorCondition === "repair_handoff_confirmed") {
      session = withRepairReadiness(session, {
        stateKind: "delivery_ready",
        readinessKind: operatorCondition === "repair_handoff_confirmed" ? "advance_ready" : "execute_ready",
        nextControlKind: operatorCondition === "repair_handoff_confirmed" ? "advance" : "execute",
        intentKind: operatorCondition === "repair_handoff_confirmed" ? "wait_for_result" : "send_repair",
        reason: operatorCondition === "repair_handoff_confirmed" ? "operator_handoff_confirmed" : "delivery_attempt_missing"
      });
      session = {
        ...session,
        lastRepairPacketId: "repair_packet_guidance",
        operatorHandoffStatus: {
          ...(session.operatorHandoffStatus ?? emptyHandoffStatusProjection()),
          repair: {
            ...(session.operatorHandoffStatus ?? emptyHandoffStatusProjection()).repair,
            state: operatorCondition === "repair_handoff_prepared" ? "prepared" : "confirmed",
            handoffId: "handoff_repair_guidance",
            nextOperatorAction: "transfer repair packet to the Agent, then run /np confirm handoff handoff_repair_guidance"
          }
        }
      };
    } else if (operatorCondition === "repair_result_required") {
      session = withRepairReadiness(session, {
        stateKind: "waiting_for_result",
        readinessKind: "waiting_external",
        nextControlKind: "wait",
        intentKind: "wait_for_result",
        reason: "repair_result_missing"
      });
    } else if (operatorCondition === "reconciliation_required") {
      session = withRepairReadiness(session, {
        stateKind: "reconciliation_required",
        readinessKind: "execute_ready",
        nextControlKind: "execute",
        intentKind: "reconcile_result",
        reason: "reconciliation_missing"
      });
      session = { ...session, lastRepairResultRecordId: "repair_result_guidance" };
    } else if (operatorCondition === "completion_claim_required") {
      session = withRepairReadiness(session, {
        stateKind: "completion_candidate",
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_control_terminal"
      });
    } else if (operatorCondition === "final_observation_required") {
      session = withRepairReadiness(session, {
        stateKind: "completion_candidate",
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_control_terminal"
      });
      session = {
        ...session,
        currentCompletionClaimId: "claim_guidance",
        currentCompletionClaimRecordId: "completion_claim_guidance"
      };
    } else if (operatorCondition === "admission_required") {
      session = withRepairReadiness(session, {
        stateKind: "completion_candidate",
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_control_terminal"
      });
      session = {
        ...session,
        currentCompletionClaimId: "claim_guidance",
        currentCompletionClaimRecordId: "completion_claim_guidance",
        currentFinalObservationId: "final_observation_guidance",
        currentFinalVerificationEligibility: "eligible"
      };
    } else if (operatorCondition === "publication_available") {
      session = withRepairReadiness({
        ...session,
        lastGateId: "gate_guidance",
        lastGateStatus: "repair_required",
        currentCompletionClaimId: "claim_guidance",
        currentCompletionClaimRecordId: "completion_claim_guidance",
        currentFinalObservationId: "final_observation_guidance",
        currentFinalVerificationEligibility: "eligible",
        supervisorAdmissionPresent: true,
        supervisorAdmissionEligibility: "eligible",
        supervisorAdmissionDecision: "admitted",
        supervisorAdmissionAuditStatus: "passed"
      }, {
        stateKind: "completion_candidate",
        readinessKind: "terminal",
        nextControlKind: "none",
        intentKind: null,
        reason: "repair_control_terminal"
      });
    }
    expectGuidance(session, {
      workflowPhase,
      operatorCondition,
      actionKind,
      recommendedCommand,
      requiresExternalInput,
      blockingClass,
      sourceOwner
    });
  });

  it("keeps task handoff preparation and confirmation distinct from delivery", () => {
    const prepared = withTaskHandoff(attached(), "prepared", {
      handoffId: "handoff_task_guidance",
      nextOperatorAction: "transfer task/task-packet.json to the Agent, then run /np confirm handoff handoff_task_guidance"
    });
    expectGuidance(prepared, {
      workflowPhase: "task_handoff",
      operatorCondition: "task_handoff_prepared",
      actionKind: "transfer_packet",
      recommendedCommand: null,
      requiresExternalInput: true,
      blockingClass: "handoff",
      sourceOwner: "operator-handoff"
    });
    const confirmed = withTaskHandoff(prepared, "confirmed", {
      confirmationId: "confirmation_task_guidance"
    });
    expectGuidance(confirmed, {
      workflowPhase: "agent_work",
      operatorCondition: "task_handoff_confirmed",
      actionKind: "wait_for_agent",
      recommendedCommand: null,
      requiresExternalInput: true,
      blockingClass: "agent",
      sourceOwner: "operator-handoff"
    });
  });

  it("gives recovery and inspection precedence over ordinary workflow commands", () => {
    const invalid = attached({
      durableStateValid: false,
      mutationsBlocked: true,
      durableStateInvalidReason: "canonical_state_invalid",
      lastGateStatus: "repair_required"
    });
    expectGuidance(invalid, {
      workflowPhase: "blocked",
      operatorCondition: "durable_state_invalid",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "durable_state",
      sourceOwner: "session-lifecycle"
    });

    const conflicting = withTaskHandoff(attached({
      publicationRecoveryRequired: true,
      publicationState: "recovery_required",
      publicationReason: "recovery_inputs_incomplete"
    }), "conflicting");
    expectGuidance(conflicting, {
      workflowPhase: "recovery",
      operatorCondition: "publication_recovery_required",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: true,
      blockingClass: "inspection",
      sourceOwner: "proof-publication"
    });

    const handoffConflict = withTaskHandoff(attached(), "conflicting");
    expectGuidance(handoffConflict, {
      workflowPhase: "blocked",
      operatorCondition: "handoff_conflicting",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "handoff",
      sourceOwner: "operator-handoff"
    });

    const staleHandoff = withTaskHandoff(attached(), "stale");
    expectGuidance(staleHandoff, {
      workflowPhase: "task_handoff",
      operatorCondition: "handoff_stale",
      actionKind: "run_command",
      recommendedCommand: "/np handoff task",
      requiresExternalInput: false,
      blockingClass: "handoff",
      sourceOwner: "operator-handoff"
    });

    const endpointUnavailable = attached({ status: "failed", checkpointCount: 1 });
    expectGuidance(endpointUnavailable, {
      workflowPhase: "unavailable",
      operatorCondition: "endpoint_unavailable",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: true,
      blockingClass: "endpoint",
      sourceOwner: "agent-session"
    });

    const publicationInspection = attached({
      publicationState: "invalid",
      publicationReason: "current_publication_invalid"
    });
    expectGuidance(publicationInspection, {
      workflowPhase: "blocked",
      operatorCondition: "publication_manual_inspection_required",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "inspection",
      sourceOwner: "proof-publication"
    });

    const repairRecovery = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required"
    }), {
      stateKind: "needs_repair",
      readinessKind: "failed",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_projection_failed"
    });
    expectGuidance(repairRecovery, {
      workflowPhase: "recovery",
      operatorCondition: "repair_control_recovery_required",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "recovery",
      sourceOwner: "repair-control"
    });
  });

  it("covers invalid final observation, rejected admission, stopped repair control, and publication", () => {
    const terminal = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      currentCompletionClaimId: "claim_guidance",
      currentCompletionClaimRecordId: "completion_claim_guidance",
      currentFinalObservationId: "final_guidance",
      currentFinalVerificationEligibility: "ineligible"
    }), {
      stateKind: "completion_candidate",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_terminal"
    });
    expectGuidance(terminal, {
      workflowPhase: "blocked",
      operatorCondition: "final_observation_ineligible",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "final_observation",
      sourceOwner: "final-observation"
    });

    const rejectedAdmission = {
      ...terminal,
      currentFinalVerificationEligibility: "eligible" as const,
      supervisorAdmissionPresent: true,
      supervisorAdmissionEligibility: "ineligible" as const,
      supervisorAdmissionDecision: "rejected" as const,
      supervisorAdmissionAuditStatus: "failed" as const
    };
    expectGuidance(rejectedAdmission, {
      workflowPhase: "blocked",
      operatorCondition: "admission_ineligible",
      actionKind: "inspect",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "admission",
      sourceOwner: "supervisor-admission"
    });

    const stopped = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      currentFinalVerificationEligibility: null
    }), {
      stateKind: "stopped",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_terminal"
    });
    expectGuidance({ ...stopped, repairControlStopReason: "operator_stopped" }, {
      workflowPhase: "blocked",
      operatorCondition: "repair_control_stopped",
      actionKind: "blocked",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "repair_control",
      sourceOwner: "repair-control"
    });

    const published = attached({
      publicationState: "valid",
      publicationVerdictStatus: "proven",
      mutationsBlocked: true
    });
    expectGuidance(published, {
      workflowPhase: "published",
      operatorCondition: "publication_already_effective",
      actionKind: "finished",
      recommendedCommand: null,
      requiresExternalInput: false,
      blockingClass: "none",
      sourceOwner: "proof-publication"
    });
  });

  it("exposes preview and publication availability without storing preview history", () => {
    const beforeAdmission = attached();
    expect(deriveOperatorGuidance(beforeAdmission)).toMatchObject({
      previewAvailable: false,
      publicationAvailable: false
    });

    const available = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      currentCompletionClaimId: "claim_guidance",
      currentCompletionClaimRecordId: "completion_claim_guidance",
      currentFinalObservationId: "final_observation_guidance",
      currentFinalVerificationEligibility: "eligible",
      supervisorAdmissionPresent: true,
      supervisorAdmissionEligibility: "eligible",
      supervisorAdmissionDecision: "admitted",
      supervisorAdmissionAuditStatus: "passed"
    }), {
      stateKind: "completion_candidate",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_terminal"
    });
    expect(deriveOperatorGuidance(available)).toMatchObject({
      operatorCondition: "publication_available",
      previewAvailable: true,
      publicationAvailable: true
    });

    const published = attached({
      publicationState: "valid",
      publicationVerdictStatus: "proven",
      mutationsBlocked: true
    });
    expect(deriveOperatorGuidance(published)).toMatchObject({
      operatorCondition: "publication_already_effective",
      previewAvailable: false,
      publicationAvailable: false
    });
  });

  it("recommends the canonical publication command when publication is available", () => {
    const available = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      currentCompletionClaimId: "claim_guidance",
      currentCompletionClaimRecordId: "completion_claim_guidance",
      currentFinalObservationId: "final_observation_guidance",
      currentFinalVerificationEligibility: "eligible",
      supervisorAdmissionPresent: true,
      supervisorAdmissionEligibility: "eligible",
      supervisorAdmissionDecision: "admitted",
      supervisorAdmissionAuditStatus: "passed"
    }), {
      stateKind: "completion_candidate",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_terminal"
    });

    expect(deriveOperatorGuidance(available)).toMatchObject({
      workflowPhase: "publication",
      operatorCondition: "publication_available",
      actionKind: "run_command",
      recommendedCommand: "/np publish",
      requiresExternalInput: false,
      blockingClass: "publication",
      sourceOwner: "proof-publication",
      previewAvailable: true,
      publicationAvailable: true
    });
  });

  it("recommends the current repair-result intake form while retaining the external file input", () => {
    const waiting = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      lastDeliveryId: "delivery_guidance",
      lastDeliveryPacketType: "repair",
      lastDeliveryStatus: "sent"
    }), {
      stateKind: "waiting_for_result",
      readinessKind: "waiting_external",
      nextControlKind: "wait",
      intentKind: "wait_for_result",
      reason: "repair_result_missing"
    });
    expectGuidance(waiting, {
      workflowPhase: "repair_result",
      operatorCondition: "repair_result_required",
      actionKind: "provide_agent_result",
      recommendedCommand: "/np intake repair delivery_guidance <result-file>",
      requiresExternalInput: true,
      blockingClass: "agent",
      sourceOwner: "repair-control"
    });

    const confirmed = withRepairReadiness(attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "repair_required",
      operatorHandoffStatus: {
        ...emptyHandoffStatusProjection(),
        repair: {
          ...emptyHandoffStatusProjection().repair,
          state: "confirmed",
          handoffId: "handoff_repair_guidance",
          confirmationId: "confirmation_repair_guidance"
        }
      }
    }), {
      stateKind: "waiting_for_result",
      readinessKind: "waiting_external",
      nextControlKind: "wait",
      intentKind: "wait_for_result",
      reason: "repair_result_missing"
    });
    expect(deriveOperatorGuidance(confirmed).recommendedCommand).toBe(
      "/np intake repair handoff handoff_repair_guidance confirmation_repair_guidance <result-file>"
    );
  });

  it("continues into completion guidance after repair reconciliation allows continuation", () => {
    const session = withRepairReadiness(attached({
      checkpointCount: 2,
      lastVerificationRecordId: "verification_guidance",
      lastGateId: "gate_guidance",
      lastGateStatus: "continue_allowed",
      lastReconciliationStatus: "accepted_for_next_decision"
    }), {
      stateKind: "completion_candidate",
      readinessKind: "terminal",
      nextControlKind: "none",
      intentKind: null,
      reason: "repair_control_terminal"
    });
    expectGuidance(session, {
      workflowPhase: "completion_claim",
      operatorCondition: "completion_claim_required",
      actionKind: "provide_completion_claim",
      recommendedCommand: "/np intake completion <claim-file>",
      requiresExternalInput: true,
      blockingClass: "completion",
      sourceOwner: "completion"
    });
  });

  it("is deterministic across live and restored session projections", () => {
    const live = attached({
      checkpointCount: 1,
      lastVerificationRecordId: "verification_guidance",
      lastGateStatus: "repair_required"
    });
    const restored = { ...live, durableStateRestored: true };
    expect(deriveOperatorGuidance(restored)).toEqual(deriveOperatorGuidance(live));
  });

  it("strictly validates the JSON guidance shape and literal non-proof flags", () => {
    const guidance = deriveOperatorGuidance(attached());
    expect(validateOperatorGuidance(guidance)).toEqual(guidance);
    expect(() => validateOperatorGuidance({ ...guidance, extra: true })).toThrow();
    expect(() => validateOperatorGuidance({ ...guidance, proofTruth: true })).toThrow();
    expect(() => validateOperatorGuidance({ ...guidance, recommendedCommand: "x\n" })).toThrow();
  });

  it("projects the same guidance semantics into human and JSON status", () => {
    const session = attached();
    const guidance = deriveOperatorGuidance(session);
    const human = Object.fromEntries(
      renderStatus(session)
        .split("\n")
        .filter((line) => line.startsWith("guidance."))
        .map((line) => {
          const separator = line.indexOf("=");
          return [line.slice("guidance.".length, separator), line.slice(separator + 1)];
        })
    );
    expect(human).toMatchObject({
      workflowPhase: guidance.workflowPhase,
      operatorCondition: guidance.operatorCondition,
      actionKind: guidance.actionKind,
      reason: guidance.reason,
      recommendedCommand: guidance.recommendedCommand ?? "none",
      requiresExternalInput: String(guidance.requiresExternalInput),
      blockingClass: guidance.blockingClass,
      sourceOwner: guidance.sourceOwner,
      previewAvailable: String(guidance.previewAvailable),
      publicationAvailable: String(guidance.publicationAvailable),
      proofEvidence: "false",
      proofTruth: "false",
      finalizationAllowed: "false"
    });
    const parsed = parseLocalControlResponse(encodeLocalControlResponse({
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "not_started",
      operation: "status",
      message: renderStatus(session),
      guidance
    }));
    expect(parsed.guidance).toEqual(guidance);
  });
});
