import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
  PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_AUDIT_VERSION,
  type ProjectDevelopmentProfileSourceAlignmentProposal,
  type ProjectDevelopmentProfileSourceAlignmentAuditResult,
  auditProjectDevelopmentProfileSourceAlignmentLinks,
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

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function readAlignment(): Promise<ProjectDevelopmentProfileSourceAlignmentProposal> {
  return parseProjectDevelopmentProfileSourceAlignmentText(await readFile(ALIGNMENT_PATH, "utf8"));
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

async function readSourcePack() {
  return validateNormSourcePack(parseNormSourcePackText(await readFile(SOURCE_PACK_PATH, "utf8")));
}

async function readProfile() {
  return parseProjectDevelopmentFeedbackProfileText(await readFile(PROFILE_PATH, "utf8"));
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

  it("audits every mapped source atom, source id, profile obligation, evidence id, and template id", async () => {
    const sourcePack = await readSourcePack();
    const profile = await readProfile();
    const alignment = await readAlignment();
    const audit = auditProjectDevelopmentProfileSourceAlignmentLinks({ alignment, sourcePack, profile });

    expect(audit).toMatchObject({
      auditVersion: PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_AUDIT_VERSION,
      status: "passed",
      missingSourceAtomIds: [],
      missingSourceIds: [],
      missingProfileObligationIds: [],
      missingEvidenceRequirementIds: [],
      missingFeedbackTemplateIds: [],
      currentBehaviorUnchanged: true,
      proofSurfaceBehaviorUnchanged: true,
      noRuntimeProofBehavior: true
    });
    expect(audit.checkedAlignmentEntryIds).toEqual(alignment.alignmentEntries.map((entry) => entry.id));
    for (const sourceAtomId of REQUIRED_SOURCE_ATOM_IDS) {
      expect(audit.checkedSourceAtomIds).toContain(sourceAtomId);
    }
  });

  it.each([
    {
      name: "missing source atom id",
      mutate: (alignment: ProjectDevelopmentProfileSourceAlignmentProposal) => {
        alignment.alignmentEntries[0]!.sourceAtomId = "missing-source-atom";
      },
      missingKey: "missingSourceAtomIds",
      expectedId: "missing-source-atom"
    },
    {
      name: "missing source id",
      mutate: (alignment: ProjectDevelopmentProfileSourceAlignmentProposal) => {
        alignment.alignmentEntries[0]!.sourceIds = ["missing-source-id"];
      },
      missingKey: "missingSourceIds",
      expectedId: "missing-source-id"
    },
    {
      name: "missing profile obligation id",
      mutate: (alignment: ProjectDevelopmentProfileSourceAlignmentProposal) => {
        alignment.alignmentEntries[0]!.profileObligationIds = ["missing-obligation-id"];
      },
      missingKey: "missingProfileObligationIds",
      expectedId: "missing-obligation-id"
    },
    {
      name: "missing evidence requirement id",
      mutate: (alignment: ProjectDevelopmentProfileSourceAlignmentProposal) => {
        alignment.alignmentEntries[0]!.evidenceRequirementIds = ["missing-evidence-id"];
      },
      missingKey: "missingEvidenceRequirementIds",
      expectedId: "missing-evidence-id"
    },
    {
      name: "missing feedback template id",
      mutate: (alignment: ProjectDevelopmentProfileSourceAlignmentProposal) => {
        alignment.alignmentEntries[0]!.feedbackTemplateIds = ["missing-template-id"];
      },
      missingKey: "missingFeedbackTemplateIds",
      expectedId: "missing-template-id"
    }
  ] as const)("returns failed for $name without throwing", async ({ mutate, missingKey, expectedId }) => {
    const alignment = clone(await readAlignment());
    mutate(alignment);

    const audit = auditProjectDevelopmentProfileSourceAlignmentLinks({
      alignment,
      sourcePack: await readSourcePack(),
      profile: await readProfile()
    });

    expect(audit.status).toBe("failed");
    expect(audit[missingKey as keyof ProjectDevelopmentProfileSourceAlignmentAuditResult]).toContain(expectedId);
    expect(audit.currentBehaviorUnchanged).toBe(true);
    expect(audit.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(audit.noRuntimeProofBehavior).toBe(true);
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
    expectCapabilityStatus(map, "project-development profile source alignment link audit", "implemented");
    expectCapabilityStatus(map, "software-development source pack", "implemented");
    expect(map).toContain(ALIGNMENT_PATH);
    expect(PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_AUDIT_VERSION).toBe("0.71");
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
