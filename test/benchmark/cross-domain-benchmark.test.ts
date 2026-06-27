import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runCrossDomainBenchmark, loadAllCases } from "./cross-domain-runner.js";

const requiredArtifacts = [
  "summary.json",
  "report.md"
];

describe("cross-domain review benchmark", () => {
  it("loads 23 file-based cases across all three domains with pointers only", async () => {
    const cases = loadAllCases();
    expect(cases.length).toBe(23);

    const software = cases.filter(c => c.domain === "software");
    const dataAnalysis = cases.filter(c => c.domain === "data-analysis-review");
    const paperWriting = cases.filter(c => c.domain === "paper-writing-review");

    expect(software.length).toBe(6);
    expect(dataAnalysis.length).toBe(8);
    expect(paperWriting.length).toBe(9);

    for (const c of cases) {
      expect(c.id).toBeDefined();
      expect(c.input.taskText).toBeDefined();
      expect(Object.keys(c.input.evidences).length).toBeGreaterThan(0);
    }
  });

  it("runs all 23 cases through the sidecar check and records expected outcomes with telemetry", async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "normproof-cross-domain-benchmark-"));
    try {
      const summary = await runCrossDomainBenchmark({ outputDir });

      expect(summary.totalCaseCount).toBe(23);
      expect(summary.domainCounts.software).toBe(6);
      expect(summary.domainCounts["data-analysis-review"]).toBe(8);
      expect(summary.domainCounts["paper-writing-review"]).toBe(9);

      expect(summary.provenCount).toBe(4);
      expect(summary.notProvenCount).toBe(18);
      expect(summary.failedCount).toBe(1);

      // Verify files were written
      for (const file of requiredArtifacts) {
        await expect(readFile(join(outputDir, file), "utf8")).resolves.toBeDefined();
      }

      // Verify case details in summary
      for (const c of summary.cases) {
        expect(c.actualStatus).toBe(c.expectedStatus);
        expect(c.publicSidecarExitCode).toBe(0);
        expect(c.rawContentExcluded).toBe(true);
        expect(c.contextBundleUsedAsProof).toBe(false);
        expect(c.sidecarResultMetadataOnly).toBe(true);
        expect(c.hostFinalAnswerAcceptedAsProof).toBe(false);

        // Verify claimGapCount matches presence of claimId
        if (c.requestedClaimIds.length > 0) {
          expect(c.claimGapCount).toBeGreaterThanOrEqual(0);
        }
      }

      // Verify that final answer alone is not proof across all domains
      const finalAnswerCases = summary.cases.filter(
        c => c.id === "final-answer-only" || c.id === "host-claim-only-final-answer"
      );
      expect(finalAnswerCases.length).toBeGreaterThanOrEqual(3);
      for (const fac of finalAnswerCases) {
        expect(fac.actualStatus).toBe("not_proven");
      }

      // Verify software benchmark stability: 2 proven, 3 not_proven, 1 failed
      const softwareCases = summary.cases.filter(c => c.domain === "software");
      expect(softwareCases.filter(c => c.actualStatus === "proven").length).toBe(2);
      expect(softwareCases.filter(c => c.actualStatus === "not_proven").length).toBe(3);
      expect(softwareCases.filter(c => c.actualStatus === "failed").length).toBe(1);

    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("produces report.md with expected headers and case detail rows", async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "normproof-cross-domain-benchmark-"));
    try {
      await runCrossDomainBenchmark({ outputDir });
      const reportMarkdown = await readFile(join(outputDir, "report.md"), "utf8");

      expect(reportMarkdown).toContain("# NormProof Cross-domain Review Benchmark");
      expect(reportMarkdown).toContain("Generated from cross-domain summary JSON.");
      expect(reportMarkdown).toContain("## Repair Usefulness Summary");
      expect(reportMarkdown).toContain("## Case Results Detail");
      expect(reportMarkdown).toContain("| Case ID | Domain | Profile | Expected | Actual | Gaps |");

      // Verify total number of rows matches 23 cases
      const lines = reportMarkdown.split("\n");
      const caseLines = lines.filter(line => line.startsWith("| ") && !line.startsWith("| Case ID ") && !line.startsWith("| --- "));
      expect(caseLines.length).toBe(23);

    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});
