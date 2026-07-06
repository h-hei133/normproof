import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
  auditReadOnlyWorkspaceInventoryAdapterHarness,
  buildReadOnlyWorkspaceInventoryAdapterHarnessResult,
  parseReadOnlyWorkspaceInventoryAdapterHarnessAuditResultText,
  parseReadOnlyWorkspaceInventoryAdapterHarnessInputText,
  parseReadOnlyWorkspaceInventoryAdapterHarnessResultText,
  parseReadOnlyWorkspaceInventoryAdapterProjectionItemText,
  validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  validateReadOnlyWorkspaceInventoryAdapterHarnessInput,
  validateReadOnlyWorkspaceInventoryAdapterHarnessResult,
  validateReadOnlyWorkspaceInventoryAdapterProjectionItem,
  type ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  type ReadOnlyWorkspaceInventoryAdapterHarnessInput,
  type ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  type ReadOnlyWorkspaceInventoryAdapterProjectionItem
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem,
  type ReadOnlyWorkspaceInventorySafetyAuditResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
  WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
  type WorkspaceObservationPolicy,
  type WorkspaceObservationRequest
} from "../../src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const HARNESS_SOURCE_PATH = "src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.ts";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-harness.test.ts";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

type HasExport<T> = T;
type _InputExport = HasExport<ReadOnlyWorkspaceInventoryAdapterHarnessInput>;
type _ProjectionExport = HasExport<ReadOnlyWorkspaceInventoryAdapterProjectionItem>;
type _ResultExport = HasExport<ReadOnlyWorkspaceInventoryAdapterHarnessResult>;
type _AuditExport = HasExport<ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult>;

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

function rawContentSentinel(): string {
  return textFromCodes(
    82,
    65,
    87,
    95,
    70,
    73,
    76,
    69,
    95,
    66,
    79,
    68,
    89,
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

function inventoryPolicy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v077",
    workspaceRootId: "workspace_root_alpha",
    allowedPathPatterns: ["src/**", "test/**", "docs/**"],
    deniedPathPatterns: ["secrets/**"],
    maxInventoryItems: 8,
    maxMetadataBytes: 20_000,
    pathContainmentRequired: true,
    followSymlinksAllowed: false,
    fileBodyReadingAllowed: false,
    proofArtifactWritingAllowed: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryRequest(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterRequest> = {}): ReadOnlyWorkspaceInventoryAdapterRequest {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    requestId: "inventory_request_v077",
    runId: "run_alpha",
    sessionId: "session_alpha",
    loopId: "loop_alpha",
    policyId: "inventory_policy_v077",
    workspaceObservationRequestId: "workspace_request_v074",
    requestedPaths: ["src/contracts/index.ts", "docs/architecture/current-implementation-system-map.md"],
    createdAt: "2026-07-06T00:00:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryItem(
  itemId: string,
  requestedPath: string,
  overrides: Partial<ReadOnlyWorkspaceInventoryItem> = {}
): ReadOnlyWorkspaceInventoryItem {
  return {
    itemId,
    requestedPath,
    normalizedPath: requestedPath,
    itemKind: "file",
    exists: true,
    declaredSizeBytes: 128,
    hashStrategy: "declared_sha256",
    hashValue: `${itemId}_hash`,
    status: "accepted",
    deniedReason: "none",
    rawContentAllowed: false,
    ...overrides
  };
}

function inventoryResult(
  items: ReadOnlyWorkspaceInventoryItem[] = [inventoryItem("item_src_index", "src/contracts/index.ts")],
  overrides: Partial<ReadOnlyWorkspaceInventoryAdapterResult> = {}
): ReadOnlyWorkspaceInventoryAdapterResult {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_v077",
    requestId: "inventory_request_v077",
    policyId: "inventory_policy_v077",
    status: "passed",
    items,
    acceptedItemIds: items.filter((item) => item.status === "accepted").map((item) => item.itemId),
    deniedItemIds: items.filter((item) => item.status === "denied").map((item) => item.itemId),
    missingItemIds: items.filter((item) => item.status === "missing").map((item) => item.itemId),
    oversizedItemIds: items.filter((item) => item.status === "oversized").map((item) => item.itemId),
    unknownItemIds: items.filter((item) => item.status === "unknown").map((item) => item.itemId),
    metadataByteEstimate: 2_000,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventorySafetyAudit(
  overrides: Partial<ReadOnlyWorkspaceInventorySafetyAuditResult> = {}
): ReadOnlyWorkspaceInventorySafetyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    status: "passed",
    resultId: "inventory_result_v077",
    requestId: "inventory_request_v077",
    policyId: "inventory_policy_v077",
    checkedItemIds: ["item_src_index"],
    acceptedItemIds: ["item_src_index"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    policyViolationItemIds: [],
    pathEscapeItemIds: [],
    absolutePathItemIds: [],
    symlinkItemIds: [],
    overLimitItemIds: [],
    notes: ["compact_inventory_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function workspacePolicy(overrides: Partial<WorkspaceObservationPolicy> = {}): WorkspaceObservationPolicy {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    policyId: "workspace_policy_v074",
    workspaceRootId: "workspace_root_alpha",
    allowedPathPatterns: ["src/**", "test/**", "docs/**"],
    deniedPathPatterns: ["secrets/**"],
    maxInventoryItems: 8,
    maxMetadataBytes: 20_000,
    pathContainmentRequired: true,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function workspaceRequest(overrides: Partial<WorkspaceObservationRequest> = {}): WorkspaceObservationRequest {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    requestId: "workspace_request_v074",
    intakeId: "host_observation_intake_v073",
    resumeSessionId: "resume_session_v074",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    requestedPaths: ["src/contracts/index.ts", "docs/architecture/current-implementation-system-map.md"],
    createdAt: "2026-07-06T00:00:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function harnessInput(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessInput> = {}): ReadOnlyWorkspaceInventoryAdapterHarnessInput {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    harnessInputId: "inventory_harness_input_v078",
    runId: "run_alpha",
    sessionId: "session_alpha",
    loopId: "loop_alpha",
    inventoryPolicyId: "inventory_policy_v077",
    inventoryRequestId: "inventory_request_v077",
    inventoryResultId: "inventory_result_v077",
    inventorySafetyAuditStatus: "passed",
    workspaceObservationPolicyId: "workspace_policy_v074",
    workspaceObservationRequestId: "workspace_request_v074",
    bridgeInputId: "bridge_input_v075",
    bridgePlanId: "bridge_plan_v075",
    verifierInputId: "verifier_input_v076",
    createdAt: "2026-07-06T00:00:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function projectionItem(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterProjectionItem> = {}): ReadOnlyWorkspaceInventoryAdapterProjectionItem {
  return {
    projectionItemId: "projection_item_src_index",
    sourceInventoryItemId: "item_src_index",
    sourceRequestedPath: "src/contracts/index.ts",
    sourceNormalizedPath: "src/contracts/index.ts",
    workspaceInventoryItemId: "workspace_item_src_index",
    workspaceObservationStatus: "accepted",
    workspaceDeniedReason: "none",
    bridgeReadinessHint: "ready_candidate",
    pointerDescriptorTargetHint: "workspace_inventory_item",
    rawContentAllowed: false,
    ...overrides
  };
}

function harnessResult(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessResult> = {}): ReadOnlyWorkspaceInventoryAdapterHarnessResult {
  const projectionItems = overrides.projectionItems ?? [projectionItem()];
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    harnessResultId: "inventory_harness_result_v078",
    harnessInputId: "inventory_harness_input_v078",
    status: "ready",
    projectionItems,
    workspacePolicyId: "workspace_policy_v074",
    workspaceRequestId: "workspace_request_v074",
    workspaceDryRunResultId: "workspace_request_v074_dry_run",
    bridgePlanId: "bridge_plan_v075",
    pointerDescriptorAuditStatus: "not_provided",
    metadataVerifierStatus: "not_provided",
    projectedWorkspaceItemIds: projectionItems.map((item) => item.workspaceInventoryItemId),
    readyCandidateItemIds: projectionItems.filter((item) => item.bridgeReadinessHint === "ready_candidate").map((item) => item.projectionItemId),
    waitingCandidateItemIds: projectionItems.filter((item) => item.bridgeReadinessHint === "waiting_candidate").map((item) => item.projectionItemId),
    blockedCandidateItemIds: projectionItems.filter((item) => item.bridgeReadinessHint === "blocked_candidate").map((item) => item.projectionItemId),
    failedCandidateItemIds: projectionItems.filter((item) => item.bridgeReadinessHint === "failed_candidate").map((item) => item.projectionItemId),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function harnessAuditResult(
  overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult> = {}
): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    status: "passed",
    harnessResultId: "inventory_harness_result_v078",
    harnessInputId: "inventory_harness_input_v078",
    checkedProjectionItemIds: ["projection_item_src_index"],
    checkedWorkspaceItemIds: ["workspace_item_src_index"],
    missingProjectionItemIds: [],
    unlinkedInventoryItemIds: [],
    workspaceStatusMismatchIds: [],
    bridgeReadinessMismatchIds: [],
    unsafeMetadataIds: [],
    notes: ["compact_harness_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

describe("v0.78 - project development feedback read-only workspace inventory adapter dry-run harness", () => {
  it("does not import or run benchmark runners as hidden setup", async () => {
    const source = await readFile(resolve(THIS_TEST_PATH), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the v0.78 version and central harness surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION).toBe("0.78");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION
    );
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterHarnessInput).toBe(validateReadOnlyWorkspaceInventoryAdapterHarnessInput);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterProjectionItem).toBe(validateReadOnlyWorkspaceInventoryAdapterProjectionItem);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterHarnessResult).toBe(validateReadOnlyWorkspaceInventoryAdapterHarnessResult);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult).toBe(validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult);
    expect(centralContracts.buildReadOnlyWorkspaceInventoryAdapterHarnessResult).toBe(buildReadOnlyWorkspaceInventoryAdapterHarnessResult);
    expect(centralContracts.auditReadOnlyWorkspaceInventoryAdapterHarness).toBe(auditReadOnlyWorkspaceInventoryAdapterHarness);
  });

  it("validates harness shapes and parser functions", () => {
    expect(validateReadOnlyWorkspaceInventoryAdapterHarnessInput(harnessInput()).harnessInputId).toBe("inventory_harness_input_v078");
    expect(validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem()).projectionItemId).toBe("projection_item_src_index");
    expect(validateReadOnlyWorkspaceInventoryAdapterHarnessResult(harnessResult()).harnessResultId).toBe("inventory_harness_result_v078");
    expect(validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditResult()).status).toBe("passed");
    expect(parseReadOnlyWorkspaceInventoryAdapterHarnessInputText(JSON.stringify(harnessInput())).harnessInputId).toBe("inventory_harness_input_v078");
    expect(parseReadOnlyWorkspaceInventoryAdapterProjectionItemText(JSON.stringify(projectionItem())).projectionItemId).toBe("projection_item_src_index");
    expect(parseReadOnlyWorkspaceInventoryAdapterHarnessResultText(JSON.stringify(harnessResult())).harnessResultId).toBe("inventory_harness_result_v078");
    expect(parseReadOnlyWorkspaceInventoryAdapterHarnessAuditResultText(JSON.stringify(harnessAuditResult())).status).toBe("passed");
  });

  it.each([
    {
      name: "unknown fields",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessInput(Object.assign(harnessInput(), { extra: true })),
      message: "unknown field"
    },
    {
      name: "duplicate ids",
      validate: () =>
        validateReadOnlyWorkspaceInventoryAdapterHarnessResult(
          harnessResult({
            projectedWorkspaceItemIds: ["workspace_item_src_index", "workspace_item_src_index"]
          })
        ),
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessInput({ ...harnessInput(), harnessInputId: "Invalid Input" }),
      message: "compact identifier"
    },
    {
      name: "invalid status values",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessResult({ ...harnessResult(), status: "done" }),
      message: "status"
    },
    {
      name: "invalid projection status values",
      validate: () =>
        validateReadOnlyWorkspaceInventoryAdapterProjectionItem({
          ...projectionItem(),
          workspaceObservationStatus: "present"
        }),
      message: "workspaceObservationStatus"
    },
    {
      name: "invalid denied reason values",
      validate: () =>
        validateReadOnlyWorkspaceInventoryAdapterProjectionItem({
          ...projectionItem({ workspaceObservationStatus: "denied", workspaceDeniedReason: "denied_pattern" }),
          workspaceDeniedReason: "absolute_path"
        }),
      message: "workspaceDeniedReason"
    },
    {
      name: "invalid bridge readiness hints",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem({ ...projectionItem(), bridgeReadinessHint: "ready" }),
      message: "bridgeReadinessHint"
    },
    {
      name: "invalid pointer descriptor target hints",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem({ ...projectionItem(), pointerDescriptorTargetHint: "artifact" }),
      message: "pointerDescriptorTargetHint"
    },
    {
      name: "rawContentAllowed true",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem({ ...projectionItem(), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "false currentBehaviorUnchanged",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessInput({ ...harnessInput(), currentBehaviorUnchanged: false }),
      message: "currentBehaviorUnchanged"
    },
    {
      name: "false proofSurfaceBehaviorUnchanged",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessInput({ ...harnessInput(), proofSurfaceBehaviorUnchanged: false }),
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "false noRuntimeProofBehavior",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessInput({ ...harnessInput(), noRuntimeProofBehavior: false }),
      message: "noRuntimeProofBehavior"
    },
    {
      name: "raw content carrier field names",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(Object.assign(projectionItem(), { fileBody: "hidden" })),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem({ sourceNormalizedPath: rawContentSentinel() })),
      message: "raw content sentinel"
    },
    {
      name: "proof evidence claims",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditResult({ notes: ["metadata is proof evidence"] })),
      message: "proof evidence"
    },
    {
      name: "obligation closure claims",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditResult({ notes: ["obligations are closed"] })),
      message: "obligations"
    },
    {
      name: "real task completion claims",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditResult({ notes: ["real task completion"] })),
      message: "real task"
    },
    {
      name: "parent traversal path markers",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem({ sourceNormalizedPath: "src/../secret.txt" })),
      message: "parent traversal"
    },
    {
      name: "absolute path markers",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem({ sourceNormalizedPath: "/tmp/secret.txt" })),
      message: "absolute path"
    },
    {
      name: "accepted projection with denied reason not none",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem({ workspaceDeniedReason: "denied_pattern" })),
      message: "workspaceDeniedReason"
    },
    {
      name: "denied projection with denied reason none",
      validate: () =>
        validateReadOnlyWorkspaceInventoryAdapterProjectionItem(
          projectionItem({ workspaceObservationStatus: "denied", workspaceDeniedReason: "none", bridgeReadinessHint: "blocked_candidate" })
        ),
      message: "workspaceDeniedReason"
    },
    {
      name: "failed_candidate paired with accepted",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterProjectionItem(projectionItem({ bridgeReadinessHint: "failed_candidate" })),
      message: "failed_candidate"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it("builds ready, partial, blocked, and failed projections from v0.77 metadata only", () => {
    const readyResult = buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
      harnessInput(),
      inventoryPolicy(),
      inventoryRequest(),
      inventoryResult(),
      inventorySafetyAudit(),
      workspacePolicy(),
      workspaceRequest()
    );
    expect(readyResult).toMatchObject({
      status: "ready",
      projectedWorkspaceItemIds: ["workspace_item_src_index"],
      readyCandidateItemIds: ["projection_item_src_index"],
      waitingCandidateItemIds: [],
      blockedCandidateItemIds: [],
      failedCandidateItemIds: []
    });

    const missingItem = inventoryItem("item_missing", "docs/missing.md", {
      exists: false,
      declaredSizeBytes: 0,
      hashStrategy: "none",
      hashValue: "",
      status: "missing"
    });
    expect(
      buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
        harnessInput({ inventorySafetyAuditStatus: "partial" }),
        inventoryPolicy(),
        inventoryRequest({ requestedPaths: ["src/contracts/index.ts", "docs/missing.md"] }),
        inventoryResult([inventoryItem("item_src_index", "src/contracts/index.ts"), missingItem], { status: "partial" }),
        inventorySafetyAudit({ status: "partial", checkedItemIds: ["item_src_index", "item_missing"], acceptedItemIds: ["item_src_index"], missingItemIds: ["item_missing"] }),
        workspacePolicy(),
        workspaceRequest({ requestedPaths: ["src/contracts/index.ts", "docs/missing.md"] })
      )
    ).toMatchObject({
      status: "partial",
      readyCandidateItemIds: ["projection_item_src_index"],
      waitingCandidateItemIds: ["projection_item_missing"]
    });

    const deniedItem = inventoryItem("item_denied", "secrets/config.json", {
      status: "denied",
      deniedReason: "denied_pattern"
    });
    expect(
      buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
        harnessInput({ inventorySafetyAuditStatus: "blocked" }),
        inventoryPolicy(),
        inventoryRequest({ requestedPaths: ["secrets/config.json"] }),
        inventoryResult([deniedItem], { status: "blocked" }),
        inventorySafetyAudit({ status: "blocked", checkedItemIds: ["item_denied"], deniedItemIds: ["item_denied"] }),
        workspacePolicy(),
        workspaceRequest({ requestedPaths: ["secrets/config.json"] })
      )
    ).toMatchObject({
      status: "blocked",
      blockedCandidateItemIds: ["projection_item_denied"],
      projectionItems: [
        expect.objectContaining({
          workspaceObservationStatus: "denied",
          workspaceDeniedReason: "denied_pattern",
          bridgeReadinessHint: "blocked_candidate"
        })
      ]
    });

    const oversizedItem = inventoryItem("item_oversized", "docs/large.md", {
      declaredSizeBytes: 100_000,
      status: "oversized",
      deniedReason: "over_metadata_limit"
    });
    expect(
      buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
        harnessInput({ inventorySafetyAuditStatus: "blocked" }),
        inventoryPolicy(),
        inventoryRequest({ requestedPaths: ["docs/large.md"] }),
        inventoryResult([oversizedItem], { status: "blocked" }),
        inventorySafetyAudit({ status: "blocked", checkedItemIds: ["item_oversized"], oversizedItemIds: ["item_oversized"] }),
        workspacePolicy(),
        workspaceRequest({ requestedPaths: ["docs/large.md"] })
      )
    ).toMatchObject({
      status: "blocked",
      blockedCandidateItemIds: ["projection_item_oversized"],
      projectionItems: [expect.objectContaining({ workspaceObservationStatus: "oversized", bridgeReadinessHint: "blocked_candidate" })]
    });

    const symlinkItem = inventoryItem("item_symlink", "docs/link", {
      itemKind: "symlink",
      status: "denied",
      deniedReason: "symlink_not_allowed"
    });
    expect(
      buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
        harnessInput({ inventorySafetyAuditStatus: "blocked" }),
        inventoryPolicy(),
        inventoryRequest({ requestedPaths: ["docs/link"] }),
        inventoryResult([symlinkItem], { status: "blocked" }),
        inventorySafetyAudit({ status: "blocked", checkedItemIds: ["item_symlink"], deniedItemIds: ["item_symlink"], symlinkItemIds: ["item_symlink"] }),
        workspacePolicy(),
        workspaceRequest({ requestedPaths: ["docs/link"] })
      )
    ).toMatchObject({
      status: "blocked",
      blockedCandidateItemIds: ["projection_item_symlink"],
      projectionItems: [expect.objectContaining({ workspaceObservationStatus: "denied", workspaceDeniedReason: "unsupported_kind" })]
    });

    expect(
      buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
        harnessInput({ inventorySafetyAuditStatus: "failed" }),
        inventoryPolicy(),
        inventoryRequest(),
        inventoryResult(),
        inventorySafetyAudit({ status: "failed" }),
        workspacePolicy(),
        workspaceRequest()
      )
    ).toMatchObject({
      status: "failed",
      failedCandidateItemIds: ["projection_item_src_index"],
      projectionItems: [expect.objectContaining({ bridgeReadinessHint: "failed_candidate" })]
    });
  });

  it("audits harness projections as passed, partial, blocked, and failed", () => {
    const readyResult = buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
      harnessInput(),
      inventoryPolicy(),
      inventoryRequest(),
      inventoryResult(),
      inventorySafetyAudit(),
      workspacePolicy(),
      workspaceRequest()
    );
    expect(auditReadOnlyWorkspaceInventoryAdapterHarness(harnessInput(), inventoryResult(), inventorySafetyAudit(), readyResult)).toMatchObject({
      status: "passed",
      checkedProjectionItemIds: ["projection_item_src_index"],
      checkedWorkspaceItemIds: ["workspace_item_src_index"],
      unlinkedInventoryItemIds: [],
      workspaceStatusMismatchIds: [],
      bridgeReadinessMismatchIds: []
    });

    const missingItem = inventoryItem("item_missing", "docs/missing.md", {
      exists: false,
      declaredSizeBytes: 0,
      hashStrategy: "none",
      hashValue: "",
      status: "missing"
    });
    const partialInventoryResult = inventoryResult([inventoryItem("item_src_index", "src/contracts/index.ts"), missingItem], { status: "partial" });
    const partialSafetyAudit = inventorySafetyAudit({
      status: "partial",
      checkedItemIds: ["item_src_index", "item_missing"],
      acceptedItemIds: ["item_src_index"],
      missingItemIds: ["item_missing"]
    });
    const partialResult = buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
      harnessInput({ inventorySafetyAuditStatus: "partial" }),
      inventoryPolicy(),
      inventoryRequest({ requestedPaths: ["src/contracts/index.ts", "docs/missing.md"] }),
      partialInventoryResult,
      partialSafetyAudit,
      workspacePolicy(),
      workspaceRequest({ requestedPaths: ["src/contracts/index.ts", "docs/missing.md"] })
    );
    expect(auditReadOnlyWorkspaceInventoryAdapterHarness(harnessInput({ inventorySafetyAuditStatus: "partial" }), partialInventoryResult, partialSafetyAudit, partialResult))
      .toMatchObject({ status: "partial", checkedProjectionItemIds: ["projection_item_src_index", "projection_item_missing"] });

    const deniedItem = inventoryItem("item_denied", "secrets/config.json", {
      status: "denied",
      deniedReason: "denied_pattern"
    });
    const blockedInventoryResult = inventoryResult([deniedItem], { status: "blocked" });
    const blockedSafetyAudit = inventorySafetyAudit({ status: "blocked", checkedItemIds: ["item_denied"], deniedItemIds: ["item_denied"] });
    const blockedResult = buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
      harnessInput({ inventorySafetyAuditStatus: "blocked" }),
      inventoryPolicy(),
      inventoryRequest({ requestedPaths: ["secrets/config.json"] }),
      blockedInventoryResult,
      blockedSafetyAudit,
      workspacePolicy(),
      workspaceRequest({ requestedPaths: ["secrets/config.json"] })
    );
    expect(auditReadOnlyWorkspaceInventoryAdapterHarness(harnessInput({ inventorySafetyAuditStatus: "blocked" }), blockedInventoryResult, blockedSafetyAudit, blockedResult))
      .toMatchObject({ status: "blocked", bridgeReadinessMismatchIds: [] });

    const duplicateProjectionResult = harnessResult({
      projectionItems: [
        projectionItem(),
        projectionItem({ sourceInventoryItemId: "item_duplicate", workspaceInventoryItemId: "workspace_item_duplicate" })
      ],
      projectedWorkspaceItemIds: ["workspace_item_src_index", "workspace_item_duplicate"],
      readyCandidateItemIds: ["projection_item_src_index"]
    });
    expect(auditReadOnlyWorkspaceInventoryAdapterHarness(harnessInput(), inventoryResult(), inventorySafetyAudit(), duplicateProjectionResult)).toMatchObject({
      status: "failed",
      missingProjectionItemIds: ["projection_item_src_index"]
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterHarness(
        harnessInput(),
        inventoryResult(),
        inventorySafetyAudit(),
        harnessResult({ projectionItems: [projectionItem({ sourceInventoryItemId: "item_unlinked" })] })
      )
    ).toMatchObject({
      status: "failed",
      unlinkedInventoryItemIds: ["item_unlinked"]
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterHarness(
        harnessInput(),
        inventoryResult(),
        inventorySafetyAudit(),
        harnessResult({
          status: "blocked",
          projectionItems: [
            projectionItem({
              workspaceObservationStatus: "denied",
              workspaceDeniedReason: "denied_pattern",
              bridgeReadinessHint: "blocked_candidate"
            })
          ],
          readyCandidateItemIds: [],
          blockedCandidateItemIds: ["projection_item_src_index"]
        })
      )
    ).toMatchObject({
      status: "failed",
      workspaceStatusMismatchIds: ["projection_item_src_index"]
    });
  });

  it("documents v0.78 harness status while preserving not-implemented runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "read-only workspace inventory adapter contract", "implemented");
    expectCapabilityStatus(capabilityMap, "read-only workspace inventory adapter safety audit", "implemented");
    expectCapabilityStatus(capabilityMap, "read-only workspace inventory adapter dry-run harness", "implemented");
    for (const capability of [
      "production active runtime loop",
      "real command execution adapter",
      "real file scanning adapter",
      "real file reading adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence",
      "controlled scaffold metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.72-v0.89");
    expect(systemMap).toContain("ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness");
    expect(systemMap).toContain("ProjectDevelopmentReadOnlyWorkspaceInventoryAdapter");
    expect(systemMap).toContain("deterministic diff evidence policy contract");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("real file scanning is implemented");
    expect(systemMap).not.toContain("file body reading is implemented");
    expect(systemMap).not.toContain("proof evidence binding is implemented");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);
  });

  it("keeps dry-run harness metadata out of proof evidence surfaces and reserved wording out of new files", async () => {
    await expectFeedbackMetadataExcluded([
      "inventory_harness_input_v078",
      "inventory_harness_result_v078",
      "projection_item_src_index",
      "workspace_item_src_index",
      "bridge_plan_v075",
      "verifier_input_v076"
    ]);

    const reservedWords = [
      [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
      [114, 111, 117, 116, 101],
      [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
    ].map((codePoints) => String.fromCodePoint(...codePoints));
    for (const path of [HARNESS_SOURCE_PATH, THIS_TEST_PATH]) {
      const content = await readFile(resolve(path), "utf8");
      for (const reserved of reservedWords) {
        expect(content.includes(reserved), `${path} must not contain reserved wording`).toBe(false);
      }
    }
  });
});
