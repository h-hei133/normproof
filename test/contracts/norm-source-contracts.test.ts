import { describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  parseDataAnalysisReviewV1ProposalText,
  validateDataAnalysisReviewV1Proposal,
  validateNormSourcePack,
  parseNormSourcePackText,
  NORM_SOURCE_PACK_CONTRACT_VERSION
} from "../../src/contracts/norm-sources/norm-source-contracts.js";

const NEW_SOURCE_TYPES = [
  "formal_standard", "official_guideline", "professional_society_statement",
  "peer_reviewed_paper", "industry_framework", "tool_documentation",
  "textbook_or_course", "internal_case"
];
const SOURCE_AUTHORITY_BY_TYPE: Record<string, string> = {
  formal_standard: "S0",
  official_guideline: "S1",
  professional_society_statement: "S1",
  peer_reviewed_paper: "S2",
  industry_framework: "S3",
  tool_documentation: "S3",
  textbook_or_course: "S3",
  internal_case: "S4"
};
const VAGUE_SOURCE_QUALITY_NOTE_PATTERNS = [
  /stable locator/i,
  /public provenance/i
];

async function readRealSourcePack() {
  const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
  const content = await readFile(filePath, "utf8");
  const parsed = parseNormSourcePackText(content);
  expect(parsed).toBeDefined();
  return parsed!;
}

async function readRealReviewV1Proposal() {
  const filePath = resolve("norm-sources/data-analysis-v0/review-v1-proposal.json");
  const content = await readFile(filePath, "utf8");
  const parsed = parseDataAnalysisReviewV1ProposalText(content);
  expect(parsed).toBeDefined();
  return parsed!;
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

function collectProposalSurfaceIds(proposal: { profileId: string; proposedObligations: Array<{ id: string }>; gateDesign: Array<{ id: string }>; benchmarkExpansionPlan: { caseIdeas: Array<{ id: string }> } }): Set<string> {
  return new Set([
    proposal.profileId,
    ...proposal.proposedObligations.map((obligation) => obligation.id),
    ...proposal.gateDesign.map((gate) => gate.id),
    ...proposal.benchmarkExpansionPlan.caseIdeas.map((idea) => idea.id)
  ]);
}

async function dataAnalysisReviewArtifactDirs(): Promise<string[]> {
  const root = resolve("test/benchmark/generated/cross-domain");
  const entries = await readdir(root, { withFileTypes: true }).catch((error: unknown) => {
    throw new Error(
      `Expected tracked cross-domain benchmark artifacts at ${root}; run npm run benchmark:cross-domain explicitly if they are missing. Cause: ${String(error)}`
    );
  });
  const artifactDirs = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("data-analysis-review-"))
    .map((entry) => join(root, entry.name, "artifacts"))
    .sort();
  if (artifactDirs.length < 8) {
    throw new Error(
      `Expected at least 8 tracked data-analysis-review generated artifact directories at ${root}; found ${artifactDirs.length}. Run npm run benchmark:cross-domain explicitly to refresh them.`
    );
  }
  return artifactDirs;
}

function getValidMockPack() {
  return {
    version: NORM_SOURCE_PACK_CONTRACT_VERSION,
    sourceCards: [
      {
        id: "source_1",
        title: "Test Source",
        sourceType: "formal_standard",
        sourceAuthorityLevel: "S2",
        maintainerOrAuthor: "Test Author",
        locator: "https://example.com",
        domainScope: "test_domain",
        coveredStages: ["test_stage"],
        acceptedUse: "Testing purposes",
        limitations: "None",
        inclusionReason: "Test mapping requirement",
        sourceQuality: { status: "verified" as const, note: "Test source note." },
      }
    ],
    normAtoms: [
      {
        id: "atom_1",
        domain: "test_domain",
        sourceIds: ["source_1"],
        stage: "test_stage",
        statement: "Must perform test.",
        appliesTo: "All tests",
        doesNotApplyTo: "No tests",
        evidenceRequirementCandidates: ["test_evidence"],
        verifiability: "machine_verifiable" as const,
        humanReviewRequired: false,
        gateCandidateIds: ["gate_test"],
        benchmarkCaseIdeaIds: ["case_test"],
        currentPackGap: false
      }
    ],
    sourceToGateMap: [
      {
        sourceId: "source_1",
        normAtomIds: ["atom_1"],
        evidenceRequirementCandidateIds: ["test_evidence"],
        gateCandidateIds: ["gate_test"],
        verifierCandidateIds: ["verifier_test"],
        benchmarkCaseIdeaIds: ["case_test"],
        currentPackGap: false
      }
    ]
  };
}

describe("norm source pack contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/norm-source-contracts.test.ts"), "utf8");
    const runnerImport = ["../benchmark/runners", "cross-domain-runner.js"].join("/");
    const runnerFunction = ["run", "Cross", "Domain", "Benchmark"].join("");
    expect(source).not.toContain(runnerImport);
    expect(source).not.toContain(runnerFunction);
  });

  it("accepts a valid mock source pack", () => {
    const pack = validateNormSourcePack(getValidMockPack());
    expect(pack.version).toBe(NORM_SOURCE_PACK_CONTRACT_VERSION);
    expect(pack.sourceCards[0].id).toBe("source_1");
  });

  it("successfully parses and validates the real data-analysis-v0 source-pack.json", async () => {
    const parsed = await readRealSourcePack();
    expect(parsed.version).toBe("0.42.1");
    expect(parsed?.sourceCards.length).toBeGreaterThanOrEqual(8);
    expect(parsed?.normAtoms.length).toBeGreaterThanOrEqual(13);
  });

  it("validates v0.42.1 data-analysis source pack coverage and linkage", async () => {
    const pack = await readRealSourcePack();
    const sourceIds = new Set(pack.sourceCards.map((source) => source.id));
    const normAtomIds = new Set(pack.normAtoms.map((atom) => atom.id));
    const mappedSourceIds = new Set(pack.sourceToGateMap.map((entry) => entry.sourceId));
    const mappedNormAtomIds = new Set(pack.sourceToGateMap.flatMap((entry) => entry.normAtomIds));

    for (const source of pack.sourceCards) {
      expect(source.sourceQuality.note.trim().length).toBeGreaterThan(0);
      expect(mappedSourceIds.has(source.id)).toBe(true);
    }
    for (const atom of pack.normAtoms) {
      expect(atom.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of atom.sourceIds) {
        expect(sourceIds.has(sourceId)).toBe(true);
      }
      expect(atom.gateCandidateIds.length).toBeGreaterThan(0);
      expect(atom.benchmarkCaseIdeaIds.length).toBeGreaterThan(0);
      expect(mappedNormAtomIds.has(atom.id)).toBe(true);
    }
    for (const entry of pack.sourceToGateMap) {
      expect(sourceIds.has(entry.sourceId)).toBe(true);
      expect(
        entry.normAtomIds.length +
        entry.evidenceRequirementCandidateIds.length +
        entry.gateCandidateIds.length +
        entry.verifierCandidateIds.length +
        entry.benchmarkCaseIdeaIds.length
      ).toBeGreaterThan(0);
      for (const normAtomId of entry.normAtomIds) {
        expect(normAtomIds.has(normAtomId)).toBe(true);
      }
    }
  });

  it("validates source authority mapping and curated source quality notes", async () => {
    const pack = await readRealSourcePack();
    for (const source of pack.sourceCards) {
      expect(source.sourceAuthorityLevel).toBe(SOURCE_AUTHORITY_BY_TYPE[source.sourceType]);
      expect(source.sourceQuality.note.trim().length).toBeGreaterThan(0);
      expect(source.sourceQuality.note.length).toBeLessThanOrEqual(180);
      for (const pattern of VAGUE_SOURCE_QUALITY_NOTE_PATTERNS) {
        expect(source.sourceQuality.note).not.toMatch(pattern);
      }
      if (source.sourceQuality.status === "needs_verification") {
        expect(source.sourceQuality.note).toMatch(/not confirmed|not yet confirmed|not verified|unconfirmed/i);
      }
    }
  });

  it("does not over-mark the CRISP-DM source as verified", async () => {
    const pack = await readRealSourcePack();
    const crisp = pack.sourceCards.find((source) => source.id === "crisp_dm_2000");
    expect(crisp).toBeDefined();
    expect(crisp?.sourceType).toBe("industry_framework");
    expect(crisp?.sourceAuthorityLevel).toBe("S3");
    expect(crisp?.sourceQuality.status).toBe("needs_verification");
    expect(crisp?.sourceQuality.note).toMatch(/not confirmed|not yet confirmed|not verified|unconfirmed/i);
  });

  it("maps statistical claim context coverage to ASA", async () => {
    const pack = await readRealSourcePack();
    const atom = pack.normAtoms.find((candidate) => candidate.id === "statistical_claim_context_declared");
    const asaMap = pack.sourceToGateMap.find((entry) => entry.sourceId === "asa_p_values_2016");
    expect(atom).toBeDefined();
    expect(atom?.sourceIds).toContain("asa_p_values_2016");
    expect(atom?.statement).toMatch(/effect size/i);
    expect(atom?.statement).toMatch(/uncertainty/i);
    expect(atom?.statement).toMatch(/assumptions/i);
    expect(atom?.statement).toMatch(/interpretation boundaries/i);
    expect(asaMap?.normAtomIds).toContain("statistical_claim_context_declared");
    expect(asaMap?.evidenceRequirementCandidateIds.length).toBeGreaterThan(0);
    expect(asaMap?.gateCandidateIds.length).toBeGreaterThan(0);
    expect(asaMap?.benchmarkCaseIdeaIds.length).toBeGreaterThan(0);
  });

  it("records v0.42.1 data-analysis gap analysis as non-runtime source planning", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/gap-analysis.json");
    const gapAnalysis = JSON.parse(await readFile(filePath, "utf8"));
    expect(gapAnalysis.version).toBe("0.42.1");
    expect(gapAnalysis.noRuntimeProofBehavior).toBe(true);
    expect(
      gapAnalysis.unrepresentedNormAtoms.some((entry: { id?: string }) => entry.id === "statistical_claim_context_declared")
    ).toBe(true);
    expect(gapAnalysis.futureBlockingGateCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.warningOrHumanReviewCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.laterEvidenceCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.laterBenchmarkCaseIdeas.length).toBeGreaterThan(0);
  });

  it("validates the v0.43 data-analysis-review-v1 proposal and source linkage", async () => {
    const sourcePack = await readRealSourcePack();
    const proposal = await readRealReviewV1Proposal();

    expect(() => validateDataAnalysisReviewV1Proposal(proposal, sourcePack)).not.toThrow();
    expect(proposal.proposalVersion).toBe("0.43");
    expect(proposal.sourcePackVersion).toBe("0.42.1");
    expect(proposal.profileId).toBe("data-analysis-review-v1");
    expect(proposal.status).toBe("proposal_only");
    expect(proposal.noRuntimeProofBehavior).toBe(true);
    expect(proposal.humanReviewPolicy.requiredForSeverities).toEqual(
      expect.arrayContaining(["warning", "human_review"])
    );

    const sourceIds = new Set(sourcePack.sourceCards.map((source) => source.id));
    const normAtomIds = new Set(sourcePack.normAtoms.map((atom) => atom.id));
    const evidenceRequirementIds = new Set(proposal.evidenceRequirements.map((requirement) => requirement.id));
    const obligationIds = new Set(proposal.proposedObligations.map((obligation) => obligation.id));

    expect(proposal.proposedObligations.length).toBeGreaterThanOrEqual(6);
    expect(proposal.proposedObligations.filter((obligation) => obligation.severity === "blocking").length).toBeGreaterThanOrEqual(4);
    expect(proposal.proposedObligations.filter((obligation) => obligation.severity === "warning" || obligation.severity === "human_review").length).toBeGreaterThanOrEqual(4);

    for (const obligation of proposal.proposedObligations) {
      expect(normAtomIds.has(obligation.normAtomId)).toBe(true);
      for (const sourceId of obligation.sourceIds) {
        expect(sourceIds.has(sourceId)).toBe(true);
      }
      for (const evidenceRequirementId of obligation.evidenceRequirementIds) {
        expect(evidenceRequirementIds.has(evidenceRequirementId)).toBe(true);
      }
      if (obligation.humanReviewRequired) {
        expect(obligation.severity).not.toBe("blocking");
        expect(proposal.humanReviewPolicy.requiredForSeverities).toContain(obligation.severity);
      }
    }

    for (const gate of proposal.gateDesign) {
      expect(obligationIds.has(gate.obligationId)).toBe(true);
      expect(gate.enforcementStage).toBe("proposed_only");
      for (const evidenceRequirementId of gate.expectedEvidenceRequirementIds) {
        expect(evidenceRequirementIds.has(evidenceRequirementId)).toBe(true);
      }
    }

    for (const idea of proposal.benchmarkExpansionPlan.caseIdeas) {
      expect(obligationIds.has(idea.targetObligationId)).toBe(true);
    }
  });

  it("rejects proposal obligations whose gate candidate does not point back to the same obligation", async () => {
    const sourcePack = await readRealSourcePack();
    const proposal = await readRealReviewV1Proposal();
    const firstObligation = proposal.proposedObligations[0];
    const otherGate = proposal.gateDesign.find((gate) => gate.obligationId !== firstObligation.id);
    expect(otherGate).toBeDefined();

    proposal.proposedObligations[0] = {
      ...firstObligation,
      gateCandidateId: otherGate!.id
    };

    expect(() => validateDataAnalysisReviewV1Proposal(proposal, sourcePack)).toThrow("does not target obligation");
  });

  it("rejects proposal obligations whose benchmark case idea does not point back to the same obligation", async () => {
    const sourcePack = await readRealSourcePack();
    const proposal = await readRealReviewV1Proposal();
    const firstObligation = proposal.proposedObligations[0];
    const otherCaseIdea = proposal.benchmarkExpansionPlan.caseIdeas.find(
      (idea) => idea.targetObligationId !== firstObligation.id
    );
    expect(otherCaseIdea).toBeDefined();

    proposal.proposedObligations[0] = {
      ...firstObligation,
      benchmarkCaseIdeaIds: [otherCaseIdea!.id]
    };

    expect(() => validateDataAnalysisReviewV1Proposal(proposal, sourcePack)).toThrow("does not target obligation");
  });

  it("proposal ids stay out of proof evidence surfaces across generated data-analysis-review cases", async () => {
    const proposal = await readRealReviewV1Proposal();
    const proposalSurfaceIds = collectProposalSurfaceIds(proposal);
    const artifactDirs = await dataAnalysisReviewArtifactDirs();
    expect(artifactDirs.length).toBeGreaterThanOrEqual(8);

    for (const artifactDir of artifactDirs) {
      const ledger = JSON.parse(await readFile(join(artifactDir, "ledger.json"), "utf8"));
      const contextBundle = JSON.parse(await readFile(join(artifactDir, "context-bundle.json"), "utf8"));
      const registeredIds = new Set<string>();
      for (const item of ledger.evidenceRegistry?.items ?? []) {
        if (typeof item.id === "string") registeredIds.add(item.id);
      }
      const bindingIds = new Set<string>();
      for (const binding of ledger.evidenceBindings ?? []) {
        if (typeof binding.evidenceId === "string") bindingIds.add(binding.evidenceId);
      }
      const evidenceCardIds = new Set<string>();
      for (const card of contextBundle.evidenceCards ?? []) {
        if (typeof card.id === "string") evidenceCardIds.add(card.id);
        if (typeof card.evidenceId === "string") evidenceCardIds.add(card.evidenceId);
      }
      const requiredIds = new Set<string>();
      collectRequiredEvidence(contextBundle, requiredIds);

      for (const proposalId of proposalSurfaceIds) {
        expect(registeredIds.has(proposalId)).toBe(false);
        expect(bindingIds.has(proposalId)).toBe(false);
        expect(evidenceCardIds.has(proposalId)).toBe(false);
        expect(requiredIds.has(proposalId)).toBe(false);
      }
    }
  });

  it("keeps stored benchmark totals stable while the v1 proposal remains metadata-only", async () => {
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

  // --- v0.41.3 regression: old authorityLevel key rejected ---

  it("rejects old authorityLevel key as unknown field", () => {
    const mock = getValidMockPack();
    const sc = { ...mock.sourceCards[0] } as Record<string, unknown>;
    delete sc.sourceAuthorityLevel;
    sc.authorityLevel = "S2";
    const pack = { ...mock, sourceCards: [sc] };
    expect(() => validateNormSourcePack(pack)).toThrow("contains unknown field: authorityLevel");
  });

  // --- v0.41.3 regression: A0-A4 rejected ---

  it("rejects A0-A4 authority values", async () => {
    for (const v of ["A0", "A1", "A2", "A3", "A4"]) {
      const mock = getValidMockPack();
      const pack = {
        ...mock,
        sourceCards: [{ ...mock.sourceCards[0], sourceAuthorityLevel: v }]
      };
      expect(() => validateNormSourcePack(pack)).toThrow("invalid authority level");
    }
  });

  // --- v0.41.3 regression: empty sourceQuality.note rejected ---

  it("rejects empty sourceQuality.note", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{
        ...mock.sourceCards[0],
        sourceQuality: { status: "verified" as const, note: "" }
      }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must be a non-empty string");
  });

  // --- v0.41.4 regression: old sourceType values rejected ---

  it("rejects all old sourceType values", async () => {
    const oldTypes = ["standard", "authoritative_reference", "regulatory_requirement",
      "industry_practice", "academic_research", "institutional_policy", "scientific_guideline"];
    for (const oldType of oldTypes) {
      const mock = getValidMockPack();
      const pack = {
        ...mock,
        sourceCards: [{ ...mock.sourceCards[0], sourceType: oldType }]
      };
      expect(() => validateNormSourcePack(pack)).toThrow("invalid sourceType");
    }
  });

  // --- v0.41.3 regression: all 8 new sourceTypes accepted ---

  it("accepts all 8 valid sourceType values", () => {
    for (const st of NEW_SOURCE_TYPES) {
      const mock = getValidMockPack();
      const pack = {
        ...mock,
        sourceCards: [{ ...mock.sourceCards[0], sourceType: st }]
      };
      expect(() => validateNormSourcePack(pack)).not.toThrow();
    }
  });

  // --- Existing tests ---

  it("rejects unknown fields at the root", () => {
    const pack: Record<string, unknown> = {
      ...getValidMockPack(),
      unknownRootField: "invalid"
    };
    expect(() => validateNormSourcePack(pack)).toThrow("contains unknown field: unknownRootField");
  });

  it("rejects unknown fields inside source cards", () => {
    const mock = getValidMockPack();
    const sourceCardWithExtra: Record<string, unknown> = {
      ...mock.sourceCards[0],
      unknownField: "invalid"
    };
    const pack = {
      ...mock,
      sourceCards: [sourceCardWithExtra]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("contains unknown field: unknownField");
  });

  it("rejects duplicate source card ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        mock.sourceCards[0],
        { ...mock.sourceCards[0], title: "Another Title" }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("duplicate source card id: source_1");
  });

  it("rejects duplicate norm atom ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [
        mock.normAtoms[0],
        { ...mock.normAtoms[0], statement: "Another statement" }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("duplicate norm atom id: atom_1");
  });

  it("rejects empty required strings", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{ ...mock.sourceCards[0], id: "" }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must be a non-empty string");
  });

  it("rejects invalid authority levels", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{ ...mock.sourceCards[0], sourceAuthorityLevel: "invalid" }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid authority level");
  });

  it("rejects invalid verifiability values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [{ ...mock.normAtoms[0], verifiability: "invalid" }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid verifiability: invalid");
  });

  it("rejects missing source linkage in norm atoms", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [{ ...mock.normAtoms[0], sourceIds: [] }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must link to at least one source id");
  });

  it("rejects norm atoms linking to missing source card ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [{ ...mock.normAtoms[0], sourceIds: ["non_existent_source"] }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("links to missing source id");
  });

  it("rejects source-to-gate map entries pointing to missing source ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [{ ...mock.sourceToGateMap[0], sourceId: "non_existent_source" }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("points to missing source id");
  });

  it("rejects duplicate source-to-gate map entries", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [
        mock.sourceToGateMap[0],
        { ...mock.sourceToGateMap[0], gateCandidateIds: ["another_gate"] }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("duplicate map entry");
  });

  it("rejects map entries with missing norm atom ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [{ ...mock.sourceToGateMap[0], normAtomIds: ["non_existent_atom"] }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("points to missing norm atom id");
  });

  it("rejects unconnected source cards", () => {
    const mock = getValidMockPack();
    const pack = { ...mock, normAtoms: [], sourceToGateMap: [] };
    expect(() => validateNormSourcePack(pack)).toThrow("must connect to at least one usable design asset");
  });

  it("rejects sentinel strings in source pack content", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{ ...mock.sourceCards[0], inclusionReason: "Contains RAW_DATASET_SENTINEL inside it." }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("contains forbidden sentinel");
  });

  it("rejects invalid sourceType values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{ ...mock.sourceCards[0], sourceType: "bad_type" }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid sourceType");
  });

  it("rejects invalid sourceQuality values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [{ ...mock.sourceCards[0], sourceQuality: { status: "bad_status" as any, note: "ok" } }]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid sourceQuality.status");
  });

  // --- v0.41.3 proof-boundary: parse ledger/context-bundle structure ---

  it("source pack ids not in ledger evidenceRegistry or evidenceBindings (structural)", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
    const content = await readFile(filePath, "utf8");
    const pack = parseNormSourcePackText(content);
    expect(pack).toBeDefined();

    const ledgerPath = resolve("test/benchmark/generated/cross-domain/data-analysis-review-missing-data-dictionary/artifacts/ledger.json");
    const ledger = JSON.parse(await readFile(ledgerPath, "utf8"));

    // Parse evidenceRegistry entries by id
    const registeredIds = new Set<string>();
    if (ledger.evidenceRegistry && Array.isArray(ledger.evidenceRegistry)) {
      for (const entry of ledger.evidenceRegistry) {
        if (entry.id) registeredIds.add(entry.id);
      }
    }
    // Parse evidenceBindings by evidenceId
    const bindingIds = new Set<string>();
    if (ledger.evidenceBindings && Array.isArray(ledger.evidenceBindings)) {
      for (const binding of ledger.evidenceBindings) {
        if (binding.evidenceId) bindingIds.add(binding.evidenceId);
      }
    }

    for (const sc of pack!.sourceCards) {
      expect(registeredIds.has(sc.id)).toBe(false);
      expect(bindingIds.has(sc.id)).toBe(false);
    }
    for (const na of pack!.normAtoms) {
      expect(registeredIds.has(na.id)).toBe(false);
      expect(bindingIds.has(na.id)).toBe(false);
    }
  });

  it("source pack ids not in context-bundle evidenceCards or requiredEvidence (structural)", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
    const content = await readFile(filePath, "utf8");
    const pack = parseNormSourcePackText(content);
    expect(pack).toBeDefined();

    const ctxPath = resolve("test/benchmark/generated/cross-domain/data-analysis-review-missing-data-dictionary/artifacts/context-bundle.json");
    const ctx = JSON.parse(await readFile(ctxPath, "utf8"));

    const evidenceCardIds = new Set<string>();
    if (ctx.evidenceCards && Array.isArray(ctx.evidenceCards)) {
      for (const card of ctx.evidenceCards) {
        if (card.id) evidenceCardIds.add(card.id);
      }
    }

    // Collect requiredEvidence from proofGapCards and evidenceCards
    const requiredIds = new Set<string>();
    for (const arr of [ctx.evidenceCards ?? [], ctx.proofGapCards ?? []]) {
      for (const item of arr) {
        if (item.requiredEvidence && Array.isArray(item.requiredEvidence)) {
          for (const eid of item.requiredEvidence) requiredIds.add(eid);
        }
      }
    }

    for (const sc of pack!.sourceCards) {
      expect(evidenceCardIds.has(sc.id)).toBe(false);
      expect(requiredIds.has(sc.id)).toBe(false);
    }
    for (const na of pack!.normAtoms) {
      expect(evidenceCardIds.has(na.id)).toBe(false);
      expect(requiredIds.has(na.id)).toBe(false);
    }
  });

  it("source pack ids stay out of proof evidence surfaces across generated data-analysis-review cases", async () => {
    const pack = await readRealSourcePack();
    const sourcePackIds = new Set([
      ...pack.sourceCards.map((source) => source.id),
      ...pack.normAtoms.map((atom) => atom.id)
    ]);
    const artifactDirs = await dataAnalysisReviewArtifactDirs();
    expect(artifactDirs.length).toBeGreaterThanOrEqual(8);

    for (const artifactDir of artifactDirs) {
      const ledger = JSON.parse(await readFile(join(artifactDir, "ledger.json"), "utf8"));
      const contextBundle = JSON.parse(await readFile(join(artifactDir, "context-bundle.json"), "utf8"));
      const registeredIds = new Set<string>();
      for (const item of ledger.evidenceRegistry?.items ?? []) {
        if (typeof item.id === "string") registeredIds.add(item.id);
      }
      const bindingIds = new Set<string>();
      for (const binding of ledger.evidenceBindings ?? []) {
        if (typeof binding.evidenceId === "string") bindingIds.add(binding.evidenceId);
      }
      const evidenceCardIds = new Set<string>();
      for (const card of contextBundle.evidenceCards ?? []) {
        if (typeof card.id === "string") evidenceCardIds.add(card.id);
        if (typeof card.evidenceId === "string") evidenceCardIds.add(card.evidenceId);
      }
      const requiredIds = new Set<string>();
      collectRequiredEvidence(contextBundle, requiredIds);

      for (const sourcePackId of sourcePackIds) {
        expect(registeredIds.has(sourcePackId)).toBe(false);
        expect(bindingIds.has(sourcePackId)).toBe(false);
        expect(evidenceCardIds.has(sourcePackId)).toBe(false);
        expect(requiredIds.has(sourcePackId)).toBe(false);
      }
    }
  });
});
