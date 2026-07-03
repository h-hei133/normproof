import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  validateNormSourcePack,
  parseNormSourcePackText,
  NORM_SOURCE_PACK_CONTRACT_VERSION
} from "../../src/contracts/norm-sources/norm-source-contracts.js";

function getValidMockPack() {
  return {
    version: NORM_SOURCE_PACK_CONTRACT_VERSION,
    sourceCards: [
      {
        id: "source_1",
        title: "Test Source",
        sourceType: "standard",
        authorityLevel: "A2",
        maintainerOrAuthor: "Test Author",
        locator: "https://example.com",
        domainScope: "test_domain",
        coveredStages: ["test_stage"],
        acceptedUse: "Testing purposes",
        limitations: "None",
        inclusionReason: "Test mapping requirement"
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
    expect(parsed?.version).toBe(NORM_SOURCE_PACK_CONTRACT_VERSION);
    expect(parsed?.sourceCards.length).toBeGreaterThan(0);
  });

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
        {
          ...mock.sourceCards[0],
          title: "Another Title"
        }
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
        {
          ...mock.normAtoms[0],
          statement: "Another statement"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("duplicate norm atom id: atom_1");
  });

  it("rejects empty required strings", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        {
          ...mock.sourceCards[0],
          id: ""
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must be a non-empty string");
  });

  it("rejects invalid authority levels", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        {
          ...mock.sourceCards[0],
          authorityLevel: "invalid"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid authority level: invalid");
  });

  it("rejects invalid verifiability values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [
        {
          ...mock.normAtoms[0],
          verifiability: "invalid"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid verifiability: invalid");
  });

  it("rejects missing source linkage in norm atoms", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [
        {
          ...mock.normAtoms[0],
          sourceIds: []
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must link to at least one source id");
  });

  it("rejects norm atoms linking to missing source card ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [
        {
          ...mock.normAtoms[0],
          sourceIds: ["non_existent_source"]
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("links to missing source id: non_existent_source");
  });

  it("rejects source-to-gate map entries pointing to missing source ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [
        {
          ...mock.sourceToGateMap[0],
          sourceId: "non_existent_source"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("points to missing source id: non_existent_source");
  });

  it("rejects source-to-gate map entries pointing to missing norm atom ids", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [
        {
          ...mock.sourceToGateMap[0],
          normAtomIds: ["non_existent_atom"]
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("points to missing norm atom id: non_existent_atom");
  });

  it("rejects accepted sources that do not connect to any usable design asset", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        ...mock.sourceCards,
        {
          id: "orphan_source",
          title: "Orphan Source",
          sourceType: "standard",
          authorityLevel: "A2",
          maintainerOrAuthor: "Test Author",
          locator: "https://example.com",
          domainScope: "test_domain",
          coveredStages: ["test_stage"],
          acceptedUse: "Testing purposes",
          limitations: "None",
          inclusionReason: "Test mapping requirement"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must connect to at least one usable design asset");
  });

  it("rejects raw content sentinels", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        {
          ...mock.sourceCards[0],
          inclusionReason: "Contains RAW_DATASET_SENTINEL inside it."
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("contains forbidden sentinel: RAW_DATASET_SENTINEL");
  });

  it("proves source pack data is compact metadata only and is not written into ledger", async () => {
    const summaryPath = resolve("test/benchmark/cross-domain/summary.json");
    const summaryText = await readFile(summaryPath, "utf8");
    const summary = JSON.parse(summaryText) as Record<string, unknown>;
    const cases = summary.cases as unknown as Array<Record<string, unknown>>;

    const sourcePackIds = ["asa_p_values_2016", "fair_data_principles_2016", "ieee_reproducible_research_2020"];

    expect(cases).toBeDefined();
    expect(Array.isArray(cases)).toBe(true);

    for (const c of cases) {
      if (c.ledgerProofGapRequiredEvidence && Array.isArray(c.ledgerProofGapRequiredEvidence)) {
        for (const req of c.ledgerProofGapRequiredEvidence) {
          expect(sourcePackIds).not.toContain(req);
        }
      }
      if (c.contextBundleRequiredEvidence && Array.isArray(c.contextBundleRequiredEvidence)) {
        for (const req of c.contextBundleRequiredEvidence) {
          expect(sourcePackIds).not.toContain(req);
        }
      }
    }
  });
});
