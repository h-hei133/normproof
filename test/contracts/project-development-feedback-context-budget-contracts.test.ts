import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  HOST_FEEDBACK_CONTRACT_NAME,
  HOST_FEEDBACK_CONTRACT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
  buildProjectDevelopmentFeedbackContextPacket,
  validateProjectDevelopmentFeedbackContextPacket,
  type ContextBudgetPolicy,
  type FeedbackDeltaSummary,
  type GateFeedbackPacket,
  type OmittedContextNote,
  type ProjectDevelopmentFeedbackContextPacket,
  type StableContextReference
} from "../../src/contracts/index.js";
import * as centralContracts from "../../src/contracts/index.js";

const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const ARCHITECTURE_BOUNDARY_TEST_PATH = "test/core/architecture-boundaries.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

type HasExport<T> = T;
type _ContextBudgetPolicyExport = HasExport<ContextBudgetPolicy>;
type _StableContextReferenceExport = HasExport<StableContextReference>;
type _FeedbackDeltaSummaryExport = HasExport<FeedbackDeltaSummary>;
type _OmittedContextNoteExport = HasExport<OmittedContextNote>;
type _ProjectDevelopmentFeedbackContextPacketExport = HasExport<ProjectDevelopmentFeedbackContextPacket>;

const rawCommandOutputSentinel = String.fromCodePoint(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

function validGateFeedbackPacket(): GateFeedbackPacket {
  return {
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId: "packet-one",
    requestId: "request-one",
    runId: "run-one",
    loopId: "loop-one",
    status: "repair_required",
    items: [
      {
        id: "item-one",
        obligationId: "typecheck-evidence",
        severity: "blocking",
        status: "open",
        reasonCode: "missing-typecheck-evidence",
        message: "Typecheck evidence is missing.",
        missingEvidenceIds: ["verification-output"],
        suggestedRepairInstructionIds: ["repair-one"],
        blockingUntilResolved: true,
        source: "gate"
      }
    ],
    repairInstructions: [
      {
        id: "repair-one",
        obligationId: "typecheck-evidence",
        instruction: "Attach compact typecheck evidence pointers.",
        expectedEvidenceIds: ["verification-output"],
        allowedActions: ["attach-evidence-pointers"],
        forbiddenActions: ["attach-raw-output"],
        resumeHint: "Retry after compact evidence pointers are present.",
        requiresHumanApproval: false
      }
    ],
    loopState: {
      loopId: "loop-one",
      iteration: 1,
      satisfiedObligationIds: [],
      openObligationIds: ["typecheck-evidence"],
      blockedObligationIds: [],
      deferredObligationIds: [],
      lastFeedbackPacketId: "packet-one",
      canFinalize: false
    },
    resumePolicy: {
      resumeAllowed: true,
      nextExpectedAction: "provide-verification-evidence",
      requiredEvidenceBeforeRetry: ["verification-output"],
      maxRetryHint: 2,
      humanApprovalRequired: false
    },
    noRuntimeProofBehavior: true
  };
}

function validContextPacket(): ProjectDevelopmentFeedbackContextPacket {
  return {
    contextBudgetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
    contextPacketId: "context-packet-one",
    createdAt: "2026-07-05T00:00:00.000Z",
    policy: {
      policyId: "stable-context-delta",
      currentLevel: "contract-level",
      stableContextMode: "reference-only",
      deltaMode: "compact-delta",
      maxCompactBytes: 8_000,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    stableContext: {
      stableContextId: "stable-context-one",
      profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
      profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
      hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
      referencedContextIds: ["profile-context"]
    },
    delta: {
      deltaId: "delta-one",
      deltaKind: "initial-delta",
      currentPacketId: "packet-one",
      requestId: "request-one",
      runId: "run-one",
      loopId: "loop-one",
      stepIndex: 1,
      openObligationIds: ["typecheck-evidence"],
      changedEvidenceIds: ["verification-output"],
      repairInstructionIds: ["repair-one"],
      omittedContextNoteIds: ["omitted-profile"]
    },
    omittedContextNotes: [
      {
        noteId: "omitted-profile",
        reasonCode: "stable-context-referenced",
        summary: "Stable profile text is referenced by id instead of resent.",
        estimatedBytes: 4096
      }
    ],
    rawContentAllowed: false,
    noRuntimeProofBehavior: true
  };
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("v0.68 - project-development feedback context budget contract", () => {
  it("exports the context budget version from the central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION).toBe("0.68");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION).toBe("0.68");
    expect(centralContracts.validateProjectDevelopmentFeedbackContextPacket).toBeDefined();
    expect(centralContracts.buildProjectDevelopmentFeedbackContextPacket).toBeDefined();
  });

  it("validates a compact context packet", () => {
    const packet = validContextPacket();
    expect(validateProjectDevelopmentFeedbackContextPacket(packet)).toEqual(packet);
  });

  it("requires retry-delta to reference the previous packet id", () => {
    const packet = validContextPacket();
    packet.delta.deltaKind = "retry-delta";
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("previousPacketId");
  });

  it("allows initial-delta without a previous packet id", () => {
    const packet = validContextPacket();
    expect(packet.delta.previousPacketId).toBeUndefined();
    expect(validateProjectDevelopmentFeedbackContextPacket(packet).delta.previousPacketId).toBeUndefined();
  });

  it("rejects unknown fields", () => {
    expect(() => validateProjectDevelopmentFeedbackContextPacket({ ...validContextPacket(), extra: true })).toThrow("unknown field");
  });

  it("rejects duplicate changed evidence ids", () => {
    const packet = validContextPacket();
    packet.delta.changedEvidenceIds = ["verification-output", "verification-output"];
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("duplicate id");
  });

  it("rejects duplicate repair instruction ids", () => {
    const packet = validContextPacket();
    packet.delta.repairInstructionIds = ["repair-one", "repair-one"];
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("duplicate id");
  });

  it("rejects rawContentAllowed true", () => {
    const packet = validContextPacket();
    packet.rawContentAllowed = true;
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("rawContentAllowed");
  });

  it("rejects noRuntimeProofBehavior false", () => {
    const packet = validContextPacket();
    packet.noRuntimeProofBehavior = false;
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("noRuntimeProofBehavior");
  });

  it("rejects raw content sentinel text", () => {
    const packet = validContextPacket();
    packet.omittedContextNotes[0].summary = rawCommandOutputSentinel;
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("raw content sentinel");
  });

  it("rejects oversized packets", () => {
    const packet = validContextPacket();
    packet.policy.maxCompactBytes = 500;
    expect(() => validateProjectDevelopmentFeedbackContextPacket(packet)).toThrow("compact bytes");
  });

  it("builds a context packet from GateFeedbackPacket identity fields", () => {
    const gateFeedbackPacket = validGateFeedbackPacket();
    const contextPacket = buildProjectDevelopmentFeedbackContextPacket({
      contextBudgetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
      gateFeedbackPacket,
      contextPacketId: "context-packet-one",
      stableContextId: "stable-context-one",
      profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
      profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
      deltaKind: "retry-delta",
      previousPacketId: "packet-zero",
      stepIndex: 2,
      changedEvidenceIds: ["verification-output"],
      omittedContextNotes: [],
      maxCompactBytes: 8_000,
      createdAt: "2026-07-05T00:00:00.000Z"
    });

    expect(contextPacket.delta.currentPacketId).toBe(gateFeedbackPacket.packetId);
    expect(contextPacket.delta.requestId).toBe(gateFeedbackPacket.requestId);
    expect(contextPacket.delta.runId).toBe(gateFeedbackPacket.runId);
    expect(contextPacket.delta.loopId).toBe(gateFeedbackPacket.loopId);
    expect(contextPacket.delta.openObligationIds).toEqual(gateFeedbackPacket.loopState.openObligationIds);
    expect(contextPacket.delta.repairInstructionIds).toEqual(["repair-one"]);
  });

  it("does not mutate the input GateFeedbackPacket", () => {
    const gateFeedbackPacket = validGateFeedbackPacket();
    const before = JSON.stringify(gateFeedbackPacket);
    buildProjectDevelopmentFeedbackContextPacket({
      contextBudgetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
      gateFeedbackPacket,
      contextPacketId: "context-packet-one",
      stableContextId: "stable-context-one",
      profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
      profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
      deltaKind: "initial-delta",
      stepIndex: 1,
      changedEvidenceIds: ["verification-output"],
      omittedContextNotes: [],
      maxCompactBytes: 8_000,
      createdAt: "2026-07-05T00:00:00.000Z"
    });

    expect(JSON.stringify(gateFeedbackPacket)).toBe(before);
  });

  it("updates the capability map for the context budget policy and corrected profile path", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const correctedProfilePath = "norm-packs/project-development-v0/feedback-profile.json";

    expect(map).toContain("## Context Budget Policy Capability");
    expect(map).toContain(correctedProfilePath);
    await expect(readFile(correctedProfilePath, "utf8")).resolves.toContain(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID);
    expect(map).not.toContain("norm-packs/project-development-feedback-v0.json");
    expect(map).toMatch(/\|\s*ContextBudgetPolicy\s*\|[^\n]+\|\s*implemented\s*\|/);
    expect(map).toMatch(/\|\s*explicit Key-Value Cache friendly context policy\s*\|[^\n]+\|\s*implemented\s*\|/);
    expect(map).not.toMatch(/\|\s*explicit Key-Value Cache friendly context policy\s*\|[^\n]+\|\s*not implemented\s*\|/);
  });

  it("keeps v0.66 structure lock and architecture-boundary guards intact", async () => {
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const architectureBoundaryTest = await readFile(ARCHITECTURE_BOUNDARY_TEST_PATH, "utf8");

    expect(structure).toContain("v0.66 controlled scaffold structure cleanup is complete");
    expect(architectureBoundaryTest).toContain("controlled scaffold final structure lock");
    expect(architectureBoundaryTest).toContain("Runtime must not import adapters");
    expect(architectureBoundaryTest).toContain("Contracts must not import core");
    expect(architectureBoundaryTest).toContain("Policy must not import runtime");
  });

  it("keeps benchmark totals stable without hidden benchmark setup", async () => {
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    const source = await readFile("test/contracts/project-development-feedback-context-budget-contracts.test.ts", "utf8");
    const hiddenSetupPatterns = [
      ["test", "benchmark", "generated"].join("/"),
      ["benchmark", "runners"].join("/"),
      ["runSoftware", "SidecarBenchmark"].join(""),
      ["runCross", "DomainBenchmark"].join("")
    ];

    expect(softwareSummary.totalCaseCount).toBe(6);
    expect(softwareSummary.provenCount).toBe(2);
    expect(softwareSummary.notProvenCount).toBe(3);
    expect(softwareSummary.failedCount).toBe(1);
    expect(crossDomainSummary.totalCaseCount).toBe(23);
    expect(crossDomainSummary.provenCount).toBe(4);
    expect(crossDomainSummary.notProvenCount).toBe(18);
    expect(crossDomainSummary.failedCount).toBe(1);
    for (const pattern of hiddenSetupPatterns) {
      expect(source).not.toContain(pattern);
    }
  });
});
