import { describe, expect, it } from "vitest";
import type { OpenObligationsSummary } from "../../src/core/open-obligations-summary.js";
import {
  buildCompletionGateResultOutput,
  COMPLETION_GATE_CONTRACT,
  buildCompletionGateHookOutput,
  parseCompletionGateHookPayload
} from "../../src/contracts/hooks/completion-gate-contracts.js";
import {
  COMPLETION_GATE_MAX_LISTED_OBLIGATIONS,
  COMPLETION_GATE_MAX_REASON_BYTES,
  decideCompletionGate,
  renderCompletionGateReason
} from "../../src/runtime/completion-gate/decision.js";
import { hasCompletionProgress } from "../../src/runtime/completion-gate/progress.js";

function summary(overrides: Partial<OpenObligationsSummary> = {}): OpenObligationsSummary {
  return {
    summaryVersion: "0.10.1",
    runId: "gate-run",
    sourceVerdict: "not_proven",
    enforcementMode: "shadow",
    wouldBlock: true,
    didBlock: false,
    openBlockingObligationCount: 1,
    openBlockingObligations: [
      {
        obligationId: "structure_ownership_declared",
        title: "Directory ownership is declared",
        status: "missing",
        blocking: true,
        topGapTypes: ["unreadable_file"],
        neededEvidence: ["structure_ownership"],
        repairItemIds: [],
        reason: ""
      }
    ],
    topProofGaps: [],
    nextEvidenceNeeded: ["structure_ownership"],
    repairItemSummaries: [],
    artifactPaths: {},
    scopeHints: { changedFiles: [], scopeNote: "" },
    tokenBudgetHint: { estimatedTokens: 0, budgetNote: "" },
    createdAt: "2026-06-11T00:00:00.000Z",
    ...overrides
  } as OpenObligationsSummary;
}

describe("completion gate payload parsing", () => {
  it("reads the workspace and re-entrancy flag a host reports", () => {
    expect(parseCompletionGateHookPayload({ cwd: "/work", stop_hook_active: false }))
      .toEqual({ cwd: "/work", stopHookActive: false });
  });

  it("treats a missing or malformed re-entrancy flag as active", () => {
    // Mistaking a re-entrant Stop for a first one risks an agent that cannot finish, so the
    // uncertain direction is the one that yields.
    for (const payload of [{}, { stop_hook_active: "no" }, { stop_hook_active: null }, null, "text"]) {
      expect(parseCompletionGateHookPayload(payload).stopHookActive, JSON.stringify(payload)).toBe(true);
    }
  });

  it("only correlates bounded session identities with an explicit re-entry flag", () => {
    expect(parseCompletionGateHookPayload({ session_id: "run:123", stop_hook_active: true }).sessionId)
      .toBe("run:123");
    expect(parseCompletionGateHookPayload({ session_id: "run:123" }).sessionId).toBeUndefined();
    expect(parseCompletionGateHookPayload({ session_id: "x".repeat(129), stop_hook_active: false }).sessionId)
      .toBeUndefined();
  });
});

describe("completion progress", () => {
  it("requires a strict subset of gap identities in the same scope", () => {
    const before = { scope: "same", gaps: ["a", "b", "c"] };
    expect(hasCompletionProgress(before, { scope: "same", gaps: ["a", "b"] })).toBe(true);
    expect(hasCompletionProgress(before, { scope: "same", gaps: ["a", "b", "c"] })).toBe(false);
    expect(hasCompletionProgress(before, { scope: "same", gaps: ["d"] })).toBe(false);
    expect(hasCompletionProgress(before, { scope: "different", gaps: ["a"] })).toBe(false);
  });
});

describe("completion gate decision", () => {
  it("blocks a not-proven run and names the open obligation and needed evidence", () => {
    const decision = decideCompletionGate({
      judgement: { verdictStatus: "not_proven", summary: summary() },
      stopHookActive: false
    });

    expect(decision.decision).toBe("block");
    if (decision.decision !== "block") return;
    expect(decision.reason).toContain("structure_ownership_declared");
    expect(decision.reason).toContain("Directory ownership is declared");
    expect(decision.reason).toContain("structure_ownership");
  });

  it("allows a second Stop after it has already blocked once", () => {
    // A host without a correlated progress record keeps the single-block behavior.
    const decision = decideCompletionGate({
      judgement: { verdictStatus: "not_proven", summary: summary() },
      stopHookActive: true
    });

    expect(decision).toEqual({ decision: "allow", reasonCode: "already_blocked_once" });
  });

  it("allows a proven run", () => {
    const decision = decideCompletionGate({
      judgement: { verdictStatus: "proven", summary: summary({ sourceVerdict: "proven", openBlockingObligations: [] }) },
      stopHookActive: false
    });

    expect(decision).toEqual({ decision: "allow", reasonCode: "proven" });
  });

  it("allows a partial run, because only advisory obligations are open", () => {
    const decision = decideCompletionGate({
      judgement: { verdictStatus: "partial", summary: summary({ sourceVerdict: "partial", openBlockingObligations: [] }) },
      stopHookActive: false
    });

    expect(decision).toEqual({ decision: "allow", reasonCode: "advisory_only" });
  });

  it("allows when the judge could not reach a verdict", () => {
    expect(decideCompletionGate({ judgement: { verdictStatus: null, summary: null }, stopHookActive: false }))
      .toEqual({ decision: "allow", reasonCode: "could_not_judge" });
  });

  it("allows a blocking verdict that names nothing actionable", () => {
    // A denial without a repair path strands the agent, so an unnamed block reports instead.
    const decision = decideCompletionGate({
      judgement: { verdictStatus: "not_proven", summary: summary({ openBlockingObligations: [] }) },
      stopHookActive: false
    });

    expect(decision).toEqual({ decision: "allow", reasonCode: "could_not_judge" });
  });
});

describe("completion gate reason rendering", () => {
  it("bounds the reason and summarizes the remainder", () => {
    const many = Array.from({ length: COMPLETION_GATE_MAX_LISTED_OBLIGATIONS + 5 }, (_unused, index) => ({
      obligationId: `obligation_${index}`,
      title: `Obligation ${index}`,
      status: "missing" as const,
      blocking: true,
      topGapTypes: [],
      neededEvidence: [`evidence_${index}`],
      repairItemIds: [],
      reason: ""
    }));

    const reason = renderCompletionGateReason(summary({
      openBlockingObligations: many.slice(0, 5),
      openBlockingObligationCount: many.length
    }));

    expect(reason).toContain("obligation_0");
    expect(reason).toContain("and 5 more open blocking obligation(s)");
    expect(reason).not.toContain(`obligation_${COMPLETION_GATE_MAX_LISTED_OBLIGATIONS + 1}`);
  });

  it("keeps the injected reason within its byte ceiling", () => {
    const wide = Array.from({ length: COMPLETION_GATE_MAX_LISTED_OBLIGATIONS }, (_unused, index) => ({
      obligationId: `obligation_${index}`,
      title: "x".repeat(2_000),
      status: "missing" as const,
      blocking: true,
      topGapTypes: [],
      neededEvidence: ["y".repeat(2_000)],
      repairItemIds: [],
      reason: "z".repeat(2_000)
    }));

    const reason = renderCompletionGateReason(summary({ openBlockingObligations: wide }));

    expect(Buffer.byteLength(reason, "utf8")).toBeLessThanOrEqual(COMPLETION_GATE_MAX_REASON_BYTES);
    expect(reason).toContain("truncated");
  });

  it("names why a refuted obligation did not hold", () => {
    // A rule refuted over evidence that is entirely present has nothing to list under `needs`, so
    // without the reason the denial would name an obligation and no actionable fact about it.
    const reason = renderCompletionGateReason(summary({
      openBlockingObligations: [
        {
          obligationId: "source_graph_is_acyclic",
          title: "No dependency cycle among source modules",
          status: "failed",
          blocking: true,
          topGapTypes: ["contradictory_evidence"],
          neededEvidence: [],
          repairItemIds: [],
          reason: "dependency cycle: src/api/b.ts -> src/core/a.ts -> src/api/b.ts"
        }
      ],
      nextEvidenceNeeded: []
    }));

    expect(reason).toContain("why: dependency cycle: src/api/b.ts -> src/core/a.ts -> src/api/b.ts");
    expect(reason).not.toContain("needs:");
  });

  it("bounds one obligation's reason so it cannot crowd out the others", () => {
    const reason = renderCompletionGateReason(summary({
      openBlockingObligations: [
        {
          obligationId: "verbose",
          title: "Verbose",
          status: "failed",
          blocking: true,
          topGapTypes: ["contradictory_evidence"],
          neededEvidence: [],
          repairItemIds: [],
          reason: "p".repeat(5_000)
        },
        {
          obligationId: "still_listed",
          title: "Still listed",
          status: "missing",
          blocking: true,
          topGapTypes: ["missing_evidence"],
          neededEvidence: ["something"],
          repairItemIds: [],
          reason: ""
        }
      ]
    }));

    expect(reason).toContain("still_listed");
    expect(reason).toContain("…");
    expect(Buffer.byteLength(reason, "utf8")).toBeLessThanOrEqual(COMPLETION_GATE_MAX_REASON_BYTES);
  });

  it("tells the agent to stop rather than work around an unclosable gap", () => {
    const reason = renderCompletionGateReason(summary());
    expect(reason).toMatch(/stop rather than working around the gate/);
  });
});

describe("completion gate hook output", () => {
  it("emits a block decision with its reason", () => {
    expect(buildCompletionGateHookOutput({ decision: "block", reason: "gap" }))
      .toEqual({ decision: "block", reason: "gap" });
  });

  it("emits nothing when allowing, so the host falls through to its normal flow", () => {
    expect(buildCompletionGateHookOutput({ decision: "allow", reasonCode: "proven" })).toBeUndefined();
  });

  it("builds a versioned proven envelope with attributed evidence", () => {
    expect(buildCompletionGateResultOutput({
      decision: { decision: "allow", reasonCode: "proven" },
      verdictStatus: "proven",
      runId: "run-1",
      evidenceIdentity: ["verification", "task", "verification"]
    })).toEqual({
      contract: COMPLETION_GATE_CONTRACT,
      decision: "allow",
      reasonCode: "proven",
      reason: "Every blocking obligation holds.",
      runId: "run-1",
      evidenceIdentity: ["task", "verification"],
      proofVerdict: "proven"
    });
  });

  it("maps every terminal path without using unknown as a proof verdict", () => {
    expect(buildCompletionGateResultOutput({
      decision: { decision: "block", reason: "gap" },
      verdictStatus: "not_proven",
      evidenceIdentity: ["gap"]
    })).toMatchObject({ decision: "block", reasonCode: "actionable_gap", proofVerdict: "not_proven" });
    expect(buildCompletionGateResultOutput({
      decision: { decision: "allow", reasonCode: "already_blocked_once" },
      verdictStatus: "not_proven",
      evidenceIdentity: []
    })).toMatchObject({ decision: "allow", reasonCode: "already_blocked_once", proofVerdict: "not_reported", evidenceIdentity: ["unspecified"] });
    expect(buildCompletionGateResultOutput({
      decision: { decision: "allow", reasonCode: "not_configured" },
      verdictStatus: null,
      evidenceIdentity: []
    })).toMatchObject({ decision: "unsupported", reasonCode: "not_configured", proofVerdict: "not_reported" });
    expect(buildCompletionGateResultOutput({
      decision: { decision: "allow", reasonCode: "could_not_judge" },
      verdictStatus: null,
      evidenceIdentity: []
    })).toMatchObject({ decision: "unknown", reasonCode: "could_not_judge", proofVerdict: "not_reported" });
    expect(buildCompletionGateResultOutput({
      decision: { decision: "unsupported", reasonCode: "invalid_input", reason: "bad input" },
      verdictStatus: null,
      evidenceIdentity: []
    })).toMatchObject({ decision: "unsupported", reasonCode: "invalid_input", proofVerdict: "not_reported" });
    expect(buildCompletionGateResultOutput({
      decision: { decision: "failed", reasonCode: "internal_error", reason: "boom" },
      verdictStatus: null,
      evidenceIdentity: []
    })).toMatchObject({ decision: "failed", reasonCode: "internal_error", proofVerdict: "not_reported" });
  });
});
