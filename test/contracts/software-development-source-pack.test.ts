import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  parseNormSourcePackText,
  validateNormSourcePack
} from "../../src/contracts/norm-sources/norm-source-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const SOURCE_PACK_PATH = "norm-sources/software-development-v0/source-pack.json";
const GAP_ANALYSIS_PATH = "norm-sources/software-development-v0/gap-analysis.md";
const CAPABILITY_MAP_PATH = "docs/architecture/project-development-feedback-capability-map.md";
const STRUCTURE_PATH = "STRUCTURE.md";
const ARCHITECTURE_BOUNDARY_TEST_PATH = "test/core/architecture-boundaries.test.ts";
const SOFTWARE_BENCHMARK_SUMMARY_PATH = "test/benchmark/summary.json";
const CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH = "test/benchmark/cross-domain/summary.json";

const REQUIRED_SOURCE_TOPICS = [
  "requirements",
  "change impact",
  "code review",
  "verification",
  "typecheck",
  "test",
  "benchmark",
  "Continuous Integration",
  "security",
  "architecture boundary",
  "public artifact",
  "commit readiness"
] as const;

const REQUIRED_ATOM_IDS = [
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

const V0_69_1_REQUIRED_ATOM_IDS = [
  "proof_surface_impact_checked",
  "known_notes_declared"
] as const;

async function readSoftwareSourcePack() {
  const parsed = parseNormSourcePackText(await readFile(SOURCE_PACK_PATH, "utf8"));
  expect(parsed).toBeDefined();
  return validateNormSourcePack(parsed);
}

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
}

function expectCapabilityStatus(map: string, capabilityName: string, status: "implemented" | "not implemented") {
  const pattern = new RegExp(`\\|\\s*${capabilityName}\\s*\\|[^\\n]+\\|\\s*${status}\\s*\\|`);
  expect(map, `${capabilityName} must be marked ${status}`).toMatch(pattern);
}

describe("v0.69 - software-development norm source pack", () => {
  it("validates the software-development source pack with the existing NormSourcePack contract", async () => {
    const pack = await readSoftwareSourcePack();

    expect(pack.version).toBe("0.42.1");
    expect(pack.sourceCards.length).toBeGreaterThanOrEqual(8);
    expect(pack.normAtoms.length).toBeGreaterThanOrEqual(12);
    expect(pack.sourceToGateMap.length).toBe(pack.sourceCards.length);
  });

  it("keeps source ids, norm atom ids, and source-to-gate mappings linked", async () => {
    const pack = await readSoftwareSourcePack();
    const sourceIds = new Set(pack.sourceCards.map((source) => source.id));
    const normAtomIds = new Set(pack.normAtoms.map((atom) => atom.id));
    const mappedSourceIds = new Set(pack.sourceToGateMap.map((entry) => entry.sourceId));
    const mappedAtomIds = new Set(pack.sourceToGateMap.flatMap((entry) => entry.normAtomIds));

    for (const source of pack.sourceCards) {
      expect(mappedSourceIds.has(source.id), `mapped source ${source.id}`).toBe(true);
      expect(source.sourceQuality.note.trim().length).toBeGreaterThan(0);
    }
    for (const atom of pack.normAtoms) {
      expect(atom.domain).toBe("software-development");
      expect(atom.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of atom.sourceIds) expect(sourceIds.has(sourceId), `atom source ${sourceId}`).toBe(true);
      expect(mappedAtomIds.has(atom.id), `mapped atom ${atom.id}`).toBe(true);
      expect(atom.currentPackGap).toBe(true);
    }
    for (const entry of pack.sourceToGateMap) {
      expect(sourceIds.has(entry.sourceId), `map source ${entry.sourceId}`).toBe(true);
      for (const atomId of entry.normAtomIds) expect(normAtomIds.has(atomId), `map atom ${atomId}`).toBe(true);
    }
  });

  it("covers required software-development source topics and norm atom topics", async () => {
    const pack = await readSoftwareSourcePack();
    const sourceText = pack.sourceCards.map((source) => [
      source.title,
      source.domainScope,
      source.coveredStages.join(" "),
      source.acceptedUse,
      source.inclusionReason
    ].join(" ")).join("\n");
    const atomIds = new Set(pack.normAtoms.map((atom) => atom.id));

    for (const topic of REQUIRED_SOURCE_TOPICS) {
      expect(sourceText, `source topic ${topic}`).toContain(topic);
    }
    for (const atomId of REQUIRED_ATOM_IDS) {
      expect(atomIds.has(atomId), `required atom ${atomId}`).toBe(true);
    }
  });

  it("keeps v0.69.1 required atoms source-backed, mapped, and gap-marked", async () => {
    const pack = await readSoftwareSourcePack();
    const sourceIds = new Set(pack.sourceCards.map((source) => source.id));
    const mappedAtomIds = new Set(pack.sourceToGateMap.flatMap((entry) => entry.normAtomIds));
    const atomById = new Map(pack.normAtoms.map((atom) => [atom.id, atom]));

    for (const atomId of V0_69_1_REQUIRED_ATOM_IDS) {
      const atom = atomById.get(atomId);
      expect(atom, `v0.69.1 atom ${atomId}`).toBeDefined();
      expect(atom?.currentPackGap).toBe(true);
      expect(atom?.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of atom?.sourceIds ?? []) {
        expect(sourceIds.has(sourceId), `${atomId} source ${sourceId}`).toBe(true);
      }
      expect(mappedAtomIds.has(atomId), `mapped v0.69.1 atom ${atomId}`).toBe(true);
    }
  });

  it("keeps the gap analysis explicit about unchanged enforcement and proof boundaries", async () => {
    const analysis = await readFile(GAP_ANALYSIS_PATH, "utf8");

    expect(analysis).toContain("enforcement unchanged");
    expect(analysis).toContain("project-development feedback profile behavior unchanged");
    expect(analysis).toContain("source-pack metadata is not proof evidence");
    expect(analysis).toContain("future alignment only");
    expect(analysis).toContain("proof surface impact");
    expect(analysis).toContain("known notes");
    expect(analysis).toContain(SOURCE_PACK_PATH);
  });

  it("updates capability map without marking other source packs implemented", async () => {
    const map = await readFile(CAPABILITY_MAP_PATH, "utf8");

    expectCapabilityStatus(map, "software-development source pack", "implemented");
    expect(map).toContain(SOURCE_PACK_PATH);
    expect(map).not.toMatch(/\|\s*full software-development source pack\s*\|[^\n]+\|\s*not implemented\s*\|/);
    expectCapabilityStatus(map, "full database-development source pack", "not implemented");
    expectCapabilityStatus(map, "full academic-research source pack", "not implemented");
    expectCapabilityStatus(map, "full reverse-research source pack", "not implemented");
  });

  it("keeps source-pack metadata out of tracked proof evidence surfaces", async () => {
    const pack = await readSoftwareSourcePack();
    await expectFeedbackMetadataExcluded([
      ...pack.sourceCards.map((source) => source.id),
      ...pack.normAtoms.map((atom) => atom.id)
    ]);
  });

  it("keeps v0.66 and v0.68 boundary guards intact", async () => {
    const structure = await readFile(STRUCTURE_PATH, "utf8");
    const architectureBoundaryTest = await readFile(ARCHITECTURE_BOUNDARY_TEST_PATH, "utf8");
    const capabilityMap = await readFile(CAPABILITY_MAP_PATH, "utf8");

    expect(structure).toContain("v0.66 controlled scaffold structure cleanup is complete");
    expect(architectureBoundaryTest).toContain("controlled scaffold final structure lock");
    expect(architectureBoundaryTest).toContain("Policy must not import runtime");
    expect(capabilityMap).toContain("ContextBudgetPolicy");
    expect(capabilityMap).toContain("ProjectDevelopmentFeedbackContextPacket");
  });

  it("keeps benchmark totals stable without hidden benchmark setup", async () => {
    const softwareSummary = await readJson(SOFTWARE_BENCHMARK_SUMMARY_PATH);
    const crossDomainSummary = await readJson(CROSS_DOMAIN_BENCHMARK_SUMMARY_PATH);
    const source = await readFile("test/contracts/software-development-source-pack.test.ts", "utf8");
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
    for (const pattern of hiddenSetupPatterns) expect(source).not.toContain(pattern);
  });
});
