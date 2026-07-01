import { describe, expect, it } from "vitest";
import { buildFeedbackToNormProposal } from "../../../src/engine/advisory/feedback-to-norm-proposal-builder.js";
import { validateFeedbackToNormProposal, FEEDBACK_TO_NORM_PROPOSAL_VERSION } from "../../../src/contracts/advisory/feedback-to-norm-proposal-contracts.js";
import type { ProofGap } from "../../../src/core/proof-gaps.js";

function gap(kind: string, reason: string, obligationId = "obl-1", requiredEvidenceIds: string[] = []) {
  return { kind, reason, obligationId, requiredEvidenceIds } as Pick<ProofGap, "kind" | "reason" | "obligationId" | "requiredEvidenceIds">;
}

function validInput() {
  return {
    runId: "r1",
    sourceReviewId: "review-r1",
    sourceTaskId: "t1",
    generatedAt: "2026-06-30T00:00:00Z",
    proofGaps: [gap("missing_evidence", "no evidence for field x")],
    feedbackSignals: [],
    artifactIds: ["ev1"],
    obligationIds: ["obl-1"],
    gateIds: []
  };
}

describe("v0.35.2 - Feedback-to-Norm Proposal validation", () => {
  it("validates well-formed proposal", () => {
    const p = buildFeedbackToNormProposal(validInput());
    expect(() => validateFeedbackToNormProposal(p)).not.toThrow();
  });

  it("rejects wrong version", () => {
    const p = buildFeedbackToNormProposal(validInput());
    expect(() => validateFeedbackToNormProposal({ ...p, version: "0.9.0" })).toThrow("version must be");
  });

  it("rejects missing proposalId", () => {
    const p = { ...buildFeedbackToNormProposal(validInput()) } as Record<string, unknown>;
    delete p.proposalId;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("proposalId");
  });

  it("rejects unknown top-level field", () => {
    const p = buildFeedbackToNormProposal(validInput());
    expect(() => validateFeedbackToNormProposal({ ...p, taskId: "x" })).toThrow("unknown field");
  });

  it("rejects missing inputSummary field", () => {
    const p = buildFeedbackToNormProposal(validInput());
    const p2 = JSON.parse(JSON.stringify(p));
    delete p2.inputSummary.proofGapCount;
    expect(() => validateFeedbackToNormProposal(p2)).toThrow("inputSummary missing");
  });

  it("rejects negative proofGapCount", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.proofGapCount = -1;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("non-negative");
  });

  it("rejects NaN proofGapCount", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.proofGapCount = NaN;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("non-negative");
  });

  it("rejects Infinity proofGapCount", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.proofGapCount = Infinity;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("non-negative");
  });

  it("rejects invalid status", () => {
    const p = buildFeedbackToNormProposal(validInput());
    (p as Record<string, unknown>).status = "invalid";
    expect(() => validateFeedbackToNormProposal(p)).toThrow("status must be");
  });

  it("rejects unknown proposedChange field", () => {
    const p = buildFeedbackToNormProposal(validInput());
    (p.proposedChanges[0] as Record<string, unknown>).severity = "advisory";
    expect(() => validateFeedbackToNormProposal(p)).toThrow("unknown:");
  });

  it("rejects requiresHumanApproval false", () => {
    const p = buildFeedbackToNormProposal(validInput());
    (p.proposedChanges[0] as Record<string, unknown>).requiresHumanApproval = false;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must be true");
  });

  it("rejects invalid riskLevel", () => {
    const p = buildFeedbackToNormProposal(validInput());
    (p.proposedChanges[0] as Record<string, unknown>).riskLevel = "high";
    expect(() => validateFeedbackToNormProposal(p)).toThrow("riskLevel must be");
  });

  it("rejects unknown rejectedSignal field", () => {
    const p = { ...buildFeedbackToNormProposal(validInput()), rejectedSignals: [{ signalId: "s1", reason: "test", extra: 1 }] };
    expect(() => validateFeedbackToNormProposal(p)).toThrow("unknown:");
  });

  it("rejects raw sentinels in raw object", () => {
    expect(() => validateFeedbackToNormProposal({
      version: FEEDBACK_TO_NORM_PROPOSAL_VERSION,
      proposalId: "p1", runId: "r1", sourceReviewId: "sr1", sourceTaskId: "st1",
      generatedAt: "2026-01-01T00:00:00Z",
      inputSummary: { proofGapCount: 0, feedbackSignalCount: 0, artifactIds: [], obligationIds: [], gateIds: [] },
      status: "empty", proposedChanges: [], rejectedSignals: [],
      safetyNotes: ["RAW_DATASET_SENTINEL in notes"]
    })).toThrow("must not contain");
  });

  it("rejects empty string in artifactIds", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.artifactIds = [""];
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must not be empty");
  });

  it("rejects empty string in obligationIds", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.obligationIds = [""];
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must not be empty");
  });

  it("rejects empty string in gateIds", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.inputSummary.gateIds = [""];
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must not be empty");
  });

  it("rejects empty string in evidencePointers", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.proposedChanges[0].evidencePointers = [""];
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must not be empty");
  });

  it("rejects empty string in safetyNotes", () => {
    const p = buildFeedbackToNormProposal(validInput());
    p.safetyNotes = [""];
    expect(() => validateFeedbackToNormProposal(p)).toThrow("must be non-empty string");
  });
});

describe("v0.35.2 - Feedback-to-Norm Proposal builder", () => {
  it("version is correct", () => {
    expect(buildFeedbackToNormProposal(validInput()).version).toBe(FEEDBACK_TO_NORM_PROPOSAL_VERSION);
  });

  it("generatedAt comes from input", () => {
    const input = validInput();
    input.generatedAt = "2025-01-01T12:00:00Z";
    expect(buildFeedbackToNormProposal(input).generatedAt).toBe("2025-01-01T12:00:00Z");
  });

  it("status is proposed when changes exist", () => {
    expect(buildFeedbackToNormProposal(validInput()).status).toBe("proposed");
  });

  it("status is empty with no proof gaps and no feedback", () => {
    const input = { ...validInput(), proofGaps: [], feedbackSignals: [] };
    expect(buildFeedbackToNormProposal(input).status).toBe("empty");
  });

  it("status is rejected with only rejected feedback signals", () => {
    const input = { ...validInput(), proofGaps: [], feedbackSignals: [{ id: "s1", kind: "unknown", reason: "too vague" }] };
    const p = buildFeedbackToNormProposal(input);
    expect(p.status).toBe("rejected");
    expect(p.rejectedSignals.length).toBe(1);
    expect(p.proposedChanges.length).toBe(0);
  });

  it("every proposed change requires human approval", () => {
    const p = buildFeedbackToNormProposal(validInput());
    for (const c of p.proposedChanges) {
      expect(c.requiresHumanApproval).toBe(true);
    }
  });

  it("proposed change has expected fields", () => {
    const p = buildFeedbackToNormProposal(validInput());
    const c = p.proposedChanges[0];
    expect(c.changeId).toBeTruthy();
    expect(c.kind).toBe("missing_evidence");
    expect(c.target).toBe("norm-pack.evidence-requirements");
    expect(c.reason).toBeTruthy();
    expect(Array.isArray(c.evidencePointers)).toBe(true);
    expect(c.expectedEffect).toBeTruthy();
    expect(c.riskLevel).toBe("medium");
    expect(c.requiresHumanApproval).toBe(true);
  });

  it("safetyNotes populated for proposed status", () => {
    expect(buildFeedbackToNormProposal(validInput()).safetyNotes.length).toBeGreaterThan(0);
  });

  it("safetyNotes empty for empty status", () => {
    const input = { ...validInput(), proofGaps: [], feedbackSignals: [] };
    expect(buildFeedbackToNormProposal(input).safetyNotes.length).toBe(0);
  });

  it("derives target from gap kind", () => {
    const p = buildFeedbackToNormProposal(validInput());
    expect(p.proposedChanges[0].target).toBe("norm-pack.evidence-requirements");
  });

  it("includes inputSummary counts", () => {
    const p = buildFeedbackToNormProposal(validInput());
    expect(p.inputSummary.proofGapCount).toBe(1);
    expect(p.inputSummary.artifactIds).toEqual(["ev1"]);
    expect(p.inputSummary.obligationIds).toEqual(["obl-1"]);
  });

  it("proposedChanges sorted by kind then changeId", () => {
    const input = {
      ...validInput(),
      proofGaps: [
        gap("verification_failed", "fail1"),
        gap("missing_evidence", "missing1")
      ]
    };
    const p = buildFeedbackToNormProposal(input);
    expect(p.proposedChanges[0].kind).toBe("missing_evidence");
    expect(p.proposedChanges[1].kind).toBe("verification_failed");
  });

  it("reversed input order produces identical sorted output", () => {
    const input = {
      ...validInput(),
      proofGaps: [
        gap("missing_evidence", "b"),
        gap("verification_failed", "a")
      ]
    };
    const reverseInput = {
      ...validInput(),
      proofGaps: [
        gap("verification_failed", "a"),
        gap("missing_evidence", "b")
      ]
    };
    const forward = JSON.stringify(buildFeedbackToNormProposal(input));
    const reverse = JSON.stringify(buildFeedbackToNormProposal(reverseInput));
    expect(forward).toBe(reverse);
  });

  it("rejectedSignals sorted by signalId", () => {
    const input = {
      ...validInput(),
      proofGaps: [],
      feedbackSignals: [
        { id: "z-sig", kind: "unknown", reason: "z" },
        { id: "a-sig", kind: "unknown", reason: "a" }
      ]
    };
    const p = buildFeedbackToNormProposal(input);
    expect(p.rejectedSignals[0].signalId).toBe("a-sig");
    expect(p.rejectedSignals[1].signalId).toBe("z-sig");
  });

  it("same-kind gaps sorted by reason (tie-break)", () => {
    const input = {
      ...validInput(),
      proofGaps: [
        gap("missing_evidence", "z-reason"),
        gap("missing_evidence", "a-reason")
      ]
    };
    const p = buildFeedbackToNormProposal(input);
    expect(p.proposedChanges[0].kind).toBe("missing_evidence");
    expect(p.proposedChanges[0].reason).toContain("a-reason");
    expect(p.proposedChanges[1].reason).toContain("z-reason");
  });

  it("reversed same-kind input produces identical output", () => {
    const input = {
      ...validInput(),
      proofGaps: [
        gap("missing_evidence", "z"),
        gap("missing_evidence", "a")
      ]
    };
    const reverseInput = {
      ...validInput(),
      proofGaps: [
        gap("missing_evidence", "a"),
        gap("missing_evidence", "z")
      ]
    };
    const forward = JSON.stringify(buildFeedbackToNormProposal(input));
    const reverse = JSON.stringify(buildFeedbackToNormProposal(reverseInput));
    expect(forward).toBe(reverse);
  });

  it("input generatedAt is preserved when provided", () => {
    const input = validInput();
    input.generatedAt = "2025-01-01T12:00:00Z";
    expect(buildFeedbackToNormProposal(input).generatedAt).toBe("2025-01-01T12:00:00Z");
  });

  it("same signalId rejectedSignals sorted by reason", () => {
    const input = {
      ...validInput(),
      proofGaps: [],
      feedbackSignals: [
        { id: "sig-1", kind: "unknown", reason: "z-reason" },
        { id: "sig-1", kind: "unknown", reason: "a-reason" }
      ]
    };
    const p = buildFeedbackToNormProposal(input);
    expect(p.rejectedSignals.length).toBe(2);
    expect(p.rejectedSignals[0].reason).toContain("a-reason");
    expect(p.rejectedSignals[1].reason).toContain("z-reason");
  });

  it("reversed same signalId input produces identical rejectedSignals output", () => {
    const input = {
      ...validInput(),
      proofGaps: [],
      feedbackSignals: [
        { id: "sig-1", kind: "unknown", reason: "z" },
        { id: "sig-1", kind: "unknown", reason: "a" }
      ]
    };
    const reverseInput = {
      ...validInput(),
      proofGaps: [],
      feedbackSignals: [
        { id: "sig-1", kind: "unknown", reason: "a" },
        { id: "sig-1", kind: "unknown", reason: "z" }
      ]
    };
    const forward = JSON.stringify(buildFeedbackToNormProposal(input));
    const reverse = JSON.stringify(buildFeedbackToNormProposal(reverseInput));
    expect(forward).toBe(reverse);
  });

  it("explicit generatedAt is preserved when provided", () => {
    const input = validInput();
    input.generatedAt = "2025-01-01T12:00:00Z";
    expect(buildFeedbackToNormProposal(input).generatedAt).toBe("2025-01-01T12:00:00Z");
  });
});
