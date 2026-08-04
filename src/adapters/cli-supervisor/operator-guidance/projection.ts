import { deepFreeze } from "../../../utils/deep-freeze.js";
import {
  emptyHandoffStatusProjection,
  type HandoffStatusEntry
} from "../operator-handoff/status.js";
import { resolvePublicationProjectionGuidance } from "../proof-publication/operator-guidance.js";
import type { SupervisorSession } from "../session.js";

export const OPERATOR_GUIDANCE_WORKFLOW_PHASES = [
  "attached",
  "task_handoff",
  "agent_work",
  "checkpoint",
  "verification",
  "gate",
  "repair_control",
  "repair_handoff",
  "repair_result",
  "reconciliation",
  "completion_claim",
  "final_observation",
  "admission",
  "preview",
  "publication",
  "published",
  "recovery",
  "blocked",
  "exit",
  "unavailable"
] as const;

export const OPERATOR_GUIDANCE_ACTION_KINDS = [
  "run_command",
  "transfer_packet",
  "provide_agent_result",
  "provide_completion_claim",
  "wait_for_agent",
  "recover",
  "inspect",
  "finished",
  "blocked"
] as const;

export const OPERATOR_GUIDANCE_BLOCKING_CLASSES = [
  "none",
  "durable_state",
  "recovery",
  "handoff",
  "delivery",
  "agent",
  "operator_input",
  "checkpoint",
  "verification",
  "gate",
  "repair_control",
  "completion",
  "final_observation",
  "admission",
  "publication",
  "lifecycle",
  "inspection",
  "endpoint"
] as const;

export const OPERATOR_GUIDANCE_SOURCE_OWNERS = [
  "session-lifecycle",
  "agent-session",
  "operator-handoff",
  "packet-delivery",
  "checkpoint",
  "verification",
  "gate",
  "repair-control",
  "completion",
  "final-observation",
  "supervisor-admission",
  "proof-preview",
  "proof-publication",
  "local-control"
] as const;

export const OPERATOR_GUIDANCE_CONDITIONS = [
  "session_not_configured",
  "durable_state_invalid",
  "child_input_quarantined",
  "ownership_cleanup_uncertain",
  "controlled_exit_in_progress",
  "agent_exited_before_completion",
  "delivery_uncertain",
  "publication_recovery_required",
  "publication_manual_inspection_required",
  "publication_already_effective",
  "endpoint_unavailable",
  "mutations_blocked",
  "handoff_invalid",
  "handoff_conflicting",
  "handoff_stale",
  "task_handoff_required",
  "task_handoff_prepared",
  "task_handoff_confirmed",
  "waiting_for_agent",
  "checkpoint_required",
  "verification_not_configured",
  "verification_required",
  "gate_required",
  "gate_continue_without_candidate",
  "repair_control_start_required",
  "repair_control_recovery_required",
  "repair_control_stopped",
  "repair_control_approval_required",
  "repair_control_advance_required",
  "repair_packet_required",
  "repair_handoff_required",
  "repair_handoff_prepared",
  "repair_handoff_confirmed",
  "repair_result_required",
  "reconciliation_required",
  "completion_candidate_ready",
  "completion_claim_required",
  "completion_claim_invalid",
  "final_observation_required",
  "final_observation_ineligible",
  "admission_required",
  "admission_ineligible",
  "preview_available",
  "publication_available",
  "finished"
] as const;

export type OperatorGuidanceWorkflowPhase = typeof OPERATOR_GUIDANCE_WORKFLOW_PHASES[number];
export type OperatorGuidanceActionKind = typeof OPERATOR_GUIDANCE_ACTION_KINDS[number];
export type OperatorGuidanceBlockingClass = typeof OPERATOR_GUIDANCE_BLOCKING_CLASSES[number];
export type OperatorGuidanceSourceOwner = typeof OPERATOR_GUIDANCE_SOURCE_OWNERS[number];
export type OperatorGuidanceCondition = typeof OPERATOR_GUIDANCE_CONDITIONS[number];

export type OperatorGuidance = Readonly<{
  workflowPhase: OperatorGuidanceWorkflowPhase;
  operatorCondition: OperatorGuidanceCondition;
  actionKind: OperatorGuidanceActionKind;
  reason: string;
  recommendedCommand: string | null;
  requiresExternalInput: boolean;
  blockingClass: OperatorGuidanceBlockingClass;
  sourceOwner: OperatorGuidanceSourceOwner;
  previewAvailable: boolean;
  publicationAvailable: boolean;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
}>;

const WORKFLOW_PHASES = new Set<string>(OPERATOR_GUIDANCE_WORKFLOW_PHASES);
const ACTION_KINDS = new Set<string>(OPERATOR_GUIDANCE_ACTION_KINDS);
const BLOCKING_CLASSES = new Set<string>(OPERATOR_GUIDANCE_BLOCKING_CLASSES);
const SOURCE_OWNERS = new Set<string>(OPERATOR_GUIDANCE_SOURCE_OWNERS);
const CONDITIONS = new Set<string>(OPERATOR_GUIDANCE_CONDITIONS);
const MAX_GUIDANCE_TEXT_BYTES = 512;

function record(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function boundedText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0 || /[\r\n]/u.test(value)) {
    throw new Error(`${label} must be a single bounded line`);
  }
  if (Buffer.byteLength(value, "utf8") > MAX_GUIDANCE_TEXT_BYTES) {
    throw new Error(`${label} exceeds the bounded guidance size`);
  }
  return value;
}

function enumValue<T extends string>(
  value: unknown,
  values: ReadonlySet<string>,
  label: string
): T {
  const text = boundedText(value, label);
  if (!values.has(text)) throw new Error(`${label} is unsupported`);
  return text as T;
}

export function validateOperatorGuidance(value: unknown): OperatorGuidance {
  const input = record(value, "operator guidance");
  const keys = new Set([
    "workflowPhase",
    "operatorCondition",
    "actionKind",
    "reason",
    "recommendedCommand",
    "requiresExternalInput",
    "blockingClass",
    "sourceOwner",
    "previewAvailable",
    "publicationAvailable",
    "proofEvidence",
    "proofTruth",
    "finalizationAllowed"
  ]);
  for (const key of Object.keys(input)) {
    if (!keys.has(key)) throw new Error(`operator guidance has unknown field: ${key}`);
  }
  if (input.recommendedCommand !== null && input.recommendedCommand !== undefined) {
    boundedText(input.recommendedCommand, "operator guidance.recommendedCommand");
  } else if (input.recommendedCommand !== null) {
    throw new Error("operator guidance.recommendedCommand must be null or a string");
  }
  if (input.requiresExternalInput !== true && input.requiresExternalInput !== false) {
    throw new Error("operator guidance.requiresExternalInput must be boolean");
  }
  if (input.previewAvailable !== true && input.previewAvailable !== false) {
    throw new Error("operator guidance.previewAvailable must be boolean");
  }
  if (input.publicationAvailable !== true && input.publicationAvailable !== false) {
    throw new Error("operator guidance.publicationAvailable must be boolean");
  }
  if (input.proofEvidence !== false || input.proofTruth !== false || input.finalizationAllowed !== false) {
    throw new Error("operator guidance proof boundary flags must remain false");
  }
  return deepFreeze({
    workflowPhase: enumValue<OperatorGuidanceWorkflowPhase>(input.workflowPhase, WORKFLOW_PHASES, "operator guidance.workflowPhase"),
    operatorCondition: enumValue<OperatorGuidanceCondition>(input.operatorCondition, CONDITIONS, "operator guidance.operatorCondition"),
    actionKind: enumValue<OperatorGuidanceActionKind>(input.actionKind, ACTION_KINDS, "operator guidance.actionKind"),
    reason: boundedText(input.reason, "operator guidance.reason"),
    recommendedCommand: input.recommendedCommand === null
      ? null
      : boundedText(input.recommendedCommand, "operator guidance.recommendedCommand"),
    requiresExternalInput: input.requiresExternalInput,
    blockingClass: enumValue<OperatorGuidanceBlockingClass>(input.blockingClass, BLOCKING_CLASSES, "operator guidance.blockingClass"),
    sourceOwner: enumValue<OperatorGuidanceSourceOwner>(input.sourceOwner, SOURCE_OWNERS, "operator guidance.sourceOwner"),
    previewAvailable: input.previewAvailable,
    publicationAvailable: input.publicationAvailable,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  });
}

function token(value: string | null): string | null {
  return value !== null && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/u.test(value)
    ? value
    : null;
}

function command(prefix: string, value: string | null): string | null {
  const safe = token(value);
  return safe === null ? null : `${prefix}${safe}`;
}

function reason(value: string, fallback: string): string {
  const cleaned = value.replace(/[\r\n\u2028\u2029]+/gu, " ").replace(/\s+/gu, " ").trim();
  return cleaned.length > 0 && Buffer.byteLength(cleaned, "utf8") <= MAX_GUIDANCE_TEXT_BYTES
    ? cleaned
    : fallback;
}

function result(
  workflowPhase: OperatorGuidanceWorkflowPhase,
  operatorCondition: OperatorGuidanceCondition,
  actionKind: OperatorGuidanceActionKind,
  explanation: string,
  recommendedCommand: string | null,
  requiresExternalInput: boolean,
  blockingClass: OperatorGuidanceBlockingClass,
  sourceOwner: OperatorGuidanceSourceOwner,
  availability: Readonly<{
    previewAvailable: boolean;
    publicationAvailable: boolean;
  }> = { previewAvailable: false, publicationAvailable: false }
): OperatorGuidance {
  return deepFreeze({
    workflowPhase,
    operatorCondition,
    actionKind,
    reason: explanation,
    recommendedCommand,
    requiresExternalInput,
    blockingClass,
    sourceOwner,
    previewAvailable: availability.previewAvailable,
    publicationAvailable: availability.publicationAvailable,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  });
}

function taskDelivered(session: SupervisorSession): boolean {
  return session.lastDeliveryPacketType === "task"
    && session.lastDeliveryStatus === "sent";
}

function taskResultSettled(session: SupervisorSession): boolean {
  return session.status === "exited"
    && session.childExitKind === "normal"
    && session.agentExitCode === 0
    && (
      (session.lastDeliveryPacketType === "task" && session.lastDeliveryStatus === "sent")
      || handoffEntry(session, "task").state === "confirmed"
    );
}

function agentExitedBeforeCompletion(session: SupervisorSession): boolean {
  return session.checkpointCount === 0
    && (session.status === "failed" || session.status === "exited")
    && !taskResultSettled(session);
}

function repairFlowExists(session: SupervisorSession): boolean {
  return session.repairControlLoopId !== null
    || session.repairControlStateKind !== null
    || session.repairControlRestorationStatus === "restored";
}

function handoffEntry(session: SupervisorSession, kind: "task" | "repair"): HandoffStatusEntry {
  const handoff = session.operatorHandoffStatus ?? emptyHandoffStatusProjection();
  return handoff[kind];
}

function publicationGuidance(session: SupervisorSession): OperatorGuidance {
  const publication = resolvePublicationProjectionGuidance(session);
  const recoveryCommandOnly = publication.allowedPublicationCommand === "/np recover publication"
    && publication.retrySafety === "recovery_command_only";
  if (recoveryCommandOnly) {
    return result(
      "recovery",
      "publication_recovery_required",
      "recover",
      `publication recovery is required; ${publication.operatorAction.replaceAll("_", " ")}`,
      publication.allowedPublicationCommand,
      false,
      "recovery",
      "proof-publication"
    );
  }
  if (publication.allowedPublicationCommand === "/np recover publication") {
    return result(
      "recovery",
      "publication_recovery_required",
      "inspect",
      `publication recovery requires prerequisites and inspection: ${publication.operatorAction.replaceAll("_", " ")}`,
      null,
      true,
      "inspection",
      "proof-publication"
    );
  }
  return result(
      "blocked",
      "publication_manual_inspection_required",
      "inspect",
      `publication state requires manual inspection: ${publication.operatorAction.replaceAll("_", " ")}`,
      null,
      false,
      "inspection",
    "proof-publication"
  );
}

function completionGuidance(session: SupervisorSession): OperatorGuidance | null {
  if (session.currentCompletionClaimId === null || session.currentCompletionClaimRecordId === null) {
    if (session.currentCompletionClaimId !== null || session.currentCompletionClaimRecordId !== null) {
      return result(
        "blocked",
        "completion_claim_invalid",
        "inspect",
        "the current completion claim binding is incomplete; inspect the canonical completion records",
        null,
        false,
        "inspection",
        "completion"
      );
    }
    return result(
      "completion_claim",
      "completion_claim_required",
      "provide_completion_claim",
      "provide the Agent completion claim file; the claim is a process record, not proof",
      "/np intake completion <claim-file>",
      true,
      "completion",
      "completion"
    );
  }
  if (session.currentFinalObservationId === null) {
    return result(
      "final_observation",
      "final_observation_required",
      "run_command",
      "observe the current completion candidate before admission",
      "/np observe final",
      false,
      "final_observation",
      "final-observation"
    );
  }
  if (session.currentFinalVerificationEligibility !== "eligible") {
    return result(
      "blocked",
      "final_observation_ineligible",
      "inspect",
      "final observation is not eligible; inspect its canonical verification and Gate prerequisites",
      null,
      false,
      "final_observation",
      "final-observation"
    );
  }
  if (
    !session.supervisorAdmissionPresent
    || session.supervisorAdmissionEligibility === null
    || session.supervisorAdmissionDecision === null
  ) {
    return result(
      "admission",
      "admission_required",
      "run_command",
      "admit the current final observation through the Supervisor admission owner",
      "/np admit",
      false,
      "admission",
      "supervisor-admission"
    );
  }
  if (
    session.supervisorAdmissionEligibility !== "eligible"
    || session.supervisorAdmissionDecision !== "admitted"
    || session.supervisorAdmissionAuditStatus !== "passed"
  ) {
    return result(
      "blocked",
      "admission_ineligible",
      "inspect",
      "current Supervisor admission is ineligible or rejected; inspect the canonical admission result",
      null,
      false,
      "admission",
      "supervisor-admission"
    );
  }
  const publication = resolvePublicationProjectionGuidance(session);
  if (publication.allowedPublicationCommand === "/np publish") {
    return result(
      "publication",
      "publication_available",
      "run_command",
      "publication is available; proof preview remains an optional read-only check",
      "/np publish",
      false,
      "publication",
      "proof-publication",
      { previewAvailable: true, publicationAvailable: true }
    );
  }
  return publicationGuidance(session);
}

function repairResultCommand(
  session: SupervisorSession,
  handoff: HandoffStatusEntry
): string | null {
  if (handoff.state === "confirmed") {
    const handoffId = token(handoff.handoffId);
    const confirmationId = token(handoff.confirmationId);
    if (handoffId !== null && confirmationId !== null) {
      return `/np intake repair handoff ${handoffId} ${confirmationId} <result-file>`;
    }
  }
  if (
    session.lastDeliveryPacketType === "repair"
    && session.lastDeliveryStatus === "sent"
  ) {
    const deliveryId = token(session.lastDeliveryId);
    if (deliveryId !== null) return `/np intake repair ${deliveryId} <result-file>`;
  }
  return null;
}

function repairGuidance(session: SupervisorSession): OperatorGuidance | null {
  if (!repairFlowExists(session)) return null;
  const readiness = session.repairControlReadiness;
  const state = session.repairControlStateKind;
  if (session.repairControlStopReason !== null || state === "stopped") {
    return result(
      "blocked",
      "repair_control_stopped",
      "blocked",
      "repair control is stopped and has no normal continuation command",
      null,
      false,
      "repair_control",
      "repair-control"
    );
  }
  if (state === "completion_candidate") {
    return completionGuidance(session);
  }
  if (readiness === null || readiness.readinessKind === "failed") {
    return result(
      "recovery",
      "repair_control_recovery_required",
      "inspect",
      "repair-control readiness could not be restored; inspect the canonical repair-control records",
      null,
      false,
      "recovery",
      "repair-control"
    );
  }
  if (readiness.readinessKind === "approval_required" || readiness.nextControlKind === "approve") {
    return result(
      "repair_control",
      "repair_control_approval_required",
      "run_command",
      "explicit repair-control approval is required; the recommendation does not approve it",
      "/np approve",
      false,
      "repair_control",
      "repair-control"
    );
  }
  const repairHandoff = handoffEntry(session, "repair");
  if (readiness.nextControlKind === "execute" && readiness.intentKind === "prepare_repair") {
    return result(
      "repair_control",
      "repair_packet_required",
      "run_command",
      "canonical repair-control readiness requires creation of the current repair packet",
      "/np execute",
      false,
      "repair_control",
      "repair-control"
    );
  }
  if (readiness.intentKind === "send_repair") {
    if (repairHandoff.state === "invalid" || repairHandoff.state === "conflicting") {
      return result(
        "blocked",
        repairHandoff.state === "conflicting" ? "handoff_conflicting" : "handoff_invalid",
        "inspect",
        "the current repair handoff cannot be trusted; inspect the canonical handoff and delivery state",
        null,
        false,
        "handoff",
        "operator-handoff"
      );
    }
    if (repairHandoff.state === "stale") {
      return result(
        "repair_handoff",
        "handoff_stale",
        "run_command",
        "the prior repair handoff is stale; prepare a new handoff for the active packet",
        "/np handoff repair",
        false,
        "handoff",
        "operator-handoff"
      );
    }
    if (repairHandoff.state === "prepared") {
      return result(
        "repair_handoff",
        "repair_handoff_prepared",
        "transfer_packet",
        reason(
          repairHandoff.nextOperatorAction,
          "transfer the prepared repair packet to the Agent before confirming the handoff"
        ),
        null,
        true,
        "handoff",
        "operator-handoff"
      );
    }
    if (repairHandoff.state === "none") {
      return result(
        "repair_handoff",
        "repair_handoff_required",
        "run_command",
        "prepare an explicit repair handoff for the current repair packet",
        "/np handoff repair",
        false,
        "handoff",
        "operator-handoff"
      );
    }
  }
  if (
    repairHandoff.state === "confirmed"
    && state === "delivery_ready"
    && readiness.nextControlKind === "advance"
  ) {
    return result(
      "repair_control",
      "repair_handoff_confirmed",
      "run_command",
      "advance the confirmed handoff into the canonical repair dispatch; confirmation is not Agent receipt",
      "/np next",
      false,
      "repair_control",
      "repair-control"
    );
  }
  if (readiness.readinessKind === "waiting_external" || readiness.nextControlKind === "wait") {
    const recommendedCommand = repairResultCommand(session, repairHandoff);
    return result(
      "repair_result",
      "repair_result_required",
      "provide_agent_result",
      "provide the Agent repair result bound to the active repair round",
      recommendedCommand,
      true,
      "agent",
      "repair-control"
    );
  }
  if (readiness.nextControlKind === "execute" && readiness.intentKind === "reconcile_result") {
    return result(
      "reconciliation",
      "reconciliation_required",
      "run_command",
      "reconcile the accepted repair result through the canonical reconciliation owner",
      command("/np reconcile repair ", session.lastRepairResultRecordId),
      false,
      "repair_control",
      "repair-control"
    );
  }
  if (readiness.nextControlKind === "advance") {
    return result(
      "repair_control",
      "repair_control_advance_required",
      "run_command",
      "advance one canonical repair-control generation; the recommendation does not approve or prove completion",
      "/np next",
      false,
      "repair_control",
      "repair-control"
    );
  }
  return null;
}

export function deriveOperatorGuidance(session: SupervisorSession): OperatorGuidance {
  if (session.runRoot === null) {
    return result(
      "unavailable",
      "session_not_configured",
      "inspect",
      "the active run is not configured for Supervisor workflow guidance",
      null,
      false,
      "lifecycle",
      "session-lifecycle"
    );
  }
  if (!session.durableStateValid) {
    return result(
      "blocked",
      "durable_state_invalid",
      "inspect",
      "durable state is invalid; only inspection and controlled exit remain",
      null,
      false,
      "durable_state",
      "session-lifecycle"
    );
  }
  if (session.childInputQuarantined) {
    return result(
      "blocked",
      "child_input_quarantined",
      "inspect",
      "child input settlement is uncertain; do not retry delivery",
      null,
      false,
      "delivery",
      "agent-session"
    );
  }
  if (session.ownershipCleanupStatus === "retained" || session.ownershipCleanupStatus === "failed") {
    return result(
      "blocked",
      "ownership_cleanup_uncertain",
      "inspect",
      "ownership or cleanup is unsettled; retain the current owner until inspection confirms settlement",
      null,
      false,
      "lifecycle",
      "agent-session"
    );
  }
  if (session.status === "exiting") {
    return result(
      "exit",
      "controlled_exit_in_progress",
      "wait_for_agent",
      "controlled exit is settling the Agent, endpoint, lease, and terminal resources",
      null,
      false,
      "lifecycle",
      "agent-session"
    );
  }
  if (
    session.publicationState === "valid"
    && !session.publicationRecoveryRequired
    && session.publicationVerdictStatus !== null
  ) {
    return result(
      "published",
      "publication_already_effective",
      "finished",
      "publication is already effective; no further run mutation is available",
      null,
      false,
      "none",
      "proof-publication"
    );
  }
  if (
    session.publicationRecoveryRequired
    || session.publicationState === "invalid"
    || (session.publicationState === "valid" && session.publicationVerdictStatus === null)
  ) {
    return publicationGuidance(session);
  }
  if (session.mutationsBlocked) {
    return result(
      "blocked",
      "mutations_blocked",
      "inspect",
      "run mutations are blocked by the canonical lifecycle state; inspect before continuing",
      null,
      false,
      "durable_state",
      "session-lifecycle"
    );
  }
  if (session.lastDeliveryStatus === "unknown" || session.lastDeliveryStatus === "partially_persisted") {
    return result(
      "blocked",
      "delivery_uncertain",
      "inspect",
      "delivery settlement is uncertain or partially persisted; inspect the canonical delivery owner",
      null,
      false,
      "delivery",
      "packet-delivery"
    );
  }

  const taskHandoff = handoffEntry(session, "task");
  const repairHandoff = handoffEntry(session, "repair");
  if (taskHandoff.state === "invalid" || repairHandoff.state === "invalid") {
    return result(
      "blocked",
      "handoff_invalid",
      "inspect",
      "canonical handoff state is invalid; inspect it before continuing",
      null,
      false,
      "handoff",
      "operator-handoff"
    );
  }
  if (taskHandoff.state === "conflicting" || repairHandoff.state === "conflicting") {
    return result(
      "blocked",
      "handoff_conflicting",
      "inspect",
      "canonical handoff and delivery state conflict; use the existing owner state and inspect before continuing",
      null,
      false,
      "handoff",
      "operator-handoff"
    );
  }

  const taskWasDelivered = taskDelivered(session);
  if (
    session.status === "failed"
    || (session.status === "exited" && session.childExitKind !== "normal")
  ) {
    if (session.checkpointCount === 0) {
      return result(
        "unavailable",
        "agent_exited_before_completion",
        "blocked",
        "the Agent endpoint exited before a checkpoint was stored; inspect the Agent result and attach a current session",
        null,
        true,
        "agent",
        "agent-session"
      );
    }
    return result(
      "unavailable",
      "endpoint_unavailable",
      "inspect",
      "the Agent endpoint is unavailable; inspect its settlement before continuing the Supervisor workflow",
      null,
      true,
      "endpoint",
      "agent-session"
    );
  }
  if (agentExitedBeforeCompletion(session)) {
    return result(
      "unavailable",
      "agent_exited_before_completion",
      "blocked",
      "the Agent endpoint exited before a checkpoint was stored; inspect the Agent result and attach a current session",
      null,
      true,
      "agent",
      "agent-session"
    );
  }
  if (session.checkpointCount === 0) {
    if (taskHandoff.state === "prepared") {
      return result(
        "task_handoff",
        "task_handoff_prepared",
        "transfer_packet",
        reason(
          taskHandoff.nextOperatorAction,
          "transfer the prepared task packet to the Agent before confirming the handoff"
        ),
        null,
        true,
        "handoff",
        "operator-handoff"
      );
    }
    if (taskHandoff.state === "stale") {
      return result(
        "task_handoff",
        "handoff_stale",
        "run_command",
        "the prior task handoff is stale; prepare a new handoff for the active session",
        "/np handoff task",
        false,
        "handoff",
        "operator-handoff"
      );
    }
    if (taskResultSettled(session)) {
      return result(
        "checkpoint",
        "checkpoint_required",
        "run_command",
        "the Agent process settled normally; store a checkpoint before verification",
        "/np checkpoint",
        false,
        "checkpoint",
        "checkpoint"
      );
    }
    if (!taskWasDelivered && taskHandoff.state === "none") {
      return result(
        "task_handoff",
        "task_handoff_required",
        "run_command",
        "prepare an explicit task handoff before transferring the task packet",
        "/np handoff task",
        false,
        "operator_input",
        "operator-handoff"
      );
    }
    if (taskHandoff.state === "confirmed" || taskWasDelivered) {
      return result(
        "agent_work",
        taskHandoff.state === "confirmed" ? "task_handoff_confirmed" : "waiting_for_agent",
        "wait_for_agent",
        taskHandoff.state === "confirmed"
          ? "wait for an explicit Agent result; handoff confirmation is not Agent receipt or proof"
          : "wait for the Agent to produce the task result before creating a checkpoint",
        null,
        true,
        "agent",
        taskHandoff.state === "confirmed" ? "operator-handoff" : "agent-session"
      );
    }
    return result(
      "checkpoint",
      "checkpoint_required",
      "run_command",
      "create a checkpoint before verification",
      "/np checkpoint",
      false,
      "checkpoint",
      "checkpoint"
    );
  }

  if (session.verificationAliases.length === 0) {
    return result(
      "blocked",
      "verification_not_configured",
      "inspect",
      "verification is not configured for this active run; inspect the manifest before continuing",
      null,
      false,
      "verification",
      "verification"
    );
  }
  if (session.lastVerificationRecordId === null) {
    return result(
      "verification",
      "verification_required",
      "run_command",
      "run the first configured verification command against the current checkpoint",
      `/np verify ${session.verificationAliases[0]!.alias}`,
      false,
      "verification",
      "verification"
    );
  }
  if (session.lastGateId === null || session.lastGateStatus === null) {
    return result(
      "gate",
      "gate_required",
      "run_command",
      "derive the Gate decision from the latest verification records",
      "/np gate",
      false,
      "gate",
      "gate"
    );
  }
  if (session.lastGateStatus !== "repair_required" && !repairFlowExists(session)) {
    return result(
      "blocked",
      "gate_continue_without_candidate",
      "blocked",
      "the Gate does not require repair but no canonical completion candidate is available",
      null,
      false,
      "gate",
      "gate"
    );
  }
  if (!repairFlowExists(session)) {
    return result(
      "repair_control",
      "repair_control_start_required",
      "run_command",
      "the latest Gate requires a repair-control loop",
      "/np start",
      false,
      "repair_control",
      "repair-control"
    );
  }
  return repairGuidance(session) ?? result(
    "blocked",
    "repair_control_recovery_required",
    "inspect",
    "repair-control state has no safe deterministic next action",
    null,
    false,
    "recovery",
    "repair-control"
  );
}
