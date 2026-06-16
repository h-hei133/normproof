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
} from "../../src/contracts/artifact-contracts.js";
import type { EnforcementResult } from "../../src/policy/enforcement-result.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import type { RunInputs } from "../../src/legacy/truth-kernel.js";
import type { Verdict } from "../../src/contracts/types.js";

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

function runInputs(overrides: Partial<RunInputs> = {}): RunInputs {
  return {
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
    const ledger = await buildProofLedger(verdict(), {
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

  it("fails ledger v0.8 when evidence registry is missing", async () => {
    const ledger = await buildProofLedger(verdict(), {
      inputs: runInputs(),
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const { evidenceRegistry: _evidenceRegistry, ...invalidLedger } = ledger;
    const result = validateLedgerArtifact(invalidLedger, "ledger.json");

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("evidenceRegistry must be an object.");
  });

  it("fails ledger v0.8 when verdict derivation is missing", async () => {
    const ledger = await buildProofLedger(verdict(), {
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
    const ledger = await buildProofLedger(verdict(), {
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
});
