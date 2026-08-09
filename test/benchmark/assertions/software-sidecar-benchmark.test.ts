import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatSoftwareBenchmarkReport,
  runSoftwareSidecarBenchmark,
  softwareBenchmarkCases
} from "../runners/software-sidecar-runner.js";

const repoRoot = resolve(".");
const legacyTelemetryField = ["total", "EvidencePointerBytes"].join("");
const adapterInternalName = ["pi", "shadow"].join("-");
const requiredArtifacts = [
  "verdict.json",
  "ledger.json",
  "enforcement.json",
  "open-obligations-summary.json",
  "report.md",
  "context-bundle.json",
  "evidence/run-trace.jsonl",
  "sidecar-result.json"
] as const;

describe("software sidecar benchmark", () => {
  it("loads file-based software cases with pointers only and no raw sidecar evidence content", async () => {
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
      expect(benchmarkCase.caseDir).toContain(join("test", "benchmark", "cases", benchmarkCase.id));
      expect(benchmarkCase.inputPath).toBe(join(benchmarkCase.caseDir, "sidecar-input.json"));
      expect(benchmarkCase.expectedPath).toBe(join(benchmarkCase.caseDir, "expected.json"));
      const inputJson = JSON.parse(await readFile(benchmarkCase.inputPath, "utf8"));
      const expectedJson = JSON.parse(await readFile(benchmarkCase.expectedPath, "utf8"));
      expect(inputJson).toEqual(benchmarkCase.input);
      expect(expectedJson).toEqual(benchmarkCase.expected);
      expect(benchmarkCase.input.taskText.length).toBeGreaterThan(0);
      expect(benchmarkCase.input.taskAllowsMutation).toBe(benchmarkCase.expectedMutationAllowed);
      expect(benchmarkCase.input.taskManifest?.normProfile).toBe("software-completion-v0");
      expect(Object.keys(benchmarkCase.input.evidences).length).toBeGreaterThan(0);
      expect(benchmarkCase.expected.manualCorrectionNeeded).toEqual(expect.any(Boolean));
      expect(benchmarkCase.expected.nextActionKind).toEqual(expect.any(String));
      expect(benchmarkCase.expected.requiredEvidenceNames).toEqual(expect.any(Array));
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
        if (evidence.present) {
          await expect(readFile(join(benchmarkCase.caseDir, evidence.path), "utf8")).resolves.toEqual(expect.any(String));
        }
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

      expect(summary.totalCaseCount).toBe(6);
      expect(summary.provenCount).toBe(2);
      expect(summary.notProvenCount).toBe(3);
      expect(summary.failedCount).toBe(1);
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
      expect(summary.repairUsefulness).toMatchObject({
        casesWithSpecificRequests: expect.any(Number),
        casesWithTerminalBlockingGapsNamed: expect.any(Number),
        casesExcludingHostFinalAnswerFromRequestedProof: expect.any(Number),
        manualCorrectionNeededCount: expect.any(Number)
      });

      for (const result of summary.cases) {
        // The exit code reports the verdict: 0 proven, 2 not proven, 1 could not judge.
        // Every benchmark case must be judgeable, and the code must agree with the verdict.
        expect(result.publicSidecarExitCode).toBe(result.actualStatus === "proven" ? 0 : 2);
        expect(result.actualStatus).toBe(result.expectedStatus);
        expect(result.sidecarContract.name).toBe("normproof.sidecar.check-run");
        expect(result.sidecarContract.compatibility.piShadowInternalsRequired).toBe(false);
        expect(result.artifactPaths.sidecarResult).toBe("sidecar-result.json");
        expect("gateRunRecord" in result.artifactPaths).toBe(false);
        expect("taskWorkspace" in result.artifactPaths).toBe(false);
        expect("contextSelection" in result.artifactPaths).toBe(false);
        for (const artifact of requiredArtifacts) {
          await expect(
            readFile(join(outputDir, "generated", "cases", result.id, "artifacts", artifact), "utf8"),
            `${result.id} ${artifact}`
          ).resolves.toEqual(expect.any(String));
        }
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
        expect(result.nextAction.kind).toBe(result.expected.nextActionKind);
        expect(result.nextAction.requestedEvidence).toEqual(result.expected.requiredEvidenceNames);
        expect(result.repairUsefulness).toMatchObject({
          nextActionKind: result.expected.nextActionKind,
          requestedEvidenceCount: result.expected.requiredEvidenceNames.length,
          requestedEvidenceNames: result.expected.requiredEvidenceNames,
          requestedEvidenceSpecific: expect.any(Boolean),
          terminalBlockingGapsNamed: expect.any(Boolean),
          hostFinalAnswerExcludedFromRequestedProof: true,
          deniedOrUnreadableEvidenceIdentityPreserved: expect.any(Boolean),
          manualCorrectionNeeded: result.expected.manualCorrectionNeeded
        });
      }

      expect(summary.cases.find((result) => result.id === "read-only-sufficient-evidence")?.actualStatus).toBe("proven");
      expect(summary.cases.find((result) => result.id === "read-only-missing-proof")?.actualStatus).toBe("not_proven");
      expect(summary.cases.find((result) => result.id === "controlled-mutation-valid-verification")?.actualStatus).toBe("proven");
      expect(summary.cases.find((result) => result.id === "controlled-mutation-failed-verification")?.actualStatus).toBe("failed");

      const hostOnly = summary.cases.find((result) => result.id === "host-claim-only-final-answer");
      expect(hostOnly?.actualStatus).toBe("not_proven");
      expect(hostOnly?.hostClaim).toEqual({ completionClaimed: true, acceptedAsProof: false });
      expect(hostOnly?.proofGapCount).toBeGreaterThan(0);
      expect(hostOnly?.ledgerProofGapRequiredEvidence).toContain("final_answer");
      expect(hostOnly?.ledgerProofGapRequiredEvidence).not.toContain("host_final_answer");

      const artifactMissing = summary.cases.find((result) => result.id === "artifact-generation-missing-evidence");
      expect(artifactMissing?.actualStatus).toBe("not_proven");
      expect(artifactMissing?.proofGapKinds.some((kind) => kind === "missing_evidence" || kind.startsWith("missing_"))).toBe(true);
      expect(artifactMissing?.ledgerProofGapRequiredEvidence).toEqual(
        expect.arrayContaining(["verification_command", "verification_exit_code", "verification_output"])
      );
      expect(artifactMissing?.contextBundleRequiredEvidence).toEqual(
        expect.arrayContaining(["verification_command", "verification_exit_code", "verification_output"])
      );
      expect(artifactMissing?.nextAction.requestedEvidence).toEqual(
        expect.arrayContaining(["verification_command", "verification_exit_code", "verification_output"])
      );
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
      expect(reportMarkdown).toContain("Repair usefulness");
      expect(reportMarkdown).toContain("Specific evidence requests");
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("keeps benchmark entrypoints independent from adapter internals", async () => {
    const runnerSource = await readFile(join(repoRoot, "test/benchmark/runners/runner.ts"), "utf8");
    const sidecarRunnerSource = await readFile(join(repoRoot, "test/benchmark/runners/software-sidecar-runner.ts"), "utf8");

    expect(runnerSource).not.toContain(adapterInternalName);
    expect(sidecarRunnerSource).not.toContain(adapterInternalName);
  });
});
