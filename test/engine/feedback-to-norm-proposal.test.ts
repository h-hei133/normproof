import { describe, expect, it } from "vitest";
import { buildFeedbackToNormProposal } from "../../src/engine/feedback-to-norm-proposal-builder.js";
import { validateFeedbackToNormProposal, FEEDBACK_TO_NORM_PROPOSAL_VERSION } from "../../src/contracts/feedback-to-norm-proposal-contracts.js";
import type { ProofGap } from "../../src/core/proof-gaps.js";

function gap(kind: string, reason: string, obligationId = "obl-1"): Pick<ProofGap, "kind" | "reason" | "obligationId"> {
  return { kind, reason, obligationId } as Pick<ProofGap, "kind" | "reason" | "obligationId">;
}

describe("v0.35 - Feedback-to-Norm Proposal validation", () => {
  it("validates well-formed proposal", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "no evidence for required field")] });
    expect(() => validateFeedbackToNormProposal(p)).not.toThrow();
  });

  it("rejects wrong version", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    expect(() => validateFeedbackToNormProposal({ ...p, version: "0.9.0" })).toThrow("version must be");
  });

  it("rejects missing proposalId", () => {
    const p = { ...buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] }) } as Record<string, unknown>;
    delete p.proposalId;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("proposalId");
  });

  it("rejects unknown field", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    expect(() => validateFeedbackToNormProposal({ ...p, extra: 1 })).toThrow("unknown field");
  });

  it("rejects severity other than advisory", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    (p.proposedChanges[0] as Record<string, unknown>).severity = "blocking";
    expect(() => validateFeedbackToNormProposal(p)).toThrow("advisory");
  });

  it("rejects requiresHumanApproval not true", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    (p.proposedChanges[0] as Record<string, unknown>).requiresHumanApproval = false;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("true");
  });

  it("rejects unknown change field", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    (p.proposedChanges[0] as Record<string, unknown>).extraChange = 1;
    expect(() => validateFeedbackToNormProposal(p)).toThrow("unknown:");
  });

  it("rejects raw sentinels in raw object", () => {
    const raw = {
      version: FEEDBACK_TO_NORM_PROPOSAL_VERSION,
      proposalId: "p1",
      taskId: "t1",
      summary: "RAW_DATASET_SENTINEL found here",
      proposedChanges: [{ changeId: "c1", target: "norm-pack.general", reason: "test", severity: "advisory", requiresHumanApproval: true, source: { kind: "test" } }]
    };
    expect(() => validateFeedbackToNormProposal(raw)).toThrow("must not contain");
  });

  it("metadata-only: no raw evidence or verdict fields", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    const json = JSON.stringify(p);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("verdict");
    expect(json).not.toContain("proofSummary");
  });
});

describe("v0.35 - Feedback-to-Norm Proposal builder", () => {
  it("version is correct", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    expect(p.version).toBe(FEEDBACK_TO_NORM_PROPOSAL_VERSION);
  });

  it("proposalId and taskId set", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    expect(p.proposalId).toBe("proposal-t1");
    expect(p.taskId).toBe("t1");
  });

  it("generates one change per proof gap", () => {
    const gaps = [gap("missing_evidence", "r1"), gap("verification_failed", "r2")];
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: gaps });
    expect(p.proposedChanges.length).toBe(2);
  });

  it("every change requires human approval", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    for (const c of p.proposedChanges) {
      expect(c.requiresHumanApproval).toBe(true);
      expect(c.severity).toBe("advisory");
    }
  });

  it("derives target from gap kind", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    expect(p.proposedChanges[0].target).toBe("norm-pack.evidence-requirements");
  });

  it("unknown gap kind falls back to general", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("unknown_kind", "test")] });
    expect(p.proposedChanges[0].target).toBe("norm-pack.general");
  });

  it("includes feedback signals", () => {
    const p = buildFeedbackToNormProposal({
      taskId: "t1",
      proofGaps: [],
      signals: [{ gapKind: "missing_evidence", reason: "dataset declaration needed" }]
    });
    expect(p.proposedChanges.length).toBe(1);
    expect(p.proposedChanges[0].source.kind).toBe("feedback-signal");
  });

  it("summary is compact and mentions human approval", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [gap("missing_evidence", "test")] });
    expect(p.summary).toContain("human approval");
    expect(p.summary.length).toBeLessThan(600);
  });

  it("empty proof gaps produces empty changes", () => {
    const p = buildFeedbackToNormProposal({ taskId: "t1", proofGaps: [] });
    expect(p.proposedChanges.length).toBe(0);
  });
});
