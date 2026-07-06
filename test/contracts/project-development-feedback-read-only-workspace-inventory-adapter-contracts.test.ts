import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  auditReadOnlyWorkspaceInventoryAdapterSafety,
  parseReadOnlyWorkspaceInventoryAdapterPolicyText,
  parseReadOnlyWorkspaceInventoryAdapterRequestText,
  parseReadOnlyWorkspaceInventoryAdapterResultText,
  parseReadOnlyWorkspaceInventorySafetyAuditResultText,
  validateReadOnlyWorkspaceInventoryAdapterPolicy,
  validateReadOnlyWorkspaceInventoryAdapterRequest,
  validateReadOnlyWorkspaceInventoryAdapterResult,
  validateReadOnlyWorkspaceInventoryItem,
  validateReadOnlyWorkspaceInventorySafetyAuditResult,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem,
  type ReadOnlyWorkspaceInventorySafetyAuditResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const CONTRACT_SOURCE_PATH =
  "src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.ts";
const THIS_TEST_PATH = "test/contracts/project-development-feedback-read-only-workspace-inventory-adapter-contracts.test.ts";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const SYSTEM_MAP_PATH = "docs/architecture/current-implementation-system-map.md";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

type HasExport<T> = T;
type _PolicyExport = HasExport<ReadOnlyWorkspaceInventoryAdapterPolicy>;
type _RequestExport = HasExport<ReadOnlyWorkspaceInventoryAdapterRequest>;
type _ItemExport = HasExport<ReadOnlyWorkspaceInventoryItem>;
type _ResultExport = HasExport<ReadOnlyWorkspaceInventoryAdapterResult>;
type _AuditExport = HasExport<ReadOnlyWorkspaceInventorySafetyAuditResult>;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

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

function policy(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterPolicy> = {}): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    policyId: "inventory_policy_v077",
    workspaceRootId: "workspace_root_alpha",
    allowedPathPatterns: ["src/**", "test/**", "docs/**"],
    deniedPathPatterns: ["secrets/**"],
    maxInventoryItems: 5,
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

function request(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterRequest> = {}): ReadOnlyWorkspaceInventoryAdapterRequest {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    requestId: "inventory_request_v077",
    runId: "run_alpha",
    sessionId: "session_alpha",
    loopId: "loop_alpha",
    policyId: "inventory_policy_v077",
    workspaceObservationRequestId: "workspace_request_v074",
    requestedPaths: ["src/contracts/index.ts", THIS_TEST_PATH],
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

function result(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterResult> = {}): ReadOnlyWorkspaceInventoryAdapterResult {
  const items = overrides.items ?? [item("item_src_index", "src/contracts/index.ts")];
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_v077",
    requestId: "inventory_request_v077",
    policyId: "inventory_policy_v077",
    status: "passed",
    items,
    acceptedItemIds: items.filter((candidate) => candidate.status === "accepted").map((candidate) => candidate.itemId),
    deniedItemIds: items.filter((candidate) => candidate.status === "denied").map((candidate) => candidate.itemId),
    missingItemIds: items.filter((candidate) => candidate.status === "missing").map((candidate) => candidate.itemId),
    oversizedItemIds: items.filter((candidate) => candidate.status === "oversized").map((candidate) => candidate.itemId),
    unknownItemIds: items.filter((candidate) => candidate.status === "unknown").map((candidate) => candidate.itemId),
    metadataByteEstimate: 2_000,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function auditResult(overrides: Partial<ReadOnlyWorkspaceInventorySafetyAuditResult> = {}): ReadOnlyWorkspaceInventorySafetyAuditResult {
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

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, implementedStatus: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\|[^\\n]+\\|\\s*${implementedStatus}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${implementedStatus}`).toMatch(pattern);
}

describe("v0.77 - project development feedback read-only workspace inventory adapter contracts", () => {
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

  it("exports the v0.77 version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION).toBe("0.77");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION
    );
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterPolicy).toBe(validateReadOnlyWorkspaceInventoryAdapterPolicy);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterRequest).toBe(validateReadOnlyWorkspaceInventoryAdapterRequest);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryItem).toBe(validateReadOnlyWorkspaceInventoryItem);
    expect(centralContracts.validateReadOnlyWorkspaceInventoryAdapterResult).toBe(validateReadOnlyWorkspaceInventoryAdapterResult);
    expect(centralContracts.validateReadOnlyWorkspaceInventorySafetyAuditResult).toBe(validateReadOnlyWorkspaceInventorySafetyAuditResult);
    expect(centralContracts.auditReadOnlyWorkspaceInventoryAdapterSafety).toBe(auditReadOnlyWorkspaceInventoryAdapterSafety);
  });

  it("validates policy, request, declared item, result, audit result, and parser functions", () => {
    expect(validateReadOnlyWorkspaceInventoryAdapterPolicy(policy()).policyId).toBe("inventory_policy_v077");
    expect(validateReadOnlyWorkspaceInventoryAdapterRequest(request()).requestId).toBe("inventory_request_v077");
    expect(validateReadOnlyWorkspaceInventoryItem(item("item_src_index", "src/contracts/index.ts")).itemId).toBe("item_src_index");
    expect(validateReadOnlyWorkspaceInventoryAdapterResult(result()).resultId).toBe("inventory_result_v077");
    expect(validateReadOnlyWorkspaceInventorySafetyAuditResult(auditResult()).status).toBe("passed");
    expect(parseReadOnlyWorkspaceInventoryAdapterPolicyText(JSON.stringify(policy())).policyId).toBe("inventory_policy_v077");
    expect(parseReadOnlyWorkspaceInventoryAdapterRequestText(JSON.stringify(request())).requestId).toBe("inventory_request_v077");
    expect(parseReadOnlyWorkspaceInventoryAdapterResultText(JSON.stringify(result())).resultId).toBe("inventory_result_v077");
    expect(parseReadOnlyWorkspaceInventorySafetyAuditResultText(JSON.stringify(auditResult())).status).toBe("passed");
  });

  it("validates normal denied, missing, oversized, and unknown declared item states", () => {
    const normalItems = [
      item("item_denied", "secrets/config.json", { status: "denied", deniedReason: "denied_pattern" }),
      item("item_missing", "docs/missing.md", {
        exists: false,
        declaredSizeBytes: 0,
        hashStrategy: "none",
        hashValue: "",
        status: "missing"
      }),
      item("item_oversized", "test/large.test.ts", {
        declaredSizeBytes: 100_000,
        status: "oversized",
        deniedReason: "over_metadata_limit"
      }),
      item("item_unknown", "docs/unknown.md", {
        itemKind: "unknown",
        exists: false,
        declaredSizeBytes: 0,
        hashStrategy: "none",
        hashValue: "",
        status: "unknown",
        deniedReason: "unsupported_kind"
      })
    ];
    expect(normalItems.map((candidate) => validateReadOnlyWorkspaceInventoryItem(candidate).status)).toEqual([
      "denied",
      "missing",
      "oversized",
      "unknown"
    ]);
  });

  it.each([
    {
      name: "unknown fields",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy(Object.assign(policy(), { extra: true })),
      message: "unknown field"
    },
    {
      name: "duplicate requested paths",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterRequest(request({ requestedPaths: ["src/a.ts", "src/a.ts"] })),
      message: "duplicate"
    },
    {
      name: "duplicate result item ids",
      validate: () =>
        validateReadOnlyWorkspaceInventoryAdapterResult(
          result({
            items: [
              item("item_src_index", "src/contracts/index.ts"),
              item("item_src_index", THIS_TEST_PATH)
            ]
          })
        ),
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy({ ...policy(), policyId: "Invalid Policy" }),
      message: "compact identifier"
    },
    {
      name: "invalid itemKind values",
      validate: () => validateReadOnlyWorkspaceInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), itemKind: "socket" }),
      message: "itemKind"
    },
    {
      name: "invalid status values",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterResult({ ...result(), status: "done" }),
      message: "status"
    },
    {
      name: "invalid hashStrategy values",
      validate: () => validateReadOnlyWorkspaceInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), hashStrategy: "sha1" }),
      message: "hashStrategy"
    },
    {
      name: "invalid deniedReason values",
      validate: () => validateReadOnlyWorkspaceInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), deniedReason: "policy" }),
      message: "deniedReason"
    },
    {
      name: "rawContentAllowed true",
      validate: () => validateReadOnlyWorkspaceInventoryItem({ ...item("item_src_index", "src/contracts/index.ts"), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "followSymlinksAllowed true",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy({ ...policy(), followSymlinksAllowed: true }),
      message: "followSymlinksAllowed"
    },
    {
      name: "fileBodyReadingAllowed true",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy({ ...policy(), fileBodyReadingAllowed: true }),
      message: "fileBodyReadingAllowed"
    },
    {
      name: "proofArtifactWritingAllowed true",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy({ ...policy(), proofArtifactWritingAllowed: true }),
      message: "proofArtifactWritingAllowed"
    },
    {
      name: "pathContainmentRequired false",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterPolicy({ ...policy(), pathContainmentRequired: false }),
      message: "pathContainmentRequired"
    },
    {
      name: "false currentBehaviorUnchanged",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterRequest({ ...request(), currentBehaviorUnchanged: false }),
      message: "currentBehaviorUnchanged"
    },
    {
      name: "false proofSurfaceBehaviorUnchanged",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterRequest({ ...request(), proofSurfaceBehaviorUnchanged: false }),
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "false noRuntimeProofBehavior",
      validate: () => validateReadOnlyWorkspaceInventoryAdapterRequest({ ...request(), noRuntimeProofBehavior: false }),
      message: "noRuntimeProofBehavior"
    },
    {
      name: "raw content carrier field names",
      validate: () => validateReadOnlyWorkspaceInventoryItem(Object.assign(item("item_raw_field", "src/index.ts"), { fileBody: "hidden" })),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_raw_sentinel", "src/index.ts", { hashValue: rawContentSentinel() })),
      message: "raw content sentinel"
    },
    {
      name: "proof evidence claims",
      validate: () => validateReadOnlyWorkspaceInventorySafetyAuditResult(auditResult({ notes: ["metadata is proof evidence"] })),
      message: "proof evidence"
    },
    {
      name: "obligation closure claims",
      validate: () => validateReadOnlyWorkspaceInventorySafetyAuditResult(auditResult({ notes: ["obligations are closed"] })),
      message: "obligations"
    },
    {
      name: "real task completion claims",
      validate: () => validateReadOnlyWorkspaceInventorySafetyAuditResult(auditResult({ notes: ["real task completion"] })),
      message: "real task"
    },
    {
      name: "parent traversal path markers",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_escape", "src/index.ts", { normalizedPath: "src/../secret.txt" })),
      message: "parent traversal"
    },
    {
      name: "absolute path markers",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_absolute", "src/index.ts", { normalizedPath: "/tmp/secret.txt" })),
      message: "absolute path"
    },
    {
      name: "negative declaredSizeBytes",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_negative", "src/index.ts", { declaredSizeBytes: -1 })),
      message: "declaredSizeBytes"
    },
    {
      name: "hashValue with hashStrategy none",
      validate: () =>
        validateReadOnlyWorkspaceInventoryItem(
          item("item_hash_none", "src/index.ts", { hashStrategy: "none", hashValue: "item_hash_none_hash" })
        ),
      message: "hashValue"
    },
    {
      name: "accepted symlink item",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_symlink", "docs/link", { itemKind: "symlink" })),
      message: "symlink"
    },
    {
      name: "denied item with deniedReason none",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_denied_none", "secrets/config.json", { status: "denied" })),
      message: "deniedReason"
    },
    {
      name: "missing item with exists true",
      validate: () => validateReadOnlyWorkspaceInventoryItem(item("item_missing_exists", "docs/missing.md", { status: "missing" })),
      message: "exists"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it("audits compact metadata as passed, partial, blocked, and failed without workspace side effects", () => {
    const acceptedItems = [
      item("item_src_index", "src/contracts/index.ts"),
      item("item_contract_test", THIS_TEST_PATH)
    ];
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(policy(), request(), result({ items: acceptedItems }))).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
      status: "passed",
      checkedItemIds: ["item_src_index", "item_contract_test"],
      acceptedItemIds: ["item_src_index", "item_contract_test"],
      deniedItemIds: [],
      missingItemIds: [],
      overLimitItemIds: []
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterSafety(
        policy(),
        request(),
        result({
          status: "partial",
          items: [
            acceptedItems[0]!,
            item("item_missing", THIS_TEST_PATH, {
              exists: false,
              declaredSizeBytes: 0,
              hashStrategy: "none",
              hashValue: "",
              status: "missing"
            })
          ]
        })
      )
    ).toMatchObject({
      status: "partial",
      acceptedItemIds: ["item_src_index"],
      missingItemIds: ["item_missing"]
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterSafety(
        policy(),
        request({ requestedPaths: ["secrets/config.json"] }),
        result({
          status: "blocked",
          items: [item("item_denied", "secrets/config.json", { status: "denied", deniedReason: "denied_pattern" })]
        })
      )
    ).toMatchObject({
      status: "blocked",
      deniedItemIds: ["item_denied"],
      policyViolationItemIds: ["item_denied"]
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterSafety(
        policy(),
        request({ requestedPaths: ["docs/link"] }),
        result({
          status: "blocked",
          items: [item("item_symlink", "docs/link", { itemKind: "symlink", status: "denied", deniedReason: "symlink_not_allowed" })]
        })
      )
    ).toMatchObject({
      status: "blocked",
      symlinkItemIds: ["item_symlink"]
    });

    const escapeResult = clone(result({ items: [item("item_escape", "src/index.ts")] }));
    escapeResult.items[0]!.normalizedPath = "../secret.txt";
    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(policy(), request({ requestedPaths: ["src/index.ts"] }), escapeResult)).toMatchObject({
      status: "blocked",
      pathEscapeItemIds: ["item_escape"]
    });

    expect(
      auditReadOnlyWorkspaceInventoryAdapterSafety(
        policy(),
        request({ requestedPaths: ["src/index.ts"] }),
        result({
          items: [
            item("item_src_index", "src/index.ts"),
            item("item_src_index", "src/index.ts")
          ]
        })
      )
    ).toMatchObject({
      status: "failed",
      checkedItemIds: ["item_src_index"],
      overLimitItemIds: ["item_src_index"]
    });

    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(policy(), request(), result({ requestId: "different_request" }))).toMatchObject({
      status: "failed",
      notes: expect.arrayContaining(["request_id_mismatch"])
    });

    expect(auditReadOnlyWorkspaceInventoryAdapterSafety(policy({ maxMetadataBytes: 10 }), request(), result({ items: acceptedItems }))).toMatchObject({
      status: "failed",
      overLimitItemIds: ["metadata_byte_estimate"]
    });
  });

  it("documents v0.77 capability status while preserving not-implemented runtime gaps", async () => {
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const systemMap = await readFile(SYSTEM_MAP_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(capabilityMap, "read-only workspace inventory adapter contract", "implemented");
    expectCapabilityStatus(capabilityMap, "read-only workspace inventory adapter safety audit", "implemented");
    for (const capability of [
      "production active runtime loop",
      "real command execution adapter",
      "real file scanning adapter",
      "real file reading adapter",
      "real diff validation adapter",
      "real Continuous Integration invocation",
      "feedback metadata as proof evidence",
      "controlled scaffold metadata as proof evidence",
      "full database-development source pack",
      "full academic-research source pack",
      "full reverse-research source pack"
    ]) {
      expectCapabilityStatus(capabilityMap, capability, "not implemented");
    }

    expect(systemMap).toContain("v0.72-v0.79");
    expect(systemMap).toContain("ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterContract");
    expect(systemMap).toContain("ProjectDevelopmentReadOnlyWorkspaceInventorySafetyAudit");
    expect(systemMap).toContain("ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness");
    expect(systemMap).toContain("metadata cannot close obligations");
    expect(systemMap).toContain("metadata cannot finalize completion");
    expect(systemMap).not.toContain("read-only workspace inventory adapter contract\n- real command execution adapter");

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);
  });

  it("keeps read-only inventory metadata out of proof evidence surfaces and reserved wording out of new files", async () => {
    await expectFeedbackMetadataExcluded([
      "inventory_policy_v077",
      "inventory_request_v077",
      "inventory_result_v077",
      "item_src_index",
      "item_contract_test",
      "workspace_root_alpha"
    ]);

    const reservedWords = [
      [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
      [114, 111, 117, 116, 101],
      [104, 101, 97, 118, 121, 32, 100, 101, 112, 101, 110, 100, 101, 110, 99, 121]
    ].map((codePoints) => String.fromCodePoint(...codePoints));
    for (const path of [CONTRACT_SOURCE_PATH, THIS_TEST_PATH]) {
      const content = await readFile(resolve(path), "utf8");
      for (const reserved of reservedWords) {
        expect(content.includes(reserved), `${path} must not contain reserved wording`).toBe(false);
      }
    }
  });
});
