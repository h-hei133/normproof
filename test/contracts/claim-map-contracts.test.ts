import { describe, expect, it } from "vitest";
import { validateClaimMapContract } from "../../src/contracts/proof/claim-map-contracts.js";

function validClaimMap() {
  return {
    version: "1",
    claims: [
      {
        id: "claim_revenue_change",
        text: "Revenue changed year over year.",
        claimType: "numeric",
        domain: "data-analysis-review",
        requiredEvidenceIds: ["calculation_artifact", "chart_artifact"],
        providedEvidenceIds: ["calculation_artifact", "chart_artifact"],
        supportStatus: "supported",
        causal: false,
        citationIds: ["table_1"],
        artifactIds: ["calculation_artifact"],
        riskTags: ["rounding"],
        limitationRequired: false
      }
    ]
  };
}

describe("claim map contract", () => {
  it("accepts valid compact claim maps", () => {
    const claimMap = validateClaimMapContract(validClaimMap());

    expect(claimMap.version).toBe("1");
    expect(claimMap.claims[0]).toMatchObject({
      id: "claim_revenue_change",
      claimType: "numeric",
      domain: "data-analysis-review",
      requiredEvidenceIds: ["calculation_artifact", "chart_artifact"],
      providedEvidenceIds: ["calculation_artifact", "chart_artifact"],
      supportStatus: "supported"
    });
  });

  it("rejects raw content carrier fields", () => {
    const claimMap = validClaimMap();
    claimMap.claims[0] = {
      ...claimMap.claims[0],
      content: "raw dataset rows should not be accepted"
    } as never;

    expect(() => validateClaimMapContract(claimMap)).toThrow("raw content carrier field");
  });

  it("rejects invalid support status values", () => {
    const claimMap = validClaimMap();
    claimMap.claims[0] = {
      ...claimMap.claims[0],
      supportStatus: "claimed"
    };

    expect(() => validateClaimMapContract(claimMap)).toThrow("supportStatus");
  });

  it("rejects unsupported claim map versions", () => {
    const claimMap = {
      ...validClaimMap(),
      version: "0"
    };

    expect(() => validateClaimMapContract(claimMap)).toThrow("claim map version must be 1");
  });

  it("rejects unknown fields", () => {
    const claimMap = {
      ...validClaimMap(),
      reportBody: "report text must not be embedded"
    };

    expect(() => validateClaimMapContract(claimMap)).toThrow("unknown field");
  });
});
