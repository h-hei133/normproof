import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ENFORCEMENT_SCHEMA_ID,
  LEDGER_V0_8_SCHEMA_ID,
  VERIFICATION_RUNS_SCHEMA_ID,
  OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
  validateEnforcementArtifact,
  validateLedgerArtifact,
  validateVerificationRunsArtifact,
  validateOpenObligationsSummaryArtifact
} from "../../src/contracts/artifacts/artifact-contracts.js";

const fixturesRoot = resolve("test", "fixtures", "v0.8.2");

type SerializedLedger = {
  version?: string;
  schemaContracts?: {
    ledger?: { schemaId?: string; validationStatus?: string };
    verificationRuns?: { schemaId?: string; validationStatus?: string };
    validationResults?: Array<{ artifactPath: string; status: string }>;
  };
  evidenceRegistry?: { version?: string; items?: Array<{ id: string; present: boolean }> };
  evidenceBindings?: Array<{ obligationId: string; bindingStatus: string }>;
  proofGaps?: Array<{ obligationId: string; kind: string }>;
  derivation?: { verdictStatus?: string; inputVerdictStatus?: string; summary?: string };
};

async function readText(fixtureName: string, relativePath: string): Promise<string> {
  return readFile(join(fixturesRoot, fixtureName, relativePath), "utf8");
}

async function readJson<T>(fixtureName: string, relativePath: string): Promise<T> {
  return JSON.parse(await readText(fixtureName, relativePath)) as T;
}

async function expectFixtureFiles(fixtureName: string, relativePaths: string[]): Promise<void> {
  for (const relativePath of relativePaths) {
    await expect(readText(fixtureName, relativePath), relativePath).resolves.toEqual(expect.any(String));
  }
}

function assertCommonLedgerSections(ledger: SerializedLedger): void {
  expect(ledger.version).toBe("0.8");
  expect(ledger.schemaContracts?.ledger).toMatchObject({
    schemaId: LEDGER_V0_8_SCHEMA_ID,
    validationStatus: "pass"
  });
  expect(ledger.schemaContracts?.validationResults).toContainEqual(
    expect.objectContaining({
      artifactPath: "ledger.json",
      status: "pass"
    })
  );
  expect(ledger.evidenceRegistry?.version).toBe("0.8");
  expect(ledger.evidenceRegistry?.items?.length).toBeGreaterThan(0);
  expect(ledger.evidenceBindings?.length).toBeGreaterThan(0);
  expect(ledger.proofGaps).toEqual(expect.any(Array));
  expect(ledger.derivation).toMatchObject({
    inputVerdictStatus: expect.any(String),
    summary: expect.any(String)
  });
}

function assertReportSections(report: string): void {
  expect(report).toContain("## Enforcement");
  expect(report).toContain("## Artifact Contract");
  expect(report).toContain("## Evidence Registry Summary");
  expect(report).toContain("## Evidence Binding Summary");
  expect(report).toContain("## Proof Gaps");
  expect(report).toContain("## Verdict Derivation");
}

describe("serialized v0.8.2 run fixtures", () => {
  it("locks a successful multi-command manifest run", async () => {
    const fixtureName = "successful-multi-command";

    await expectFixtureFiles(fixtureName, [
      "task.json",
      "run-metadata.json",
      "evidence/pi-final-answer.md",
      "evidence/git-status.txt",
      "evidence/git-diff.patch",
      "evidence/changed-files.txt",
      "evidence/verification-command.txt",
      "evidence/verification-output.txt",
      "evidence/verification-exit-code.txt",
      "evidence/verification-runs.json",
      "verdict.json",
      "ledger.json",
      "enforcement.json",
      "open-obligations-summary.json",
      "report.md"
    ]);

    const verificationRuns = await readJson<unknown>(fixtureName, "evidence/verification-runs.json");
    const verificationRunsValidation = validateVerificationRunsArtifact(
      verificationRuns,
      "evidence/verification-runs.json"
    );
    expect(verificationRunsValidation).toMatchObject({
      schemaId: VERIFICATION_RUNS_SCHEMA_ID,
      status: "pass",
      errors: []
    });

    const verdict = await readJson<{ status: string }>(fixtureName, "verdict.json");
    expect(verdict.status).toBe("proven");

    const ledger = await readJson<
      SerializedLedger & {
        schemaContracts?: {
          verificationRuns?: { schemaId?: string; validationStatus?: string };
        };
        evidenceRegistry?: { items?: Array<{ id: string; present: boolean }> };
        derivation?: { verdictStatus?: string; blockingProblemCount?: number };
      }
    >(fixtureName, "ledger.json");
    expect(validateLedgerArtifact(ledger, "ledger.json")).toMatchObject({
      status: "pass",
      errors: []
    });
    assertCommonLedgerSections(ledger);
    expect(ledger.schemaContracts?.verificationRuns).toMatchObject({
      schemaId: VERIFICATION_RUNS_SCHEMA_ID,
      validationStatus: "pass"
    });
    expect(ledger.evidenceRegistry?.items).toContainEqual(
      expect.objectContaining({
        id: "verification_runs",
        present: true
      })
    );
    expect(ledger.derivation).toMatchObject({
      verdictStatus: "proven",
      blockingProblemCount: 0
    });

    expect(validateEnforcementArtifact(await readJson<unknown>(fixtureName, "enforcement.json"))).toMatchObject({
      schemaId: ENFORCEMENT_SCHEMA_ID,
      status: "pass",
      errors: []
    });

    const summary = await readJson<unknown>(fixtureName, "open-obligations-summary.json");
    expect(validateOpenObligationsSummaryArtifact(summary)).toMatchObject({
      schemaId: OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
      status: "pass",
      errors: []
    });
    assertReportSections(await readText(fixtureName, "report.md"));
  });

  it("locks a failed multi-command manifest run", async () => {
    const fixtureName = "failed-multi-command";

    await expectFixtureFiles(fixtureName, [
      "task.json",
      "run-metadata.json",
      "evidence/pi-final-answer.md",
      "evidence/git-status.txt",
      "evidence/git-diff.patch",
      "evidence/changed-files.txt",
      "evidence/verification-command.txt",
      "evidence/verification-output.txt",
      "evidence/verification-exit-code.txt",
      "evidence/verification-runs.json",
      "verdict.json",
      "ledger.json",
      "enforcement.json",
      "open-obligations-summary.json",
      "report.md"
    ]);

    expect(
      validateVerificationRunsArtifact(
        await readJson<unknown>(fixtureName, "evidence/verification-runs.json"),
        "evidence/verification-runs.json"
      )
    ).toMatchObject({ status: "pass", errors: [] });

    const verdict = await readJson<{ status: string }>(fixtureName, "verdict.json");
    expect(verdict.status).toBe("failed");

    const ledger = await readJson<
      SerializedLedger & {
        evidenceBindings?: Array<{
          obligationId: string;
          evidenceId?: string;
          bindingStatus: string;
          declaredCommand?: string;
        }>;
        proofGaps?: Array<{ obligationId: string; kind: string }>;
        derivation?: { verdictStatus?: string };
      }
    >(fixtureName, "ledger.json");
    expect(validateLedgerArtifact(ledger, "ledger.json")).toMatchObject({
      status: "pass",
      errors: []
    });
    assertCommonLedgerSections(ledger);
    expect(ledger.derivation?.verdictStatus).toBe("failed");
    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        kind: "verification_failed"
      })
    );
    expect(ledger.evidenceBindings).toContainEqual(
      expect.objectContaining({
        evidenceId: "verification_run_1",
        bindingStatus: "failed",
        declaredCommand: expect.stringContaining("exit 1")
      })
    );

    const enforcement = await readJson<{ mode: string; sourceVerdict: string; didBlock: boolean }>(
      fixtureName,
      "enforcement.json"
    );
    expect(validateEnforcementArtifact(enforcement)).toMatchObject({
      schemaId: ENFORCEMENT_SCHEMA_ID,
      status: "pass",
      errors: []
    });
    expect(enforcement).toMatchObject({
      mode: "shadow",
      sourceVerdict: "failed",
      didBlock: false
    });

    const summary = await readJson<unknown>(fixtureName, "open-obligations-summary.json");
    expect(validateOpenObligationsSummaryArtifact(summary)).toMatchObject({
      schemaId: OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
      status: "pass",
      errors: []
    });
    assertReportSections(await readText(fixtureName, "report.md"));
  });

  it("locks a missing-evidence manifest run", async () => {
    const fixtureName = "missing-evidence-manifest";

    await expectFixtureFiles(fixtureName, [
      "task.json",
      "run-metadata.json",
      "evidence/pi-final-answer.md",
      "evidence/git-status.txt",
      "evidence/git-diff.patch",
      "evidence/changed-files.txt",
      "verdict.json",
      "ledger.json",
      "enforcement.json",
      "open-obligations-summary.json",
      "report.md"
    ]);

    const verdict = await readJson<{ status: string }>(fixtureName, "verdict.json");
    expect(["partial", "not_proven"]).toContain(verdict.status);

    const ledger = await readJson<
      SerializedLedger & {
        schemaContracts?: { verificationRuns?: { schemaId?: string; validationStatus?: string } };
        proofGaps?: Array<{ obligationId: string; kind: string }>;
        derivation?: { verdictStatus?: string };
      }
    >(fixtureName, "ledger.json");
    expect(validateLedgerArtifact(ledger, "ledger.json")).toMatchObject({
      status: "pass",
      errors: []
    });
    assertCommonLedgerSections(ledger);
    expect(ledger.schemaContracts?.verificationRuns).toBeUndefined();
    expect(["partial", "not_proven"]).toContain(ledger.derivation?.verdictStatus);
    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        kind: expect.stringMatching(/^missing_|declared_command_not_executed$/)
      })
    );

    const enforcement = await readJson<{ mode: string; didBlock: boolean }>(fixtureName, "enforcement.json");
    expect(validateEnforcementArtifact(enforcement)).toMatchObject({
      schemaId: ENFORCEMENT_SCHEMA_ID,
      status: "pass",
      errors: []
    });
    expect(enforcement).toMatchObject({
      mode: "shadow",
      didBlock: false
    });

    const summary = await readJson<unknown>(fixtureName, "open-obligations-summary.json");
    expect(validateOpenObligationsSummaryArtifact(summary)).toMatchObject({
      schemaId: OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
      status: "pass",
      errors: []
    });
    const report = await readText(fixtureName, "report.md");
    assertReportSections(report);
    expect(report).toContain("## Enforcement");
    expect(report).toContain("missing");
  });
});
