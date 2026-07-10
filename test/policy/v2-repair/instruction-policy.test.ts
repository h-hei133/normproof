import { describe, expect, it } from "vitest";
import { decideRepairInstructions } from "../../../src/policy/v2-repair/instruction-policy.js";

describe("v2 repair instruction policy", () => {
  it("maps missing and failed evidence to the existing instruction kinds", () => {
    expect(
      decideRepairInstructions({
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: ["unit_tests"]
      })
    ).toEqual([
      { kind: "run_verification_command", target: "typecheck" },
      { kind: "fix_failed_test", target: "unit_tests" }
    ]);
  });

  it("keeps the clarification fallback when no evidence id is classified", () => {
    expect(
      decideRepairInstructions({ missingEvidenceIds: [], failedEvidenceIds: [] })
    ).toEqual([{ kind: "clarify_completion_claim", target: "gate_repair_required" }]);
  });
});
