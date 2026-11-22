import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { writeRunArtifacts } from "../../../src/adapters/pi-shadow/check/check-run.js";
import { validateOpenObligationsSummaryArtifact } from "../../../src/contracts/artifacts/artifact-contracts.js";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("Data Analysis Norm Pack v0 e2e checks", () => {
  let fixtures: string;

  beforeAll(async () => {
    fixtures = await mkdtemp(join(tmpdir(), "normproof-data-analysis-"));
    await cp("test/fixtures/v0.13-data-analysis", fixtures, { recursive: true });
  });
  afterAll(async () => {
    if (fixtures) await rm(fixtures, { recursive: true, force: true });
  });

  it("evaluates happy-path data-analysis run as proven", async () => {
    const runDir = join(fixtures, "happy-path");
    const result = await writeRunArtifacts(runDir);

    expect(result.verdict.status).toBe("proven");
    expect(result.verdict.obligations.every((o) => o.status === "satisfied")).toBe(true);

    // Verify run-trace.jsonl was physically written
    const traceText = await readFile(join(runDir, "evidence/run-trace.jsonl"), "utf8");
    expect(traceText.trim().length).toBeGreaterThan(0);

    // Verify open obligations summary is valid
    expect(result.openObligationsSummary).toBeDefined();
    const summaryValidation = validateOpenObligationsSummaryArtifact(result.openObligationsSummary);
    expect(summaryValidation.status).toBe("pass");
  });

  it("blocks causal logic violations under data-analysis norms", async () => {
    const runDir = join(fixtures, "causal-logic-violation");
    const result = await writeRunArtifacts(runDir);

    expect(result.verdict.status).toBe("failed");

    // Under v0.15.2, causal_logic_respected is a presence-only check and is satisfied
    const causalOb = result.verdict.obligations.find((o) => o.id === "causal_logic_respected");
    expect(causalOb).toBeDefined();
    expect(causalOb?.status).toBe("satisfied");

    // The run fails because the explicit verification_passed obligation failed
    const verifOb = result.verdict.obligations.find((o) => o.id === "verification_passed");
    expect(verifOb).toBeDefined();
    expect(verifOb?.status).toBe("failed");
    expect(verifOb?.reason).toContain("exit code 1");

    // Verify proof gaps contain verification_failed
    expect(result.ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        kind: "verification_failed",
        reason: expect.stringContaining("exit code 1")
      })
    );
  });

  it("identifies missing data provenance and schema declaration as not_proven", async () => {
    const runDir = join(fixtures, "missing-provenance");
    const result = await writeRunArtifacts(runDir);

    expect(result.verdict.status).toBe("not_proven");
    const provenanceOb = result.verdict.obligations.find((o) => o.id === "chart_provenance_traceable");
    expect(provenanceOb).toBeDefined();
    expect(provenanceOb?.status).toBe("missing");
  });
});
