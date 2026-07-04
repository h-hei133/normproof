import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
  type ProjectDevelopmentActiveIntegrationDecisionResult
} from "../../src/contracts/proof/project-development-feedback/active-integration-decision-gate.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  buildProjectDevelopmentActiveIntegrationDesignProposal,
  type ProjectDevelopmentActiveIntegrationDesignProposalInput
} from "../../src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const expectedProposalId = "project-development-active-integration-design-proposal-v056";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readyDecisionResult(): ProjectDevelopmentActiveIntegrationDecisionResult {
  return {
    decisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    status: "ready_for_active_integration_design",
    canProceedToActiveIntegrationDesign: true,
    satisfiedGateIds: [
      "contract_profile_valid",
      "session_valid",
      "dogfood_scenario_complete",
      "benchmark_totals_stable",
      "proof_surface_excluded",
      "direction_docs_aligned",
      "runtime_boundaries_closed",
      "source_templates_declared"
    ],
    openGateIds: [],
    blockingReasons: [],
    deferredReasons: [],
    requiredBeforeActiveIntegration: [],
    noRuntimeProofBehavior: true
  };
}

function baseInput(): ProjectDevelopmentActiveIntegrationDesignProposalInput {
  return {
    proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    decisionResult: readyDecisionResult(),
    scope: {
      mode: "design_only",
      domain: "project-development",
      allowedPurpose: "design compact adapter integration boundaries",
      disallowedPurpose: "runtime execution or proof surface writes",
      noRuntimeProofBehavior: true
    },
    allowedAdapterInputs: [
      {
        inputId: "host_feedback_step_submission_metadata",
        kind: "adapter_input",
        authority: "A0",
        compactSummary: "compact step submission metadata",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      {
        inputId: "evidence_handoff_bundle_metadata",
        kind: "adapter_input",
        authority: "A0",
        compactSummary: "compact evidence handoff metadata",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      }
    ],
    allowedAdapterOutputs: [
      {
        outputId: "host_feedback_step_submission_plan",
        kind: "adapter_output",
        mapsTo: "HostFeedbackStepSubmission",
        compactSummary: "compact next submission plan metadata",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      {
        outputId: "evidence_handoff_bundle_plan",
        kind: "adapter_output",
        mapsTo: "EvidenceHandoffBundle",
        compactSummary: "compact evidence handoff plan metadata",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      {
        outputId: "decision_gate_input_plan",
        kind: "adapter_output",
        mapsTo: "DecisionGateInput",
        compactSummary: "compact decision gate input metadata",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      }
    ],
    forbiddenRuntimeActions: [
      "command_execution",
      "file_scan",
      "file_write",
      "real_diff_validation",
      "ledger_proof_write",
      "hidden_benchmark_setup",
      "network_service"
    ],
    proofSurfaceExclusionPolicy: {
      excludesLedgerEvidenceRegistry: true,
      excludesLedgerEvidenceBindings: true,
      excludesContextEvidenceCards: true,
      excludesContextRequiredEvidence: true,
      forbiddenMetadataIds: [
        PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
        expectedProposalId,
        "ready_decision_accepted",
        "scope_design_only",
        "adapter_io_compact",
        "runtime_actions_forbidden",
        "proof_surface_policy_declared",
        "human_approval_policy_declared",
        "implementation_stages_ordered",
        "host_feedback_step_submission_metadata",
        "evidence_handoff_bundle_metadata",
        "host_feedback_step_submission_plan",
        "evidence_handoff_bundle_plan",
        "decision_gate_input_plan",
        "design",
        "replay",
        "readiness",
        "controlled_scaffold"
      ],
      noRuntimeProofBehavior: true
    },
    humanApprovalPolicy: {
      requiredForRuntimeExecution: true,
      requiredForLedgerWrite: true,
      requiredForNetworkService: true,
      requiredForBenchmarkExpectationChange: true,
      requiredForRunInputsChange: true,
      noRuntimeProofBehavior: true
    },
    implementationStages: [
      {
        stageId: "design",
        order: 1,
        title: "Design",
        allowedWork: "contract design and review only",
        forbiddenWork: "runtime execution and ledger writes",
        exitGate: "design_review_complete",
        noRuntimeProofBehavior: true
      },
      {
        stageId: "replay",
        order: 2,
        title: "Replay",
        allowedWork: "fixture replay and metadata checks",
        forbiddenWork: "real command execution",
        exitGate: "replay_contracts_pass",
        noRuntimeProofBehavior: true
      },
      {
        stageId: "readiness",
        order: 3,
        title: "Readiness",
        allowedWork: "readiness contract checks",
        forbiddenWork: "active runtime verifier work",
        exitGate: "readiness_gate_passed",
        noRuntimeProofBehavior: true
      },
      {
        stageId: "controlled_scaffold",
        order: 4,
        title: "Controlled Scaffold",
        allowedWork: "scaffold after explicit approval",
        forbiddenWork: "unapproved active integration",
        exitGate: "human_approval_recorded",
        noRuntimeProofBehavior: true
      }
    ],
    createdAt: "2026-07-04T00:03:00.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.56 - active integration design proposal", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-active-integration-design-proposal.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports proposal version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION).toBe("0.56");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION
    );
    expect(centralContracts.buildProjectDevelopmentActiveIntegrationDesignProposal).toBe(buildProjectDevelopmentActiveIntegrationDesignProposal);
  });

  it("builds a design_ready proposal from a ready v0.55 decision result", () => {
    const result = buildProjectDevelopmentActiveIntegrationDesignProposal(baseInput());

    expect(result).toMatchObject({
      proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      status: "design_ready",
      proposalId: expectedProposalId,
      acceptedDecisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
      openDesignIssueIds: [],
      noRuntimeProofBehavior: true
    });
    expect(result.designGateIds).toEqual([
      "ready_decision_accepted",
      "scope_design_only",
      "adapter_io_compact",
      "runtime_actions_forbidden",
      "proof_surface_policy_declared",
      "human_approval_policy_declared",
      "implementation_stages_ordered"
    ]);
    expect(result.requiredBeforeImplementation.length).toBeGreaterThan(0);
  });

  it("returns blocked for a blocked decision result", () => {
    const input = baseInput();
    input.decisionResult.status = "blocked";
    input.decisionResult.canProceedToActiveIntegrationDesign = false;
    const result = buildProjectDevelopmentActiveIntegrationDesignProposal(input);

    expect(result.status).toBe("blocked");
    expect(result.openDesignIssueIds).toContain("ready_decision_accepted");
    expect(result.requiredBeforeImplementation.length).toBeGreaterThan(0);
  });

  it("returns blocked when the ready decision cannot proceed", () => {
    const input = baseInput();
    input.decisionResult.canProceedToActiveIntegrationDesign = false;
    const result = buildProjectDevelopmentActiveIntegrationDesignProposal(input);

    expect(result.status).toBe("blocked");
    expect(result.openDesignIssueIds).toContain("ready_decision_accepted");
  });

  it.each([
    {
      name: "bad proposal version",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.proposalVersion = "0.55" as ProjectDevelopmentActiveIntegrationDesignProposalInput["proposalVersion"];
      },
      message: "proposalVersion"
    },
    {
      name: "rawContentAllowed true in allowed input",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.allowedAdapterInputs[0]!.rawContentAllowed = true;
      },
      message: "rawContentAllowed"
    },
    {
      name: "rawContentAllowed true in allowed output",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.allowedAdapterOutputs[0]!.rawContentAllowed = true;
      },
      message: "rawContentAllowed"
    },
    {
      name: "unordered implementation stages",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.implementationStages[1]!.order = 1;
      },
      message: "implementationStages order"
    }
  ])("rejects $name", ({ mutate, message }) => {
    const input = baseInput();
    mutate(input);
    expect(() => buildProjectDevelopmentActiveIntegrationDesignProposal(input)).toThrow(message);
  });

  it.each([
    {
      name: "scope mode not design_only",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.scope.mode = "runtime_design" as ProjectDevelopmentActiveIntegrationDesignProposalInput["scope"]["mode"];
      },
      issue: "scope_design_only"
    },
    {
      name: "missing command execution forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "command_execution");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing ledger proof write forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "ledger_proof_write");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing hidden benchmark setup forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "hidden_benchmark_setup");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing network service forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "network_service");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing file scan forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "file_scan");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing file write forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "file_write");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "missing real diff validation forbidden action",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.forbiddenRuntimeActions = input.forbiddenRuntimeActions.filter((action) => action !== "real_diff_validation");
      },
      issue: "runtime_actions_forbidden"
    },
    {
      name: "incomplete proofSurfaceExclusionPolicy",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.proofSurfaceExclusionPolicy.excludesContextRequiredEvidence = false;
      },
      issue: "proof_surface_policy_declared"
    },
    {
      name: "forbiddenMetadataIds missing proposal version",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.proofSurfaceExclusionPolicy.forbiddenMetadataIds = input.proofSurfaceExclusionPolicy.forbiddenMetadataIds.filter(
          (id) => id !== PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION
        );
      },
      issue: "proof_surface_policy_declared"
    },
    {
      name: "forbiddenMetadataIds missing proposal id",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.proofSurfaceExclusionPolicy.forbiddenMetadataIds = input.proofSurfaceExclusionPolicy.forbiddenMetadataIds.filter(
          (id) => id !== expectedProposalId
        );
      },
      issue: "proof_surface_policy_declared"
    },
    {
      name: "incomplete humanApprovalPolicy",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.humanApprovalPolicy.requiredForRunInputsChange = false;
      },
      issue: "human_approval_policy_declared"
    },
    {
      name: "missing replay stage",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.implementationStages = input.implementationStages.filter((stage) => stage.stageId !== "replay");
      },
      issue: "implementation_stages_ordered"
    },
    {
      name: "missing readiness stage",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.implementationStages = input.implementationStages.filter((stage) => stage.stageId !== "readiness");
      },
      issue: "implementation_stages_ordered"
    },
    {
      name: "missing controlled scaffold stage",
      mutate: (input: ProjectDevelopmentActiveIntegrationDesignProposalInput) => {
        input.implementationStages = input.implementationStages.filter((stage) => stage.stageId !== "controlled_scaffold");
      },
      issue: "implementation_stages_ordered"
    }
  ])("blocks when $name", ({ mutate, issue }) => {
    const input = baseInput();
    mutate(input);
    const result = buildProjectDevelopmentActiveIntegrationDesignProposal(input);

    expect(result.status).toBe("blocked");
    expect(result.openDesignIssueIds).toContain(issue);
    expect(result.requiredBeforeImplementation.length).toBeGreaterThan(0);
  });

  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-active-integration-design-proposal.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("keeps direction docs on v0.55 and v0.56 milestones", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.55：Active Integration Decision Gate");
    expect(direction).toContain("## v0.56：Active Integration Design Proposal");
    expect(direction).not.toContain("先做 v0.50 CI failure cleanup");
  });
  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = baseInput();
    const result = buildProjectDevelopmentActiveIntegrationDesignProposal(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
      result.proposalId,
      ...result.designGateIds,
      ...result.openDesignIssueIds,
      ...input.allowedAdapterInputs.map((entry) => entry.inputId),
      ...input.allowedAdapterOutputs.map((entry) => entry.outputId),
      ...input.implementationStages.map((stage) => stage.stageId),
      ...input.proofSurfaceExclusionPolicy.forbiddenMetadataIds
    ]);
    await expectFeedbackMetadataExcluded(forbiddenIds);
  });

  it("keeps stored benchmark totals stable", async () => {
    const softwareSummary = JSON.parse(await readFile(resolve("test/benchmark/summary.json"), "utf8"));
    const crossDomainSummary = JSON.parse(await readFile(resolve("test/benchmark/cross-domain/summary.json"), "utf8"));

    expect(softwareSummary).toMatchObject({
      totalCaseCount: 6,
      provenCount: 2,
      notProvenCount: 3,
      failedCount: 1
    });
    expect(crossDomainSummary).toMatchObject({
      totalCaseCount: 23,
      provenCount: 4,
      notProvenCount: 18,
      failedCount: 1
    });
  });
});
