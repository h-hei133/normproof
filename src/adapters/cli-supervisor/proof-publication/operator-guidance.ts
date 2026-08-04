import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorPublicationCommandResult } from "./execution.js";
import type { SupervisorSession } from "../session.js";

export type PublicationOperatorCondition =
  | "clean_absence"
  | "valid_settled_current"
  | "valid_current_confirmation_required"
  | "uncertainty_matching_current"
  | "uncertainty_without_current"
  | "settlement_without_current"
  | "recoverable_residual"
  | "invalid_residual"
  | "conflicting_durability"
  | "root_identity_change"
  | "unsupported_platform"
  | "incomplete_reconstruction_inputs"
  | "child_or_ownership_failure"
  | "canonical_freshness_failure"
  | "publication_identity_failure"
  | "publication_precondition_failure"
  | "unclassified_recovery_required";

type PublicationOperatorContractEntry = Readonly<{
  priorDurableMutationPossible: boolean;
  allowedPublicationCommand: "/np publish" | "/np recover publication" | "none";
  operatorAction: string;
  retrySafety: "safe" | "not_needed" | "after_prerequisites" | "recovery_command_only" | "unsafe";
  manualIntervention: "none" | "inspect" | "isolate";
}>;

export const PUBLICATION_OPERATOR_CONTRACT = deepFreeze({
  clean_absence: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "/np publish",
    operatorAction: "publish_when_ready",
    retrySafety: "safe",
    manualIntervention: "none"
  },
  valid_settled_current: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "accept_current_authority",
    retrySafety: "not_needed",
    manualIntervention: "none"
  },
  valid_current_confirmation_required: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "confirm_current_durability",
    retrySafety: "after_prerequisites",
    manualIntervention: "inspect"
  },
  uncertainty_matching_current: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "recover_matching_uncertainty",
    retrySafety: "recovery_command_only",
    manualIntervention: "inspect"
  },
  uncertainty_without_current: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "recover_missing_current",
    retrySafety: "recovery_command_only",
    manualIntervention: "inspect"
  },
  settlement_without_current: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "recover_missing_current",
    retrySafety: "recovery_command_only",
    manualIntervention: "inspect"
  },
  recoverable_residual: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "recover_retained_candidate",
    retrySafety: "recovery_command_only",
    manualIntervention: "inspect"
  },
  invalid_residual: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_invalid_residual",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  },
  conflicting_durability: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_conflicting_durability",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  },
  root_identity_change: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_changed_root",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  },
  unsupported_platform: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "none",
    operatorAction: "use_supported_platform",
    retrySafety: "after_prerequisites",
    manualIntervention: "inspect"
  },
  incomplete_reconstruction_inputs: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "supply_reconstruction_inputs",
    retrySafety: "after_prerequisites",
    manualIntervention: "inspect"
  },
  child_or_ownership_failure: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "/np recover publication",
    operatorAction: "settle_child_and_confirm_ownership",
    retrySafety: "after_prerequisites",
    manualIntervention: "inspect"
  },
  canonical_freshness_failure: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_after_freshness_failure",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  },
  publication_identity_failure: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_after_identity_failure",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  },
  publication_precondition_failure: {
    priorDurableMutationPossible: false,
    allowedPublicationCommand: "/np publish",
    operatorAction: "satisfy_publication_preconditions",
    retrySafety: "after_prerequisites",
    manualIntervention: "inspect"
  },
  unclassified_recovery_required: {
    priorDurableMutationPossible: true,
    allowedPublicationCommand: "none",
    operatorAction: "isolate_unclassified_recovery",
    retrySafety: "unsafe",
    manualIntervention: "isolate"
  }
} satisfies Record<PublicationOperatorCondition, PublicationOperatorContractEntry>);

export type PublicationOperatorGuidance = PublicationOperatorContractEntry & Readonly<{
  condition: PublicationOperatorCondition;
  proofAuthorityExists: boolean;
  mutationsBlocked: boolean;
  recoveryRequired: boolean;
  durableMutationMayHaveOccurred: boolean;
}>;

function hasReason(reasons: ReadonlySet<string>, ...values: readonly string[]): boolean {
  return values.some((value) => reasons.has(value));
}

function resolveCondition(
  result: SupervisorPublicationCommandResult,
  reasons: ReadonlySet<string>
): PublicationOperatorCondition {
  if (result.session.publicationState === "valid" && !result.recoveryRequired) {
    return "valid_settled_current";
  }
  if (hasReason(reasons, "run_root_identity_changed")) return "root_identity_change";
  if (hasReason(reasons, "platform_capability_unsupported")) return "unsupported_platform";
  if (hasReason(reasons, "commit_durability_identity_conflict")) {
    return "conflicting_durability";
  }
  if (hasReason(
    reasons,
    "commit_durability_record_invalid",
    "current_publication_invalid",
    "run_root_invalid"
  )) {
    return "invalid_residual";
  }
  if (hasReason(reasons, "canonical_state_changed_after_durability")) {
    return "canonical_freshness_failure";
  }
  if (hasReason(reasons, "publication_identity_mismatch_after_durability")) {
    return "publication_identity_failure";
  }
  if (hasReason(
    reasons,
    "child_settlement_unconfirmed",
    "ownership_missing",
    "ownership_unconfirmed",
    "ownership_changed_after_durability"
  )) {
    if (result.operation === "publish" && !result.recoveryRequired) {
      return "publication_precondition_failure";
    }
    return "child_or_ownership_failure";
  }
  if (hasReason(reasons, "recovery_inputs_incomplete")) {
    return "incomplete_reconstruction_inputs";
  }
  if (hasReason(reasons, "commit_durability_uncertainty")) {
    return "uncertainty_matching_current";
  }
  if (hasReason(reasons, "commit_durability_uncertainty_without_current")) {
    return "uncertainty_without_current";
  }
  if (hasReason(reasons, "commit_durability_settlement_without_current")) {
    return "settlement_without_current";
  }
  if ([...reasons].some((reason) => reason.startsWith("recoverable_"))) {
    return "recoverable_residual";
  }
  if (hasReason(reasons, "durability_confirmation_required")) {
    return "valid_current_confirmation_required";
  }
  if (result.session.publicationState === "invalid") return "invalid_residual";
  if (!result.recoveryRequired && result.session.publicationState === "none") {
    return result.message === "publication_absence_confirmed"
      ? "clean_absence"
      : "publication_precondition_failure";
  }
  return "unclassified_recovery_required";
}

export function resolvePublicationOperatorGuidance(
  result: SupervisorPublicationCommandResult
): PublicationOperatorGuidance {
  const reasons = new Set([
    result.message,
    result.storeReason,
    result.session.publicationReason
  ].filter((value): value is string => value !== null));
  const condition = resolveCondition(result, reasons);
  const contract = PUBLICATION_OPERATOR_CONTRACT[condition];
  const lifecycleMayRetainDurableMutation = hasReason(
    reasons,
    "durability_confirmation_required",
    "commit_durability_uncertainty",
    "commit_durability_uncertainty_without_current",
    "commit_durability_settlement_without_current",
    "commit_durability_record_invalid",
    "commit_durability_identity_conflict"
  ) || [...reasons].some((reason) => reason.startsWith("recoverable_"));
  const proofAuthorityExists = result.session.publicationState === "valid"
    && !result.recoveryRequired
    && result.session.publicationVerdictStatus !== null;
  return deepFreeze({
    condition,
    ...contract,
    proofAuthorityExists,
    mutationsBlocked: result.session.mutationsBlocked,
    recoveryRequired: result.recoveryRequired,
    durableMutationMayHaveOccurred:
      result.durableMutationPerformed
      || contract.priorDurableMutationPossible
      || lifecycleMayRetainDurableMutation
  });
}

/**
 * Project the same publication contract from the durable session projection
 * when no publication command result exists, such as during status rendering.
 */
export function resolvePublicationProjectionGuidance(
  session: SupervisorSession
): PublicationOperatorGuidance {
  const recoveryRequired = session.publicationRecoveryRequired
    || session.publicationState === "recovery_required";
  return resolvePublicationOperatorGuidance({
    operation: "recover_publication",
    operationOutcome: "blocked",
    storeStatus: "not_attempted",
    storeReason: session.publicationReason,
    inspectionStatus: session.publicationState === "valid"
      ? "valid"
      : session.publicationState === "invalid"
        ? "invalid"
        : "not_inspected",
    mutationRestriction: recoveryRequired ? "recovery_required" : "none",
    recoveryRequired,
    message: session.publicationReason
      ?? (session.publicationState === "none" ? "publication_absence_confirmed" : "publication_state_unavailable"),
    session,
    durableMutationPerformed: false
  });
}
