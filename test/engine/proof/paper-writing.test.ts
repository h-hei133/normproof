import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { writeRunArtifacts } from "../../../src/adapters/pi-shadow/check/check-run.js";
import { validateOpenObligationsSummaryArtifact } from "../../../src/contracts/artifacts/artifact-contracts.js";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("Paper Writing Norm Pack v0 e2e checks", () => {
  let fixtures: string;

  beforeAll(async () => {
    fixtures = await mkdtemp(join(tmpdir(), "normproof-paper-writing-"));
    await cp("test/fixtures/v0.14-paper-writing", fixtures, { recursive: true });
  });
  afterAll(async () => {
    if (fixtures) await rm(fixtures, { recursive: true, force: true });
  });

  it("evaluates happy-path academic draft as proven", async () => {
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

  it("blocks citation/claim gaps under paper writing norms", async () => {
    const runDir = join(fixtures, "claim-gap");
    const result = await writeRunArtifacts(runDir);

    expect(result.verdict.status).toBe("failed");

    // Under v0.15.2, claim_evidence_traceable is presence-only and is satisfied
    const claimOb = result.verdict.obligations.find((o) => o.id === "claim_evidence_traceable");
    expect(claimOb).toBeDefined();
    expect(claimOb?.status).toBe("satisfied");

    // Verification obligation failed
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

  it("blocks ethical checklist omissions under paper writing norms", async () => {
    const runDir = join(fixtures, "missing-ethics");
    const result = await writeRunArtifacts(runDir);

    expect(result.verdict.status).toBe("failed");

    const ethicsOb = result.verdict.obligations.find((o) => o.id === "ethics_compliance_satisfied");
    expect(ethicsOb).toBeDefined();
    expect(ethicsOb?.status).toBe("satisfied");

    const verifOb = result.verdict.obligations.find((o) => o.id === "verification_passed");
    expect(verifOb).toBeDefined();
    expect(verifOb?.status).toBe("failed");
    expect(verifOb?.reason).toContain("exit code 1");
  });
});
