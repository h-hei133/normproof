import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  auditReadOnlyWorkspaceInventoryAdapterSafety,
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventorySafetyAuditResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
  auditReadOnlyWorkspaceInventoryAdapterHarness,
  buildReadOnlyWorkspaceInventoryAdapterHarnessResult,
  validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  validateReadOnlyWorkspaceInventoryAdapterHarnessResult,
  type ReadOnlyWorkspaceInventoryAdapterHarnessInput
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
  WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
  type WorkspaceObservationPolicy,
  type WorkspaceObservationRequest
} from "../../src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.js";
import {
  observeReadOnlyWorkspaceInventory
} from "../../src/adapters/project-development-feedback/read-only-workspace-inventory-adapter/index.js";

const FIXTURE_ROOT = resolve("test/fixtures/project-development-feedback/read-only-workspace-inventory");
const ADAPTER_SOURCE_PATH = resolve("src/adapters/project-development-feedback/read-only-workspace-inventory-adapter/index.ts");
const THIS_TEST_PATH = resolve("test/adapters/project-development-feedback-read-only-workspace-inventory-adapter.test.ts");
const CAPABILITY_MAP_PATH = resolve("docs/architecture/project-development-feedback-capability-map.md");
const SYSTEM_MAP_PATH = resolve("docs/architecture/current-implementation-system-map.md");
const SOFTWARE_BENCHMARK_SUMMARY_PATH = resolve("test/benchmark/summary.json");
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = resolve("test/benchmark/cross-domain/summary.json");

const CREATED_AT = "2026-07-06T00:00:00.000Z";
const DEFAULT_PATHS = [
  "allowed.txt",
  "blocked/secret.txt",
  "directory",
  "large.txt",
  "missing.txt",
  "nested/child.txt"
] as const;

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_TEXT = [
  [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121],
  [114, 111, 117, 116, 101],
  [114, 101, 97, 108, 32, 104, 111, 115, 116, 32, 114, 101, 115, 117, 109, 101, 32, 112, 114, 111, 116, 111, 99, 111, 108],
  [114, 117, 110, 116, 105, 109, 101, 32, 118, 101, 114, 105, 102, 105, 101, 114, 32, 102, 111, 114, 32, 99, 111, 110, 116, 114, 111, 108, 108, 101, 100, 32, 115, 99, 97, 102, 102, 111, 108, 100]
].map((codes) => textFromCodes(...codes));

const RAW_CARRIER_KEYS = [
  [114, 97, 119, 67, 111, 110, 116, 101, 110, 116],
  [114, 97, 119, 84, 101, 120, 116],
  [114, 97, 119, 66, 111, 100, 121],
  [99, 111, 109, 109, 97, 110, 100, 79, 117, 116, 112, 117, 116],
  [100, 105, 102, 102, 67, 111, 110, 116, 101, 110, 116],
  [102, 105, 108, 101, 66, 111, 100, 121],
  [102, 105, 110, 97, 108, 65, 110, 115, 119, 101, 114],
  [101, 118, 105, 100, 101, 110, 99, 101, 67, 111, 110, 116, 101, 110, 116]
].map((codes) => textFromCodes(...codes));

function policy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v083",
    workspaceRootId: "workspace_root_v083",
    allowedPathPatterns: ["**"],
    deniedPathPatterns: ["blocked/**"],
    maxInventoryItems: 20,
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

function request(
  requestedPaths: readonly string[] = DEFAULT_PATHS,
  overrides: Partial<ReadOnlyWorkspaceInventoryAdapterRequest> = {}
): ReadOnlyWorkspaceInventoryAdapterRequest {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    requestId: "inventory_request_v083",
    runId: "run_v083",
    sessionId: "session_v083",
    loopId: "loop_v083",
    policyId: "inventory_policy_v083",
    workspaceObservationRequestId: "workspace_request_v083",
    requestedPaths: [...requestedPaths],
    createdAt: CREATED_AT,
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
    policyId: "workspace_policy_v083",
    workspaceRootId: "workspace_root_v083",
    allowedPathPatterns: ["**"],
    deniedPathPatterns: ["blocked/**"],
    maxInventoryItems: 20,
    maxMetadataBytes: 20_000,
    pathContainmentRequired: true,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function workspaceRequest(
  requestedPaths: readonly string[] = DEFAULT_PATHS,
  overrides: Partial<WorkspaceObservationRequest> = {}
): WorkspaceObservationRequest {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    requestId: "workspace_request_v083",
    intakeId: "host_observation_intake_v083",
    resumeSessionId: "resume_session_v083",
    sessionId: "session_v083",
    runId: "run_v083",
    loopId: "loop_v083",
    requestedPaths: [...requestedPaths],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function harnessInput(
  result: ReadOnlyWorkspaceInventoryAdapterResult,
  safetyAudit: ReadOnlyWorkspaceInventorySafetyAuditResult,
  overrides: Partial<ReadOnlyWorkspaceInventoryAdapterHarnessInput> = {}
): ReadOnlyWorkspaceInventoryAdapterHarnessInput {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    harnessInputId: "inventory_harness_input_v083",
    runId: "run_v083",
    sessionId: "session_v083",
    loopId: "loop_v083",
    inventoryPolicyId: result.policyId,
    inventoryRequestId: result.requestId,
    inventoryResultId: result.resultId,
    inventorySafetyAuditStatus: safetyAudit.status,
    workspaceObservationPolicyId: "workspace_policy_v083",
    workspaceObservationRequestId: "workspace_request_v083",
    bridgeInputId: "bridge_input_v083",
    bridgePlanId: "bridge_plan_v083",
    verifierInputId: "verifier_input_v083",
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function itemByPath(result: ReadOnlyWorkspaceInventoryAdapterResult, requestedPath: string) {
  const item = result.items.find((entry) => entry.requestedPath === requestedPath);
  expect(item, requestedPath).toBeDefined();
  return item!;
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const escaped = capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\|\\s*${escaped}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

describe("v0.83 - minimal real read-only workspace inventory adapter", () => {
  it("does not import or run benchmark runners as hidden setup", async () => {
    const source = await readFile(THIS_TEST_PATH, "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("validates policy and request before workspace metadata access", async () => {
    const missingWorkspace = resolve(FIXTURE_ROOT, "missing_workspace");

    await expect(
      observeReadOnlyWorkspaceInventory({
        adapterRunId: "inventory_adapter_run_v083",
        workspaceBasePath: missingWorkspace,
        policy: policy({ pathContainmentRequired: false as true }),
        request: request(),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("pathContainmentRequired");

    await expect(
      observeReadOnlyWorkspaceInventory({
        adapterRunId: "inventory_adapter_run_v083",
        workspaceBasePath: missingWorkspace,
        policy: policy(),
        request: request(["../escape"] as unknown as string[]),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("parent traversal");

    await expect(
      observeReadOnlyWorkspaceInventory({
        adapterRunId: "inventory_adapter_run_v083",
        workspaceBasePath: missingWorkspace,
        policy: policy(),
        request: request(["nested/../escape.txt"] as unknown as string[]),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("parent traversal");

    await expect(
      observeReadOnlyWorkspaceInventory({
        adapterRunId: "inventory_adapter_run_v083",
        workspaceBasePath: missingWorkspace,
        policy: policy(),
        request: request(["/tmp/escape"] as unknown as string[]),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("absolute path");
  });

  it("returns v0.77-valid real path metadata without raw content", async () => {
    const result = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: policy(),
      request: request(),
      createdAt: CREATED_AT
    });

    expect(validateReadOnlyWorkspaceInventoryAdapterResult(result)).toStrictEqual(result);
    expect(result.items.map((item) => item.requestedPath)).toEqual([...DEFAULT_PATHS].sort());
    expect(result.items.every((item) => item.rawContentAllowed === false)).toBe(true);
    expect(result.items.every((item) => item.hashStrategy === "none" && item.hashValue === "")).toBe(true);

    expect(itemByPath(result, "allowed.txt")).toMatchObject({
      itemKind: "file",
      exists: true,
      status: "accepted",
      deniedReason: "none"
    });
    expect(itemByPath(result, "nested/child.txt")).toMatchObject({
      itemKind: "file",
      exists: true,
      status: "accepted",
      deniedReason: "none"
    });
    expect(itemByPath(result, "missing.txt")).toMatchObject({
      itemKind: "unknown",
      exists: false,
      status: "missing",
      deniedReason: "none"
    });
    expect(itemByPath(result, "blocked/secret.txt")).toMatchObject({
      itemKind: "unknown",
      exists: false,
      status: "denied",
      deniedReason: "denied_pattern"
    });
    expect(itemByPath(result, "directory")).toMatchObject({
      itemKind: "directory",
      exists: true,
      status: "accepted",
      deniedReason: "none"
    });

    const resultJson = JSON.stringify(result);
    for (const key of RAW_CARRIER_KEYS) {
      expect(resultJson).not.toContain(`"${key}":`);
    }
    expect(resultJson).not.toContain("canWriteLedger");
    expect(resultJson).not.toContain("canCloseObligations");
    expect(resultJson).not.toContain("finalCanFinalize");

    const safetyAudit = auditReadOnlyWorkspaceInventoryAdapterSafety(policy(), request(), result);
    expect(safetyAudit.status).toBe("blocked");
    expect(safetyAudit.deniedItemIds).toContain(itemByPath(result, "blocked/secret.txt").itemId);
  });

  it("denies paths outside allowed patterns before observing metadata", async () => {
    const inventoryPolicy = policy({ allowedPathPatterns: ["allowed.txt"], deniedPathPatterns: [] });
    const inventoryRequest = request(["nested/child.txt"]);
    const result = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: inventoryPolicy,
      request: inventoryRequest,
      createdAt: CREATED_AT
    });

    expect(itemByPath(result, "nested/child.txt")).toMatchObject({
      itemKind: "unknown",
      exists: false,
      status: "denied",
      deniedReason: "denied_pattern"
    });
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(inventoryPolicy, inventoryRequest, result).status).toBe("blocked");
  });

  it("represents oversized items, item count overflow, and metadata budget overflow", async () => {
    const oversizedResult = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: policy({ deniedPathPatterns: [] }),
      request: request(["allowed.txt", "large.txt"]),
      createdAt: CREATED_AT,
      maxItemBytes: 3
    });
    expect(itemByPath(oversizedResult, "allowed.txt").status).toBe("accepted");
    expect(itemByPath(oversizedResult, "large.txt")).toMatchObject({
      status: "oversized",
      exists: true,
      itemKind: "file"
    });
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(
      policy({ deniedPathPatterns: [] }),
      request(["allowed.txt", "large.txt"]),
      oversizedResult
    ).status).toBe("partial");

    const overCountResult = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: policy({ deniedPathPatterns: [], maxInventoryItems: 1 }),
      request: request(["allowed.txt", "nested/child.txt"]),
      createdAt: CREATED_AT
    });
    expect(overCountResult.status).toBe("failed");
    expect(itemByPath(overCountResult, "nested/child.txt")).toMatchObject({
      status: "denied",
      deniedReason: "over_item_limit"
    });
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(
      policy({ deniedPathPatterns: [], maxInventoryItems: 1 }),
      request(["allowed.txt", "nested/child.txt"]),
      overCountResult
    ).status).toBe("failed");

    const overBudgetResult = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: policy({ deniedPathPatterns: [], maxMetadataBytes: 10 }),
      request: request(["allowed.txt"]),
      createdAt: CREATED_AT
    });
    expect(overBudgetResult.status).toBe("failed");
    expect(overBudgetResult.deniedItemIds).toContain(itemByPath(overBudgetResult, "allowed.txt").itemId);
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(
      policy({ deniedPathPatterns: [], maxMetadataBytes: 10 }),
      request(["allowed.txt"]),
      overBudgetResult
    ).status).toBe("failed");
  });

  it("denies symlinks without following them", async () => {
    const workspaceBasePath = await mkdtemp(resolve(tmpdir(), "normproof-inventory-"));
    await writeFile(resolve(workspaceBasePath, "target.txt"), "target\n", "utf8");
    try {
      await symlink("target.txt", resolve(workspaceBasePath, "link.txt"));
    } catch {
      await rm(workspaceBasePath, { recursive: true, force: true });
      return;
    }

    try {
      const result = await observeReadOnlyWorkspaceInventory({
        adapterRunId: "inventory_adapter_run_v083",
        workspaceBasePath,
        policy: policy({ deniedPathPatterns: [] }),
        request: request(["link.txt"]),
        createdAt: CREATED_AT
      });

      expect(itemByPath(result, "link.txt")).toMatchObject({
        itemKind: "symlink",
        exists: true,
        status: "denied",
        deniedReason: "symlink_not_allowed"
      });
      expect(auditReadOnlyWorkspaceInventoryAdapterSafety(
        policy({ deniedPathPatterns: [] }),
        request(["link.txt"]),
        result
      ).status).toBe("blocked");
    } finally {
      await rm(workspaceBasePath, { recursive: true, force: true });
    }
  });

  it("can be consumed by the v0.78 harness", async () => {
    const inventoryPolicy = policy();
    const inventoryRequest = request();
    const result = await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: inventoryPolicy,
      request: inventoryRequest,
      createdAt: CREATED_AT
    });
    const safetyAudit = auditReadOnlyWorkspaceInventoryAdapterSafety(inventoryPolicy, inventoryRequest, result);

    const harnessResult = buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
      harnessInput(result, safetyAudit),
      inventoryPolicy,
      inventoryRequest,
      result,
      safetyAudit,
      workspacePolicy(),
      workspaceRequest()
    );
    const harnessAudit = auditReadOnlyWorkspaceInventoryAdapterHarness(
      harnessInput(result, safetyAudit),
      result,
      safetyAudit,
      harnessResult
    );

    expect(validateReadOnlyWorkspaceInventoryAdapterHarnessResult(harnessResult)).toStrictEqual(harnessResult);
    expect(validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAudit)).toStrictEqual(harnessAudit);
    expect(harnessResult.status).toBe("blocked");
    expect(harnessAudit.status).toBe("blocked");
  });

  it("does not read bodies, invoke external tools, or write proof artifacts", async () => {
    const source = await readFile(ADAPTER_SOURCE_PATH, "utf8");
    for (const forbiddenApi of ["readFile", "createReadStream", "writeFile", "appendFile", "exec", "spawn"]) {
      expect(source).not.toContain(forbiddenApi);
    }
    expect(source).not.toContain(textFromCodes(103, 105, 116));

    const outputPaths = ["verdict.json", "ledger.json", "context-bundle.json"].map((name) => resolve(FIXTURE_ROOT, name));
    const before = outputPaths.map((path) => existsSync(path));
    await observeReadOnlyWorkspaceInventory({
      adapterRunId: "inventory_adapter_run_v083",
      workspaceBasePath: FIXTURE_ROOT,
      policy: policy(),
      request: request(),
      createdAt: CREATED_AT
    });
    expect(outputPaths.map((path) => existsSync(path))).toEqual(before);
  });

  it("documents the v0.83 boundary and keeps proof-owned gaps open", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "minimal real read-only workspace inventory adapter", "implemented");
    expectCapabilityStatus(capabilityMap, "selected evidence reader adapter", "implemented");
    for (const capability of [
      "production active runtime loop",
      "proof-owned evidence binding",
      "real file scanning adapter",
      "real file reading adapter",
      "real command execution adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.83");
    expect(systemMap).toContain("first minimal real observed-state milestone after v0.82");
    expect(systemMap).toContain("selected evidence reader adapter");
    expect(systemMap).toContain("does not read file bodies");
    expect(systemMap).toContain("does not bind proof evidence");
    expect(systemMap).toContain("does not write ledger");
    expect(systemMap).toContain("does not close obligations");
    expect(systemMap).toContain("proof-owned evidence binding candidate rule");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
  });

  it("keeps new files free of blocked text", async () => {
    const files = [
      ADAPTER_SOURCE_PATH,
      THIS_TEST_PATH,
      resolve(FIXTURE_ROOT, "allowed.txt"),
      resolve(FIXTURE_ROOT, "nested/child.txt"),
      resolve(FIXTURE_ROOT, "blocked/secret.txt"),
      resolve(FIXTURE_ROOT, "directory/.keep"),
      resolve(FIXTURE_ROOT, "large.txt")
    ];

    for (const file of files) {
      const content = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_TEXT) {
        expect(content).not.toContain(forbidden);
      }
    }
  });
});
