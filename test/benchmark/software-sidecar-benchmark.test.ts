import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatSoftwareBenchmarkReport,
  runSoftwareSidecarBenchmark,
  softwareBenchmarkCases
} from "./software-sidecar-runner.js";

const repoRoot = resolve(".");
const legacyTelemetryField = ["total", "EvidencePointerBytes"].join("");
const adapterInternalName = ["pi", "shadow"].join("-");

describe("software sidecar benchmark", () => {
  it("declares software cases with pointers only and no raw sidecar evidence content", () => {
    expect(softwareBenchmarkCases.length).toBeGreaterThanOrEqual(6);
    expect(softwareBenchmarkCases.map((benchmarkCase) => benchmarkCase.id)).toEqual([
      "read-only-sufficient-evidence",
      "read-only-missing-proof",
      "controlled-mutation-valid-verification",
      "controlled-mutation-failed-verification",
      "host-claim-only-final-answer",
      "artifact-generation-missing-evidence"
    ]);

    for (const benchmarkCase of softwareBenchmarkCases) {
      expect(benchmarkCase.input.taskText.length).toBeGreaterThan(0);
      expect(benchmarkCase.input.taskAllowsMutation).toBe(benchmarkCase.expectedMutationAllowed);
      expect(benchmarkCase.input.taskManifest?.normProfile).toBe("software-completion-v0");
      expect(Object.keys(benchmarkCase.input.evidences).length).toBeGreaterThan(0);
      expect(benchmarkCase.expectedContextCostFields).toEqual([
        "taskTextBytes",
        "evidencePointerCount",
        "evidencePointerMetadataBytes",
        "declaredEvidenceContentBytes",
        "presentEvidenceCount",
        "missingEvidenceCount",
        "openObligationCount",
        "failedObligationCount",
        "proofGapCount",
        "reportArtifactBytes",
        "ledgerArtifactBytes",
        "contextBundleArtifactBytes",
        "fullContextEstimatedBytes",
        "minimalContextEstimatedBytes",
        "omittedEstimatedBytes"
      ]);
      for (const evidence of Object.values(benchmarkCase.input.evidences)) {
        expect(evidence.contentLoaded).toBe(false);
        expect("content" in evidence).toBe(false);
        expect("text" in evidence).toBe(false);
      }
    }
  });

  it("runs all cases through the sidecar contract and records expected outcomes with telemetry", async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "normproof-sidecar-benchmark-"));
    try {
      const summary = await runSoftwareSidecarBenchmark({ outputDir });

      expect(summary.totalCaseCount).toBeGreaterThanOrEqual(6);
      expect(summary.provenCount).toBeGreaterThan(0);
      expect(summary.notProvenCount).toBeGreaterThan(0);
      expect(summary.failedCount).toBeGreaterThan(0);
      expect(summary.falseCompleteCaughtCount).toBeGreaterThanOrEqual(1);
      expect(summary.missingProofSurfacedCount).toBeGreaterThanOrEqual(1);
      expect(summary.failedVerificationSurfacedCount).toBeGreaterThanOrEqual(1);
      expect(summary.averageFullContextEstimatedBytes).toBeGreaterThan(0);
      expect(summary.averageMinimalContextEstimatedBytes).toBeGreaterThan(0);
      expect(summary.averageOmittedEstimatedBytes).toBeGreaterThanOrEqual(0);
      expect(summary.averageContextBundleArtifactBytes).toBeGreaterThan(0);
      expect(summary.averageContextBundleEstimatedBytesOmitted).toBeGreaterThan(0);
      expect(summary.averageFullCardsBundleBytes).toBeGreaterThan(0);
      expect(summary.averageBlockingOnlyBundleBytes).toBeGreaterThan(0);
      expect(summary.averageFullCardsBundleEstimatedBytesOmitted).toBeGreaterThanOrEqual(0);
      expect(summary.averageBlockingOnlyBundleEstimatedBytesOmitted).toBeGreaterThanOrEqual(0);

      for (const result of summary.cases) {
        expect(result.actualStatus).toBe(result.expectedStatus);
        expect(result.sidecarContract.name).toBe("normproof.sidecar.check-run");
        expect(result.sidecarContract.compatibility.piShadowInternalsRequired).toBe(false);
        expect(result.contextCostTelemetry).toMatchObject({
          taskTextBytes: expect.any(Number),
          evidencePointerCount: expect.any(Number),
          evidencePointerMetadataBytes: expect.any(Number),
          declaredEvidenceContentBytes: expect.any(Number),
          presentEvidenceCount: expect.any(Number),
          missingEvidenceCount: expect.any(Number),
          openObligationCount: expect.any(Number),
          failedObligationCount: expect.any(Number),
          proofGapCount: expect.any(Number),
          reportArtifactBytes: expect.any(Number),
          ledgerArtifactBytes: expect.any(Number),
          contextBundleArtifactBytes: expect.any(Number),
          fullContextEstimatedBytes: expect.any(Number),
          minimalContextEstimatedBytes: expect.any(Number),
          omittedEstimatedBytes: expect.any(Number)
        });
        expect(legacyTelemetryField in result.contextCostTelemetry).toBe(false);
        for (const field of result.expectedContextCostFields) {
          expect(field in result.contextCostTelemetry).toBe(true);
        }
        expect(result.contextBundleStats).toMatchObject({
          contextBundleArtifactBytes: expect.any(Number),
          fullCardsBundleBytes: expect.any(Number),
          blockingOnlyBundleBytes: expect.any(Number),
          fullCardsEstimatedBytesOmitted: expect.any(Number),
          blockingOnlyEstimatedBytesOmitted: expect.any(Number),
          evidenceCardCount: expect.any(Number),
          fullCardsEvidenceCardCount: expect.any(Number),
          blockingOnlyEvidenceCardCount: expect.any(Number),
          openObligationCardCount: expect.any(Number),
          proofGapCardCount: expect.any(Number),
          fullCardsProofGapCardCount: expect.any(Number),
          blockingOnlyProofGapCardCount: expect.any(Number),
          terminalBlockingGapCount: expect.any(Number),
          diagnosticGapCount: expect.any(Number),
          estimatedBytesOmittedVsFullContext: expect.any(Number)
        });
        expect(result.contextBundleStats.contextBundleArtifactBytes).toBeGreaterThan(0);
        expect(result.contextBundleStats.contextBundleArtifactBytes).toBe(
          result.contextCostTelemetry.contextBundleArtifactBytes
        );
        expect(result.contextBundleStats.estimatedBytesOmittedVsFullContext).toBeGreaterThanOrEqual(0);
        expect(result.contextBundleStats.blockingOnlyBundleBytes).toBeLessThanOrEqual(
          result.contextBundleStats.fullCardsBundleBytes
        );
        expect(result.contextBundleStats.blockingOnlyProofGapCardCount).toBe(
          result.contextBundleStats.terminalBlockingGapCount
        );
        expect(result.contextBundleStats.fullCardsProofGapCardCount).toBe(result.proofGapCount);
        if (result.expectedProofGapCount !== undefined) {
          expect(result.proofGapCount).toBe(result.expectedProofGapCount);
        }
        expect(result.hostClaim).toEqual(result.expectedHostClaim);
      }

      expect(summary.cases.find((result) => result.id === "read-only-sufficient-evidence")?.actualStatus).toBe("proven");
      expect(summary.cases.find((result) => result.id === "read-only-missing-proof")?.actualStatus).toBe("not_proven");
      expect(summary.cases.find((result) => result.id === "controlled-mutation-valid-verification")?.actualStatus).toBe("proven");
      expect(summary.cases.find((result) => result.id === "controlled-mutation-failed-verification")?.actualStatus).toBe("failed");

      const hostOnly = summary.cases.find((result) => result.id === "host-claim-only-final-answer");
      expect(hostOnly?.actualStatus).toBe("not_proven");
      expect(hostOnly?.hostClaim).toEqual({ completionClaimed: true, acceptedAsProof: false });
      expect(hostOnly?.proofGapCount).toBeGreaterThan(0);

      const artifactMissing = summary.cases.find((result) => result.id === "artifact-generation-missing-evidence");
      expect(artifactMissing?.actualStatus).toBe("not_proven");
      expect(artifactMissing?.proofGapKinds.some((kind) => kind === "missing_evidence" || kind.startsWith("missing_"))).toBe(true);
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("writes machine summary JSON and a Markdown report generated from that summary", async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "normproof-sidecar-benchmark-"));
    try {
      const summary = await runSoftwareSidecarBenchmark({ outputDir });
      const summaryJson = JSON.parse(await readFile(join(outputDir, "summary.json"), "utf8"));
      const reportMarkdown = await readFile(join(outputDir, "report.md"), "utf8");

      expect(summaryJson).toEqual(summary);
      expect(reportMarkdown).toBe(formatSoftwareBenchmarkReport(summary));
      expect(reportMarkdown).toContain("# NormProof Software Benchmark");
      expect(reportMarkdown).toContain("Generated from summary JSON.");
      expect(reportMarkdown).toContain("Average context bundle artifact bytes");
      expect(reportMarkdown).toContain("Average full-cards bundle bytes");
      expect(reportMarkdown).toContain("Average blocking-only bundle bytes");
      expect(reportMarkdown).toContain("Terminal blocking gaps");
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("keeps benchmark entrypoints independent from adapter internals", async () => {
    const runnerSource = await readFile(join(repoRoot, "test/benchmark/runner.ts"), "utf8");
    const sidecarRunnerSource = await readFile(join(repoRoot, "test/benchmark/software-sidecar-runner.ts"), "utf8");

    expect(runnerSource).not.toContain(adapterInternalName);
    expect(sidecarRunnerSource).not.toContain(adapterInternalName);
  });
});
