import { describe, expect, it } from "vitest";
import type { ClaimMapContract } from "../../src/contracts/proof/claim-map-contracts.js";
import type { EvidencePointer, RunInputs } from "../../src/contracts/base/types.js";
import { bindClaimsToEvidence } from "../../src/core/claim-binding.js";

function pointer(id: string, present = true): EvidencePointer {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: present ? 12 : 0,
    contentLoaded: false
  };
}

function inputs(ids: string[]): RunInputs {
  return {
    runId: "claim-binding-run",
    taskText: "Review compact claim bindings.",
    evidences: Object.fromEntries(ids.map((id) => [id, pointer(id)]))
  };
}

function claimMap(claims: ClaimMapContract["claims"]): ClaimMapContract {
  return {
    version: "1",
    claims
  };
}

describe("generic claim binding runtime", () => {
  it("binds supported claims to required and provided evidence ids", () => {
    const result = bindClaimsToEvidence(
      claimMap([
        {
          id: "claim_revenue_change",
          text: "Revenue changed year over year.",
          claimType: "numeric",
          domain: "data-analysis-review",
          requiredEvidenceIds: ["calculation_artifact"],
          providedEvidenceIds: ["calculation_artifact"],
          supportStatus: "supported"
        }
      ]),
      inputs(["calculation_artifact"]),
      { claimMapEvidenceId: "claim_map" }
    );

    expect(result.proofGaps).toEqual([]);
    expect(result.bindings[0]).toMatchObject({
      claimId: "claim_revenue_change",
      claimType: "numeric",
      domain: "data-analysis-review",
      requiredEvidenceIds: ["calculation_artifact"],
      providedEvidenceIds: ["calculation_artifact"],
      missingEvidenceIds: [],
      bindingStatus: "bound"
    });
  });

  it("preserves claim id and concrete missing evidence ids", () => {
    const result = bindClaimsToEvidence(
      claimMap([
        {
          id: "claim_revenue_change",
          text: "Revenue changed year over year.",
          claimType: "numeric",
          domain: "data-analysis-review",
          requiredEvidenceIds: ["calculation_artifact"],
          providedEvidenceIds: [],
          supportStatus: "supported"
        }
      ]),
      inputs(["claim_map"]),
      { claimMapEvidenceId: "claim_map" }
    );

    expect(result.bindings[0]).toMatchObject({
      claimId: "claim_revenue_change",
      missingEvidenceIds: ["calculation_artifact"],
      bindingStatus: "missing"
    });
    expect(result.proofGaps).toContainEqual(
      expect.objectContaining({
        claimId: "claim_revenue_change",
        requiredEvidenceId: "calculation_artifact"
      })
    );
  });

  it("does not let supportStatus alone prove a claim without required evidence", () => {
    const result = bindClaimsToEvidence(
      claimMap([
        {
          id: "claim_without_evidence",
          text: "Revenue changed year over year.",
          claimType: "numeric",
          domain: "data-analysis-review",
          requiredEvidenceIds: [],
          providedEvidenceIds: [],
          supportStatus: "supported"
        }
      ]),
      inputs(["claim_map"]),
      { claimMapEvidenceId: "claim_map" }
    );

    expect(result.bindings[0]).toMatchObject({
      claimId: "claim_without_evidence",
      missingEvidenceIds: ["claim_map"],
      bindingStatus: "missing"
    });
    expect(result.proofGaps[0]).toMatchObject({
      claimId: "claim_without_evidence",
      requiredEvidenceId: "claim_map"
    });
  });

  it("classifies unsupported claims without using claim text as proof", () => {
    const result = bindClaimsToEvidence(
      claimMap([
        {
          id: "claim_unsupported_numeric",
          text: "Revenue changed year over year.",
          claimType: "numeric",
          domain: "data-analysis-review",
          requiredEvidenceIds: ["calculation_artifact", "chart_artifact"],
          providedEvidenceIds: ["calculation_artifact", "chart_artifact"],
          supportStatus: "unsupported"
        }
      ]),
      inputs(["calculation_artifact", "chart_artifact", "claim_map"]),
      { claimMapEvidenceId: "claim_map" }
    );

    expect(result.bindings[0]).toMatchObject({
      claimId: "claim_unsupported_numeric",
      missingEvidenceIds: [],
      bindingStatus: "unsupported"
    });
    expect(result.proofGaps[0]).toMatchObject({
      claimId: "claim_unsupported_numeric",
      requiredEvidenceIds: ["calculation_artifact", "chart_artifact"]
    });
    expect(JSON.stringify(result)).not.toContain("Revenue changed year over year.");
  });

  it("classifies unsupported causal claims separately", () => {
    const result = bindClaimsToEvidence(
      claimMap([
        {
          id: "claim_campaign_caused_growth",
          text: "The campaign caused revenue growth.",
          claimType: "causal",
          domain: "data-analysis-review",
          requiredEvidenceIds: ["calculation_artifact"],
          providedEvidenceIds: ["calculation_artifact"],
          supportStatus: "unsupported",
          causal: true
        }
      ]),
      inputs(["calculation_artifact", "claim_map"]),
      { claimMapEvidenceId: "claim_map" }
    );

    expect(result.bindings[0]).toMatchObject({
      claimId: "claim_campaign_caused_growth",
      bindingStatus: "unsupported_causal"
    });
    expect(result.proofGaps[0]).toMatchObject({
      claimId: "claim_campaign_caused_growth",
      requiredEvidenceId: "claim_map"
    });
  });
});
