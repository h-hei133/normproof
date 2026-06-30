import { describe, expect, it } from "vitest";
import { validateCitationMapContract } from "../../src/contracts/proof/citation-map-contracts.js";

function validCitationMap() {
  return {
    version: "1",
    citations: [
      {
        id: "ref_method",
        claimIds: ["claim_main_result"]
      }
    ]
  };
}

describe("citation map contract", () => {
  it("accepts valid compact citation maps", () => {
    const citationMap = validateCitationMapContract(validCitationMap());

    expect(citationMap.version).toBe("1");
    expect(citationMap.citations[0]).toMatchObject({
      id: "ref_method",
      claimIds: ["claim_main_result"]
    });
  });

  it("rejects raw content carrier fields", () => {
    const citationMap = validCitationMap();
    citationMap.citations[0] = {
      ...citationMap.citations[0],
      content: "raw citation body should not be accepted"
    } as never;

    expect(() => validateCitationMapContract(citationMap)).toThrow("raw content carrier field");
  });

  it("rejects unsupported citation map versions", () => {
    const citationMap = {
      ...validCitationMap(),
      version: "0"
    };

    expect(() => validateCitationMapContract(citationMap)).toThrow("citation map version must be 1");
  });

  it("rejects unknown fields", () => {
    const citationMap = {
      ...validCitationMap(),
      reportBody: "report text must not be embedded"
    };

    expect(() => validateCitationMapContract(citationMap)).toThrow("unknown field");
  });
});
