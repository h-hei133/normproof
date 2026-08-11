import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  runCrossDomainBenchmark,
  loadAllCases,
  checkSidecarResultMetadataOnly,
  checkContextBundleMetadataOnly,
  checkContextBundleNotProofSource,
  checkArtifactStatusConsistent
} from "../runners/cross-domain-runner.js";
import { validateNormReviewResult } from "../../../src/contracts/artifacts/norm-review-result-contracts.js";
import { parseTraceStoreRecords } from "../../../src/contracts/artifacts/trace-store-contracts.js";
import { validateBenchmarkMetrics } from "../../../src/contracts/evaluation/benchmark-metrics-contracts.js";
import { validateFeedbackToNormProposal } from "../../../src/contracts/advisory/feedback-to-norm-proposal-contracts.js";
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

      // Verify metadata-only symmetry counts
      expect(summary.sidecarMetadataOnlyCount).toBe(23);
      expect(summary.contextBundleMetadataOnlyCount).toBe(23);

      // Verify context bundle is never used as proof evidence
      expect(summary.contextBundleNotProofSourceCount).toBe(23);

      // Verify artifact status consistency count
      expect(summary.artifactStatusConsistentCount).toBeGreaterThanOrEqual(21);

      // Verify files were written (including benchmark-metrics.json)
      for (const file of [...requiredArtifacts, "benchmark-metrics.json"]) {
        await expect(readFile(join(outputDir, file), "utf8")).resolves.toBeDefined();
      }

      // benchmark-metrics.json validates. Also verify summary.json counts match the metrics.
      const metricsText = await readFile(join(outputDir, "benchmark-metrics.json"), "utf8");

      const metrics = JSON.parse(metricsText);
      validateBenchmarkMetrics(metrics);

      expect(metrics.caseCount).toBe(23);
      expect(metrics.domainCounts.software).toBe(6);
      expect(metrics.domainCounts["data-analysis-review"]).toBe(8);
      expect(metrics.domainCounts["paper-writing-review"]).toBe(9);
      expect(metrics.verdictCounts.proven).toBe(4);
      expect(metrics.verdictCounts.not_proven).toBe(18);
      expect(metrics.verdictCounts.failed).toBe(1);
      // One generatedCaseMetrics entry per case
      expect(metrics.generatedCaseMetrics.length).toBe(23);

      // Prove loaded case key set equals metric case key set
      const loadedCaseKeys = loadAllCases().map((c) => `${c.domain}/${c.id}`).sort();
      const metricCaseKeys = metrics.generatedCaseMetrics.map((m: { domain: string; caseId: string }) => `${m.domain}/${m.caseId}`).sort();
      expect(metricCaseKeys).toEqual(loadedCaseKeys);

      // Assert exact aggregate key sets
      expect(Object.keys(metrics.artifactStatusCounts).sort()).toEqual(["invalid", "missing", "present", "total"]);
      expect(Object.keys(metrics.gateStatusCounts).sort()).toEqual(["blockingFail", "fail", "notApplicable", "pass", "total", "warn"]);
      expect(Object.keys(metrics.traceStatusCounts).sort()).toEqual(["traceEventIdsMatch", "traceEventIdsMismatch", "traceRecordsEmpty", "traceRecordsPresent"]);
      expect(Object.keys(metrics.validationCounts).sort()).toEqual(["contextBundleMetadataOnly", "contextBundleNotProofSource", "normReviewResultValid", "sidecarResultMetadataOnly"]);

      // Per-case comparison: each metric entry must match generated artifacts
      for (const m of metrics.generatedCaseMetrics) {
        const artifactDir = join("test/benchmark/generated/cross-domain", `${m.domain}-${m.caseId}`, "artifacts");

        // Compare against norm-review-result.json
        const nrr = JSON.parse(await readFile(join(artifactDir, "norm-review-result.json"), "utf8"));
        expect(m.verdictStatus).toBe(nrr.status === "proof_proven" ? "proven" : nrr.status === "proof_failed" ? "failed" : "not_proven");
        if (nrr.proofSummary) {
          expect(m.proofStatus).toBe(nrr.proofSummary.status);
        }
        expect(m.artifactTotal).toBe(nrr.artifactRequirementSummary.total);
        expect(m.artifactPresent).toBe(nrr.artifactRequirementSummary.present);
        expect(m.artifactMissing).toBe(nrr.artifactRequirementSummary.missing);
        expect(m.artifactInvalid).toBe(nrr.artifactRequirementSummary.invalid);
        expect(m.gateTotal).toBe(nrr.gateSummary.total);
        expect(m.gatePass).toBe(nrr.gateSummary.pass);
        expect(m.gateFail).toBe(nrr.gateSummary.fail);
        expect(m.gateWarn).toBe(nrr.gateSummary.warn);
        expect(m.gateNotApplicable).toBe(nrr.gateSummary.notApplicable);
        expect(m.gateBlockingFail).toBe(nrr.gateSummary.blockingFail);
        expect(m.normReviewResultValid).toBe(true);
        // sidecarResultMetadataOnly and contextBundleMetadataOnly from original checks
        expect(m.sidecarResultMetadataOnly).toBe(true);
        expect(m.contextBundleMetadataOnly).toBe(true);
        expect(m.contextBundleNotProofSource).toBe(true);

        // Compare against runTrace
        const traceText = await readFile(join(artifactDir, "evidence/run-trace.jsonl"), "utf8");
        const traceRecords = parseTraceStoreRecords(traceText);
        expect(m.traceRecordCount).toBe(traceRecords.length);
        const traceEventIds = traceRecords.map((r) => r.eventId);
        expect(m.traceEventIdsMatch).toBe(JSON.stringify(traceEventIds) === JSON.stringify(nrr.traceEventIds));

        // Compare against sidecar-result.json: must exist and have valid artifactPaths
        const sidecarResult = JSON.parse(await readFile(join(artifactDir, "sidecar-result.json"), "utf8"));
        expect(sidecarResult.artifactPaths.normReviewResult).toBe("norm-review-result.json");
        expect("gateRunRecord" in sidecarResult.artifactPaths).toBe(false);
        expect("taskWorkspace" in sidecarResult.artifactPaths).toBe(false);
        expect("contextSelection" in sidecarResult.artifactPaths).toBe(false);

        // Compare against ledger.json: must have verdict
        const ledger = JSON.parse(await readFile(join(artifactDir, "ledger.json"), "utf8"));
        expect(ledger.derivation).toBeDefined();
        expect(ledger.derivation.verdictStatus).toBeDefined();

        // Compare against context-bundle.json: must exist with valid contract
        const contextBundle = JSON.parse(await readFile(join(artifactDir, "context-bundle.json"), "utf8"));
        expect(contextBundle.contract.name).toBe("normproof.context-bundle");
      }

      // Verify case details in summary
      for (const c of summary.cases) {
        expect(c.actualStatus).toBe(c.expectedStatus);
        // The exit code reports the verdict: 0 proven, 2 not proven, 1 could not judge.
        // Every benchmark case must be judgeable, and the code must agree with the verdict.
        expect(c.publicSidecarExitCode).toBe(c.actualStatus === "proven" ? 0 : 2);
        expect(c.rawContentExcluded).toBe(true);
        expect(c.contextBundleUsedAsProof).toBe(false);
        expect(c.sidecarResultMetadataOnly).toBe(true);
        expect(c.contextBundleMetadataOnly).toBe(true);
        expect(c.hostFinalAnswerAcceptedAsProof).toBe(false);

        // Verify selected pack ids match current cases
        expect(c.normPackSelection).toBeDefined();
        if (c.domain === "software") {
          expect(c.normPackSelection.selectedId).toBe("software-completion-v0");
        } else if (c.domain === "data-analysis-review") {
          expect(c.normPackSelection.selectedId).toBe("data-analysis-review-v0");
        } else if (c.domain === "paper-writing-review") {
          expect(c.normPackSelection.selectedId).toBe("paper-writing-review-v0");
        }
        expect(c.normPackSelection.reasonCode).toBe("EXPLICIT_PROFILE");
        // Verify claimGapCount greater than zero requires requestedClaimIds
        if (c.claimGapCount > 0) {
          expect(c.requestedClaimIds.length).toBeGreaterThan(0);
        }

        // Verify requestedClaimIds are compact IDs, not raw claim text
        for (const claimId of c.requestedClaimIds) {
          expect(claimId).toMatch(/^[a-z_][a-z0-9_]*$/);
        }
      }

      // Verify at least one data analysis claim-gap case records requestedClaimIds
      const dataAnalysisGaps = summary.cases.filter(
        (c) => c.domain === "data-analysis-review" && c.claimGapCount > 0
      );
      expect(dataAnalysisGaps.length).toBeGreaterThanOrEqual(1);
      expect(dataAnalysisGaps.some((c) => c.requestedClaimIds.length > 0)).toBe(true);

      // Verify at least one paper writing claim-gap case records requestedClaimIds
      const paperWritingGaps = summary.cases.filter(
        (c) => c.domain === "paper-writing-review" && c.claimGapCount > 0
      );
      expect(paperWritingGaps.length).toBeGreaterThanOrEqual(1);
      expect(paperWritingGaps.some((c) => c.requestedClaimIds.length > 0)).toBe(true);

      // Verify summary.json is compact metadata only and does not contain raw content/sentinels
      const summaryText = await readFile(join(outputDir, "summary.json"), "utf8");
      const forbiddenSentinels = [
        "RAW_DATASET_SENTINEL",
        "dataset rows should never be copied",
        "RAW_PAPER_BODY_SENTINEL",
        "RAW_SOURCE_SNIPPET_SENTINEL",
        "RAW_REVIEW_NOTE_SENTINEL",
        "Host final answer body should not prove this review",
        "RAW_COMMAND_OUTPUT_SENTINEL",
        "All tests passed",
        "Changes not staged for commit",
        "diff --git",
        "Changed src/fix.ts and ran npm test."
      ];
      for (const sentinel of forbiddenSentinels) {
        expect(summaryText).not.toContain(sentinel);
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

  it("verifies sidecar-result.json metadata-only helper catches forbidden raw body text", () => {
    const validMetadataOnly = JSON.stringify({
      contract: { name: "normproof.sidecar.check-run", version: "0.22.0" },
      verdictStatus: "proven"
    });
    expect(checkSidecarResultMetadataOnly(validMetadataOnly)).toBe(true);

    const invalidWithDataset = JSON.stringify({
      contract: { name: "normproof.sidecar.check-run", version: "0.22.0" },
      verdictStatus: "proven",
      evidence: "RAW_DATASET_SENTINEL"
    });
    expect(checkSidecarResultMetadataOnly(invalidWithDataset)).toBe(false);

    const invalidWithPaperBody = JSON.stringify({
      contract: { name: "normproof.sidecar.check-run", version: "0.22.0" },
      verdictStatus: "proven",
      paper_draft: "RAW_PAPER_BODY_SENTINEL"
    });
    expect(checkSidecarResultMetadataOnly(invalidWithPaperBody)).toBe(false);
  });

  it("verifies context-bundle.json metadata-only helper catches forbidden raw body text", () => {
    const validMetadataOnly = JSON.stringify({
      contract: { name: "normproof.context-bundle", version: "0.26.0" },
      terminalVerdictStatus: "proven"
    });
    expect(checkContextBundleMetadataOnly(validMetadataOnly)).toBe(true);

    const invalidWithDiff = JSON.stringify({
      contract: { name: "normproof.context-bundle", version: "0.26.0" },
      terminalVerdictStatus: "proven",
      diff: "diff --git a/src/fix.ts b/src/fix.ts"
    });
    expect(checkContextBundleMetadataOnly(invalidWithDiff)).toBe(false);
  });

  it("verifies rawContentExcluded requires both artifact checks to pass", () => {
    const validSidecarText = JSON.stringify({
      contract: { name: "normproof.sidecar.check-run", version: "0.22.0" },
      verdictStatus: "proven"
    });
    const validBundleText = JSON.stringify({
      contract: { name: "normproof.context-bundle", version: "0.26.0" },
      terminalVerdictStatus: "proven"
    });

    const invalidText = JSON.stringify({
      evidence: "RAW_DATASET_SENTINEL"
    });

    // Both pass -> true
    expect(checkSidecarResultMetadataOnly(validSidecarText) && checkContextBundleMetadataOnly(validBundleText)).toBe(true);

    // Only sidecar passes -> false
    expect(checkSidecarResultMetadataOnly(validSidecarText) && checkContextBundleMetadataOnly(invalidText)).toBe(false);

    // Only bundle passes -> false
    expect(checkSidecarResultMetadataOnly(invalidText) && checkContextBundleMetadataOnly(validBundleText)).toBe(false);

    // Neither passes -> false
    expect(checkSidecarResultMetadataOnly(invalidText) && checkContextBundleMetadataOnly(invalidText)).toBe(false);
  });

  it("verifies contextBundleUsedAsProof is not a hardcoded placeholder", () => {
    const ledger = {
      version: "0.8" as const,
      runId: "test",
      generatedAt: "",
      schemaContracts: { version: "0.8.1" as const, ledger: { schemaId: "", schemaVersion: "", artifactPath: "" }, validationResults: [] },
      obligations: [],
      evidenceBindings: [],
      proofGaps: [],
      summary: { statusCounts: { satisfied: 0, failed: 0, not_proven: 0, open: 0, waived: 0 }, openCount: 0, failedCount: 0, proofGapCount: 0, obligationFirings: {} },
      derivation: { ledgerStatus: "satisfied" as const, inputVerdictStatus: "proven" as const, verdictStatus: "proven" as const, blockingProblemCount: 0, blockingProofGapCount: 0, failedBlockingObligationCount: 0, missingBlockingObligationCount: 0, failedBlockingProofGapCount: 0, summary: "ok" },
      evidenceRegistry: {
        version: "0.8" as const,
        items: [],
        summary: { presentCount: 0, missingCount: 0, byAuthority: {} }
      }
    };

    // When no context-bundle exists in the registry, it should return true (not used as proof)
    expect(checkContextBundleNotProofSource(ledger)).toBe(true);

    // If context_bundle is registered as proof evidence in items, it should return false
    const badLedgerItems = {
      ...ledger,
      evidenceRegistry: {
        ...ledger.evidenceRegistry,
        items: [
          {
            id: "context_bundle",
            kind: "context_bundle",
            path: "context-bundle.json",
            authority: "A0" as const,
            present: true,
            createdBy: "harness",
            summary: ""
          }
        ]
      }
    };
    expect(checkContextBundleNotProofSource(badLedgerItems)).toBe(false);

    // If context_bundle is registered as proof evidence in bindings, it should return false
    const badLedgerBindings = {
      ...ledger,
      evidenceBindings: [
        {
          obligationId: "some_obligation",
          requiredEvidenceKind: "context_bundle",
          evidenceId: "context_bundle",
          bindingStatus: "bound" as const,
          requiredAuthority: "A0" as const,
          reason: "test"
        }
      ]
    };
    expect(checkContextBundleNotProofSource(badLedgerBindings)).toBe(false);
  });

  it("verifies artifact status consistency checks catch mismatches", () => {
    const verdict = { status: "proven" as const, runId: "test", summary: "ok", obligations: [], evidence: [] };
    const ledger = {
      version: "0.8" as const,
      runId: "test",
      generatedAt: "",
      schemaContracts: { version: "0.8.1" as const, ledger: { schemaId: "", schemaVersion: "", artifactPath: "" }, validationResults: [] },
      obligations: [],
      evidenceBindings: [],
      proofGaps: [],
      summary: { statusCounts: { satisfied: 0, failed: 0, not_proven: 0, open: 0, waived: 0 }, openCount: 0, failedCount: 0, proofGapCount: 0, obligationFirings: {} },
      derivation: { ledgerStatus: "satisfied" as const, inputVerdictStatus: "proven" as const, verdictStatus: "proven" as const, blockingProblemCount: 0, blockingProofGapCount: 0, failedBlockingObligationCount: 0, missingBlockingObligationCount: 0, failedBlockingProofGapCount: 0, summary: "ok" },
      evidenceRegistry: {
        version: "0.8" as const,
        items: [],
        summary: { presentCount: 0, missingCount: 0, byAuthority: {} }
      }
    };
    const contextBundle = {
      contract: { name: "normproof.context-bundle" as const, version: "0.26.0" as const },
      runId: "test",
      taskSummary: "",
      terminalVerdictStatus: "proven" as const,
      bundleMode: "blocking-only" as const,
      terminalBlockingGapCount: 0,
      diagnosticGapCount: 0,
      openObligationCards: [],
      failedObligationCards: [],
      claimCards: [],
      proofGapCards: [],
      evidenceCards: [],
      nextActionRequest: { kind: "none" as const, message: "", requestedEvidence: [], requestedClaimIds: [] },
      omittedContextNotes: [],
      costTelemetrySummary: { taskTextBytes: 0, evidencePointerCount: 0, evidencePointerMetadataBytes: 0, declaredEvidenceContentBytes: 0, fullContextEstimatedBytes: 0, minimalContextEstimatedBytes: 0, omittedEstimatedBytes: 0, proofGapCount: 0 },
      sourceArtifactPaths: { verdict: "verdict.json" as const, ledger: "ledger.json" as const, enforcement: "enforcement.json" as const, openObligationsSummary: "open-obligations-summary.json" as const, report: "report.md" as const, runTrace: "evidence/run-trace.jsonl" as const, contextBundle: "context-bundle.json" as const, normReviewResult: "norm-review-result.json" as const, feedbackToNormProposal: "feedback-to-norm-proposal.json" as const, sidecarResult: "sidecar-result.json" as const }
    };

    // All consistent → true
    expect(checkArtifactStatusConsistent(verdict, ledger, contextBundle)).toBe(true);

    // contextBundle.terminalVerdictStatus mismatch
    const bundleMismatch = { ...contextBundle, terminalVerdictStatus: "failed" as const };
    expect(checkArtifactStatusConsistent(verdict, ledger, bundleMismatch)).toBe(false);

    // ledger.derivation.verdictStatus mismatch
    const ledgerVerdictMismatch = {
      ...ledger,
      derivation: { ...ledger.derivation, verdictStatus: "failed" as const }
    };
    expect(checkArtifactStatusConsistent(verdict, ledgerVerdictMismatch, contextBundle)).toBe(false);

    // ledger.derivation.inputVerdictStatus mismatch
    const ledgerInputMismatch = {
      ...ledger,
      derivation: { ...ledger.derivation, inputVerdictStatus: "failed" as const }
    };
    expect(checkArtifactStatusConsistent(verdict, ledgerInputMismatch, contextBundle)).toBe(false);

    // All three mismatches together
    expect(checkArtifactStatusConsistent(verdict, ledgerVerdictMismatch, bundleMismatch)).toBe(false);

    // Not a valid projection shape → false
    const badProjection = { ...contextBundle, proofGapCards: "not-an-array" };
    expect(checkArtifactStatusConsistent(verdict, ledger, badProjection as unknown as typeof contextBundle)).toBe(false);
  });

  it("generated cross-domain cases include valid metadata-only norm-review-result.json", async () => {
    const outputDir = await mkdtemp(join(tmpdir(), "normproof-cross-domain-benchmark-"));
    try {
      await runCrossDomainBenchmark({ outputDir });

      // Verify norm-review-result.json exists in the generated artifacts for each case
      for (const c of loadAllCases()) {
        const artifactDir = join("test/benchmark/generated/cross-domain", `${c.domain}-${c.id}`, "artifacts");
        const nrrText = await readFile(join(artifactDir, "norm-review-result.json"), "utf8");
        expect(nrrText).toBeDefined();

        const nrr = JSON.parse(nrrText);
        // Full contract validation
        expect(() => validateNormReviewResult(nrr)).not.toThrow();
      }

      // Benchmark: every generated case includes valid feedback-to-norm-proposal.json
      for (const c of loadAllCases()) {
        const artifactDir = join("test/benchmark/generated/cross-domain", `${c.domain}-${c.id}`, "artifacts");
        const ftnpText = await readFile(join(artifactDir, "feedback-to-norm-proposal.json"), "utf8");
        const ftnp = JSON.parse(ftnpText);
        expect(() => validateFeedbackToNormProposal(ftnp)).not.toThrow();
        // Every proposed change requires human approval
        for (const ch of ftnp.proposedChanges) {
          expect(ch.requiresHumanApproval).toBe(true);

        }
        // Proposal body not inlined in sidecar-result
        const srText = await readFile(join(artifactDir, "sidecar-result.json"), "utf8");
        expect(srText).not.toContain("proposedChanges");
        expect(srText).not.toContain("requiresHumanApproval");
        expect(srText).not.toContain("inputSummary");
        expect(srText).not.toContain("proposedChanges");
        expect(srText).not.toContain("rejectedSignals");
        expect(srText).not.toContain("safetyNotes");

        // Prove proposal body not inlined anywhere public (not just field names)
        expect(srText).not.toContain("proposal-");
        expect(srText).not.toContain("\"changeId\"");
        expect(srText).not.toContain("\"riskLevel\"");
        expect(srText).not.toContain("\"expectedEffect\"");

        // Prove feedback-to-norm-proposal.json is NOT in ledger evidenceRegistry or evidenceBindings
        const ledgerText = await readFile(join(artifactDir, "ledger.json"), "utf8");
        expect(ledgerText).not.toContain("feedback-to-norm-proposal");
        expect(ledgerText).not.toContain("feedbackToNormProposal");
      }

      // Verify sidecar-result.json exposes artifactPaths.normReviewResult,
      // and does NOT inline the NormReviewResult body
      const firstCase = loadAllCases()[0];
      const sidecarDir = join("test/benchmark/generated/cross-domain", `${firstCase.domain}-${firstCase.id}`, "artifacts");
      const sidecarResultText = await readFile(join(sidecarDir, "sidecar-result.json"), "utf8");
      const sidecarResult = JSON.parse(sidecarResultText);

      // Path is exposed in artifactPaths
      expect(sidecarResult.artifactPaths).toBeDefined();
      expect(sidecarResult.artifactPaths.normReviewResult).toBe("norm-review-result.json");
      expect(sidecarResult.artifactPaths.feedbackToNormProposal).toBe("feedback-to-norm-proposal.json");

      // SidecarResult exposes artifactPaths.feedbackToNormProposal, never inlines proposal body
      expect(sidecarResultText).not.toContain("proposal-");
      expect(sidecarResultText).not.toContain("taskIrSummary");
      expect(sidecarResultText).not.toContain("artifactRequirementSummary");
      expect(sidecarResultText).not.toContain("gateSummary");
      expect(sidecarResultText).not.toContain("proofSummary");
      expect(sidecarResultText).not.toContain("traceEventIds");

      // Sidecar-result does not inline Trace Store record body markers
      expect(sidecarResultText).not.toContain("eventId");
      expect(sidecarResultText).not.toContain("relatedTaskId");
      expect(sidecarResultText).not.toContain("relatedReviewId");
      expect(sidecarResultText).not.toContain("eventType");
      expect(sidecarResultText).not.toContain("\"sequence\"");
      expect(sidecarResultText).not.toContain("relatedGateId");
      expect(sidecarResultText).not.toContain("relatedArtifactId");
      expect(sidecarResultText).not.toContain("relatedObligationId");
      expect(sidecarResultText).not.toContain("review_result_built");
      expect(sidecarResultText).not.toContain("proof_summary_attached");
      expect(sidecarResultText).not.toContain("task_ir_built");
      expect(sidecarResultText).not.toContain("artifact_requirement_compiled");

      // Benchmark: every case has runTrace with records whose event ids match NormReviewResult traceEventIds
      for (const c of loadAllCases()) {
        const artifactDir = join("test/benchmark/generated/cross-domain", `${c.domain}-${c.id}`, "artifacts");
        const traceText = await readFile(join(artifactDir, "evidence/run-trace.jsonl"), "utf8");
        const traceRecords = parseTraceStoreRecords(traceText);
        expect(traceRecords.length).toBeGreaterThan(0);

        const nrrText = await readFile(join(artifactDir, "norm-review-result.json"), "utf8");
        const nrr = JSON.parse(nrrText);
        const traceEventIds = traceRecords.map((r) => r.eventId);
        expect(nrr.traceEventIds).toEqual(traceEventIds);
      }
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});
