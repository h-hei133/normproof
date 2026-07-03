import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../../src/contracts/proof/host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION,
  runProjectDevelopmentFeedbackExchange,
  type ProjectDevelopmentFeedbackExchangeInput
} from "../../src/contracts/proof/project-development-feedback/exchange-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
  buildProjectDevelopmentFeedbackPacket
} from "../../src/contracts/proof/project-development-feedback/packet-builder.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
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

function makeRepairedRequest(fixture: ProjectDevelopmentFeedbackPacketFixture): HostStepRequest {
  const request = clone(fixture.hostStepRequest);
  const requiredEvidenceIds = new Set(fixture.gateFeedbackPacket.resumePolicy.requiredEvidenceBeforeRetry);
  const repairedObligationIds = new Set(fixture.gateFeedbackPacket.loopState.openObligationIds);

  request.requestId = "project-development-request-2";
  request.stepIndex = fixture.hostStepRequest.stepIndex + 1;
  request.evidenceSummary = request.evidenceSummary.map((entry) =>
    requiredEvidenceIds.has(entry.evidenceId) ? { ...entry, present: true, status: "present", estimatedBytes: 64 } : entry
  );
  request.openObligationIds = request.openObligationIds.filter((obligationId) => !repairedObligationIds.has(obligationId));
  request.hostClaim = {
    completionClaimed: false,
    claimStatus: "partial",
    summary: "Compact verification evidence is now present."
  };
  request.createdAt = "2026-07-03T00:01:00.000Z";
  return request;
}

function exchangeInput(
  fixture: ProjectDevelopmentFeedbackPacketFixture,
  profile: ProjectDevelopmentFeedbackProfile
): ProjectDevelopmentFeedbackExchangeInput {
  return {
    harnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION,
    profile,
    initialRequest: fixture.hostStepRequest,
    repairedRequest: makeRepairedRequest(fixture),
    sourceTemplateIds: fixture.sourceTemplateIds,
    repairPacketId: fixture.gateFeedbackPacket.packetId,
    continuePacketId: "project-development-packet-2",
    repairIteration: fixture.gateFeedbackPacket.loopState.iteration,
    continueIteration: fixture.gateFeedbackPacket.loopState.iteration + 1,
    maxRetryHint: fixture.gateFeedbackPacket.resumePolicy.maxRetryHint
  };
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

describe("v0.48.1 - project development feedback exchange harness cleanup", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-exchange-harness.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports harness version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION).toBe("0.48.1");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION).toBe("0.47");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION).toBe("0.45");
    expect(HOST_FEEDBACK_CONTRACT_VERSION).toBe("0.44.1");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION
    );
    expect(centralContracts.runProjectDevelopmentFeedbackExchange).toBe(runProjectDevelopmentFeedbackExchange);
  });

  it("runs a deterministic repair-to-continue exchange", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const input = exchangeInput(fixture, profile);
    const result = runProjectDevelopmentFeedbackExchange(input);
    const builderPacket = buildProjectDevelopmentFeedbackPacket({
      builderVersion: PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION,
      request: fixture.hostStepRequest,
      profile,
      packetId: fixture.gateFeedbackPacket.packetId,
      sourceTemplateIds: fixture.sourceTemplateIds,
      iteration: fixture.gateFeedbackPacket.loopState.iteration,
      maxRetryHint: fixture.gateFeedbackPacket.resumePolicy.maxRetryHint
    });

    expect(validateHostStepRequest(fixture.hostStepRequest)).toEqual(fixture.hostStepRequest);
    expect(validateGateFeedbackPacket(fixture.gateFeedbackPacket)).toEqual(fixture.gateFeedbackPacket);
    expect(result.harnessVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION);
    expect(result.repairPacket).toEqual(builderPacket);
    expect(result.repairPacket.status).toBe("repair_required");
    expect(result.repairPacket.loopState.canFinalize).toBe(false);
    expect(result.requiredEvidenceIds).toEqual(result.repairPacket.resumePolicy.requiredEvidenceBeforeRetry);

    expect(validateGateFeedbackPacket(result.continuePacket)).toEqual(result.continuePacket);
    expect(result.continuePacket.packetId).toBe(input.continuePacketId);
    expect(result.continuePacket.requestId).toBe(input.repairedRequest.requestId);
    expect(result.continuePacket.runId).toBe(input.repairedRequest.runId);
    expect(result.continuePacket.loopId).toBe(input.repairedRequest.loopId);
    expect(result.continuePacket.status).toBe("continue_allowed");
    expect(result.continuePacket.loopState.canFinalize).toBe(true);
    expect(result.continuePacket.items).toEqual([]);
    expect(result.continuePacket.repairInstructions).toEqual([]);
    expect(result.continuePacket.loopState.satisfiedObligationIds).toEqual(result.repairPacket.loopState.openObligationIds);
    expect(result.continuePacket.loopState.openObligationIds).toEqual([]);
    expect(result.continuePacket.resumePolicy.requiredEvidenceBeforeRetry).toEqual([]);
    expect(result.continuePacket.resumePolicy.nextExpectedAction).toBe("finalize_or_continue");
  });

  it.each([
    {
      name: "unsupported harnessVersion",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.harnessVersion = "0.48" as "0.48.1";
      },
      message: "harnessVersion"
    },
    {
      name: "continueIteration equal to repairIteration",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.continueIteration = input.repairIteration;
      },
      message: "continueIteration"
    },
    {
      name: "continueIteration less than repairIteration",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.continueIteration = input.repairIteration - 1;
      },
      message: "continueIteration"
    },
    {
      name: "runId mismatch",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.runId = "project-development-run-2";
      },
      message: "runId"
    },
    {
      name: "loopId mismatch",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.loopId = "project-development-loop-2";
      },
      message: "loopId"
    },
    {
      name: "stepIndex not increased",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.stepIndex = input.initialRequest.stepIndex;
      },
      message: "stepIndex"
    },
    {
      name: "required evidence not present",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.evidenceSummary = input.repairedRequest.evidenceSummary.map((entry) =>
          entry.evidenceId === "typecheck_command" ? { ...entry, present: false, status: "missing", estimatedBytes: 0 } : entry
        );
      },
      message: "required evidence"
    },
    {
      name: "repaired obligation still open",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.openObligationIds = ["typecheck_evidence_present"];
      },
      message: "repaired obligation"
    },
    {
      name: "remaining unrelated open obligation",
      update: (input: ProjectDevelopmentFeedbackExchangeInput) => {
        input.repairedRequest.openObligationIds = ["contract_impact_checked"];
      },
      message: "open obligations"
    }
  ])("rejects repairedRequest with $name", async ({ update, message }) => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const input = exchangeInput(fixture, profile);
    update(input);
    expect(() => runProjectDevelopmentFeedbackExchange(input)).toThrow(message);
  });

  it("does not enter tracked benchmark ledger or context-bundle proof surfaces", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const result = runProjectDevelopmentFeedbackExchange(exchangeInput(fixture, profile));
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION,
      fixture.fixtureId,
      fixture.profileId,
      ...fixture.sourceTemplateIds,
      fixture.hostStepRequest.requestId,
      fixture.hostStepRequest.runId,
      fixture.hostStepRequest.loopId,
      result.continuePacket.requestId,
      result.repairPacket.packetId,
      result.continuePacket.packetId,
      ...result.repairPacket.items.map((item) => item.id),
      ...result.repairPacket.repairInstructions.map((repair) => repair.id)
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
