import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
} from "../../src/contracts/proof/project-development-feedback/active-integration-decision-gate.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult
} from "../../src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  validateProjectDevelopmentHostAdapterInvocation,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../../src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function designReadyProposal(): ProjectDevelopmentActiveIntegrationDesignProposalResult {
  return {
    proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    status: "design_ready",
    proposalId: "project-development-active-integration-design-proposal-v056",
    acceptedDecisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    designGateIds: [
      "ready_decision_accepted",
      "scope_design_only",
      "adapter_io_compact",
      "runtime_actions_forbidden",
      "proof_surface_policy_declared",
      "human_approval_policy_declared",
      "implementation_stages_ordered"
    ],
    openDesignIssueIds: [],
    requiredBeforeImplementation: [
      "complete_design_stage",
      "complete_replay_stage",
      "complete_readiness_stage",
      "record_explicit_human_approval_before_controlled_scaffold"
    ],
    noRuntimeProofBehavior: true
  };
}

function baseInput(): ProjectDevelopmentHostAdapterInvocationInput {
  return {
    invocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    designProposalResult: designReadyProposal(),
    capabilityDeclaration: {
      capabilityVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      adapterId: "compact_host_adapter",
      supportedObservationKinds: [
        "command_metadata",
        "file_metadata",
        "diff_metadata",
        "handoff_metadata",
        "decision_metadata"
      ],
      canExecuteCommands: false,
      canScanFiles: false,
      canReadFiles: false,
      canWriteFiles: false,
      canValidateRealDiff: false,
      canWriteLedgerProof: false,
      canCallNetworkService: false,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    invocation: {
      invocationId: "host_adapter_invocation_v057",
      sessionId: "session_alpha",
      runId: "run_alpha",
      loopId: "loop_alpha",
      requestedObservationKinds: ["command_metadata", "file_metadata", "handoff_metadata"],
      purpose: "submit compact host adapter observations for feedback contracts",
      consentRequired: true,
      createdAt: "2026-07-04T00:04:00.000Z",
      noRuntimeProofBehavior: true
    },
    observationBatch: {
      batchId: "host_adapter_observation_batch_v057",
      invocationId: "host_adapter_invocation_v057",
      sessionId: "session_alpha",
      runId: "run_alpha",
      loopId: "loop_alpha",
      observations: [
        {
          observationId: "command_metadata_observation",
          kind: "command_metadata",
          authority: "A0",
          present: true,
          status: "present",
          compactSummary: "command status metadata only",
          pointer: "command_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 96,
          createdAt: "2026-07-04T00:04:01.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "file_metadata_observation",
          kind: "file_metadata",
          authority: "A0",
          present: false,
          status: "missing",
          compactSummary: "file metadata pointer missing",
          pointer: "file_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 64,
          createdAt: "2026-07-04T00:04:02.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "handoff_metadata_observation",
          kind: "handoff_metadata",
          authority: "A1",
          present: true,
          status: "present",
          compactSummary: "handoff metadata pointer present",
          pointer: "handoff_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 128,
          createdAt: "2026-07-04T00:04:03.000Z",
          noRuntimeProofBehavior: true
        }
      ],
      createdAt: "2026-07-04T00:04:04.000Z",
      noRuntimeProofBehavior: true
    },
    submissionMapping: {
      mappingId: "host_adapter_submission_mapping_v057",
      invocationId: "host_adapter_invocation_v057",
      batchId: "host_adapter_observation_batch_v057",
      target: "HostFeedbackStepSubmission",
      observationIds: ["command_metadata_observation", "handoff_metadata_observation"],
      outputSummary: "compact host feedback submission mapping",
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-04T00:04:05.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.57 - host adapter invocation contract", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-host-adapter-invocation-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports invocation version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION).toBe("0.57");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION
    );
    expect(centralContracts.validateProjectDevelopmentHostAdapterInvocation).toBe(validateProjectDevelopmentHostAdapterInvocation);
  });

  it("produces invocation_ready from a design_ready proposal and compact invocation input", () => {
    const result = validateProjectDevelopmentHostAdapterInvocation(baseInput());

    expect(result).toMatchObject({
      invocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      status: "invocation_ready",
      acceptedDesignProposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      openContractIssueIds: [],
      noRuntimeProofBehavior: true
    });
    expect(result.contractGateIds).toEqual([
      "design_proposal_ready",
      "capability_compact_only",
      "invocation_compact_and_consented",
      "observation_batch_matches_invocation",
      "observations_compact_metadata",
      "submission_mapping_compact"
    ]);
    expect(result.requiredBeforeAdapterUse).toEqual([
      "obtain_explicit_human_consent_before_adapter_use",
      "keep_invocation_metadata_out_of_proof_surfaces"
    ]);
  });

  it("returns blocked for a blocked design proposal", () => {
    const input = baseInput();
    input.designProposalResult.status = "blocked";
    input.designProposalResult.openDesignIssueIds = ["scope_design_only"];

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("design_proposal_ready");
  });

  it.each([
    "canExecuteCommands",
    "canScanFiles",
    "canReadFiles",
    "canWriteFiles",
    "canValidateRealDiff",
    "canWriteLedgerProof",
    "canCallNetworkService"
  ] as const)("returns blocked when capabilityDeclaration.%s is true", (flag) => {
    const input = baseInput();
    input.capabilityDeclaration[flag] = true;

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("capability_compact_only");
  });

  it("returns blocked when capabilityDeclaration.rawContentAllowed is true", () => {
    const input = baseInput();
    input.capabilityDeclaration.rawContentAllowed = true;

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("capability_compact_only");
  });

  it("returns blocked when requested observation kinds are unsupported", () => {
    const input = baseInput();
    input.capabilityDeclaration.supportedObservationKinds = ["command_metadata"];

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("invocation_compact_and_consented");
  });

  it("returns blocked when invocation does not require consent", () => {
    const input = baseInput();
    input.invocation.consentRequired = false;

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("invocation_compact_and_consented");
  });

  it.each([
    {
      name: "invocation id",
      mutate: (input: ProjectDevelopmentHostAdapterInvocationInput) => {
        input.observationBatch.invocationId = "other_invocation";
      }
    },
    {
      name: "session id",
      mutate: (input: ProjectDevelopmentHostAdapterInvocationInput) => {
        input.observationBatch.sessionId = "other_session";
      }
    },
    {
      name: "run id",
      mutate: (input: ProjectDevelopmentHostAdapterInvocationInput) => {
        input.observationBatch.runId = "other_run";
      }
    },
    {
      name: "loop id",
      mutate: (input: ProjectDevelopmentHostAdapterInvocationInput) => {
        input.observationBatch.loopId = "other_loop";
      }
    }
  ])("returns blocked when observationBatch has $name mismatch", ({ mutate }) => {
    const input = baseInput();
    mutate(input);

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("observation_batch_matches_invocation");
  });

  it("rejects duplicate observation ids", () => {
    const input = baseInput();
    input.observationBatch.observations[1]!.observationId = "command_metadata_observation";

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("duplicate observationId");
  });

  it("rejects observations that allow raw content", () => {
    const input = baseInput();
    input.observationBatch.observations[0]!.rawContentAllowed = true;

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("rawContentAllowed");
  });

  it("rejects present false with status present", () => {
    const input = baseInput();
    input.observationBatch.observations[0]!.present = false;

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("status");
  });

  it("rejects present true with status missing", () => {
    const input = baseInput();
    input.observationBatch.observations[0]!.status = "missing";

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("status");
  });

  it("rejects invalid mapping target", () => {
    const input = baseInput();
    input.submissionMapping.target = "RawAdapterOutput" as ProjectDevelopmentHostAdapterInvocationInput["submissionMapping"]["target"];

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("target");
  });

  it("returns blocked when mapping references an unknown observation id", () => {
    const input = baseInput();
    input.submissionMapping.observationIds = ["unknown_observation"];

    const result = validateProjectDevelopmentHostAdapterInvocation(input);

    expect(result.status).toBe("blocked");
    expect(result.openContractIssueIds).toContain("submission_mapping_compact");
  });

  it("rejects mappings that allow raw content", () => {
    const input = baseInput();
    input.submissionMapping.rawContentAllowed = true;

    expect(() => validateProjectDevelopmentHostAdapterInvocation(input)).toThrow("rawContentAllowed");
  });

  it("keeps direction docs on v0.56 and v0.57 milestones", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.56：Active Integration Design Proposal");
    expect(direction).toContain("## v0.57：Host Adapter Invocation Contract");
    expect(direction).toContain("本文档不授权 runtime integration");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = baseInput();
    const result = validateProjectDevelopmentHostAdapterInvocation(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      input.invocation.invocationId,
      input.invocation.sessionId,
      input.invocation.runId,
      input.invocation.loopId,
      input.capabilityDeclaration.adapterId,
      input.observationBatch.batchId,
      input.observationBatch.sessionId,
      input.observationBatch.runId,
      input.observationBatch.loopId,
      input.submissionMapping.mappingId,
      ...input.capabilityDeclaration.supportedObservationKinds,
      ...input.observationBatch.observations.map((observation) => observation.observationId),
      ...result.contractGateIds,
      ...result.openContractIssueIds
    ]);
    const invocationScopeIds = [
      input.invocation.sessionId,
      input.invocation.runId,
      input.invocation.loopId,
      input.observationBatch.sessionId,
      input.observationBatch.runId,
      input.observationBatch.loopId
    ];
    for (const invocationScopeId of invocationScopeIds) {
      expect(forbiddenIds.has(invocationScopeId), `forbidden metadata includes ${invocationScopeId}`).toBe(true);
    }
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

  it("does not mutate validated invocation input", () => {
    const input = baseInput();
    const before = clone(input);

    validateProjectDevelopmentHostAdapterInvocation(input);

    expect(input).toEqual(before);
  });
});
