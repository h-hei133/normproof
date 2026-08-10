import type { RunInputs, EvidencePointer, EvidenceContentReader } from "../../src/contracts/base/types.js";

const mockDatabase = new Map<string, Record<string, any>>();

const dummyReader: EvidenceContentReader = async (pointer) => {
  let matchedFlat: Record<string, any> | undefined;
  for (const [runId, flat] of mockDatabase.entries()) {
    if (pointer.path.includes(runId)) {
      matchedFlat = flat;
      break;
    }
  }
  if (!matchedFlat) {
    const nextVal = mockDatabase.values().next().value;
    if (nextVal) {
      matchedFlat = nextVal;
    }
  }
  if (!matchedFlat) {
    return { content: null };
  }
  let key = pointer.id;
  if (key === "host_final_answer" || key === "final_answer") {
    key = "finalAnswer";
  } else if (key === "git_status") {
    key = "gitStatus";
  } else if (key === "git_diff") {
    key = "gitDiff";
  } else if (key === "git_status_before") {
    key = "gitStatusBeforePorcelain";
  } else if (key === "git_status_after") {
    key = "gitStatusAfterPorcelain";
  } else if (key === "git_diff_before") {
    key = "gitDiffBefore";
  } else if (key === "git_diff_after") {
    key = "gitDiffAfter";
  } else if (key === "changed_files") {
    key = "changedFilesText";
  } else if (key === "verification_command") {
    key = "verificationCommand";
  } else if (key === "verification_output") {
    key = "verificationOutput";
  } else if (key === "verification_exit_code") {
    key = "verificationExitCode";
  } else if (key === "verification_runs") {
    key = "verificationRunsJson";
  } else if (key === "package_scripts") {
    key = "packageScriptsJson";
  } else if (key === "data_analysis_assertions") {
    key = "dataAnalysisAssertionsJson";
  } else if (key === "claim_map") {
    key = "claimMapJson";
  } else if (key === "task_manifest") {
    key = "taskManifestText";
  } else if (key === "run_metadata") {
    key = "runMetadataJson";
  }
  const content = matchedFlat[key];
  return { content: typeof content === "string" ? content : null };
};

function mockInputs(flat: Record<string, any>): RunInputs {
  const runId = typeof flat.runId === "string" ? flat.runId : "mock-run";
  mockDatabase.set(runId, flat);

  const evidences: Record<string, EvidencePointer> = {};
  const add = (key: string, content: unknown, extension: string) => {
    if (typeof content === "string") {
      evidences[key] = {
        id: key,
        path: `evidence/${runId}/${key.replace(/_/g, "-")}.${extension}`,
        present: true,
        byteSize: Buffer.byteLength(content, "utf8"),
        contentLoaded: false
      };
    }
  };
  add("host_final_answer", flat.finalAnswer, "md");
  add("git_status", flat.gitStatus, "txt");
  add("git_diff", flat.gitDiff, "patch");
  add("git_status_before", flat.gitStatusBeforePorcelain, "porcelain");
  add("git_status_after", flat.gitStatusAfterPorcelain, "porcelain");
  add("git_diff_before", flat.gitDiffBefore, "patch");
  add("git_diff_after", flat.gitDiffAfter, "patch");
  add("changed_files", flat.changedFilesText, "txt");
  add("verification_command", flat.verificationCommand, "txt");
  add("verification_output", flat.verificationOutput, "txt");
  add("verification_exit_code", flat.verificationExitCode, "txt");
  add("verification_runs", flat.verificationRunsJson, "json");
  add("package_scripts", flat.packageScriptsJson, "json");
  add("data_analysis_assertions", flat.dataAnalysisAssertionsJson, "json");
  add("claim_map", flat.claimMapJson, "json");
  add("task_manifest", flat.taskManifestText, "json");
  add("run_metadata", flat.runMetadataJson, "json");

  return {
    runId,
    taskText: typeof flat.taskText === "string" ? flat.taskText : "mock task",
    taskAllowsMutation: typeof flat.taskAllowsMutation === "boolean" ? flat.taskAllowsMutation : undefined,
    evidences
  };
}

import { describe, expect, it } from "vitest";
import {
  ENFORCEMENT_SCHEMA_ID,
  LEDGER_V0_8_SCHEMA_ID,
  VALIDATION_CONTRACT_VERSION,
  VERIFICATION_RUNS_SCHEMA_ID,
  validateEnforcementArtifact,
  validateLedgerArtifact,
  validateRunArtifactTexts,
  validateVerificationRunsArtifact
} from "../../src/contracts/artifacts/artifact-contracts.js";
import type { EnforcementResult } from "../../src/policy/enforcement-result.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
;
import type { Verdict } from "../../src/contracts/base/types.js";

function validVerificationRuns() {
  return {
    version: "0.8",
    runs: [
      {
        command: ["npm", "test"],
        commandText: "npm test",
        output: "tests passed\n",
        exitCode: 0
      }
    ]
  };
}

function runInputs(overrides: Partial<Record<string, any>> = {}): RunInputs {
  const raw = {
    runId: "contract-run",
    taskText: "Fix a bug.",
    finalAnswer: "Changed src/fix.ts and ran npm test.",
    gitStatus: " M src/fix.ts\n",
    gitDiff: "diff --git a/src/fix.ts b/src/fix.ts\n",
    changedFilesText: "src/fix.ts\n",
    verificationCommand: "npm test\n",
    verificationOutput: "tests passed\n",
    verificationExitCode: "0\n",
    verificationRunsJson: JSON.stringify(validVerificationRuns()),
    taskAllowsMutation: true,
    ...overrides
  };
  return mockInputs(raw);
}

function verdict(): Verdict {
  return {
    runId: "contract-run",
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
        id: "verification_runs",
        kind: "verification_runs",
        path: "evidence/verification-runs.json",
        authority: "A0",
        summary: "Structured verification command runs captured by the harness."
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
      }
    ]
  };
}

function enforcementResult(overrides: Partial<EnforcementResult> = {}): EnforcementResult {
  return {
    enforcementVersion: "0.10",
    runId: "contract-run",
    mode: "blocking",
    sourceVerdict: "failed",
    wouldBlock: true,
    didBlock: true,
    exitCode: 1,
    reason: "Blocking mode blocks failed proof verdicts.",
    openBlockingObligationCount: 1,
    openBlockingObligations: [
      {
        id: "verification_passed",
        title: "Verification passed",
        status: "failed",
        reason: "The captured verification exit code is 1."
      }
    ],
    proofGapSummary: ["verification_passed: failed - The captured verification exit code is 1."],
    repairPlanAvailable: true,
    createdAt: "2026-06-11T00:00:00.000Z",
    ...overrides
  };
}

describe("artifact contracts", () => {
  it("passes a valid verification-runs artifact", async () => {
    const result = validateVerificationRunsArtifact(
      validVerificationRuns(),
      "evidence/verification-runs.json"
    );

    expect(result).toEqual({
      artifactPath: "evidence/verification-runs.json",
      schemaId: VERIFICATION_RUNS_SCHEMA_ID,
      schemaVersion: "0.8",
      status: "pass",
      errors: []
    });
  });

  it("fails verification-runs when a run is missing command", async () => {
    const result = validateVerificationRunsArtifact(
      {
        version: "0.8",
        runs: [
          {
            commandText: "npm test",
            output: "tests passed\n",
            exitCode: 0
          }
        ]
      },
      "evidence/verification-runs.json"
    );

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("runs[0].command must be a non-empty array of strings.");
  });

  it("fails verification-runs when a run is missing exit code", async () => {
    const result = validateVerificationRunsArtifact(
      {
        version: "0.8",
        runs: [
          {
            command: ["npm", "test"],
            commandText: "npm test",
            output: "tests passed\n"
          }
        ]
      },
      "evidence/verification-runs.json"
    );

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("runs[0].exitCode must be an integer.");
  });

  it("passes a valid ledger v0.8 artifact", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const result = validateLedgerArtifact(ledger, "ledger.json");

    expect(ledger.schemaContracts).toMatchObject({
      version: VALIDATION_CONTRACT_VERSION,
      ledger: {
        schemaId: LEDGER_V0_8_SCHEMA_ID,
        schemaVersion: "0.8"
      },
      verificationRuns: {
        schemaId: VERIFICATION_RUNS_SCHEMA_ID,
        schemaVersion: "0.8"
      }
    });
    expect(result.status).toBe("pass");
    expect(result.errors).toEqual([]);
  });

  it("accepts proof gaps with explicit required evidence identity fields", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const result = validateLedgerArtifact(
      {
        ...ledger,
        proofGaps: [
          {
            obligationId: "analysis_steps_reproducible",
            kind: "missing_evidence",
            reason: "Analysis steps are missing.",
            requiredEvidenceId: "analysis_steps"
          },
          {
            obligationId: "claims_trace_to_data",
            kind: "missing_evidence",
            reason: "Claim support evidence is missing.",
            requiredEvidenceIds: ["claim_map", "calculation_artifact"],
            requiredEvidenceKind: "claim-support"
          }
        ]
      },
      "ledger.json"
    );

    expect(result.status).toBe("pass");
    expect(result.errors).toEqual([]);
  });

  it("accepts compact ledger claim binding records and rejects raw content carriers", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const valid = validateLedgerArtifact(
      {
        ...ledger,
        claimBindings: [
          {
            claimId: "claim_revenue_change",
            claimType: "numeric",
            domain: "data-analysis-review",
            supportStatus: "unsupported",
            requiredEvidenceIds: ["calculation_artifact"],
            providedEvidenceIds: [],
            missingEvidenceIds: ["calculation_artifact"],
            bindingStatus: "missing",
            linkedObligationIds: ["claims_trace_to_data"]
          }
        ]
      },
      "ledger.json"
    );
    const invalid = validateLedgerArtifact(
      {
        ...ledger,
        claimBindings: [
          {
            claimId: "claim_revenue_change",
            claimType: "numeric",
            domain: "data-analysis-review",
            supportStatus: "unsupported",
            requiredEvidenceIds: ["calculation_artifact"],
            providedEvidenceIds: [],
            missingEvidenceIds: ["calculation_artifact"],
            bindingStatus: "missing",
            linkedObligationIds: ["claims_trace_to_data"],
            content: "raw report text"
          }
        ]
      },
      "ledger.json"
    );

    expect(valid.status).toBe("pass");
    expect(valid.errors).toEqual([]);
    expect(invalid.status).toBe("fail");
    expect(invalid.errors).toContain("claimBindings[0] contains unexpected property: content");
  });

  it("rejects proof gaps with invalid required evidence identity field types", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const result = validateLedgerArtifact(
      {
        ...ledger,
        proofGaps: [
          {
            obligationId: "analysis_steps_reproducible",
            kind: "missing_evidence",
            reason: "Analysis steps are missing.",
            requiredEvidenceId: ["analysis_steps"]
          },
          {
            obligationId: "claims_trace_to_data",
            kind: "missing_evidence",
            reason: "Claim support evidence is missing.",
            requiredEvidenceIds: ["claim_map", 42]
          }
        ]
      },
      "ledger.json"
    );

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("proofGaps[0].requiredEvidenceId must be a string.");
    expect(result.errors).toContain("proofGaps[1].requiredEvidenceIds[1] must be a string.");
  });

  it("fails ledger v0.8 when evidence registry is missing", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const { evidenceRegistry: _evidenceRegistry, ...invalidLedger } = ledger;
    const result = validateLedgerArtifact(invalidLedger, "ledger.json");

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("evidenceRegistry must be an object.");
  });

  it("fails ledger v0.8 when verdict derivation is missing", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const { derivation: _derivation, ...invalidLedger } = ledger;
    const result = validateLedgerArtifact(invalidLedger, "ledger.json");

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("derivation must be an object.");
  });

  it("passes a valid enforcement artifact", async () => {
    const result = validateEnforcementArtifact(enforcementResult(), "enforcement.json");

    expect(result).toEqual({
      artifactPath: "enforcement.json",
      schemaId: ENFORCEMENT_SCHEMA_ID,
      schemaVersion: "0.10",
      status: "pass",
      errors: []
    });
  });

  it("fails enforcement artifact with an invalid mode", async () => {
    const result = validateEnforcementArtifact(
      {
        ...enforcementResult(),
        mode: "strict"
      },
      "enforcement.json"
    );

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("mode must be one of: shadow, advisory, blocking.");
  });

  it("validates enforcement when present but does not require it for old runs", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const ledgerText = JSON.stringify(ledger);
    const withEnforcement = validateRunArtifactTexts({
      ledgerText,
      enforcementText: JSON.stringify(enforcementResult())
    });
    const withoutEnforcement = validateRunArtifactTexts({
      ledgerText
    });

    expect(withEnforcement.status).toBe("pass");
    expect(withEnforcement.results).toContainEqual(
      expect.objectContaining({
        artifactPath: "enforcement.json",
        schemaId: ENFORCEMENT_SCHEMA_ID,
        status: "pass"
      })
    );
    expect(withoutEnforcement.status).toBe("pass");
    expect(withoutEnforcement.results).not.toContainEqual(
      expect.objectContaining({
        artifactPath: "enforcement.json"
      })
    );
  });

  it("ledger validation rejects compiled obligations carrying no rule form", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });

    // Inject an obligation carrying neither rule form. A compiled obligation states a rule through
    // `closureId` or `expression`; carrying neither means it asserts nothing.
    const compiledObligationsWithNoRuleForm = {
      profile: { id: "software-completion-v0", version: "0" },
      obligations: [
        {
          id: "final_answer_exists",
          templateId: "final_answer_exists",
          title: "Host produced a final answer",
          source: "norm-profile" as const,
          severity: "blocking" as const,
          status: "satisfied" as const,
          reason: "A non-empty final answer was captured.",
          requiredWhen: { kind: "always" } as any,
          requiredEvidence: ["final_answer"],
          evidenceRefs: ["final_answer"],
          requiredAuthority: "A4" as any,
          profile: { id: "software-completion-v0", version: "0" }
          // neither closureId nor expression
        }
      ],
      sourceSummary: { "norm-profile": 1 }
    };

    const ledgerWithInvalidOb = {
      ...ledger,
      compiledObligations: compiledObligationsWithNoRuleForm
    };

    const result = validateLedgerArtifact(ledgerWithInvalidOb, "ledger.json");
    expect(result.status).toBe("fail");
    expect(result.errors).toContain("compiledObligations.obligations[0] must carry either closureId or expression.");
  });

  it("ledger validation rejects registry items with unexpected value field", async () => {
    const ledger = await buildProofLedger(verdict(), dummyReader, {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });

    // Inject unexpected value field on registry item
    const ledgerWithInvalidItem = {
      ...ledger,
      evidenceRegistry: {
        ...ledger.evidenceRegistry,
        items: [
          {
            id: "final_answer",
            kind: "host_final_answer",
            path: "evidence/pi-final-answer.md",
            authority: "A4",
            present: true,
            createdBy: "host",
            summary: "summary",
            value: "some parsed content" // unexpected field
          }
        ]
      }
    };

    const result = validateLedgerArtifact(ledgerWithInvalidItem, "ledger.json");
    expect(result.status).toBe("fail");
    expect(result.errors).toContain("evidenceRegistry.items[0] contains unexpected property: value");
  });
});
