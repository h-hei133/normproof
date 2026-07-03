import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackItem,
  type GateFeedbackPacket,
  type HostStepRequest
} from "../../src/contracts/proof/host-feedback-contracts.js";
import { parseProjectDevelopmentFeedbackProfileText } from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";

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

async function readProfile() {
  return parseProjectDevelopmentFeedbackProfileText(await readFile(resolve(profilePath), "utf8"));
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

function sorted(values: string[]): string[] {
  return [...values].sort();
}

describe("v0.46 - project development feedback packet fixture", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-packet-fixture.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("validates the fixture and aligns feedback items with project development profile templates", async () => {
    const profile = await readProfile();
    const fixture = await readFixture();
    const packet = validateGateFeedbackPacket(fixture.gateFeedbackPacket);
    const request = validateHostStepRequest(fixture.hostStepRequest);

    expect(profile.profileId).toBe("project-development-feedback-v0");
    expect(fixture.fixtureVersion).toBe("0.46");
    expect(fixture.fixtureId).toBe("project-development-missing-verification-evidence");
    expect(fixture.profileId).toBe(profile.profileId);
    expect(fixture.profileVersion).toBe("0.45");
    expect(fixture.hostFeedbackContractVersion).toBe("0.44.1");
    expect(fixture.noRuntimeProofBehavior).toBe(true);
    expect(fixture.currentBenchmarkTotalsUnchanged).toBe(true);

    expect(request.hostClaim.claimStatus).toBe("partial");
    expect(request.evidenceSummary).toContainEqual(expect.objectContaining({ evidenceId: "changed_files", present: true }));
    expect(request.evidenceSummary).toContainEqual(expect.objectContaining({ evidenceId: "typecheck_command", present: false }));
    expect(request.evidenceSummary).toContainEqual(expect.objectContaining({ evidenceId: "test_command", present: false }));
    expect(request.evidenceSummary).toContainEqual(expect.objectContaining({ evidenceId: "benchmark_command", present: false }));

    expect(packet.status).toBe("repair_required");
    expect(packet.noRuntimeProofBehavior).toBe(true);
    expect(packet.loopState.canFinalize).toBe(false);

    const templatesById = new Map(profile.feedbackTemplates.map((template) => [template.id, template]));
    const sourceTemplates = fixture.sourceTemplateIds.map((templateId) => templatesById.get(templateId));
    expect(sourceTemplates.every(Boolean)).toBe(true);

    const blockingOpenItems = packet.items.filter((item) => item.severity === "blocking" && item.status === "open");
    expect(blockingOpenItems.map((item) => item.reasonCode).sort()).toEqual([
      "missing_benchmark_evidence",
      "missing_test_evidence",
      "missing_typecheck_evidence"
    ]);
    expect(blockingOpenItems).toHaveLength(3);

    const itemsByTemplate = new Map<GateFeedbackItem, NonNullable<(typeof sourceTemplates)[number]>>();
    for (const templateId of fixture.sourceTemplateIds) {
      const template = templatesById.get(templateId);
      expect(template).toBeDefined();
      const item = blockingOpenItems.find((candidate) => candidate.reasonCode === template?.reasonCode);
      expect(item, templateId).toBeDefined();
      itemsByTemplate.set(item!, template!);
    }

    for (const [item, template] of itemsByTemplate) {
      expect(item.obligationId).toBe(template.obligationId);
      expect(item.severity).toBe(template.severity);
      expect(item.reasonCode).toBe(template.reasonCode);
      expect(item.missingEvidenceIds.every((evidenceId) => template.missingEvidenceIds.includes(evidenceId))).toBe(true);
      expect(item.suggestedRepairInstructionIds.length).toBeGreaterThan(0);

      for (const repairId of item.suggestedRepairInstructionIds) {
        const repair = packet.repairInstructions.find((candidate) => candidate.id === repairId);
        expect(repair, repairId).toBeDefined();
        expect(repair?.obligationId).toBe(item.obligationId);
        expect(sorted(repair?.expectedEvidenceIds ?? [])).toEqual(sorted(item.missingEvidenceIds));
      }
    }

    const allMissingEvidenceIds = new Set(blockingOpenItems.flatMap((item) => item.missingEvidenceIds));
    for (const evidenceId of allMissingEvidenceIds) {
      expect(packet.resumePolicy.requiredEvidenceBeforeRetry).toContain(evidenceId);
    }
  });

  it("does not enter tracked benchmark ledger or context-bundle proof surfaces", async () => {
    const fixture = await readFixture();
    const forbiddenIds = new Set([
      fixture.fixtureId,
      fixture.profileId,
      ...fixture.sourceTemplateIds,
      fixture.hostStepRequest.requestId,
      fixture.hostStepRequest.runId,
      fixture.hostStepRequest.loopId,
      fixture.gateFeedbackPacket.packetId,
      ...fixture.gateFeedbackPacket.items.map((item) => item.id),
      ...fixture.gateFeedbackPacket.repairInstructions.map((repair) => repair.id)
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
});
