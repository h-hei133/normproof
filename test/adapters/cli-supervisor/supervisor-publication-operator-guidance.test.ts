import { describe, expect, it } from "vitest";
import {
  PUBLICATION_OPERATOR_CONTRACT,
  resolvePublicationOperatorGuidance
} from "../../../src/adapters/cli-supervisor/proof-publication/operator-guidance.js";
import type { SupervisorPublicationCommandResult } from "../../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { renderSupervisorPublicationResult } from "../../../src/adapters/cli-supervisor/proof-publication/output.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

function commandResult(input: {
  message: string;
  publicationState?: "none" | "valid" | "recovery_required" | "invalid";
  publicationReason?: string | null;
  operation?: "publish" | "recover_publication";
  operationOutcome?: SupervisorPublicationCommandResult["operationOutcome"];
  storeReason?: string | null;
  inspectionStatus?: SupervisorPublicationCommandResult["inspectionStatus"];
  recoveryRequired?: boolean;
  mutationsBlocked?: boolean;
  durableMutationPerformed?: boolean;
}): SupervisorPublicationCommandResult {
  const publicationState = input.publicationState ?? "recovery_required";
  const recoveryRequired = input.recoveryRequired ?? publicationState === "recovery_required";
  const mutationsBlocked = input.mutationsBlocked ?? publicationState !== "none";
  const session = createSession({
    sessionId: "session_publication_guidance",
    runId: "run_publication_guidance",
    agentCommand: ["agent"]
  });
  return {
    operation: input.operation ?? "recover_publication",
    operationOutcome: input.operationOutcome ?? "blocked",
    storeStatus: input.storeReason === undefined ? "not_attempted" : "not_published",
    storeReason: input.storeReason ?? null,
    inspectionStatus: input.inspectionStatus ?? "invalid",
    mutationRestriction: publicationState === "valid"
      ? "published_terminal"
      : recoveryRequired
        ? "recovery_required"
        : "none",
    recoveryRequired,
    message: input.message,
    session: {
      ...session,
      publicationState,
      publicationCandidateIdentity: publicationState === "valid" ? "candidate" : null,
      publicationInputIdentity: publicationState === "valid" ? "input" : null,
      publicationCommitRecordIdentity: publicationState === "valid" ? "commit" : null,
      publicationVerdictStatus: publicationState === "valid" ? "proven" : null,
      publicationRecoveryRequired: recoveryRequired,
      publicationReason: input.publicationReason ?? null,
      mutationsBlocked
    },
    durableMutationPerformed: input.durableMutationPerformed ?? false
  };
}

describe("publication operator guidance", () => {
  it("binds lifecycle classifications and stable command reasons to one recovery contract", () => {
    const cases = [
      {
        label: "clean absence",
        result: commandResult({
          message: "publication_absence_confirmed",
          publicationState: "none",
          operationOutcome: "succeeded",
          inspectionStatus: "none",
          recoveryRequired: false,
          mutationsBlocked: false
        }),
        condition: "clean_absence",
        action: "publish_when_ready"
      },
      {
        label: "valid settled current",
        result: commandResult({
          message: "publication_already_current",
          publicationState: "valid",
          operationOutcome: "succeeded",
          inspectionStatus: "valid",
          recoveryRequired: false,
          durableMutationPerformed: true
        }),
        condition: "valid_settled_current",
        action: "accept_current_authority"
      },
      {
        label: "valid current requiring confirmation",
        result: commandResult({
          message: "publication_recovery_required",
          publicationReason: "durability_confirmation_required",
          inspectionStatus: "valid"
        }),
        condition: "valid_current_confirmation_required",
        action: "confirm_current_durability"
      },
      {
        label: "uncertainty matching current",
        result: commandResult({
          message: "publication_recovery_required",
          publicationReason: "commit_durability_uncertainty"
        }),
        condition: "uncertainty_matching_current",
        action: "recover_matching_uncertainty"
      },
      {
        label: "uncertainty without current",
        result: commandResult({
          message: "publication_recovery_required",
          publicationReason: "commit_durability_uncertainty_without_current"
        }),
        condition: "uncertainty_without_current",
        action: "recover_missing_current"
      },
      {
        label: "settlement without current",
        result: commandResult({
          message: "publication_recovery_required",
          publicationReason: "commit_durability_settlement_without_current"
        }),
        condition: "settlement_without_current",
        action: "recover_missing_current"
      },
      {
        label: "recoverable residual",
        result: commandResult({
          message: "publication_recovery_required",
          publicationReason: "recoverable_committed"
        }),
        condition: "recoverable_residual",
        action: "recover_retained_candidate"
      },
      {
        label: "invalid residual",
        result: commandResult({
          message: "commit_durability_record_invalid",
          publicationReason: "commit_durability_record_invalid"
        }),
        condition: "invalid_residual",
        action: "isolate_invalid_residual"
      },
      {
        label: "conflicting durability",
        result: commandResult({
          message: "commit_durability_identity_conflict",
          publicationReason: "commit_durability_identity_conflict"
        }),
        condition: "conflicting_durability",
        action: "isolate_conflicting_durability"
      },
      {
        label: "root identity change",
        result: commandResult({
          message: "run_root_identity_changed",
          publicationState: "invalid",
          publicationReason: "run_root_identity_changed"
        }),
        condition: "root_identity_change",
        action: "isolate_changed_root"
      },
      {
        label: "unsupported platform",
        result: commandResult({
          message: "platform_capability_unsupported",
          operation: "publish",
          storeReason: "platform_capability_unsupported",
          publicationState: "none",
          recoveryRequired: false,
          mutationsBlocked: false,
          inspectionStatus: "none"
        }),
        condition: "unsupported_platform",
        action: "use_supported_platform"
      },
      {
        label: "incomplete reconstruction inputs",
        result: commandResult({
          message: "recovery_inputs_incomplete",
          publicationReason: "commit_durability_uncertainty_without_current"
        }),
        condition: "incomplete_reconstruction_inputs",
        action: "supply_reconstruction_inputs"
      },
      {
        label: "child settlement or ownership failure",
        result: commandResult({
          message: "child_settlement_unconfirmed",
          publicationReason: "durability_confirmation_required"
        }),
        condition: "child_or_ownership_failure",
        action: "settle_child_and_confirm_ownership"
      },
      {
        label: "canonical freshness failure",
        result: commandResult({
          message: "canonical_state_changed_after_durability",
          durableMutationPerformed: true,
          operationOutcome: "failed"
        }),
        condition: "canonical_freshness_failure",
        action: "isolate_after_freshness_failure"
      },
      {
        label: "publication identity failure",
        result: commandResult({
          message: "publication_identity_mismatch_after_durability",
          durableMutationPerformed: true,
          operationOutcome: "failed"
        }),
        condition: "publication_identity_failure",
        action: "isolate_after_identity_failure"
      }
    ] as const;

    for (const testCase of cases) {
      const guidance = resolvePublicationOperatorGuidance(testCase.result);
      expect(guidance.condition, testCase.label).toBe(testCase.condition);
      expect(guidance.operatorAction, testCase.label).toBe(testCase.action);
      expect(guidance.proofAuthorityExists, testCase.label)
        .toBe(testCase.result.session.publicationState === "valid");
      expect(guidance.mutationsBlocked, testCase.label)
        .toBe(testCase.result.session.mutationsBlocked);
      expect(guidance.recoveryRequired, testCase.label)
        .toBe(testCase.result.recoveryRequired);
      expect(guidance, testCase.label).toMatchObject(PUBLICATION_OPERATOR_CONTRACT[testCase.condition]);
    }
  });

  it("distinguishes the current invocation mutation flag from possible earlier durable mutation", () => {
    const uncertainty = resolvePublicationOperatorGuidance(commandResult({
      message: "recovery_inputs_incomplete",
      publicationReason: "commit_durability_uncertainty_without_current"
    }));
    expect(uncertainty.durableMutationMayHaveOccurred).toBe(true);

    const incompleteUncertainty = resolvePublicationOperatorGuidance(commandResult({
      message: "recovery_inputs_incomplete",
      publicationReason: "commit_durability_uncertainty_without_current"
    }));
    expect(incompleteUncertainty.condition).toBe("incomplete_reconstruction_inputs");
    expect(incompleteUncertainty.durableMutationMayHaveOccurred).toBe(true);

    const ownershipBeforeMutation = resolvePublicationOperatorGuidance(commandResult({
      message: "ownership_unconfirmed"
    }));
    expect(ownershipBeforeMutation.durableMutationMayHaveOccurred).toBe(false);

    const ownershipAfterMutation = resolvePublicationOperatorGuidance(commandResult({
      message: "ownership_changed_after_durability",
      durableMutationPerformed: true,
      operationOutcome: "failed"
    }));
    expect(ownershipAfterMutation.condition).toBe("child_or_ownership_failure");
    expect(ownershipAfterMutation.durableMutationMayHaveOccurred).toBe(true);
  });

  it("keeps publish precondition failures on the publish command path", () => {
    const guidance = resolvePublicationOperatorGuidance(commandResult({
      message: "ownership_missing",
      operation: "publish",
      publicationState: "none",
      recoveryRequired: false,
      mutationsBlocked: false
    }));
    expect(guidance).toMatchObject({
      condition: "publication_precondition_failure",
      allowedPublicationCommand: "/np publish",
      operatorAction: "satisfy_publication_preconditions",
      durableMutationMayHaveOccurred: false
    });
  });

  it("renders the complete deterministic guidance projection", () => {
    const output = renderSupervisorPublicationResult(commandResult({
      message: "commit_durability_identity_conflict",
      publicationReason: "commit_durability_identity_conflict",
      durableMutationPerformed: true,
      operationOutcome: "failed"
    }));

    for (const line of [
      "operatorCondition=conflicting_durability",
      "proofAuthorityExists=false",
      "mutationsBlocked=true",
      "durableMutationMayHaveOccurred=true",
      "allowedPublicationCommand=none",
      "operatorAction=isolate_conflicting_durability",
      "retrySafety=unsafe",
      "manualIntervention=isolate"
    ]) {
      expect(output).toContain(line);
    }
  });
});
