import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/types.js";
import { describe, expect, it } from "vitest";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import type { Verdict } from "../../src/contracts/types.js";
const dummyReader: EvidenceContentReader = async () => ({ content: "" });


function baseVerdict(overrides: Partial<Verdict> = {}): Verdict {
  return {
    runId: "ledger-run",
    status: "proven",
    summary: "All blocking obligations are satisfied by available evidence.",
    evidence: [
      {
        id: "final_answer",
        kind: "host_final_answer",
        path: "evidence/pi-final-answer.md",
        authority: "A4",
        summary: "Final answer produced by the host agent."
      },
      {
        id: "git_status",
        kind: "git_status",
        path: "evidence/git-status.txt",
        authority: "A0",
        summary: "Repository status after the run."
      }
    ],
    obligations: [
      {
        id: "final_answer_exists",
        title: "Host produced a final answer",
        blocking: true,
        status: "satisfied",
        evidenceIds: ["final_answer"],
        reason: "A non-empty final answer was captured."
      },
      {
        id: "no_file_mutation_when_requested",
        title: "No files were modified when the task requested no modification",
        blocking: true,
        status: "satisfied",
        evidenceIds: ["git_status"],
        reason: "git status is clean and git diff is empty."
      }
    ],
    ...overrides
  };
}

describe("buildProofLedger", () => {
  it("creates a satisfied ledger from a proven no-mutation run", async () => {
    const ledger = await buildProofLedger(baseVerdict(), dummyReader, {
      generatedAt: "2026-06-11T00:00:00.000Z"
    });

    expect(ledger.version).toBe("0.8");
    expect(ledger.runId).toBe("ledger-run");
    expect(ledger.evidenceRegistry.version).toBe("0.8");
    expect(ledger.evidenceRegistry.items).toContainEqual(
      expect.objectContaining({
        id: "final_answer",
        kind: "host_final_answer",
        present: true
      })
    );
    expect(ledger.summary.statusCounts.satisfied).toBe(2);
    expect(ledger.summary.openCount).toBe(0);
    expect(ledger.proofGaps).toEqual([]);
    expect(ledger.evidenceBindings).toContainEqual(expect.objectContaining({
      obligationId: "no_file_mutation_when_requested",
      evidenceId: "git_status",
      requiredEvidenceKind: "git_status",
      bindingStatus: "bound",
      requiredAuthority: "A0",
      authority: "A0"
    }));
    expect(ledger.derivation.verdictStatus).toBe("proven");
    expect(ledger.derivation.inputVerdictStatus).toBe("proven");
  });

  it("records controlled mutation verification evidence bindings", async () => {
    const ledger = await buildProofLedger(
      baseVerdict({
        evidence: [
          {
            id: "verification_exit_code",
            kind: "verification_exit_code",
            path: "evidence/verification-exit-code.txt",
            authority: "A0",
            summary: "Verification command exit code captured by the harness."
          }
        ],
        obligations: [
          {
            id: "verification_passed",
            title: "Verification command passed",
            blocking: true,
            status: "satisfied",
            evidenceIds: ["verification_exit_code"],
            reason: "The captured verification exit code is 0."
          }
        ]
      }), dummyReader,
      {
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.obligations[0]).toMatchObject({
      id: "verification_passed",
      status: "satisfied",
      requiredAuthority: "A0",
      providedAuthorities: ["A0"]
    });
    expect(ledger.evidenceBindings[0]).toMatchObject({
      obligationId: "verification_passed",
      evidenceId: "verification_exit_code"
    });
  });

  it("adds a missing evidence proof gap for an open obligation", async () => {
    const ledger = await buildProofLedger(
      baseVerdict({
        status: "partial",
        obligations: [
          {
            id: "verification_command_captured",
            title: "Verification command was captured",
            blocking: true,
            status: "missing",
            evidenceIds: [],
            reason: "No verification command was captured."
          }
        ]
      }), dummyReader,
      {
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.obligations[0].status).toBe("open");
    expect(ledger.proofGaps).toContainEqual({
      obligationId: "verification_command_captured",
      kind: "missing_evidence",
      reason: "No verification command was captured."
    });
  });

  it("adds a verification failed proof gap for failed verification", async () => {
    const ledger = await buildProofLedger(
      baseVerdict({
        status: "failed",
        obligations: [
          {
            id: "verification_passed",
            title: "Verification command passed",
            blocking: true,
            status: "failed",
            evidenceIds: ["verification_exit_code"],
            reason: "The captured verification exit code is 1."
          }
        ]
      }), dummyReader,
      {
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.obligations[0].status).toBe("failed");
    expect(ledger.proofGaps).toContainEqual({
      obligationId: "verification_passed",
      kind: "verification_failed",
      reason: "The captured verification exit code is 1."
    });
    expect(ledger.derivation.verdictStatus).toBe("failed");
  });

  it("does not create a weak evidence gap when sufficient A0 evidence is also bound", async () => {
    const ledger = await buildProofLedger(
      baseVerdict({
        evidence: [
          {
            id: "final_answer",
            kind: "host_final_answer",
            path: "evidence/pi-final-answer.md",
            authority: "A4",
            summary: "Final answer produced by the host agent."
          },
          {
            id: "verification_command",
            kind: "verification_command",
            path: "evidence/verification-command.txt",
            authority: "A0",
            summary: "Verification command captured by the harness."
          }
        ],
        obligations: [
          {
            id: "final_answer_mentions_verification_if_required",
            title: "Final answer mentions required verification",
            blocking: true,
            status: "satisfied",
            evidenceIds: ["final_answer", "verification_command"],
            reason: "The final answer mentions the captured command or a verification-related term."
          }
        ]
      }), dummyReader,
      {
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.proofGaps).not.toContainEqual(
      expect.objectContaining({
        obligationId: "final_answer_mentions_verification_if_required",
        kind: "weak_evidence"
      })
    );
  });
});
