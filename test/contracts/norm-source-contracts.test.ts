import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  validateNormSourcePack,
  parseNormSourcePackText,
  NORM_SOURCE_PACK_CONTRACT_VERSION
} from "../../src/contracts/norm-sources/norm-source-contracts.js";

const NEW_SOURCE_TYPES = [
  "formal_standard", "official_guideline", "professional_society_statement",
  "peer_reviewed_paper", "industry_framework", "tool_documentation",
  "textbook_or_course", "internal_case"
];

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
  it("accepts a valid mock source pack", () => {
    const pack = validateNormSourcePack(getValidMockPack());
    expect(pack.version).toBe(NORM_SOURCE_PACK_CONTRACT_VERSION);
    expect(pack.sourceCards[0].id).toBe("source_1");
  });

  it("successfully parses and validates the real data-analysis-v0 source-pack.json", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
    const content = await readFile(filePath, "utf8");
    const parsed = parseNormSourcePackText(content);
    expect(parsed).toBeDefined();
    expect(parsed?.version).toBe("0.42");
    expect(parsed?.sourceCards.length).toBeGreaterThanOrEqual(8);
    expect(parsed?.normAtoms.length).toBeGreaterThanOrEqual(12);
  });

  it("validates v0.42 data-analysis source pack coverage and linkage", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
    const content = await readFile(filePath, "utf8");
    const parsed = parseNormSourcePackText(content);
    expect(parsed).toBeDefined();
    const pack = parsed!;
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

  it("records v0.42 data-analysis gap analysis as non-runtime source planning", async () => {
    const filePath = resolve("norm-sources/data-analysis-v0/gap-analysis.json");
    const gapAnalysis = JSON.parse(await readFile(filePath, "utf8"));
    expect(gapAnalysis.version).toBe("0.42");
    expect(gapAnalysis.noRuntimeProofBehavior).toBe(true);
    expect(gapAnalysis.futureBlockingGateCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.warningOrHumanReviewCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.laterEvidenceCandidates.length).toBeGreaterThan(0);
    expect(gapAnalysis.laterBenchmarkCaseIdeas.length).toBeGreaterThan(0);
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
});
