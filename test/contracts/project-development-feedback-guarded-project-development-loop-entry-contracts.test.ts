import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  guardedLoopEntryAudit,
  guardedLoopEntryBlockedReason,
  guardedLoopEntryPolicy,
  guardedLoopEntryRepairItem,
  guardedLoopEntryResult,
  guardedLoopEntryStageSummary,
  parseGuardedLoopEntryAuditText,
  parseGuardedLoopEntryPolicyText,
  parseGuardedLoopEntryResultText,
  parseGuardedLoopEntryStageSummaryText,
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryPolicy,
  validateGuardedLoopEntryResult,
  validateGuardedLoopEntryStageSummary,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryStageSummary
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";

const LOOP_CREATED_AT = "2026-07-07T00:00:00.000Z";

function policy(overrides: Partial<GuardedLoopEntryPolicy> = {}): GuardedLoopEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    policyId: "guarded_loop_entry_policy_v092",
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireAcceptedDryRun: true,
    requireApprovedApprovalGate: true,
    requireReadyShadowBinding: true,
    allowPartialShadowLedger: true,
    requireValidSidecarArtifact: true,
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function stage(stageName: GuardedLoopEntryStageSummary["stageName"], stageStatus: string, auditStatus = "passed"): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: `${stageName}_result_a`,
    stageStatus,
    auditStatus,
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

function continueStages(overrides: Partial<Record<GuardedLoopEntryStageSummary["stageName"], GuardedLoopEntryStageSummary>> = {}): GuardedLoopEntryStageSummary[] {
  const stages: Record<GuardedLoopEntryStageSummary["stageName"], GuardedLoopEntryStageSummary> = {
    inventory: stage("inventory", "passed"),
    selected_evidence_read: stage("selected_evidence_read", "passed"),
    binding_candidate: stage("binding_candidate", "ready"),
    feedback: stage("feedback", "continue_allowed"),
    dry_run: stage("dry_run", "accepted"),
    approval_gate: stage("approval_gate", "approved"),
    shadow_binding: stage("shadow_binding", "ready"),
    shadow_ledger_binding: stage("shadow_ledger_binding", "partial"),
    sidecar_shadow_artifact: stage("sidecar_shadow_artifact", "valid")
  };
  return Object.values({ ...stages, ...overrides });
}

function buildInput(overrides: Partial<GuardedLoopEntryBuildInput> = {}): GuardedLoopEntryBuildInput {
  return {
    resultId: "guarded_loop_result_a",
    loopRunId: "loop_run_a",
    hostStepId: "host_step_a",
    hostStepKind: "work_step",
    loopCreatedAt: LOOP_CREATED_AT,
    stageSummaries: continueStages(),
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: [],
    ...overrides
  };
}

describe("v0.92 - guarded project-development loop entry contracts", () => {
  it("exports the v0.92 guarded contract surface from the module and central contracts", () => {
    expect(guardedLoopEntryPolicy).toBe("guardedLoopEntryPolicy");
    expect(guardedLoopEntryStageSummary).toBe("guardedLoopEntryStageSummary");
    expect(guardedLoopEntryRepairItem).toBe("guardedLoopEntryRepairItem");
    expect(guardedLoopEntryBlockedReason).toBe("guardedLoopEntryBlockedReason");
    expect(guardedLoopEntryResult).toBe("guardedLoopEntryResult");
    expect(guardedLoopEntryAudit).toBe("guardedLoopEntryAudit");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION).toBe("0.92");
    expect(centralContracts.buildGuardedLoopEntryResult).toBe(buildGuardedLoopEntryResult);
  });

  it("builds and validates guarded_continue only when every stage is safe enough", () => {
    const result = buildGuardedLoopEntryResult(policy(), buildInput());
    const audit = auditGuardedLoopEntryResult(policy(), result);

    expect(result.status).toBe("guarded_continue");
    expect(result.nextAction).toBe("continue");
    expect(result.stageSummaries.map((entry) => entry.stageName)).toEqual([
      "inventory",
      "selected_evidence_read",
      "binding_candidate",
      "feedback",
      "dry_run",
      "approval_gate",
      "shadow_binding",
      "shadow_ledger_binding",
      "sidecar_shadow_artifact"
    ]);
    expect(result.shadowArtifactAvailable).toBe(true);
    expect(result.guardBoundaries.canBindToProof).toBe(false);
    expect(result.guardBoundaries.canWriteLedger).toBe(false);
    expect(result.guardBoundaries.canCloseObligations).toBe(false);
    expect(result.guardBoundaries.finalizationAllowed).toBe(false);
    expect(validateGuardedLoopEntryResult(result).status).toBe("guarded_continue");
    expect(validateGuardedLoopEntryAudit(audit).status).toBe("passed");
  });

  it("derives repair and blocked statuses from explicit stage outcomes", () => {
    const repair = buildGuardedLoopEntryResult(
      policy(),
      buildInput({
        stageSummaries: continueStages({ feedback: stage("feedback", "repair_required") }),
        repairItems: [
          {
            repairItemId: "repair_feedback_a",
            stageName: "feedback",
            repairReason: "repair_feedback",
            targetId: "feedback_result_a"
          }
        ]
      })
    );
    const blocked = buildGuardedLoopEntryResult(
      policy(),
      buildInput({
        hostStepKind: "finalization_attempt",
        blockedReasons: [
          {
            blockedReasonId: "blocked_finalization_a",
            stageName: "feedback",
            blockedReason: "finalization_attempt",
            targetId: "host_step_a"
          }
        ]
      })
    );

    expect(repair.status).toBe("guarded_repair");
    expect(repair.nextAction).toBe("repair");
    expect(blocked.status).toBe("guarded_blocked");
    expect(blocked.nextAction).toBe("stop");
  });

  it("fails unsafe metadata, raw content, proof binding, ledger writing, closure claims, and artifact mismatch", () => {
    const result = buildGuardedLoopEntryResult(
      policy(),
      buildInput({
        unsafeMetadataIds: ["unsafe_metadata_a"],
        rawContentCarrierIds: ["raw_content_a"],
        artifactSummaryMismatchIds: ["summary_mismatch_a"]
      })
    );
    const claimed = {
      ...result,
      status: "guarded_continue",
      guardBoundaries: {
        ...result.guardBoundaries,
        canBindToProof: true
      }
    };
    const audit = auditGuardedLoopEntryResult(policy(), claimed);

    expect(result.status).toBe("guarded_failed");
    expect(result.nextAction).toBe("stop");
    expect(audit.status).toBe("failed");
    expect(audit.invalidBoundaryFlagIds).toContain("guarded_loop_entry_boundaries");
    expect(audit.unsafeMetadataIds).toEqual(["unsafe_metadata_a"]);
    expect(audit.rawContentCarrierIds).toEqual(["raw_content_a"]);
    expect(audit.artifactSummaryMismatchIds).toEqual(["summary_mismatch_a"]);
  });

  it("validates policy, stage summaries, result parsers, and status consistency", () => {
    const result = buildGuardedLoopEntryResult(policy(), buildInput());
    const resultText = JSON.stringify(result);

    expect(validateGuardedLoopEntryPolicy(policy()).guardedEntryOnly).toBe(true);
    expect(validateGuardedLoopEntryStageSummary(stage("inventory", "passed")).metadataOnly).toBe(true);
    expect(parseGuardedLoopEntryPolicyText(JSON.stringify(policy())).policyId).toBe("guarded_loop_entry_policy_v092");
    expect(parseGuardedLoopEntryStageSummaryText(JSON.stringify(stage("feedback", "continue_allowed"))).stageName).toBe("feedback");
    expect(parseGuardedLoopEntryResultText(resultText).nextAction).toBe("continue");
    expect(parseGuardedLoopEntryAuditText(JSON.stringify(auditGuardedLoopEntryResult(policy(), result))).status).toBe("passed");

    expect(() =>
      validateGuardedLoopEntryResult({
        ...result,
        nextAction: "repair"
      })
    ).toThrow(/nextAction/);
  });
});
