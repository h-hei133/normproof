import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
  WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
  auditWorkspaceObservationDryRun,
  parseWorkspaceObservationPolicyText,
  parseWorkspaceObservationRequestText,
  validateWorkspaceObservationDryRunResult,
  validateWorkspaceObservationInventoryItem,
  validateWorkspaceObservationPolicy,
  validateWorkspaceObservationRequest,
  type WorkspaceObservationDryRunResult,
  type WorkspaceObservationInventoryItem,
  type WorkspaceObservationPolicy,
  type WorkspaceObservationRequest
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

function policy(overrides: Partial<WorkspaceObservationPolicy> = {}): WorkspaceObservationPolicy {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    policyId: "workspace_policy_v074",
    workspaceRootId: "workspace_root_alpha",
    allowedPathPatterns: ["src/**", "test/**", "docs/**"],
    deniedPathPatterns: ["secrets/**"],
    maxInventoryItems: 5,
    maxMetadataBytes: 20_000,
    pathContainmentRequired: true,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function request(overrides: Partial<WorkspaceObservationRequest> = {}): WorkspaceObservationRequest {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    requestId: "workspace_request_v074",
    intakeId: "host_observation_intake_v073",
    resumeSessionId: "resume_session_v074",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    requestedPaths: ["src/contracts/index.ts", "test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts"],
    createdAt: "2026-07-06T00:00:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function item(
  itemId: string,
  requestedPath: string,
  overrides: Partial<WorkspaceObservationInventoryItem> = {}
): WorkspaceObservationInventoryItem {
  return {
    itemId,
    requestedPath,
    normalizedPath: requestedPath,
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

function result(overrides: Partial<WorkspaceObservationDryRunResult> = {}): WorkspaceObservationDryRunResult {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    resultId: "workspace_dry_run_v074",
    requestId: "workspace_request_v074",
    policyId: "workspace_policy_v074",
    status: "passed",
    acceptedItemIds: ["item_src_index"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    inventoryItemIds: ["item_src_index"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

const acceptedItems = [
  item("item_src_index", "src/contracts/index.ts"),
  item("item_workspace_test", "test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts")
];

describe("v0.74 - project development feedback workspace observation design contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the workspace observation design version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION).toBe("0.74");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION
    );
    expect(centralContracts.validateWorkspaceObservationPolicy).toBe(validateWorkspaceObservationPolicy);
    expect(centralContracts.validateWorkspaceObservationRequest).toBe(validateWorkspaceObservationRequest);
    expect(centralContracts.validateWorkspaceObservationInventoryItem).toBe(validateWorkspaceObservationInventoryItem);
    expect(centralContracts.validateWorkspaceObservationDryRunResult).toBe(validateWorkspaceObservationDryRunResult);
    expect(centralContracts.auditWorkspaceObservationDryRun).toBe(auditWorkspaceObservationDryRun);
  });

  it("validates policy, request, parsers, and normal inventory states as compact metadata", () => {
    expect(validateWorkspaceObservationPolicy(policy()).policyId).toBe("workspace_policy_v074");
    expect(validateWorkspaceObservationRequest(request()).requestId).toBe("workspace_request_v074");
    expect(parseWorkspaceObservationPolicyText(JSON.stringify(policy())).policyId).toBe("workspace_policy_v074");
    expect(parseWorkspaceObservationRequestText(JSON.stringify(request())).requestId).toBe("workspace_request_v074");

    const normalItems = [
      item("item_accepted", "src/contracts/index.ts"),
      item("item_denied", "src/denied.ts", { status: "denied", deniedReason: "denied_pattern" }),
      item("item_missing", "docs/missing.md", {
        itemKind: "missing",
        exists: false,
        declaredSizeBytes: 0,
        hash: "",
        status: "missing"
      }),
      item("item_oversized", "test/large.test.ts", {
        declaredSizeBytes: 100_000,
        status: "oversized",
        deniedReason: "metadata_too_large"
      }),
      item("item_unknown", "docs/unknown.md", {
        itemKind: "unknown",
        exists: false,
        declaredSizeBytes: 0,
        hash: "",
        status: "unknown",
        deniedReason: "unsupported_kind"
      })
    ];
    expect(normalItems.map((candidate) => validateWorkspaceObservationInventoryItem(candidate).status)).toEqual([
      "accepted",
      "denied",
      "missing",
      "oversized",
      "unknown"
    ]);
  });

  it.each([
    {
      name: "unknown fields",
      validate: () => validateWorkspaceObservationPolicy(Object.assign(policy(), { extra: true })),
      message: "unknown field"
    },
    {
      name: "duplicate ids",
      validate: () => validateWorkspaceObservationDryRunResult({ ...result(), inventoryItemIds: ["item_src_index", "item_src_index"] }),
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      validate: () => validateWorkspaceObservationPolicy({ ...policy(), policyId: "Invalid Policy" }),
      message: "compact identifier"
    },
    {
      name: "invalid itemKind values",
      validate: () => validateWorkspaceObservationInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), itemKind: "socket" }),
      message: "itemKind"
    },
    {
      name: "invalid status values",
      validate: () => validateWorkspaceObservationInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), status: "done" }),
      message: "status"
    },
    {
      name: "invalid deniedReason values",
      validate: () => validateWorkspaceObservationInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), deniedReason: "policy" }),
      message: "deniedReason"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it.each([
    {
      name: "empty allowedPathPatterns",
      candidate: policy({ allowedPathPatterns: [] }),
      validate: () => validateWorkspaceObservationPolicy(policy({ allowedPathPatterns: [] })),
      message: "allowedPathPatterns"
    },
    {
      name: "maxInventoryItems less than one",
      candidate: policy({ maxInventoryItems: 0 }),
      validate: () => validateWorkspaceObservationPolicy(policy({ maxInventoryItems: 0 })),
      message: "maxInventoryItems"
    },
    {
      name: "maxMetadataBytes less than one",
      candidate: policy({ maxMetadataBytes: 0 }),
      validate: () => validateWorkspaceObservationPolicy(policy({ maxMetadataBytes: 0 })),
      message: "maxMetadataBytes"
    },
    {
      name: "pathContainmentRequired false",
      candidate: { ...policy(), pathContainmentRequired: false },
      validate: () => validateWorkspaceObservationPolicy({ ...policy(), pathContainmentRequired: false }),
      message: "pathContainmentRequired"
    },
    {
      name: "rawContentAllowed true",
      candidate: { ...policy(), rawContentAllowed: true },
      validate: () => validateWorkspaceObservationPolicy({ ...policy(), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "requested path traversal",
      candidate: request({ requestedPaths: ["../secret.txt"] }),
      validate: () => validateWorkspaceObservationRequest(request({ requestedPaths: ["../secret.txt"] })),
      message: "parent traversal"
    },
    {
      name: "requested absolute path marker",
      candidate: request({ requestedPaths: ["/tmp/secret.txt"] }),
      validate: () => validateWorkspaceObservationRequest(request({ requestedPaths: ["/tmp/secret.txt"] })),
      message: "absolute path"
    },
    {
      name: "normalized path traversal",
      candidate: item("item_escape", "src/index.ts", { normalizedPath: "src/../secret.txt" }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_escape", "src/index.ts", { normalizedPath: "src/../secret.txt" })),
      message: "parent traversal"
    },
    {
      name: "normalized absolute path marker",
      candidate: item("item_absolute", "src/index.ts", { normalizedPath: "C:/secret.txt" }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_absolute", "src/index.ts", { normalizedPath: "C:/secret.txt" })),
      message: "absolute path"
    },
    {
      name: "accepted item with deniedReason not none",
      candidate: item("item_accepted_denied", "src/index.ts", { deniedReason: "denied_pattern" }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_accepted_denied", "src/index.ts", { deniedReason: "denied_pattern" })),
      message: "deniedReason"
    },
    {
      name: "denied item with deniedReason none",
      candidate: item("item_denied_none", "src/index.ts", { status: "denied" }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_denied_none", "src/index.ts", { status: "denied" })),
      message: "deniedReason"
    },
    {
      name: "missing item with exists true",
      candidate: item("item_missing_exists", "docs/missing.md", { itemKind: "missing", status: "missing" }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_missing_exists", "docs/missing.md", { itemKind: "missing", status: "missing" })),
      message: "exists"
    },
    {
      name: "false behavior unchanged flags",
      candidate: { ...request(), currentBehaviorUnchanged: false },
      validate: () => validateWorkspaceObservationRequest({ ...request(), currentBehaviorUnchanged: false }),
      message: "currentBehaviorUnchanged"
    },
    {
      name: "false noRuntimeProofBehavior",
      candidate: { ...request(), noRuntimeProofBehavior: false },
      validate: () => validateWorkspaceObservationRequest({ ...request(), noRuntimeProofBehavior: false }),
      message: "noRuntimeProofBehavior"
    },
    {
      name: "raw content carrier field names",
      candidate: item("item_raw_field", "src/index.ts"),
      validate: () => validateWorkspaceObservationInventoryItem(Object.assign(item("item_raw_field", "src/index.ts"), { fileBody: "hidden" })),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      candidate: item("item_raw_sentinel", "src/index.ts", { hash: rawContentSentinel() }),
      validate: () => validateWorkspaceObservationInventoryItem(item("item_raw_sentinel", "src/index.ts", { hash: rawContentSentinel() })),
      message: "raw content sentinel"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it("audits dry-run inventory as passed, partial, denied, and failed without reading workspace state", () => {
    expect(auditWorkspaceObservationDryRun(policy(), request(), acceptedItems)).toMatchObject({
      contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
      resultId: "workspace_request_v074_dry_run",
      requestId: "workspace_request_v074",
      policyId: "workspace_policy_v074",
      status: "passed",
      acceptedItemIds: ["item_src_index", "item_workspace_test"],
      deniedItemIds: [],
      missingItemIds: [],
      oversizedItemIds: [],
      unknownItemIds: [],
      inventoryItemIds: ["item_src_index", "item_workspace_test"]
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), request(), [
        acceptedItems[0]!,
        item("item_missing", "test/contracts/project-development-feedback-workspace-observation-design-contracts.test.ts", {
          itemKind: "missing",
          exists: false,
          declaredSizeBytes: 0,
          hash: "",
          status: "missing"
        })
      ])
    ).toMatchObject({
      status: "partial",
      acceptedItemIds: ["item_src_index"],
      missingItemIds: ["item_missing"]
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), request({ requestedPaths: ["secrets/config.json"] }), [
        item("item_denied", "secrets/config.json", {
          status: "denied",
          deniedReason: "denied_pattern"
        })
      ])
    ).toMatchObject({
      status: "denied",
      deniedItemIds: ["item_denied"]
    });

    expect(auditWorkspaceObservationDryRun(policy({ maxInventoryItems: 1 }), request(), acceptedItems)).toMatchObject({
      status: "failed",
      inventoryItemIds: ["item_src_index", "item_workspace_test"]
    });

    expect(auditWorkspaceObservationDryRun(policy({ maxMetadataBytes: 10 }), request(), acceptedItems)).toMatchObject({
      status: "failed"
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), request(), [
        item("item_unrequested", "docs/not-requested.md")
      ])
    ).toMatchObject({
      status: "failed",
      inventoryItemIds: ["item_unrequested"]
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), { ...request(), version: "0.75" }, acceptedItems)
    ).toMatchObject({
      status: "failed",
      requestId: "workspace_request_v074",
      policyId: "workspace_policy_v074"
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), request({ requestedPaths: ["secrets/config.json"] }), [
        item("item_denied_pattern_accepted", "secrets/config.json")
      ])
    ).toMatchObject({
      status: "failed",
      acceptedItemIds: ["item_denied_pattern_accepted"]
    });

    expect(
      auditWorkspaceObservationDryRun(policy(), request(), [
        acceptedItems[0]!,
        { ...acceptedItems[1]!, itemId: "item_src_index" }
      ])
    ).toMatchObject({
      status: "failed",
      inventoryItemIds: ["item_src_index"]
    });
  });

  it("keeps workspace observation metadata out of proof evidence surfaces", async () => {
    await expectFeedbackMetadataExcluded([
      "workspace_policy_v074",
      "workspace_request_v074",
      "workspace_request_v074_dry_run",
      "item_src_index",
      "item_workspace_test",
      "workspace_root_alpha"
    ]);
  });
});
