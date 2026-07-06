import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  observeReadOnlyWorkspaceInventory
} from "../../src/adapters/project-development-feedback/read-only-workspace-inventory-adapter/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  observeSelectedEvidenceReads,
  type SelectedEvidenceReaderAdapterPolicy,
  type SelectedEvidenceReaderRequest,
  type SelectedEvidenceReaderResult
} from "../../src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.js";

const FIXTURE_ROOT = resolve("test/fixtures/project-development-feedback/selected-evidence-reader");
const ADAPTER_SOURCE_PATH = resolve("src/adapters/project-development-feedback/selected-evidence-reader-adapter/index.ts");
const THIS_TEST_PATH = resolve("test/adapters/project-development-feedback-selected-evidence-reader-adapter.test.ts");
const CAPABILITY_MAP_PATH = resolve("docs/architecture/project-development-feedback-capability-map.md");
const SYSTEM_MAP_PATH = resolve("docs/architecture/current-implementation-system-map.md");
const README_PATH = resolve("README.md");
const STRUCTURE_PATH = resolve("STRUCTURE.md");
const SOFTWARE_BENCHMARK_SUMMARY_PATH = resolve("test/benchmark/summary.json");
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = resolve("test/benchmark/cross-domain/summary.json");

const CREATED_AT = "2026-07-06T00:00:00.000Z";
const DEFAULT_PATHS = [
  "config.json",
  "denied/private.txt",
  "directory",
  "missing.txt",
  "nested/info.txt",
  "oversized.txt",
  "source.ts",
  "status.txt"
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

function inventoryPolicy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v084",
    workspaceRootId: "workspace_root_v084",
    allowedPathPatterns: ["**"],
    deniedPathPatterns: [],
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

function inventoryRequest(
  requestedPaths: readonly string[] = DEFAULT_PATHS,
  overrides: Partial<ReadOnlyWorkspaceInventoryAdapterRequest> = {}
): ReadOnlyWorkspaceInventoryAdapterRequest {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    requestId: "inventory_request_v084",
    runId: "run_v084",
    sessionId: "session_v084",
    loopId: "loop_v084",
    policyId: "inventory_policy_v084",
    workspaceObservationRequestId: "workspace_request_v084",
    requestedPaths: [...requestedPaths],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function readerPolicy(overrides: Partial<SelectedEvidenceReaderAdapterPolicy> = {}): SelectedEvidenceReaderAdapterPolicy {
  return {
    policyId: "reader_policy_v084",
    allowedEvidenceKinds: ["source_file", "config_file", "verification_status_file", "changed_files_manifest", "artifact_pointer"],
    deniedEvidenceKinds: [],
    allowedPathPatterns: ["**"],
    deniedPathPatterns: ["denied/**"],
    maxSelectedEvidenceItems: 12,
    maxReadBytesPerItem: 256,
    maxTotalReadBytes: 512,
    requireInventoryAcceptedItem: true,
    requirePathContainment: true,
    directoryReadAllowed: false,
    bulkReadAllowed: false,
    rawContentReturnAllowed: false,
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function selectedRequest(
  sourceInventoryItemId: string,
  requestedPath: string,
  overrides: Partial<SelectedEvidenceReaderRequest> = {}
): SelectedEvidenceReaderRequest {
  return {
    selectedEvidenceRequestId: `select_${sourceInventoryItemId}`,
    sourceInventoryItemId,
    targetEvidenceId: `evidence_${sourceInventoryItemId}`,
    requestedPath,
    evidenceKind: "source_file",
    expectedAuthority: "A0",
    maxReadBytes: 256,
    expectedHashValue: "",
    createdAt: CREATED_AT,
    rawContentReturnAllowed: false,
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false,
    ...overrides
  };
}

async function inventoryResult(
  requestedPaths: readonly string[] = DEFAULT_PATHS,
  policyOverrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}
): Promise<ReadOnlyWorkspaceInventoryAdapterResult> {
  const result = await observeReadOnlyWorkspaceInventory({
    adapterRunId: "inventory_adapter_run_v084",
    workspaceBasePath: FIXTURE_ROOT,
    policy: inventoryPolicy(policyOverrides),
    request: inventoryRequest(requestedPaths),
    createdAt: CREATED_AT
  });
  return validateReadOnlyWorkspaceInventoryAdapterResult(result);
}

function itemByPath(result: ReadOnlyWorkspaceInventoryAdapterResult, requestedPath: string) {
  const item = result.items.find((entry) => entry.requestedPath === requestedPath);
  expect(item, requestedPath).toBeDefined();
  return item!;
}

function readItemByPath(result: SelectedEvidenceReaderResult, requestedPath: string) {
  const item = result.items.find((entry) => entry.requestedPath === requestedPath);
  expect(item, requestedPath).toBeDefined();
  return item!;
}

function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const escaped = capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\|\\s*${escaped}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

async function readSelectedEvidence(
  inventory: ReadOnlyWorkspaceInventoryAdapterResult,
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[],
  policy: SelectedEvidenceReaderAdapterPolicy = readerPolicy()
) {
  return observeSelectedEvidenceReads({
    adapterRunId: "selected_reader_run_v084",
    workspaceBasePath: FIXTURE_ROOT,
    inventoryResult: inventory,
    selectedEvidenceRequests,
    policy,
    createdAt: CREATED_AT
  });
}

describe("v0.84 - selected evidence reader adapter", () => {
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

  it("validates inventory result and policy before selected reads", async () => {
    const inventory = await inventoryResult();
    const sourceItem = itemByPath(inventory, "source.ts");

    await expect(
      observeSelectedEvidenceReads({
        adapterRunId: "selected_reader_run_v084",
        workspaceBasePath: resolve(FIXTURE_ROOT, "missing_workspace"),
        inventoryResult: { ...inventory, resultId: "bad result id" },
        selectedEvidenceRequests: [selectedRequest(sourceItem.itemId, "source.ts")],
        policy: readerPolicy(),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("resultId");

    await expect(
      observeSelectedEvidenceReads({
        adapterRunId: "selected_reader_run_v084",
        workspaceBasePath: resolve(FIXTURE_ROOT, "missing_workspace"),
        inventoryResult: inventory,
        selectedEvidenceRequests: [selectedRequest(sourceItem.itemId, "source.ts")],
        policy: readerPolicy({ rawContentReturnAllowed: true as false }),
        createdAt: CREATED_AT
      })
    ).rejects.toThrow("rawContentReturnAllowed");
  });

  it("returns compact reads and sha256 metadata for selected source, config, status, and nested files", async () => {
    const inventory = await inventoryResult();
    const sourceItem = itemByPath(inventory, "source.ts");
    const configItem = itemByPath(inventory, "config.json");
    const statusItem = itemByPath(inventory, "status.txt");
    const nestedItem = itemByPath(inventory, "nested/info.txt");
    const result = await readSelectedEvidence(inventory, [
      selectedRequest(statusItem.itemId, "status.txt", { evidenceKind: "verification_status_file", selectedEvidenceRequestId: "select_status" }),
      selectedRequest(sourceItem.itemId, "source.ts", { evidenceKind: "source_file", selectedEvidenceRequestId: "select_source" }),
      selectedRequest(nestedItem.itemId, "nested/info.txt", { evidenceKind: "source_file", selectedEvidenceRequestId: "select_nested" }),
      selectedRequest(configItem.itemId, "config.json", { evidenceKind: "config_file", selectedEvidenceRequestId: "select_config" })
    ]);

    expect(result).toMatchObject({
      contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
      status: "passed",
      adapterRunId: "selected_reader_run_v084",
      inventoryResultId: inventory.resultId,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false
    });
    expect(result.items.map((item) => item.selectedEvidenceRequestId)).toEqual(["select_config", "select_nested", "select_source", "select_status"]);
    expect(readItemByPath(result, "source.ts")).toMatchObject({
      readStatus: "accepted",
      contentHashStrategy: "sha256",
      contentHashValue: hashText("export const selected = 1;\n"),
      rawContentReturned: false,
      rawContentAllowed: false
    });
    expect(readItemByPath(result, "config.json").contentHashValue).toBe(hashText("{\"enabled\":true}\n"));
    expect(readItemByPath(result, "status.txt").contentHashValue).toBe(hashText("status=ok\n"));
    expect(readItemByPath(result, "nested/info.txt").contentHashValue).toBe(hashText("nested=ok\n"));

    const resultJson = JSON.stringify(result);
    for (const rawText of ["export const selected", "{\"enabled\":true}", "status=ok", "nested=ok"]) {
      expect(resultJson).not.toContain(rawText);
    }
    for (const key of RAW_CARRIER_KEYS) {
      expect(resultJson).not.toContain(`"${key}":`);
    }
    expect(resultJson).not.toContain("snippet");
    expect(resultJson).not.toContain("metadata is proof evidence");
    expect(resultJson).not.toContain("obligations are closed");
    expect(resultJson).not.toContain("real task complete");
  });

  it("returns missing, denied path, directory denied, and oversized without raw content", async () => {
    const inventory = await inventoryResult();
    const missingItem = itemByPath(inventory, "missing.txt");
    const deniedItem = itemByPath(inventory, "denied/private.txt");
    const directoryItem = itemByPath(inventory, "directory");
    const oversizedItem = itemByPath(inventory, "oversized.txt");
    const result = await readSelectedEvidence(inventory, [
      selectedRequest(missingItem.itemId, "missing.txt", { selectedEvidenceRequestId: "select_missing" }),
      selectedRequest(deniedItem.itemId, "denied/private.txt", { selectedEvidenceRequestId: "select_denied" }),
      selectedRequest(directoryItem.itemId, "directory", { selectedEvidenceRequestId: "select_directory" }),
      selectedRequest(oversizedItem.itemId, "oversized.txt", { selectedEvidenceRequestId: "select_oversized", maxReadBytes: 4 })
    ]);

    expect(result.status).toBe("blocked");
    expect(readItemByPath(result, "missing.txt")).toMatchObject({ readStatus: "missing", deniedReason: "none", exists: false });
    expect(readItemByPath(result, "denied/private.txt")).toMatchObject({ readStatus: "denied", deniedReason: "denied_pattern" });
    expect(readItemByPath(result, "directory")).toMatchObject({ readStatus: "denied", deniedReason: "directory_read_not_allowed" });
    expect(readItemByPath(result, "oversized.txt")).toMatchObject({
      readStatus: "oversized",
      deniedReason: "file_too_large",
      contentHashStrategy: "none",
      contentHashValue: ""
    });
    expect(JSON.stringify(result)).not.toContain("1234567890");
  });

  it("enforces evidence kind, inventory, and path gates", async () => {
    const inventory = await inventoryResult();
    const inventoryWithDenied = await inventoryResult(["denied/private.txt"], { deniedPathPatterns: ["denied/**"] });
    const sourceItem = itemByPath(inventory, "source.ts");
    const deniedInventoryItem = itemByPath(inventoryWithDenied, "denied/private.txt");
    const result = await readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "source.ts", { selectedEvidenceRequestId: "select_unknown_kind", evidenceKind: "unknown" }),
      selectedRequest(sourceItem.itemId, "source.ts", { selectedEvidenceRequestId: "select_denied_kind", evidenceKind: "artifact_pointer" }),
      selectedRequest("missing_inventory_item", "source.ts", { selectedEvidenceRequestId: "select_missing_inventory" }),
      selectedRequest(sourceItem.itemId, "config.json", { selectedEvidenceRequestId: "select_path_mismatch" })
    ], readerPolicy({ deniedEvidenceKinds: ["artifact_pointer"] }));

    expect(result.status).toBe("blocked");
    expect(result.unsupportedKindItemIds).toContain("item_select_unknown_kind");
    expect(result.deniedItemIds).toEqual(expect.arrayContaining(["item_select_denied_kind", "item_select_missing_inventory", "item_select_path_mismatch"]));
    expect(result.items.find((item) => item.selectedEvidenceRequestId === "select_unknown_kind")).toMatchObject({ deniedReason: "evidence_kind_unknown" });
    expect(result.items.find((item) => item.selectedEvidenceRequestId === "select_denied_kind")).toMatchObject({ deniedReason: "evidence_kind_denied" });
    expect(result.items.find((item) => item.selectedEvidenceRequestId === "select_missing_inventory")).toMatchObject({ deniedReason: "inventory_item_not_found" });
    expect(result.items.find((item) => item.selectedEvidenceRequestId === "select_path_mismatch")).toMatchObject({ deniedReason: "path_mismatch" });

    const deniedInventoryResult = await readSelectedEvidence(inventoryWithDenied, [
      selectedRequest(deniedInventoryItem.itemId, "denied/private.txt", { selectedEvidenceRequestId: "select_inventory_denied" })
    ], readerPolicy({ deniedPathPatterns: [] }));
    expect(deniedInventoryResult.items[0]).toMatchObject({
      readStatus: "denied",
      deniedReason: "inventory_item_not_accepted"
    });
  });

  it("rejects unsafe selected paths before reading", async () => {
    const inventory = await inventoryResult();
    const sourceItem = itemByPath(inventory, "source.ts");

    await expect(readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "../escape.txt" as string, { selectedEvidenceRequestId: "select_parent" })
    ])).rejects.toThrow("parent traversal");

    await expect(readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "/tmp/escape.txt" as string, { selectedEvidenceRequestId: "select_absolute" })
    ])).rejects.toThrow("absolute path");

    await expect(readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "nested/../escape.txt" as string, { selectedEvidenceRequestId: "select_normalized_escape" })
    ])).rejects.toThrow("parent traversal");
  });

  it("enforces item count, total bytes, and hash mismatch without throwing normal flow errors", async () => {
    const inventory = await inventoryResult();
    const sourceItem = itemByPath(inventory, "source.ts");
    const configItem = itemByPath(inventory, "config.json");
    const statusItem = itemByPath(inventory, "status.txt");

    const overCount = await readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "source.ts", { selectedEvidenceRequestId: "select_source" }),
      selectedRequest(configItem.itemId, "config.json", { selectedEvidenceRequestId: "select_config" })
    ], readerPolicy({ maxSelectedEvidenceItems: 1 }));
    expect(overCount.status).toBe("failed");
    expect(overCount.items.find((item) => item.selectedEvidenceRequestId === "select_config")).toMatchObject({
      readStatus: "denied",
      deniedReason: "bulk_read_not_allowed"
    });

    const overTotal = await readSelectedEvidence(inventory, [
      selectedRequest(sourceItem.itemId, "source.ts", { selectedEvidenceRequestId: "select_source" }),
      selectedRequest(statusItem.itemId, "status.txt", { selectedEvidenceRequestId: "select_status" })
    ], readerPolicy({ maxTotalReadBytes: 20 }));
    expect(overTotal.status).toBe("failed");
    expect(overTotal.items.some((item) => item.deniedReason === "total_bytes_exceeded")).toBe(true);

    const mismatch = await readSelectedEvidence(inventory, [
      selectedRequest(configItem.itemId, "config.json", {
        selectedEvidenceRequestId: "select_hash_mismatch",
        expectedHashValue: "000000"
      })
    ]);
    expect(mismatch.status).toBe("partial");
    expect(mismatch.hashMismatchItemIds).toContain("item_select_hash_mismatch");
    expect(mismatch.items[0]).toMatchObject({
      readStatus: "hash_mismatch",
      deniedReason: "hash_mismatch",
      contentHashStrategy: "none",
      contentHashValue: ""
    });
    expect(JSON.stringify(mismatch)).not.toContain("{\"enabled\":true}");
  });

  it("does not write proof artifacts or use disallowed adapter capabilities", async () => {
    const source = await readFile(ADAPTER_SOURCE_PATH, "utf8");
    for (const forbiddenApi of ["readdir", "writeFile", "appendFile", "exec", "spawn"]) {
      expect(source).not.toContain(forbiddenApi);
    }
    expect(source).not.toContain(textFromCodes(103, 105, 116));

    const inventory = await inventoryResult();
    const sourceItem = itemByPath(inventory, "source.ts");
    const outputPaths = ["verdict.json", "ledger.json", "context-bundle.json"].map((name) => resolve(FIXTURE_ROOT, name));
    const before = outputPaths.map((path) => existsSync(path));
    await readSelectedEvidence(inventory, [selectedRequest(sourceItem.itemId, "source.ts")]);
    expect(outputPaths.map((path) => existsSync(path))).toEqual(before);
  });

  it("documents v0.84 capability and keeps proof/runtime gaps open", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const readme = await readFile(README_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "selected evidence reader adapter", "implemented");
    expectCapabilityStatus(capabilityMap, "minimal real read-only workspace inventory adapter", "implemented");
    for (const capability of [
      "proof-owned evidence binding",
      "real command execution adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    for (const doc of [systemMap, readme, structure]) {
      expect(doc).toContain("v0.84");
      expect(doc).toContain("selected evidence");
      expect(doc).toContain("verdict.json");
      expect(doc).toContain("ledger.json");
    }
    expect(systemMap).toContain("ProjectDevelopmentSelectedEvidenceReaderAdapter");
    expect(systemMap).toContain("proof-owned evidence binding candidate rule");
    expect(systemMap).toContain("does not perform bulk file reading");
    expect(systemMap).toContain("does not return raw content");
    expect(systemMap).toContain("does not bind proof evidence");
    expect(systemMap).toContain("does not write ledger");
    expect(systemMap).toContain("does not close obligations");
    expect(systemMap).not.toContain("proof-owned evidence binding is implemented");
    expect(systemMap).not.toContain("command execution is implemented");
    expect(systemMap).not.toContain("real diff validation is implemented");
    expect(systemMap).not.toContain("real Continuous Integration invocation is implemented");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
  });

  it("keeps new files free of blocked text", async () => {
    const files = [
      ADAPTER_SOURCE_PATH,
      THIS_TEST_PATH,
      resolve(FIXTURE_ROOT, "source.ts"),
      resolve(FIXTURE_ROOT, "config.json"),
      resolve(FIXTURE_ROOT, "status.txt"),
      resolve(FIXTURE_ROOT, "nested/info.txt"),
      resolve(FIXTURE_ROOT, "denied/private.txt"),
      resolve(FIXTURE_ROOT, "directory/.keep"),
      resolve(FIXTURE_ROOT, "oversized.txt")
    ];

    for (const file of files) {
      const content = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_TEXT) {
        expect(content).not.toContain(forbidden);
      }
    }
  });
});
