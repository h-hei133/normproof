import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../../src/contracts/proof/host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
  buildProjectDevelopmentFeedbackPacket,
  type ProjectDevelopmentFeedbackPacketBuildInput
} from "../../src/contracts/proof/project-development-feedback/packet-builder.js";
import {
  parseProjectDevelopmentFeedbackProfileText,
  type ProjectDevelopmentFeedbackProfile
} from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";

const fixturePath = "test/fixtures/project-development-feedback/missing-verification-evidence-packet.json";
const profilePath = "norm-packs/project-development-v0/feedback-profile.json";

type ProjectDevelopmentFeedbackPacketFixture = {
  fixtureVersion: "0.46";
  fixtureId: "project-development-missing-verification-evidence";
  profileId: "project-development-feedback-v0";
  profileVersion: "0.45";
  hostFeedbackContractVersion: "0.44.1";
  noRuntimeProofBehavior: true;
  currentBenchmarkTotalsUnchanged: true;
  sourceTemplateIds: string[];
  hostStepRequest: HostStepRequest;
  gateFeedbackPacket: GateFeedbackPacket;
};

async function readFixture(): Promise<ProjectDevelopmentFeedbackPacketFixture> {
  return JSON.parse(await readFile(resolve(fixturePath), "utf8")) as ProjectDevelopmentFeedbackPacketFixture;
}

async function readProfile(): Promise<ProjectDevelopmentFeedbackProfile> {
  return parseProjectDevelopmentFeedbackProfileText(await readFile(resolve(profilePath), "utf8"));
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function collectRequiredEvidence(value: unknown, output: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectRequiredEvidence(item, output);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value)) {
    if (key === "requiredEvidence") {
      if (typeof nested === "string") output.add(nested);
      if (Array.isArray(nested)) {
        for (const item of nested) {
          if (typeof item === "string") output.add(item);
        }
      }
    }
    collectRequiredEvidence(nested, output);
  }
}

async function generatedArtifactDirs(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true }).catch((error: unknown) => {
    throw new Error(`Expected tracked generated artifacts at ${root}; run benchmark commands explicitly if they are missing. Cause: ${String(error)}`);
  });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => join(root, entry.name, "artifacts")).sort();
}

function buildInput(
  fixture: ProjectDevelopmentFeedbackPacketFixture,
  profile: ProjectDevelopmentFeedbackProfile
): ProjectDevelopmentFeedbackPacketBuildInput {
  return {
    builderVersion: PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
    request: fixture.hostStepRequest,
    profile,
    packetId: fixture.gateFeedbackPacket.packetId,
    sourceTemplateIds: fixture.sourceTemplateIds,
    iteration: fixture.gateFeedbackPacket.loopState.iteration,
    maxRetryHint: fixture.gateFeedbackPacket.resumePolicy.maxRetryHint
  };
}

describe("v0.47 - project development feedback packet builder", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-packet-builder.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports builder version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION).toBe("0.47");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION);
    expect(centralContracts.buildProjectDevelopmentFeedbackPacket).toBe(buildProjectDevelopmentFeedbackPacket);
  });

  it("builds the v0.46 fixture packet deterministically", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const packet = buildProjectDevelopmentFeedbackPacket(buildInput(fixture, profile));

    expect(validateHostStepRequest(fixture.hostStepRequest)).toEqual(fixture.hostStepRequest);
    expect(validateGateFeedbackPacket(fixture.gateFeedbackPacket)).toEqual(fixture.gateFeedbackPacket);
    expect(validateGateFeedbackPacket(packet)).toEqual(packet);
    expect(packet).toEqual(fixture.gateFeedbackPacket);
    expect(packet.requestId).toBe(fixture.hostStepRequest.requestId);
    expect(packet.runId).toBe(fixture.hostStepRequest.runId);
    expect(packet.loopId).toBe(fixture.hostStepRequest.loopId);
    expect(packet.status).toBe("repair_required");
    expect(packet.loopState.canFinalize).toBe(false);
    expect(packet.repairInstructions).toHaveLength(fixture.sourceTemplateIds.length);
    expect(packet.resumePolicy.requiredEvidenceBeforeRetry).toEqual([
      "typecheck_command",
      "typecheck_exit_code",
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
  });

  it.each([
    {
      name: "unsupported builderVersion",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => ({
        ...buildInput(fixture, profile),
        builderVersion: "0.46" as "0.47"
      }),
      message: "builderVersion"
    },
    {
      name: "empty sourceTemplateIds",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => ({
        ...buildInput(fixture, profile),
        sourceTemplateIds: []
      }),
      message: "sourceTemplateIds must not be empty"
    },
    {
      name: "duplicate sourceTemplateIds",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => ({
        ...buildInput(fixture, profile),
        sourceTemplateIds: [fixture.sourceTemplateIds[0]!, fixture.sourceTemplateIds[0]!]
      }),
      message: "duplicate sourceTemplateIds"
    },
    {
      name: "unknown sourceTemplateIds",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => ({
        ...buildInput(fixture, profile),
        sourceTemplateIds: ["missing_unknown_evidence"]
      }),
      message: "unknown sourceTemplateIds"
    },
    {
      name: "closed obligation",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => {
        const request = clone(fixture.hostStepRequest);
        request.openObligationIds = request.openObligationIds.filter((id) => id !== "typecheck_evidence_present");
        return {
          ...buildInput(fixture, profile),
          request,
          sourceTemplateIds: ["missing_typecheck_evidence"]
        };
      },
      message: "not open"
    },
    {
      name: "missing evidence not missing",
      update: async (fixture: ProjectDevelopmentFeedbackPacketFixture, profile: ProjectDevelopmentFeedbackProfile) => {
        const request = clone(fixture.hostStepRequest);
        request.evidenceSummary = request.evidenceSummary.map((entry) =>
          entry.evidenceId === "typecheck_command" ? { ...entry, present: true, status: "present" } : entry
        );
        return {
          ...buildInput(fixture, profile),
          request,
          sourceTemplateIds: ["missing_typecheck_evidence"]
        };
      },
      message: "missing evidence"
    }
  ])("rejects $name", async ({ update, message }) => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const input = await update(fixture, profile);
    expect(() => buildProjectDevelopmentFeedbackPacket(input)).toThrow(message);
  });

  it("does not enter tracked benchmark ledger or context-bundle proof surfaces", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const packet = buildProjectDevelopmentFeedbackPacket(buildInput(fixture, profile));
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
      fixture.fixtureId,
      fixture.profileId,
      ...fixture.sourceTemplateIds,
      fixture.hostStepRequest.requestId,
      fixture.hostStepRequest.runId,
      fixture.hostStepRequest.loopId,
      packet.packetId,
      ...packet.items.map((item) => item.id),
      ...packet.repairInstructions.map((repair) => repair.id)
    ]);

    const artifactDirs = [
      ...(await generatedArtifactDirs(resolve("test/benchmark/generated/cases"))),
      ...(await generatedArtifactDirs(resolve("test/benchmark/generated/cross-domain")))
    ];
    expect(artifactDirs.length).toBeGreaterThan(0);

    for (const artifactDir of artifactDirs) {
      const ledger = JSON.parse(await readFile(join(artifactDir, "ledger.json"), "utf8")) as {
        evidenceRegistry?: { items?: Array<{ id?: string }> };
        evidenceBindings?: Array<{ evidenceId?: string; evidenceIds?: string[] }>;
      };
      const ledgerSurfaceIds = new Set([
        ...(ledger.evidenceRegistry?.items ?? []).map((item) => item.id).filter((id): id is string => typeof id === "string"),
        ...(ledger.evidenceBindings ?? []).flatMap((binding) => [
          ...(typeof binding.evidenceId === "string" ? [binding.evidenceId] : []),
          ...(binding.evidenceIds ?? [])
        ])
      ]);

      const contextBundle = JSON.parse(await readFile(join(artifactDir, "context-bundle.json"), "utf8")) as {
        evidenceCards?: Array<{ evidenceId?: string; closesOrSupportsIds?: string[] }>;
      };
      const requiredEvidence = new Set<string>();
      collectRequiredEvidence(contextBundle, requiredEvidence);
      const evidenceCardSurfaceIds = new Set(
        (contextBundle.evidenceCards ?? []).flatMap((card) => [
          ...(typeof card.evidenceId === "string" ? [card.evidenceId] : []),
          ...(card.closesOrSupportsIds ?? [])
        ])
      );

      for (const forbiddenId of forbiddenIds) {
        expect(ledgerSurfaceIds.has(forbiddenId), `${artifactDir} ledger ${forbiddenId}`).toBe(false);
        expect(evidenceCardSurfaceIds.has(forbiddenId), `${artifactDir} context evidenceCards ${forbiddenId}`).toBe(false);
        expect(requiredEvidence.has(forbiddenId), `${artifactDir} context requiredEvidence ${forbiddenId}`).toBe(false);
      }
    }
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
