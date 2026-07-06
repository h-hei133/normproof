import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
  auditProjectDevelopmentEvidenceAdapterBridgePlan,
  auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors,
  buildProjectDevelopmentEvidenceAdapterBridgePlan,
  parseProjectDevelopmentEvidenceAdapterBridgePlanAuditResultText,
  parseProjectDevelopmentEvidenceAdapterBridgePlanInputText,
  parseProjectDevelopmentEvidenceAdapterBridgePlanResultText,
  validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult,
  validateProjectDevelopmentEvidenceAdapterBridgePlanInput,
  validateProjectDevelopmentEvidenceAdapterBridgePlanItem,
  validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor,
  validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  validateProjectDevelopmentEvidenceAdapterBridgePlanResult,
  type ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  type ProjectDevelopmentEvidenceAdapterBridgeInput,
  type ProjectDevelopmentEvidenceAdapterBridgeItem,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  type ProjectDevelopmentEvidenceAdapterBridgePlanResult
} from "../../src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.js";
import {
  HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
  type HostObservationIntakeEnvelope,
  type HostObservationItem,
  type HostObservationLinkAuditResult
} from "../../src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
  WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
  type WorkspaceObservationDryRunResult,
  type WorkspaceObservationInventoryItem
} from "../../src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function rawContentSentinel(): string {
  return String.fromCodePoint(
    82,
    65,
    87,
    95,
    67,
    79,
    77,
    77,
    65,
    78,
    68,
    95,
    79,
    85,
    84,
    80,
    85,
    84,
    95,
    83,
    69,
    78,
    84,
    73,
    78,
    69,
    76
  );
}

function bridgeInput(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeInput> = {}): ProjectDevelopmentEvidenceAdapterBridgeInput {
  return {
    contract: PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
    bridgeInputId: "bridge_input_v075",
    resumeSessionId: "resume_session_v075",
    intakeId: "host_observation_intake_v075",
    workspaceDryRunResultId: "workspace_dry_run_v075",
    observationLinkAuditStatus: "passed",
    workspaceDryRunStatus: "passed",
    requestedEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
    createdAt: "2026-07-06T00:03:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeItem(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeItem> = {}): ProjectDevelopmentEvidenceAdapterBridgeItem {
  return {
    bridgeItemId: "bridge_item_typecheck_command",
    sourceObservationId: "obs_typecheck_command",
    sourceInventoryItemId: "item_typecheck_command",
    proposedEvidenceId: "typecheck_command",
    evidencePointerKind: "verification_command_status",
    expectedAuthority: "A0",
    readinessStatus: "ready",
    blockedReason: "none",
    proofBindingPolicy: "future_sidecar_evidence_required",
    note: "Compact pointer plan only. A future sidecar evidence pointer is still required.",
    rawContentAllowed: false,
    ...overrides
  };
}

function bridgePlan(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePlanResult> = {}): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  return {
    contract: PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
    bridgePlanId: "bridge_plan_v075",
    bridgeInputId: "bridge_input_v075",
    status: "ready",
    items: [
      bridgeItem(),
      bridgeItem({
        bridgeItemId: "bridge_item_typecheck_exit_code",
        sourceObservationId: "obs_typecheck_exit_code",
        sourceInventoryItemId: "item_typecheck_exit_code",
        proposedEvidenceId: "typecheck_exit_code",
        evidencePointerKind: "verification_exit_code_status"
      })
    ],
    readyEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
    waitingEvidenceIds: [],
    blockedEvidenceIds: [],
    failedEvidenceIds: [],
    sourceObservationIds: ["obs_typecheck_command", "obs_typecheck_exit_code"],
    sourceInventoryItemIds: ["item_typecheck_command", "item_typecheck_exit_code"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeAudit(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeAuditResult> = {}
): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
    status: "passed",
    bridgePlanId: "bridge_plan_v075",
    checkedBridgeItemIds: ["bridge_item_typecheck_command", "bridge_item_typecheck_exit_code"],
    checkedEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
    duplicateEvidenceIds: [],
    unlinkedObservationIds: [],
    unacceptedInventoryItemIds: [],
    authorityMismatchItemIds: [],
    invalidProofBindingItemIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function pointerDescriptor(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor> = {}
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor {
  return {
    descriptorId: "descriptor_typecheck_command",
    bridgeItemId: "bridge_item_typecheck_command",
    sourceObservationId: "obs_typecheck_command",
    pointerKind: "verification_command_status",
    pointerRole: "not_applicable",
    pointerId: "item_typecheck_command",
    targetInventoryItemId: "",
    targetArtifactId: "",
    targetExternalStatusId: "",
    targetHumanApprovalId: "",
    rawContentAllowed: false,
    ...overrides
  };
}

function pointerDescriptorAudit(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult> = {}
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
    status: "passed",
    checkedDescriptorIds: ["descriptor_typecheck_command"],
    missingDescriptorBridgeItemIds: [],
    mismatchedPointerKindIds: [],
    invalidPointerRoleIds: [],
    unlinkedTargetIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function observation(
  observationId: string,
  declaredEvidenceIds: string[],
  overrides: Partial<HostObservationItem> = {}
): HostObservationItem {
  return {
    observationId,
    instructionId: `resume_${observationId}`,
    observationKind: "verification_command_declared",
    declaredEvidenceIds,
    authority: "A0",
    status: "present",
    pointer: `item_${declaredEvidenceIds[0]}`,
    summary: `${observationId} compact metadata`,
    rawContentAllowed: false,
    ...overrides
  };
}

function intake(observations: HostObservationItem[]): HostObservationIntakeEnvelope {
  return {
    contract: HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    intakeId: "host_observation_intake_v075",
    resumeSessionId: "resume_session_v075",
    responseId: "resume_response_v075",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    observationStatus: "submitted",
    observations: clone(observations),
    createdAt: "2026-07-06T00:02:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function linkAudit(overrides: Partial<HostObservationLinkAuditResult> = {}): HostObservationLinkAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    status: "passed",
    intakeId: "host_observation_intake_v075",
    resumeSessionId: "resume_session_v075",
    satisfiedInstructionIds: ["resume_obs_typecheck_command", "resume_obs_typecheck_exit_code"],
    missingInstructionIds: [],
    declinedInstructionIds: [],
    blockedInstructionIds: [],
    observationIds: ["obs_typecheck_command", "obs_typecheck_exit_code"],
    evidenceIds: ["typecheck_command", "typecheck_exit_code"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventory(
  itemId: string,
  overrides: Partial<WorkspaceObservationInventoryItem> = {}
): WorkspaceObservationInventoryItem {
  return {
    itemId,
    requestedPath: `metadata/${itemId}.json`,
    normalizedPath: `metadata/${itemId}.json`,
    itemKind: "file",
    exists: true,
    declaredSizeBytes: 128,
    hash: `${itemId}_hash`,
    status: "accepted",
    deniedReason: "none",
    rawContentAllowed: false,
    ...overrides
  };
}

function dryRun(overrides: Partial<WorkspaceObservationDryRunResult> = {}): WorkspaceObservationDryRunResult {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    resultId: "workspace_dry_run_v075",
    requestId: "workspace_request_v075",
    policyId: "workspace_policy_v075",
    status: "passed",
    acceptedItemIds: ["item_typecheck_command", "item_typecheck_exit_code"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    inventoryItemIds: ["item_typecheck_command", "item_typecheck_exit_code"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.75 - project development feedback evidence adapter bridge plan contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-evidence-adapter-bridge-plan-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the bridge plan version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION).toBe("0.75");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION).toBe("0.75");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION
    );
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION).toBe("0.76");
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePlanInput).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePlanInput
    );
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePlanItem).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePlanItem
    );
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePlanResult).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePlanResult
    );
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult
    );
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor
    );
    expect(centralContracts.validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult).toBe(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
    );
    expect(centralContracts.buildProjectDevelopmentEvidenceAdapterBridgePlan).toBe(buildProjectDevelopmentEvidenceAdapterBridgePlan);
    expect(centralContracts.auditProjectDevelopmentEvidenceAdapterBridgePlan).toBe(auditProjectDevelopmentEvidenceAdapterBridgePlan);
    expect(centralContracts.auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors).toBe(
      auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors
    );
  });

  it("validates bridge input, item, result, and audit result as compact metadata", () => {
    expect(validateProjectDevelopmentEvidenceAdapterBridgePlanInput(bridgeInput()).bridgeInputId).toBe("bridge_input_v075");
    expect(validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem()).bridgeItemId).toBe("bridge_item_typecheck_command");
    expect(validateProjectDevelopmentEvidenceAdapterBridgePlanResult(bridgePlan()).bridgePlanId).toBe("bridge_plan_v075");
    expect(validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult(bridgeAudit()).bridgePlanId).toBe("bridge_plan_v075");
    expect(validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(pointerDescriptor()).descriptorId).toBe("descriptor_typecheck_command");
    expect(validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult(pointerDescriptorAudit()).checkedDescriptorIds).toEqual([
      "descriptor_typecheck_command"
    ]);
  });

  it("validates every supported pointer kind, readiness, blocked reason, policy, and authority value", () => {
    const pointerKinds: ProjectDevelopmentEvidenceAdapterBridgeItem["evidencePointerKind"][] = [
      "verification_command_status",
      "verification_exit_code_status",
      "artifact_pointer",
      "diff_pointer",
      "workspace_inventory_pointer",
      "human_approval_pointer",
      "external_status_pointer"
    ];
    const authorities: ProjectDevelopmentEvidenceAdapterBridgeItem["expectedAuthority"][] = ["A0", "A1", "A2", "A3", "A4"];
    const readiness: ProjectDevelopmentEvidenceAdapterBridgeItem["readinessStatus"][] = ["ready", "waiting", "blocked", "failed"];
    const blockedReasons: ProjectDevelopmentEvidenceAdapterBridgeItem["blockedReason"][] = [
      "none",
      "missing_observation",
      "observation_not_present",
      "workspace_dry_run_not_passed",
      "inventory_item_not_accepted",
      "authority_mismatch",
      "duplicate_evidence_id",
      "unsupported_pointer_kind",
      "unlinked_observation",
      "metadata_not_compact"
    ];
    const policies: ProjectDevelopmentEvidenceAdapterBridgeItem["proofBindingPolicy"][] = [
      "pointer_plan_only",
      "future_sidecar_evidence_required"
    ];

    for (const pointerKind of pointerKinds) {
      expect(validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ evidencePointerKind: pointerKind })).evidencePointerKind).toBe(
        pointerKind
      );
    }
    for (const expectedAuthority of authorities) {
      expect(validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ expectedAuthority })).expectedAuthority).toBe(expectedAuthority);
    }
    for (const readinessStatus of readiness) {
      const blockedReason = readinessStatus === "ready" ? "none" : "missing_observation";
      const proofBindingPolicy = readinessStatus === "ready" ? "future_sidecar_evidence_required" : "pointer_plan_only";
      expect(
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ readinessStatus, blockedReason, proofBindingPolicy })
        ).readinessStatus
      ).toBe(readinessStatus);
    }
    for (const blockedReason of blockedReasons) {
      const readinessStatus = blockedReason === "none" ? "waiting" : "blocked";
      expect(
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ readinessStatus, blockedReason, proofBindingPolicy: "pointer_plan_only" })
        ).blockedReason
      ).toBe(blockedReason);
    }
    for (const proofBindingPolicy of policies) {
      const readinessStatus = proofBindingPolicy === "pointer_plan_only" ? "waiting" : "ready";
      expect(validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ readinessStatus, proofBindingPolicy })).proofBindingPolicy).toBe(
        proofBindingPolicy
      );
    }
  });

  it("parses bridge JSON text through the validators", () => {
    expect(parseProjectDevelopmentEvidenceAdapterBridgePlanInputText(JSON.stringify(bridgeInput())).bridgeInputId).toBe("bridge_input_v075");
    expect(parseProjectDevelopmentEvidenceAdapterBridgePlanResultText(JSON.stringify(bridgePlan())).bridgePlanId).toBe("bridge_plan_v075");
    expect(parseProjectDevelopmentEvidenceAdapterBridgePlanAuditResultText(JSON.stringify(bridgeAudit())).bridgePlanId).toBe("bridge_plan_v075");
  });

  it("validates pointer descriptor roles as compact metadata", () => {
    expect(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
        pointerDescriptor({
          descriptorId: "descriptor_workspace_inventory",
          bridgeItemId: "bridge_item_workspace_inventory",
          pointerKind: "workspace_inventory_pointer",
          pointerRole: "workspace_inventory_item",
          pointerId: "item_src_index",
          targetInventoryItemId: "item_src_index"
        })
      ).pointerRole
    ).toBe("workspace_inventory_item");
    expect(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
        pointerDescriptor({
          descriptorId: "descriptor_artifact",
          bridgeItemId: "bridge_item_artifact",
          pointerKind: "artifact_pointer",
          pointerRole: "artifact_metadata",
          pointerId: "artifact_report",
          targetArtifactId: "artifact_report"
        })
      ).pointerRole
    ).toBe("artifact_metadata");
    expect(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
        pointerDescriptor({
          descriptorId: "descriptor_external",
          bridgeItemId: "bridge_item_external",
          pointerKind: "external_status_pointer",
          pointerRole: "external_status_metadata",
          pointerId: "status_ci",
          targetExternalStatusId: "status_ci"
        })
      ).pointerRole
    ).toBe("external_status_metadata");
    expect(
      validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
        pointerDescriptor({
          descriptorId: "descriptor_human",
          bridgeItemId: "bridge_item_human",
          pointerKind: "human_approval_pointer",
          pointerRole: "human_approval_metadata",
          pointerId: "approval_release",
          targetHumanApprovalId: "approval_release"
        })
      ).pointerRole
    ).toBe("human_approval_metadata");
  });

  it.each([
    {
      name: "unknown fields",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanInput(Object.assign(bridgeInput(), { extra: true })),
      message: "unknown field"
    },
    {
      name: "duplicate item ids",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanResult(
          bridgePlan({
            items: [
              bridgeItem({ bridgeItemId: "bridge_item_duplicate", proposedEvidenceId: "typecheck_command" }),
              bridgeItem({ bridgeItemId: "bridge_item_duplicate", proposedEvidenceId: "typecheck_exit_code" })
            ]
          })
        ),
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanInput(bridgeInput({ bridgeInputId: "Invalid Input" })),
      message: "compact identifier"
    },
    {
      name: "invalid status values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanInput(
          bridgeInput({ observationLinkAuditStatus: "unknown" as ProjectDevelopmentEvidenceAdapterBridgeInput["observationLinkAuditStatus"] })
        ),
      message: "observationLinkAuditStatus"
    },
    {
      name: "invalid evidencePointerKind values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ evidencePointerKind: "command_output" as ProjectDevelopmentEvidenceAdapterBridgeItem["evidencePointerKind"] })
        ),
      message: "evidencePointerKind"
    },
    {
      name: "invalid authority values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ expectedAuthority: "S0" as ProjectDevelopmentEvidenceAdapterBridgeItem["expectedAuthority"] })
        ),
      message: "expectedAuthority"
    },
    {
      name: "invalid readinessStatus values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ readinessStatus: "done" as ProjectDevelopmentEvidenceAdapterBridgeItem["readinessStatus"] })
        ),
      message: "readinessStatus"
    },
    {
      name: "invalid blockedReason values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ readinessStatus: "blocked", blockedReason: "policy_denied" as ProjectDevelopmentEvidenceAdapterBridgeItem["blockedReason"] })
        ),
      message: "blockedReason"
    },
    {
      name: "invalid proofBindingPolicy values",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({
            readinessStatus: "waiting",
            blockedReason: "missing_observation",
            proofBindingPolicy: "metadata_is_evidence" as ProjectDevelopmentEvidenceAdapterBridgeItem["proofBindingPolicy"]
          })
        ),
      message: "proofBindingPolicy"
    },
    {
      name: "rawContentAllowed true",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanItem({ ...bridgeItem(), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "ready item with blockedReason not none",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ blockedReason: "missing_observation" })),
      message: "blockedReason"
    },
    {
      name: "ready item without proposedEvidenceId",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ proposedEvidenceId: "" })),
      message: "proposedEvidenceId"
    },
    {
      name: "ready item with pointer plan only policy",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ proofBindingPolicy: "pointer_plan_only" })),
      message: "proofBindingPolicy"
    },
    {
      name: "failed item with blockedReason none",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ readinessStatus: "failed", blockedReason: "none", proofBindingPolicy: "pointer_plan_only" })
        ),
      message: "blockedReason"
    },
    {
      name: "duplicate proposedEvidenceIds",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanResult(
          bridgePlan({
            items: [
              bridgeItem({ bridgeItemId: "bridge_item_first", proposedEvidenceId: "typecheck_command" }),
              bridgeItem({ bridgeItemId: "bridge_item_second", proposedEvidenceId: "typecheck_command" })
            ]
          })
        ),
      message: "duplicate"
    },
    {
      name: "raw content carrier field names",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(Object.assign(bridgeItem(), { commandOutput: "hidden" })),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanItem(bridgeItem({ note: rawContentSentinel() })),
      message: "raw content sentinel"
    },
    {
      name: "false currentBehaviorUnchanged",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanInput({ ...bridgeInput(), currentBehaviorUnchanged: false }),
      message: "currentBehaviorUnchanged"
    },
    {
      name: "false proofSurfaceBehaviorUnchanged",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanInput({ ...bridgeInput(), proofSurfaceBehaviorUnchanged: false }),
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "false noRuntimeProofBehavior",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePlanInput({ ...bridgeInput(), noRuntimeProofBehavior: false }),
      message: "noRuntimeProofBehavior"
    },
    {
      name: "note claiming metadata proof evidence",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePlanItem(
          bridgeItem({ note: "metadata is proof evidence for the obligation" })
        ),
      message: "proof evidence"
    },
    {
      name: "pointer descriptor rawContentAllowed true",
      validate: () => validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor({ ...pointerDescriptor(), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "pointer descriptor invalid role",
      validate: () =>
        validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
          pointerDescriptor({ pointerRole: "workspace_file" as ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor["pointerRole"] })
        ),
      message: "pointerRole"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it("audits pointer descriptors as passed, partial, and failed", () => {
    const plan = bridgePlan({
      items: [
        bridgeItem(),
        bridgeItem({
          bridgeItemId: "bridge_item_workspace_inventory",
          sourceObservationId: "obs_workspace_inventory",
          sourceInventoryItemId: "item_src_index",
          proposedEvidenceId: "changed_files_summary",
          evidencePointerKind: "workspace_inventory_pointer"
        })
      ],
      readyEvidenceIds: ["typecheck_command", "changed_files_summary"],
      sourceObservationIds: ["obs_typecheck_command", "obs_workspace_inventory"],
      sourceInventoryItemIds: ["item_typecheck_command", "item_src_index"]
    });
    const passed = auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(plan, [
      pointerDescriptor(),
      pointerDescriptor({
        descriptorId: "descriptor_workspace_inventory",
        bridgeItemId: "bridge_item_workspace_inventory",
        sourceObservationId: "obs_workspace_inventory",
        pointerKind: "workspace_inventory_pointer",
        pointerRole: "workspace_inventory_item",
        pointerId: "item_src_index",
        targetInventoryItemId: "item_src_index"
      })
    ], dryRun({ acceptedItemIds: ["item_src_index"], inventoryItemIds: ["item_src_index"] }), [inventory("item_src_index")]);
    const partial = auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(
      bridgePlan({
        status: "partial",
        items: [
          bridgeItem(),
          bridgeItem({
            bridgeItemId: "bridge_item_waiting",
            sourceObservationId: "pending_waiting",
            sourceInventoryItemId: "pending_inventory",
            proposedEvidenceId: "test_exit_code",
            readinessStatus: "waiting",
            blockedReason: "missing_observation",
            proofBindingPolicy: "pointer_plan_only"
          })
        ],
        readyEvidenceIds: ["typecheck_command"],
        waitingEvidenceIds: ["test_exit_code"]
      }),
      [pointerDescriptor()],
      dryRun(),
      [inventory("item_typecheck_command")]
    );
    const mismatch = auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(plan, [
      pointerDescriptor({ pointerKind: "artifact_pointer" })
    ], dryRun(), [inventory("item_typecheck_command")]);
    const missingInventoryTarget = auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(plan, [
      pointerDescriptor({
        descriptorId: "descriptor_workspace_inventory",
        bridgeItemId: "bridge_item_workspace_inventory",
        sourceObservationId: "obs_workspace_inventory",
        pointerKind: "workspace_inventory_pointer",
        pointerRole: "workspace_inventory_item",
        pointerId: "item_missing",
        targetInventoryItemId: "item_missing"
      })
    ], dryRun({ acceptedItemIds: [], inventoryItemIds: [] }), []);
    const rawDescriptor = auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(plan, [
      { ...pointerDescriptor(), rawContentAllowed: true } as unknown as ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor
    ], dryRun(), [inventory("item_typecheck_command")]);

    expect(passed).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
      status: "passed",
      checkedDescriptorIds: ["descriptor_typecheck_command", "descriptor_workspace_inventory"]
    });
    expect(partial).toMatchObject({
      status: "partial",
      missingDescriptorBridgeItemIds: ["bridge_item_waiting"]
    });
    expect(mismatch).toMatchObject({
      status: "failed",
      mismatchedPointerKindIds: ["descriptor_typecheck_command"]
    });
    expect(missingInventoryTarget).toMatchObject({
      status: "failed",
      unlinkedTargetIds: ["item_missing"]
    });
    expect(rawDescriptor).toMatchObject({
      status: "failed",
      invalidPointerRoleIds: ["descriptor_typecheck_command"]
    });
  });

  it("builds a ready pointer plan without changing proof behavior", () => {
    const result = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput(),
      intake([
        observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" }),
        observation("obs_typecheck_exit_code", ["typecheck_exit_code"], {
          observationKind: "verification_exit_code_declared",
          pointer: "item_typecheck_exit_code"
        })
      ]),
      linkAudit(),
      dryRun(),
      [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")]
    );

    expect(result).toMatchObject({
      status: "ready",
      readyEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
      waitingEvidenceIds: [],
      blockedEvidenceIds: [],
      failedEvidenceIds: [],
      currentBehaviorUnchanged: true,
      proofSurfaceBehaviorUnchanged: true,
      noRuntimeProofBehavior: true
    });
    expect(result.items.every((item) => item.proofBindingPolicy === "future_sidecar_evidence_required")).toBe(true);
  });

  it("builds a partial pointer plan when some requested evidence has no present observation", () => {
    const result = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput({ observationLinkAuditStatus: "partial", workspaceDryRunStatus: "partial" }),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" })]),
      linkAudit({
        status: "partial",
        observationIds: ["obs_typecheck_command"],
        evidenceIds: ["typecheck_command"],
        missingInstructionIds: ["resume_obs_typecheck_exit_code"]
      }),
      dryRun({ status: "partial" }),
      [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")]
    );

    expect(result.status).toBe("partial");
    expect(result.readyEvidenceIds).toEqual(["typecheck_command"]);
    expect(result.waitingEvidenceIds).toEqual(["typecheck_exit_code"]);
    expect(result.items.map((item) => item.readinessStatus)).toEqual(["ready", "waiting"]);
  });

  it("builds a blocked pointer plan for denied inventory metadata", () => {
    const result = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput(),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" })]),
      linkAudit({ observationIds: ["obs_typecheck_command"], evidenceIds: ["typecheck_command"] }),
      dryRun({
        status: "partial",
        acceptedItemIds: [],
        deniedItemIds: ["item_typecheck_command"],
        inventoryItemIds: ["item_typecheck_command"]
      }),
      [inventory("item_typecheck_command", { status: "denied", deniedReason: "denied_pattern" })]
    );

    expect(result.status).toBe("blocked");
    expect(result.blockedEvidenceIds).toEqual(["typecheck_command"]);
    expect(result.items[0]).toMatchObject({
      readinessStatus: "blocked",
      blockedReason: "inventory_item_not_accepted"
    });
  });

  it("builds a blocked pointer plan for incompatible authority", () => {
    const result = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput({ requestedEvidenceIds: ["typecheck_command"] }),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { authority: "A4", pointer: "item_typecheck_command" })]),
      linkAudit({ observationIds: ["obs_typecheck_command"], evidenceIds: ["typecheck_command"] }),
      dryRun({ acceptedItemIds: ["item_typecheck_command"], inventoryItemIds: ["item_typecheck_command"] }),
      [inventory("item_typecheck_command")]
    );

    expect(result.status).toBe("blocked");
    expect(result.items[0]).toMatchObject({
      expectedAuthority: "A4",
      readinessStatus: "blocked",
      blockedReason: "authority_mismatch"
    });
  });

  it("builds failed pointer plans for failed observation link audit and failed dry-run metadata", () => {
    const failedLink = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput({ observationLinkAuditStatus: "failed", requestedEvidenceIds: ["typecheck_command"] }),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" })]),
      linkAudit({ status: "failed", observationIds: [], evidenceIds: [] }),
      dryRun({ acceptedItemIds: ["item_typecheck_command"], inventoryItemIds: ["item_typecheck_command"] }),
      [inventory("item_typecheck_command")]
    );
    const failedDryRun = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput({ workspaceDryRunStatus: "failed", requestedEvidenceIds: ["typecheck_command"] }),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" })]),
      linkAudit({ observationIds: ["obs_typecheck_command"], evidenceIds: ["typecheck_command"] }),
      dryRun({ status: "failed", acceptedItemIds: ["item_typecheck_command"], inventoryItemIds: ["item_typecheck_command"] }),
      [inventory("item_typecheck_command")]
    );

    expect(failedLink).toMatchObject({ status: "failed", failedEvidenceIds: ["typecheck_command"] });
    expect(failedLink.items[0]?.blockedReason).toBe("unlinked_observation");
    expect(failedDryRun).toMatchObject({ status: "failed", failedEvidenceIds: ["typecheck_command"] });
    expect(failedDryRun.items[0]?.blockedReason).toBe("workspace_dry_run_not_passed");
  });

  it("builds a failed pointer plan for duplicate observation evidence ids", () => {
    const result = buildProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgeInput({ requestedEvidenceIds: ["typecheck_command"] }),
      intake([
        observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" }),
        observation("obs_typecheck_command_duplicate", ["typecheck_command"], { pointer: "item_typecheck_command" })
      ]),
      linkAudit({ observationIds: ["obs_typecheck_command", "obs_typecheck_command_duplicate"], evidenceIds: ["typecheck_command"] }),
      dryRun({ acceptedItemIds: ["item_typecheck_command"], inventoryItemIds: ["item_typecheck_command"] }),
      [inventory("item_typecheck_command")]
    );

    expect(result.status).toBe("failed");
    expect(result.failedEvidenceIds).toEqual(["typecheck_command"]);
    expect(result.items[0]).toMatchObject({
      readinessStatus: "failed",
      blockedReason: "duplicate_evidence_id"
    });
  });

  it("audits bridge plans as passed, partial, blocked, or failed without proof-side effects", () => {
    const passed = auditProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgePlan(),
      intake([
        observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" }),
        observation("obs_typecheck_exit_code", ["typecheck_exit_code"], {
          observationKind: "verification_exit_code_declared",
          pointer: "item_typecheck_exit_code"
        })
      ]),
      dryRun(),
      [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")]
    );
    const partial = auditProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgePlan({
        status: "partial",
        items: [
          bridgeItem(),
          bridgeItem({
            bridgeItemId: "bridge_item_typecheck_exit_code",
            sourceObservationId: "pending_typecheck_exit_code",
            sourceInventoryItemId: "pending_inventory",
            proposedEvidenceId: "typecheck_exit_code",
            readinessStatus: "waiting",
            blockedReason: "missing_observation",
            proofBindingPolicy: "pointer_plan_only"
          })
        ],
        readyEvidenceIds: ["typecheck_command"],
        waitingEvidenceIds: ["typecheck_exit_code"],
        sourceObservationIds: ["obs_typecheck_command", "pending_typecheck_exit_code"],
        sourceInventoryItemIds: ["item_typecheck_command", "pending_inventory"]
      }),
      intake([observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" })]),
      dryRun(),
      [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")]
    );
    const blocked = auditProjectDevelopmentEvidenceAdapterBridgePlan(
      bridgePlan({
        status: "blocked",
        items: [
          bridgeItem(),
          bridgeItem({
            bridgeItemId: "bridge_item_typecheck_exit_code",
            sourceObservationId: "obs_typecheck_exit_code",
            sourceInventoryItemId: "item_typecheck_exit_code",
            proposedEvidenceId: "typecheck_exit_code",
            readinessStatus: "blocked",
            blockedReason: "authority_mismatch",
            proofBindingPolicy: "pointer_plan_only"
          })
        ],
        readyEvidenceIds: ["typecheck_command"],
        blockedEvidenceIds: ["typecheck_exit_code"]
      }),
      intake([
        observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" }),
        observation("obs_typecheck_exit_code", ["typecheck_exit_code"], { pointer: "item_typecheck_exit_code" })
      ]),
      dryRun(),
      [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")]
    );

    expect(passed.status).toBe("passed");
    expect(partial.status).toBe("partial");
    expect(blocked.status).toBe("blocked");
  });

  it("audits duplicate evidence ids, unlinked observations, unaccepted inventory, and invalid proof binding as failed", () => {
    const sourceIntake = intake([
      observation("obs_typecheck_command", ["typecheck_command"], { pointer: "item_typecheck_command" }),
      observation("obs_typecheck_exit_code", ["typecheck_exit_code"], {
        observationKind: "verification_exit_code_declared",
        pointer: "item_typecheck_exit_code"
      })
    ]);
    const sourceDryRun = dryRun();
    const sourceInventory = [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code")];

    expect(
      auditProjectDevelopmentEvidenceAdapterBridgePlan(
        bridgePlan({
          items: [
            bridgeItem({ bridgeItemId: "bridge_item_first", proposedEvidenceId: "typecheck_command" }),
            bridgeItem({ bridgeItemId: "bridge_item_second", proposedEvidenceId: "typecheck_command" })
          ]
        }),
        sourceIntake,
        sourceDryRun,
        sourceInventory
      )
    ).toMatchObject({ status: "failed", duplicateEvidenceIds: ["typecheck_command"] });

    expect(
      auditProjectDevelopmentEvidenceAdapterBridgePlan(
        bridgePlan({ items: [bridgeItem({ sourceObservationId: "obs_unknown" })] }),
        sourceIntake,
        sourceDryRun,
        sourceInventory
      )
    ).toMatchObject({ status: "failed", unlinkedObservationIds: ["obs_unknown"] });

    expect(
      auditProjectDevelopmentEvidenceAdapterBridgePlan(
        bridgePlan({ items: [bridgeItem({ sourceInventoryItemId: "item_typecheck_exit_code" })] }),
        sourceIntake,
        dryRun({ acceptedItemIds: ["item_typecheck_command"], deniedItemIds: ["item_typecheck_exit_code"] }),
        [inventory("item_typecheck_command"), inventory("item_typecheck_exit_code", { status: "denied", deniedReason: "denied_pattern" })]
      )
    ).toMatchObject({ status: "failed", unacceptedInventoryItemIds: ["item_typecheck_exit_code"] });

    expect(
      auditProjectDevelopmentEvidenceAdapterBridgePlan(
        bridgePlan({ items: [bridgeItem({ proofBindingPolicy: "pointer_plan_only" })] }),
        sourceIntake,
        sourceDryRun,
        sourceInventory
      )
    ).toMatchObject({ status: "failed", invalidProofBindingItemIds: ["bridge_item_typecheck_command"] });

    expect(
      auditProjectDevelopmentEvidenceAdapterBridgePlan(
        bridgePlan({
          items: [
            bridgeItem({ bridgeItemId: "bridge_item_duplicate", proposedEvidenceId: "typecheck_command" }),
            bridgeItem({ bridgeItemId: "bridge_item_duplicate", proposedEvidenceId: "typecheck_exit_code" })
          ]
        }),
        sourceIntake,
        sourceDryRun,
        sourceInventory
      ).status
    ).toBe("failed");
  });

  it("keeps evidence adapter bridge metadata out of proof evidence surfaces", async () => {
    await expectFeedbackMetadataExcluded([
      "bridge_input_v075",
      "bridge_plan_v075",
      "bridge_item_typecheck_command",
      "typecheck_command",
      "typecheck_exit_code",
      "item_typecheck_command",
      "item_typecheck_exit_code",
      "descriptor_typecheck_command"
    ]);
  });
});
