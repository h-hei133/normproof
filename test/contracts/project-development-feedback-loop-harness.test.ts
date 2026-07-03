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
  PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION
} from "../../src/contracts/proof/project-development-feedback/exchange-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
  runProjectDevelopmentFeedbackLoop,
  type ProjectDevelopmentFeedbackLoopInput
} from "../../src/contracts/proof/project-development-feedback/loop-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION
} from "../../src/contracts/proof/project-development-feedback/packet-builder.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
  parseProjectDevelopmentFeedbackProfileText,
  validateProjectDevelopmentFeedbackProfile,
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

function markEvidencePresent(request: HostStepRequest, evidenceIds: string[]): void {
  const presentIds = new Set(evidenceIds);
  request.evidenceSummary = request.evidenceSummary.map((entry) =>
    presentIds.has(entry.evidenceId) ? { ...entry, present: true, status: "present", estimatedBytes: 64 } : entry
  );
}

function makeStep2(fixture: ProjectDevelopmentFeedbackPacketFixture): HostStepRequest {
  const request = clone(fixture.hostStepRequest);
  request.requestId = "project-development-request-2";
  request.stepIndex = fixture.hostStepRequest.stepIndex + 1;
  request.createdAt = "2026-07-03T00:01:00.000Z";
  request.hostClaim = {
    completionClaimed: false,
    claimStatus: "partial",
    summary: "Compact typecheck evidence is present."
  };
  markEvidencePresent(request, ["typecheck_command", "typecheck_exit_code"]);
  request.openObligationIds = ["test_evidence_present", "benchmark_evidence_present"];
  return request;
}

function makeStep3(fixture: ProjectDevelopmentFeedbackPacketFixture): HostStepRequest {
  const request = makeStep2(fixture);
  request.requestId = "project-development-request-3";
  request.stepIndex += 1;
  request.createdAt = "2026-07-03T00:02:00.000Z";
  request.hostClaim = {
    completionClaimed: true,
    claimStatus: "complete",
    summary: "Compact verification evidence is present."
  };
  markEvidencePresent(request, ["test_command", "test_exit_code", "benchmark_command", "benchmark_exit_code"]);
  request.openObligationIds = [];
  return request;
}

function loopInput(
  fixture: ProjectDevelopmentFeedbackPacketFixture,
  profile: ProjectDevelopmentFeedbackProfile
): ProjectDevelopmentFeedbackLoopInput {
  return {
    loopHarnessVersion: PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
    profile,
    requests: [fixture.hostStepRequest, makeStep2(fixture), makeStep3(fixture)],
    packetIdPrefix: "project-development-packet-",
    firstIteration: fixture.gateFeedbackPacket.loopState.iteration,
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

describe("v0.49 - project development feedback loop harness", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-loop-harness.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports loop harness version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION).toBe("0.49");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_EXCHANGE_HARNESS_VERSION).toBe("0.48.1");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PACKET_BUILDER_VERSION).toBe("0.47");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION).toBe("0.45");
    expect(HOST_FEEDBACK_CONTRACT_VERSION).toBe("0.44.1");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION);
    expect(centralContracts.runProjectDevelopmentFeedbackLoop).toBe(runProjectDevelopmentFeedbackLoop);
  });

  it("runs a deterministic three-step repair loop", async () => {
    const profile = validateProjectDevelopmentFeedbackProfile(await readProfile());
    const fixture = await readFixture();
    const result = runProjectDevelopmentFeedbackLoop(loopInput(fixture, profile));
    const [step1Packet, step2Packet, step3Packet] = result.packets;

    expect(validateHostStepRequest(fixture.hostStepRequest)).toEqual(fixture.hostStepRequest);
    expect(validateGateFeedbackPacket(fixture.gateFeedbackPacket)).toEqual(fixture.gateFeedbackPacket);
    expect(result.loopHarnessVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION);
    expect(result.terminalStatus).toBe("continue_allowed");
    expect(result.finalCanFinalize).toBe(true);

    expect(step1Packet).toEqual(fixture.gateFeedbackPacket);
    expect(step1Packet?.status).toBe("repair_required");
    expect(step1Packet?.items).toHaveLength(3);
    expect(step1Packet?.resumePolicy.requiredEvidenceBeforeRetry).toEqual([
      "typecheck_command",
      "typecheck_exit_code",
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);

    expect(step2Packet?.status).toBe("repair_required");
    expect(step2Packet?.items).toHaveLength(2);
    expect(step2Packet?.resumePolicy.requiredEvidenceBeforeRetry).toEqual([
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
    expect(step2Packet?.resumePolicy.requiredEvidenceBeforeRetry).not.toContain("typecheck_command");
    expect(step2Packet?.loopState.canFinalize).toBe(false);

    expect(step3Packet?.status).toBe("continue_allowed");
    expect(step3Packet?.loopState.canFinalize).toBe(true);
    expect(step3Packet?.items).toEqual([]);
    expect(step3Packet?.repairInstructions).toEqual([]);
    expect(step3Packet?.loopState.openObligationIds).toEqual([]);
    expect(step3Packet?.loopState.blockedObligationIds).toEqual([]);
    expect(step3Packet?.loopState.deferredObligationIds).toEqual([]);
    expect(step3Packet?.resumePolicy.resumeAllowed).toBe(true);
    expect(step3Packet?.resumePolicy.nextExpectedAction).toBe("finalize_or_continue");
    expect(step3Packet?.resumePolicy.requiredEvidenceBeforeRetry).toEqual([]);
    expect(step3Packet?.resumePolicy.humanApprovalRequired).toBe(false);
  });

  it.each([
    {
      name: "unsupported loopHarnessVersion",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.loopHarnessVersion = "0.48" as "0.49";
      },
      message: "loopHarnessVersion"
    },
    {
      name: "fewer than two requests",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests = input.requests.slice(0, 1);
      },
      message: "at least two"
    },
    {
      name: "runId mismatch",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests[1]!.runId = "project-development-run-2";
      },
      message: "runId"
    },
    {
      name: "loopId mismatch",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests[1]!.loopId = "project-development-loop-2";
      },
      message: "loopId"
    },
    {
      name: "stepIndex not increasing",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests[1]!.stepIndex = input.requests[0]!.stepIndex;
      },
      message: "stepIndex"
    },
    {
      name: "createdAt moving backward",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests[1]!.createdAt = "2026-07-02T23:59:59.000Z";
      },
      message: "createdAt"
    },
    {
      name: "request after continue_allowed",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        const extra = clone(input.requests[2]!);
        extra.requestId = "project-development-request-4";
        extra.stepIndex += 1;
        extra.createdAt = "2026-07-03T00:03:00.000Z";
        input.requests.push(extra);
      },
      message: "continue_allowed"
    },
    {
      name: "open obligations without applicable template",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests[1]!.openObligationIds = ["contract_impact_checked"];
      },
      message: "applicable"
    },
    {
      name: "final repair_required",
      update: (input: ProjectDevelopmentFeedbackLoopInput) => {
        input.requests = input.requests.slice(0, 2);
      },
      message: "final request"
    }
  ])("rejects $name", async ({ update, message }) => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const input = loopInput(fixture, profile);
    update(input);
    expect(() => runProjectDevelopmentFeedbackLoop(input)).toThrow(message);
  });

  it("does not enter tracked benchmark ledger or context-bundle proof surfaces", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const result = runProjectDevelopmentFeedbackLoop(loopInput(fixture, profile));
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_LOOP_HARNESS_VERSION,
      fixture.fixtureId,
      fixture.profileId,
      ...fixture.sourceTemplateIds,
      ...result.packets.map((packet) => packet.packetId),
      ...result.packets.map((packet) => packet.requestId),
      ...result.packets.map((packet) => packet.runId),
      ...result.packets.map((packet) => packet.loopId),
      ...result.packets.flatMap((packet) => packet.items.map((item) => item.id)),
      ...result.packets.flatMap((packet) => packet.repairInstructions.map((repair) => repair.id))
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
