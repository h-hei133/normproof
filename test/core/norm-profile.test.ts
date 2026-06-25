import { describe, expect, it } from "vitest";
import { loadNormProfile } from "../../src/manifest/norm-profile.js";
import { CLOSURE_EVALUATORS } from "../../src/engine/closures/registry.js";

describe("norm profile contracts", () => {
  const profiles = [
    "software-completion-v0",
    "data-analysis/v0",
    "paper-writing/v0",
    "data-analysis-review-v0",
    "paper-writing-review-v0"
  ];

  it("ensures every obligation is fully compliant with v0.17 contract rules", async () => {
    for (const profileId of profiles) {
      const profile = await loadNormProfile(profileId);

      for (const t of profile.obligationTemplates) {
        const path = `${profileId} -> ${t.id}`;

        // 1. Every obligation has closureId
        expect(t.closureId, `${path} must have closureId`).toBeDefined();
        expect(typeof t.closureId).toBe("string");

        // 2. Every obligation has requiredAuthority
        expect(t.requiredAuthority, `${path} must have requiredAuthority`).toBeDefined();

        // 3. Every closureId exists in the closure registry
        expect(CLOSURE_EVALUATORS[t.closureId], `${path} closureId '${t.closureId}' must exist in registry`).toBeDefined();

        // 4. Every requiredAuthority is A0, A1, A2, A3, or A4
        expect(["A0", "A1", "A2", "A3", "A4"], `${path} invalid requiredAuthority`).toContain(t.requiredAuthority);

        // 5. evidence_presence_only obligation titles do not claim deep semantic proof
        if (t.closureId === "evidence_presence_only") {
          expect(t.title.toLowerCase(), `${path} presence title must not overclaim`).toContain("present");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("rigorous");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("satisfied");
          expect(t.title.toLowerCase(), `${path} presence title must not claim logic/proof`).not.toContain("traceable");
        }

        // 6. blocking deterministic obligations do not use A4 unless the obligation is explicitly about final answer text
        if (t.severity === "blocking" && t.requiredAuthority === "A4") {
          const isFinalAnswerObligation = t.id.includes("final_answer");
          expect(isFinalAnswerObligation, `${path} must not use A4 authority for deterministic obligations`).toBe(true);
        }

        // 7. No profile uses removed closure ids (e.g. generic_evidence_rules)
        expect(t.closureId).not.toBe("generic_evidence_rules");

        // 8. Every required evidence id uses stable normalized naming
        for (const req of t.requiredEvidence) {
          expect(req, `${path} required evidence '${req}' must use normalized naming`).not.toContain("-");
        }
      }
    }
  });
});
