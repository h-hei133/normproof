import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/base/types.js";
import { describe, expect, it } from "vitest";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import type { ProofGap } from "../../src/core/proof-gaps.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import type { Verdict } from "../../src/contracts/base/types.js";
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

function pointer(id: string, overrides: Partial<EvidencePointer> = {}): EvidencePointer {
  return {
    id,
    path: `evidence/${id}.txt`,
    present: false,
    byteSize: 0,
    contentLoaded: false,
    ...overrides
  };
}

function runInputs(evidences: Record<string, EvidencePointer> = {}): RunInputs {
  return {
    runId: "ledger-run",
    taskText: "Verify completion evidence.",
    evidences
  };
}

function compiledDocumentWithGap(options: {
  obligationId: string;
  requiredEvidence: string[];
  status?: "missing" | "failed";
  proofGap: NonNullable<CompiledObligationDocument["obligations"][number]["proofGap"]>;
}): CompiledObligationDocument {
  return {
    profile: { id: "software-completion-v0", version: "0" },
    obligations: [
      {
        id: options.obligationId,
        templateId: options.obligationId,
        title: "Evidence identity obligation",
        source: "norm-profile",
        type: "evidence",
        severity: "blocking",
        status: options.status ?? "missing",
        reason: options.proofGap.reason,
        requiredWhen: "always",
        requiredEvidence: options.requiredEvidence,
        evidenceRefs: options.requiredEvidence,
        requiredAuthority: "A0",
        proofGap: options.proofGap,
        profile: { id: "software-completion-v0", version: "0" },
        closureId: "presence"
      }
    ],
    sourceSummary: { "norm-profile": 1 }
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

  it("types proof gaps with explicit required evidence ids", () => {
    const single: ProofGap = {
      obligationId: "analysis_steps_reproducible",
      kind: "missing_evidence",
      reason: "Analysis steps are missing.",
      requiredEvidenceId: "analysis_steps"
    };
    const multiple: ProofGap = {
      obligationId: "controlled_mutation_evidence_present_when_mutation_allowed",
      kind: "missing_evidence",
      reason: "Mutation evidence is missing.",
      requiredEvidenceIds: ["changed_files", "verification_command"]
    };

    expect(single.requiredEvidenceId).toBe("analysis_steps");
    expect(multiple.requiredEvidenceIds).toEqual(["changed_files", "verification_command"]);
  });

  it("projects compiled requiredEvidenceId into ledger proof gaps without treating it as a kind", async () => {
    const compiledObligations = compiledDocumentWithGap({
      obligationId: "analysis_steps_reproducible",
      requiredEvidence: ["analysis_steps"],
      proofGap: {
        kind: "missing_evidence",
        reason: "Analysis steps are missing.",
        requiredEvidenceId: "analysis_steps"
      }
    });
    const ledger = await buildProofLedger(
      baseVerdict({
        status: "partial",
        obligations: [
          {
            id: "analysis_steps_reproducible",
            title: "Analysis steps are reproducible",
            blocking: true,
            status: "missing",
            evidenceIds: [],
            reason: "Analysis steps are missing."
          }
        ]
      }),
      dummyReader,
      {
        inputs: runInputs(),
        compiledObligations,
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "analysis_steps_reproducible",
        requiredEvidenceId: "analysis_steps"
      })
    );
    expect(ledger.proofGaps).not.toContainEqual(
      expect.objectContaining({
        obligationId: "analysis_steps_reproducible",
        requiredEvidenceKind: "analysis_steps"
      })
    );
  });

  it("splits compiled requiredEvidenceIds into ledger proof gaps preserving each concrete id", async () => {
    const compiledObligations = compiledDocumentWithGap({
      obligationId: "controlled_mutation_evidence_present_when_mutation_allowed",
      requiredEvidence: ["changed_files", "verification_command"],
      proofGap: {
        kind: "missing_evidence",
        reason: "Controlled mutation evidence is missing.",
        requiredEvidenceIds: ["changed_files", "verification_command"]
      }
    });
    const ledger = await buildProofLedger(
      baseVerdict({
        status: "partial",
        obligations: [
          {
            id: "controlled_mutation_evidence_present_when_mutation_allowed",
            title: "Controlled mutation evidence is present",
            blocking: true,
            status: "missing",
            evidenceIds: [],
            reason: "Controlled mutation evidence is missing."
          }
        ]
      }),
      dummyReader,
      {
        inputs: runInputs(),
        compiledObligations,
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.proofGaps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ requiredEvidenceId: "changed_files" }),
        expect.objectContaining({ requiredEvidenceId: "verification_command" })
      ])
    );
    expect(ledger.proofGaps.filter((gap) => gap.requiredEvidenceKind !== undefined)).toEqual([]);
  });

  it("preserves denied and unreadable evidence identity on ledger proof gaps", async () => {
    const compiledObligations = compiledDocumentWithGap({
      obligationId: "analysis_steps_reproducible",
      requiredEvidence: ["analysis_steps", "claim_map"],
      proofGap: {
        kind: "missing_evidence",
        reason: "Analysis proof inputs are missing.",
        requiredEvidenceIds: ["analysis_steps", "claim_map"]
      }
    });
    const ledger = await buildProofLedger(
      baseVerdict({
        status: "partial",
        obligations: [
          {
            id: "analysis_steps_reproducible",
            title: "Analysis steps are reproducible",
            blocking: true,
            status: "missing",
            evidenceIds: [],
            reason: "Analysis proof inputs are missing."
          }
        ]
      }),
      dummyReader,
      {
        inputs: runInputs({
          analysis_steps: pointer("analysis_steps", { error: "Access denied by containment policy." }),
          claim_map: pointer("claim_map", { error: "EACCES: permission denied" })
        }),
        compiledObligations,
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.proofGaps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "unreadable_file",
          requiredEvidenceId: "analysis_steps"
        }),
        expect.objectContaining({
          kind: "unreadable_file",
          requiredEvidenceId: "claim_map"
        })
      ])
    );
  });

  it("exposes compact claim binding records from compiled obligations", async () => {
    const compiledObligations = compiledDocumentWithGap({
      obligationId: "claims_trace_to_data",
      requiredEvidence: ["claim_map"],
      proofGap: {
        kind: "missing_evidence",
        reason: "Claim claim_revenue_change is missing calculation_artifact.",
        claimId: "claim_revenue_change",
        requiredEvidenceId: "calculation_artifact"
      }
    });
    compiledObligations.obligations[0].claimBindings = [
      {
        claimId: "claim_revenue_change",
        claimType: "numeric",
        domain: "data-analysis-review",
        supportStatus: "unsupported",
        requiredEvidenceIds: ["calculation_artifact"],
        providedEvidenceIds: [],
        missingEvidenceIds: ["calculation_artifact"],
        bindingStatus: "missing"
      }
    ];

    const ledger = await buildProofLedger(
      baseVerdict({
        status: "partial",
        obligations: [
          {
            id: "claims_trace_to_data",
            title: "Claim map traces non-causal claims to evidence",
            blocking: true,
            status: "missing",
            evidenceIds: ["claim_map"],
            reason: "Claim claim_revenue_change is missing calculation_artifact."
          }
        ]
      }),
      dummyReader,
      {
        inputs: runInputs({ claim_map: pointer("claim_map", { present: true, byteSize: 16 }) }),
        compiledObligations,
        generatedAt: "2026-06-11T00:00:00.000Z"
      }
    );

    expect(ledger.claimBindings).toEqual([
      expect.objectContaining({
        claimId: "claim_revenue_change",
        claimType: "numeric",
        domain: "data-analysis-review",
        supportStatus: "unsupported",
        requiredEvidenceIds: ["calculation_artifact"],
        providedEvidenceIds: [],
        missingEvidenceIds: ["calculation_artifact"],
        bindingStatus: "missing",
        linkedObligationIds: ["claims_trace_to_data"]
      })
    ]);
    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        claimId: "claim_revenue_change",
        requiredEvidenceId: "calculation_artifact"
      })
    );
  });
});
