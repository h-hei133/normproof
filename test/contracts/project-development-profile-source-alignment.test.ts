import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
  type ProjectDevelopmentProfileSourceAlignmentProposal,
  parseProjectDevelopmentFeedbackProfileText,
  parseProjectDevelopmentProfileSourceAlignmentText
} from "../../src/contracts/index.js";
import {
  parseNormSourcePackText,
  validateNormSourcePack
} from "../../src/contracts/norm-sources/norm-source-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const ALIGNMENT_PATH = "norm-sources/software-development-v0/project-development-profile-source-alignment.json";
const SOURCE_PACK_PATH = "norm-sources/software-development-v0/source-pack.json";
const PROFILE_PATH = "norm-packs/project-development-v0/feedback-profile.json";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const ARCHITECTURE_BOUNDARY_TEST_PATH = "test/core/architecture-boundaries.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

const REQUIRED_SOURCE_ATOM_IDS = [
  "task_goal_declared",
  "scope_non_goals_declared",
  "changed_files_declared",
  "contract_impact_checked",
  "architecture_boundary_checked",
  "verification_plan_declared",
  "typecheck_evidence_present",
  "test_evidence_present",
  "benchmark_evidence_present",
  "ci_evidence_present",
  "security_impact_checked",
  "proof_surface_impact_checked",
  "public_artifact_impact_checked",
  "known_notes_declared",
  "commit_readiness_checked"
] as const;

function expectCapabilityStatus(map: string, capabilityName: string, status: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName}\\s*\\|[^\\n]+\\|\\s*${status}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${status}`).toMatch(pattern);
}

async function readAlignment(): Promise<ProjectDevelopmentProfileSourceAlignmentProposal> {
  return parseProjectDevelopmentProfileSourceAlignmentText(await readFile(ALIGNMENT_PATH, "utf8"));
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

describe("v0.70 - project-development profile source alignment", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile("test/contracts/project-development-profile-source-alignment.test.ts", "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const softwareRunner = ["runSoftware", "SidecarBenchmark"].join("");
    const crossDomainRunner = ["runCross", "DomainBenchmark"].join("");

    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(softwareRunner);
    expect(source).not.toContain(crossDomainRunner);
  });

  it("validates the proposal metadata and links it to current source pack and profile versions", async () => {
    const sourcePack = validateNormSourcePack(parseNormSourcePackText(await readFile(SOURCE_PACK_PATH, "utf8")));
    const profile = parseProjectDevelopmentFeedbackProfileText(await readFile(PROFILE_PATH, "utf8"));
    const alignment = await readAlignment();

    expect(alignment.alignmentVersion).toBe("0.70");
    expect(alignment.status).toBe("proposal_only");
    expect(alignment.noRuntimeProofBehavior).toBe(true);
    expect(alignment.sourcePackVersion).toBe(sourcePack.version);
    expect(alignment.profileId).toBe(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID);
    expect(alignment.profileId).toBe(profile.profileId);
    expect(alignment.profileVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION);
    expect(alignment.profileVersion).toBe(profile.profileVersion);
  });

  it("keeps every mapped source atom, source id, profile obligation, evidence id, and template id valid", async () => {
    const sourcePack = validateNormSourcePack(parseNormSourcePackText(await readFile(SOURCE_PACK_PATH, "utf8")));
    const profile = parseProjectDevelopmentFeedbackProfileText(await readFile(PROFILE_PATH, "utf8"));
    const alignment = await readAlignment();
    const sourceAtomById = new Map(sourcePack.normAtoms.map((atom) => [atom.id, atom]));
    const sourceIds = new Set(sourcePack.sourceCards.map((source) => source.id));
    const obligationIds = new Set(profile.obligations.map((obligation) => obligation.id));
    const evidenceIds = new Set(profile.evidenceRequirements.map((requirement) => requirement.id));
    const templateIds = new Set(profile.feedbackTemplates.map((template) => template.id));

    for (const entry of alignment.alignmentEntries) {
      const atom = sourceAtomById.get(entry.sourceAtomId);
      expect(atom, `source atom ${entry.sourceAtomId}`).toBeDefined();
      for (const sourceId of entry.sourceIds) {
        expect(sourceIds.has(sourceId), `${entry.id} source ${sourceId}`).toBe(true);
        expect(atom?.sourceIds.includes(sourceId), `${entry.id} atom source ${sourceId}`).toBe(true);
      }
      for (const obligationId of entry.profileObligationIds) {
        expect(obligationIds.has(obligationId), `${entry.id} profile obligation ${obligationId}`).toBe(true);
      }
      for (const evidenceId of entry.evidenceRequirementIds) {
        expect(evidenceIds.has(evidenceId), `${entry.id} evidence ${evidenceId}`).toBe(true);
      }
      for (const templateId of entry.feedbackTemplateIds) {
        expect(templateIds.has(templateId), `${entry.id} template ${templateId}`).toBe(true);
      }
      expect(entry.currentBehaviorUnchanged).toBe(true);
      expect(entry.proofSurfaceBehaviorUnchanged).toBe(true);
    }

    for (const atomId of alignment.unmappedSourceAtomIds) expect(sourceAtomById.has(atomId), `unmapped source atom ${atomId}`).toBe(true);
    for (const obligationId of alignment.unmappedProfileObligationIds) {
      expect(obligationIds.has(obligationId), `unmapped profile obligation ${obligationId}`).toBe(true);
    }
  });

  it("covers every required source atom through entries or explicit unmapped ids", async () => {
    const alignment = await readAlignment();
    const alignedAtomIds = new Set(alignment.alignmentEntries.map((entry) => entry.sourceAtomId));
    const unmappedAtomIds = new Set(alignment.unmappedSourceAtomIds);

    for (const sourceAtomId of REQUIRED_SOURCE_ATOM_IDS) {
      expect(
        alignedAtomIds.has(sourceAtomId) || unmappedAtomIds.has(sourceAtomId),
        `${sourceAtomId} must be aligned or explicit`
      ).toBe(true);
    }
  });

  it("rejects entries that would imply changed current or proof-surface behavior", async () => {
    const alignment = await readAlignment();
    const bad = {
      ...alignment,
      alignmentEntries: [
        {
          ...alignment.alignmentEntries[0],
          currentBehaviorUnchanged: false
        },
        ...alignment.alignmentEntries.slice(1)
      ]
    };

    expect(() => parseProjectDevelopmentProfileSourceAlignmentText(JSON.stringify(bad))).toThrow("currentBehaviorUnchanged");
  });

  it("keeps alignment proposal metadata out of tracked proof evidence surfaces", async () => {
    const alignment = await readAlignment();

    await expectFeedbackMetadataExcluded([
      alignment.profileId,
      ...alignment.alignmentEntries.map((entry) => entry.id),
      ...alignment.alignmentEntries.map((entry) => entry.sourceAtomId),
      ...alignment.alignmentEntries.flatMap((entry) => entry.sourceIds),
      ...alignment.alignmentEntries.flatMap((entry) => entry.profileObligationIds),
      ...alignment.alignmentEntries.flatMap((entry) => entry.evidenceRequirementIds),
      ...alignment.alignmentEntries.flatMap((entry) => entry.feedbackTemplateIds),
      ...alignment.unmappedSourceAtomIds,
      ...alignment.unmappedProfileObligationIds
    ]);
  });

  it("updates capability map while preserving source-pack and boundary guards", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const architectureBoundaryTest = await readFile(ARCHITECTURE_BOUNDARY_TEST_PATH, "utf8");
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);

    expectCapabilityStatus(map, "project-development profile source alignment", "implemented");
    expectCapabilityStatus(map, "software-development source pack", "implemented");
    expect(map).toContain(ALIGNMENT_PATH);
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION).toBe("0.68");
    expect(structure).toContain("v0.66 controlled scaffold structure cleanup is complete");
    expect(architectureBoundaryTest).toContain("controlled scaffold final structure lock");
    expect(architectureBoundaryTest).toContain("Runtime must not import adapters");
    expect(architectureBoundaryTest).toContain("Contracts must not import core");
    expect(architectureBoundaryTest).toContain("Policy must not import runtime");
    expect(softwareSummary).toMatchObject({ totalCaseCount: 6, provenCount: 2, notProvenCount: 3, failedCount: 1 });
    expect(crossDomainSummary).toMatchObject({ totalCaseCount: 23, provenCount: 4, notProvenCount: 18, failedCount: 1 });
  });
});
