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
          sourceAuthorityLevel: "invalid"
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

  it("rejects duplicate source-to-gate map entries for the same source id", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceToGateMap: [
        mock.sourceToGateMap[0],
        {
          ...mock.sourceToGateMap[0],
          gateCandidateIds: ["another_gate"]
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("duplicate map entry for source id: source_1");
  });

  it("rejects source-to-gate map entries with missing norm atom ids", () => {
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

  it("rejects source cards that do not connect to any design asset", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      normAtoms: [],
      sourceToGateMap: []
    };
    expect(() => validateNormSourcePack(pack)).toThrow("must connect to at least one usable design asset");
  });

  it("rejects sentinel strings in source pack content", () => {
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

  it("rejects invalid sourceType values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        {
          ...mock.sourceCards[0],
          sourceType: "bad_type"
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid sourceType");
  });

  it("rejects invalid sourceQuality values", () => {
    const mock = getValidMockPack();
    const pack = {
      ...mock,
      sourceCards: [
        {
          ...mock.sourceCards[0],
          sourceQuality: { status: "bad_status", note: "ok" }
        }
      ]
    };
    expect(() => validateNormSourcePack(pack)).toThrow("invalid sourceQuality.status");
  });

  it("source pack ids do not leak into context-bundle or ledger proof surfaces", async () => {
    // Load the real source pack and assert its IDs stay metadata-only
    const filePath = resolve("norm-sources/data-analysis-v0/source-pack.json");
    const content = await readFile(filePath, "utf8");
    const pack = parseNormSourcePackText(content);
    expect(pack).toBeDefined();

    // Collect all source pack IDs (source card ids, norm atom ids, candidate ids)
    const sourcePackIds = new Set<string>();
    for (const sc of pack!.sourceCards) sourcePackIds.add(sc.id);
    for (const na of pack!.normAtoms) { sourcePackIds.add(na.id); for (const c of na.evidenceRequirementCandidates) sourcePackIds.add(c); }

    // Read cross-domain benchmark context-bundle.json for a data-analysis case
    const ctxPath = resolve("test/benchmark/generated/cross-domain/data-analysis-review-missing-data-dictionary/artifacts/context-bundle.json");
    const ctxText = await readFile(ctxPath, "utf8");

    // Assert no source card ids or norm atom ids appear verbatim in context-bundle
    for (const id of pack!.sourceCards.map(s => s.id)) {
      expect(ctxText).not.toContain(`"${id}"`);
    }
    for (const id of pack!.normAtoms.map(n => n.id)) {
      expect(ctxText).not.toContain(`"${id}"`);
    }

    // Read ledger.json and assert no source pack ids
    const ledgerPath = resolve("test/benchmark/generated/cross-domain/data-analysis-review-missing-data-dictionary/artifacts/ledger.json");
    const ledgerText = await readFile(ledgerPath, "utf8");
    for (const id of pack!.sourceCards.map(s => s.id)) {
      expect(ledgerText).not.toContain(`"${id}"`);
    }
    for (const id of pack!.normAtoms.map(n => n.id)) {
      expect(ledgerText).not.toContain(`"${id}"`);
    }
  });
});
