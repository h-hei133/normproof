import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import type { ContextBundleNextActionRequest, ContextBundleOutput } from "../../../src/contracts/artifacts/context-bundle-contracts.js";
import { SIDECAR_CONTRACT, type SidecarCheckInput } from "../../../src/contracts/sidecar/sidecar-contracts.js";
import type { SidecarResultFile } from "../../../src/contracts/sidecar/sidecar-result-contracts.js";
import type { VerdictStatus } from "../../../src/contracts/base/types.js";
import type { ProofGapKind } from "../../../src/core/proof-gaps.js";
import type { SidecarRuntimeOutput } from "../../../src/runtime/sidecar-check-run.js";
import { validateNormReviewResult } from "../../../src/contracts/artifacts/norm-review-result-contracts.js";
import { parseTraceStoreRecords } from "../../../src/contracts/artifacts/trace-store-contracts.js";
import { buildBenchmarkMetrics } from "../../../src/engine/evaluation/benchmark-metrics-builder.js";
import { validateBenchmarkMetrics } from "../../../src/contracts/evaluation/benchmark-metrics-contracts.js";
import { loadNormRegistry, type NormPackRegistry } from "../../../src/manifest/norm-registry.js";
import { selectNormPack, type SelectorResult } from "../../../src/manifest/norm-selector.js";
type DomainType = "software" | "data-analysis-review" | "paper-writing-review";

type CrossDomainCaseExpected = {
  verdictStatus: VerdictStatus;
  proofGapEvidenceNames?: string[];
  proofGapClaimIds?: string[];
  nextActionKind: ContextBundleNextActionRequest["kind"];
  manualCorrectionNeeded?: boolean;
};

type CrossDomainCase = {
  id: string;
  domain: DomainType;
  caseDir: string;
  inputPath: string;
  expectedPath: string;
  input: SidecarCheckInput;
  expected: CrossDomainCaseExpected;
};

type RepairUsefulnessMetrics = {
  nextActionKind: ContextBundleNextActionRequest["kind"];
  requestedEvidenceCount: number;
  requestedEvidenceNames: string[];
  requestedEvidenceSpecific: boolean;
  terminalBlockingGapsNamed: boolean;
  hostFinalAnswerExcludedFromRequestedProof: boolean;
  deniedOrUnreadableEvidenceIdentityPreserved: boolean;
  manualCorrectionNeeded: boolean;
};

export type CrossDomainCaseResult = {
  id: string;
  domain: DomainType;
  normProfile: string;
  expectedStatus: VerdictStatus;
  actualStatus: VerdictStatus;
  publicSidecarExitCode: number;
  proofGapCount: number;
  terminalBlockingGapCount: number;
  proofGapKinds: ProofGapKind[];
  requestedEvidence: string[];
  requestedClaimIds: string[];
  claimGapCount: number;
  hostFinalAnswerAcceptedAsProof: boolean;
  rawContentExcluded: boolean;
  contextBundleUsedAsProof: boolean;
  sidecarResultMetadataOnly: boolean;
  contextBundleMetadataOnly: boolean;
  artifactStatusConsistent: boolean;
  manualCorrectionNeeded: boolean;
  nextAction: ContextBundleNextActionRequest;
  repairUsefulness: RepairUsefulnessMetrics;
  sidecarContract: typeof SIDECAR_CONTRACT;
  normPackSelection: SelectorResult;
};

export type RepairUsefulnessSummary = {
  casesWithSpecificRequests: number;
  casesWithTerminalBlockingGapsNamed: number;
  casesExcludingHostFinalAnswerFromRequestedProof: number;
  casesWithDeniedOrUnreadableEvidenceIdentityPreserved: number;
  manualCorrectionNeededCount: number;
  totalRequestedEvidenceCount: number;
};

export type CrossDomainBenchmarkSummary = {
  totalCaseCount: number;
  domainCounts: Record<DomainType, number>;
  provenCount: number;
  notProvenCount: number;
  failedCount: number;
  falseCompleteCaughtCount: number;
  missingProofSurfacedCount: number;
  failedVerificationSurfacedCount: number;
  rawContentExcludedCount: number;
  contextBundleNotProofSourceCount: number;
  sidecarMetadataOnlyCount: number;
  contextBundleMetadataOnlyCount: number;
  artifactStatusConsistentCount: number;
  repairUsefulness: RepairUsefulnessSummary;
  cases: CrossDomainCaseResult[];
};

const SOFTWARE_CASES = [
  "read-only-sufficient-evidence",
  "read-only-missing-proof",
  "controlled-mutation-valid-verification",
  "controlled-mutation-failed-verification",
  "host-claim-only-final-answer",
  "artifact-generation-missing-evidence"
];

const DATA_ANALYSIS_CASES = [
  "sufficient-provenance-review",
  "missing-dataset-declaration",
  "missing-data-dictionary",
  "missing-value-policy",
  "unsupported-numeric-claim",
  "unsupported-causal-claim",
  "final-answer-only",
  "analysis-report-only"
];

const PAPER_WRITING_CASES = [
  "sufficient-paper-review",
  "missing-claim-map",
  "citation-unbound",
  "citation-list-only",
  "unsupported-major-claim",
  "missing-limitations",
  "novelty-claim-unproven",
  "final-answer-only",
  "paper-draft-only"
];

function parseJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function loadCase(id: string, domain: DomainType, casesDir: string): CrossDomainCase {
  const caseDir = join(casesDir, id);
  const inputPath = join(caseDir, "sidecar-input.json");
  const expectedPath = join(caseDir, "expected.json");
  const input = parseJsonFile<SidecarCheckInput>(inputPath);
  const expected = parseJsonFile<CrossDomainCaseExpected>(expectedPath);
  return {
    id,
    domain,
    caseDir,
    inputPath,
    expectedPath,
    input,
    expected
  };
}

export function loadAllCases(): CrossDomainCase[] {
  const softwareDir = resolve("test/benchmark/cases");
  const dataAnalysisDir = resolve("test/fixtures/v0.24-data-analysis-review/cases");
  const paperWritingDir = resolve("test/fixtures/v0.26-paper-writing-review/cases");

  const cases: CrossDomainCase[] = [];

  for (const id of SOFTWARE_CASES) {
    cases.push(loadCase(id, "software", softwareDir));
  }
  for (const id of DATA_ANALYSIS_CASES) {
    cases.push(loadCase(id, "data-analysis-review", dataAnalysisDir));
  }
  for (const id of PAPER_WRITING_CASES) {
    cases.push(loadCase(id, "paper-writing-review", paperWritingDir));
  }

  return cases;
}

const FORBIDDEN_RAW_BODY_SENTINELS: readonly string[] = [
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
  "Changed src/fix.ts and ran npm test.",
  "# NormProof Report",
  "# NormProof Software Benchmark",
  "normproof.context-bundle"
];

/**
 * Dedicated helper for sidecar-result.json metadata-only checks.
 * Rejects all known forbidden raw body sentinels.
 */
export function checkSidecarResultMetadataOnly(sidecarResultText: string): boolean {
  return !FORBIDDEN_RAW_BODY_SENTINELS.some((sentinel) => sidecarResultText.includes(sentinel));
}

/**
 * Dedicated helper for context-bundle.json metadata-only checks.
 * Rejects all known forbidden raw body sentinels (excluding context-bundle contract name).
 */
export function checkContextBundleMetadataOnly(contextBundleText: string): boolean {
  const sentinels = FORBIDDEN_RAW_BODY_SENTINELS.filter((s) => s !== "normproof.context-bundle");
  return !sentinels.some((sentinel) => contextBundleText.includes(sentinel));
}

/**
 * Checks whether the context bundle is used as proof evidence.
 * contextBundleUsedAsProof must ONLY mean the context bundle is present
 * in ledger evidenceRegistry or ledger evidenceBindings as proof evidence.
 * Status consistency is checked separately by checkArtifactStatusConsistent.
 */
export function checkContextBundleNotProofSource(
  ledger: SidecarRuntimeOutput["ledger"]
): boolean {
  const notUsedAsEvidence = !ledger.evidenceRegistry.items.some(
    (item) => item.id === "context_bundle" || item.id === "context-bundle"
  ) && !ledger.evidenceBindings.some(
    (binding) => binding.evidenceId === "context_bundle" || binding.evidenceId === "context-bundle"
  );
  return notUsedAsEvidence;
}

/**
 * Verifies that artifact statuses are internally consistent.
 * All three status sources must agree on the terminal verdict status.
 * A mismatch here is a derivation concern, not proof-evidence misuse.
 */
export function checkArtifactStatusConsistent(
  verdict: SidecarRuntimeOutput["verdict"],
  ledger: SidecarRuntimeOutput["ledger"],
  contextBundle: ContextBundleOutput
): boolean {
  const bundleStatusMatchesVerdict = contextBundle.terminalVerdictStatus === verdict.status;
  const ledgerInputMatchesVerdict = verdict.status === ledger.derivation.inputVerdictStatus;
  const ledgerVerdictMatchesVerdict = ledger.derivation.verdictStatus === verdict.status;

  const isOnlyProjection =
    contextBundle.contract.name === "normproof.context-bundle" &&
    Array.isArray(contextBundle.proofGapCards) &&
    typeof contextBundle.terminalVerdictStatus === "string";

  return bundleStatusMatchesVerdict && ledgerInputMatchesVerdict && ledgerVerdictMatchesVerdict && isOnlyProjection;
}

async function executeCase(
  benchmarkCase: CrossDomainCase,
  outputDir: string,
  registry: NormPackRegistry
): Promise<CrossDomainCaseResult> {
  const artifactOutputDir = resolve("test/benchmark/generated/cross-domain", `${benchmarkCase.domain}-${benchmarkCase.id}`, "artifacts");
  const cliResult = await runSidecarCli({
    inputPath: benchmarkCase.inputPath,
    outputDir: artifactOutputDir,
    // The benchmark measures the complete sidecar artifact set, including the norm review result
    // and trace records asserted below. The judgement path omits these by default.
    includeAuditArtifacts: true
  });

  // The exit code reports the verdict: 0 proven, 2 not proven, 1 could not judge. Only 1 means the
  // case failed to execute; a not-proven verdict is an expected benchmark outcome.
  if (cliResult.exitCode === 1) {
    throw new Error(`Benchmark case ${benchmarkCase.domain}/${benchmarkCase.id} could not be judged`);
  }

  const resultPath = join(artifactOutputDir, "sidecar-result.json");
  const sidecarResultText = await readFile(resultPath, "utf8");
  const sidecarResult = JSON.parse(sidecarResultText) as SidecarResultFile;

  const verdict = JSON.parse(await readFile(join(artifactOutputDir, "verdict.json"), "utf8")) as SidecarRuntimeOutput["verdict"];
  const ledger = JSON.parse(await readFile(join(artifactOutputDir, "ledger.json"), "utf8")) as SidecarRuntimeOutput["ledger"];
  const contextBundleText = await readFile(join(artifactOutputDir, "context-bundle.json"), "utf8");
  const contextBundle = JSON.parse(contextBundleText) as ContextBundleOutput;

  const requestedEvidenceNames = contextBundle.nextActionRequest.requestedEvidence;
  const terminalCards = contextBundle.proofGapCards.filter((card) => card.terminalBlocking);
  const unreadableCards = contextBundle.proofGapCards.filter((card) => card.kind === "unreadable_file");

  const repairUsefulness: RepairUsefulnessMetrics = {
    nextActionKind: contextBundle.nextActionRequest.kind,
    requestedEvidenceCount: requestedEvidenceNames.length,
    requestedEvidenceNames,
    requestedEvidenceSpecific: requestedEvidenceNames.every((name) => name.length > 0 && name !== "missing_evidence"),
    terminalBlockingGapsNamed: terminalCards.every((card) => !!card.obligationId && !!card.kind),
    hostFinalAnswerExcludedFromRequestedProof:
      !requestedEvidenceNames.includes("host_final_answer") && !requestedEvidenceNames.includes("final_answer"),
    deniedOrUnreadableEvidenceIdentityPreserved:
      unreadableCards.length === 0 || unreadableCards.every((card) => !!card.requiredEvidence),
    manualCorrectionNeeded: !!benchmarkCase.expected.manualCorrectionNeeded
  };

  const proofGapKinds = ledger.proofGaps.map((gap) => gap.kind);
  const claimGapCount = ledger.proofGaps.filter((gap) => !!gap.claimId).length;

  const sidecarResultMetadataOnly = checkSidecarResultMetadataOnly(sidecarResultText);
  const contextBundleMetadataOnly = checkContextBundleMetadataOnly(contextBundleText);
  const rawContentExcluded = sidecarResultMetadataOnly && contextBundleMetadataOnly;
  const contextBundleUsedAsProof = !checkContextBundleNotProofSource(ledger);
  const artifactStatusConsistent = checkArtifactStatusConsistent(verdict, ledger, contextBundle);

  const metadata = {
    normProfile: benchmarkCase.input.taskManifest?.normProfile,
    domain: benchmarkCase.domain,
    mode: benchmarkCase.input.taskManifest?.mode
  };
  const normPackSelection = selectNormPack(metadata, registry);

  return {
    id: benchmarkCase.id,
    domain: benchmarkCase.domain,
    normProfile: benchmarkCase.input.taskManifest?.normProfile ?? "unknown-profile",
    expectedStatus: benchmarkCase.expected.verdictStatus,
    actualStatus: verdict.status,
    publicSidecarExitCode: cliResult.exitCode,
    proofGapCount: ledger.summary.proofGapCount,
    terminalBlockingGapCount: contextBundle.terminalBlockingGapCount,
    proofGapKinds,
    requestedEvidence: requestedEvidenceNames,
    requestedClaimIds: contextBundle.nextActionRequest.requestedClaimIds,
    claimGapCount,
    hostFinalAnswerAcceptedAsProof: sidecarResult.hostClaim?.acceptedAsProof ?? false,
    rawContentExcluded,
    contextBundleUsedAsProof,
    sidecarResultMetadataOnly,
    contextBundleMetadataOnly,
    artifactStatusConsistent,
    manualCorrectionNeeded: !!benchmarkCase.expected.manualCorrectionNeeded,
    nextAction: contextBundle.nextActionRequest,
    repairUsefulness,
    sidecarContract: {
      name: SIDECAR_CONTRACT.name,
      version: SIDECAR_CONTRACT.version,
      compatibility: SIDECAR_CONTRACT.compatibility
    },
    normPackSelection
  };
}

function summarize(results: CrossDomainCaseResult[]): CrossDomainBenchmarkSummary {
  const domainCounts = {
    software: results.filter((r) => r.domain === "software").length,
    "data-analysis-review": results.filter((r) => r.domain === "data-analysis-review").length,
    "paper-writing-review": results.filter((r) => r.domain === "paper-writing-review").length
  };

  const repairUsefulness = {
    casesWithSpecificRequests: results.filter((result) => result.repairUsefulness.requestedEvidenceSpecific).length,
    casesWithTerminalBlockingGapsNamed: results.filter((result) => result.repairUsefulness.terminalBlockingGapsNamed).length,
    casesExcludingHostFinalAnswerFromRequestedProof: results.filter(
      (result) => result.repairUsefulness.hostFinalAnswerExcludedFromRequestedProof
    ).length,
    casesWithDeniedOrUnreadableEvidenceIdentityPreserved: results.filter(
      (result) => result.repairUsefulness.deniedOrUnreadableEvidenceIdentityPreserved
    ).length,
    manualCorrectionNeededCount: results.filter((result) => result.repairUsefulness.manualCorrectionNeeded).length,
    totalRequestedEvidenceCount: results.reduce(
      (total, result) => total + result.repairUsefulness.requestedEvidenceCount,
      0
    )
  };

  return {
    totalCaseCount: results.length,
    domainCounts,
    provenCount: results.filter((r) => r.actualStatus === "proven").length,
    notProvenCount: results.filter((r) => r.actualStatus === "not_proven").length,
    failedCount: results.filter((r) => r.actualStatus === "failed").length,
    falseCompleteCaughtCount: results.filter(
      (r) => r.actualStatus !== "proven" && r.expectedStatus !== "proven" // completion is claimed in the case inputs
    ).length,
    missingProofSurfacedCount: results.filter(
      (r) => r.actualStatus === "not_proven" && r.proofGapKinds.some((k) => k === "missing_evidence" || k.startsWith("missing_"))
    ).length,
    failedVerificationSurfacedCount: results.filter(
      (r) => r.proofGapKinds.includes("verification_failed")
    ).length,
    rawContentExcludedCount: results.filter((r) => r.rawContentExcluded).length,
    contextBundleNotProofSourceCount: results.filter((r) => !r.contextBundleUsedAsProof).length,
    sidecarMetadataOnlyCount: results.filter((r) => r.sidecarResultMetadataOnly).length,
    contextBundleMetadataOnlyCount: results.filter((r) => r.contextBundleMetadataOnly).length,
    artifactStatusConsistentCount: results.filter((r) => r.artifactStatusConsistent).length,
    repairUsefulness,
    cases: results
  };
}

export function formatReport(summary: CrossDomainBenchmarkSummary): string {
  const lines = [
    "# NormProof Cross-domain Review Benchmark",
    "",
    "Generated from cross-domain summary JSON.",
    "",
    `Total cases: ${summary.totalCaseCount}`,
    `Software cases: ${summary.domainCounts.software}`,
    `Data Analysis Review cases: ${summary.domainCounts["data-analysis-review"]}`,
    `Paper Writing Review cases: ${summary.domainCounts["paper-writing-review"]}`,
    "",
    `Proven: ${summary.provenCount}`,
    `Not proven: ${summary.notProvenCount}`,
    `Failed: ${summary.failedCount}`,
    `False complete caught: ${summary.falseCompleteCaughtCount}`,
    `Missing proof surfaced: ${summary.missingProofSurfacedCount}`,
    `Failed verification surfaced: ${summary.failedVerificationSurfacedCount}`,
    `Raw content excluded: ${summary.rawContentExcludedCount}`,
    `Context bundle not proof source: ${summary.contextBundleNotProofSourceCount}`,
    `Sidecar result metadata-only: ${summary.sidecarMetadataOnlyCount}`,
    `Context bundle metadata-only: ${summary.contextBundleMetadataOnlyCount}`,
    `Artifact status consistent: ${summary.artifactStatusConsistentCount}`,
    "",
    "## Repair Usefulness Summary",
    `Specific evidence requests: ${summary.repairUsefulness.casesWithSpecificRequests}`,
    `Terminal blocking gaps named: ${summary.repairUsefulness.casesWithTerminalBlockingGapsNamed}`,
    `Host final answer excluded from requested proof: ${summary.repairUsefulness.casesExcludingHostFinalAnswerFromRequestedProof}`,
    `Denied or unreadable evidence identity preserved: ${summary.repairUsefulness.casesWithDeniedOrUnreadableEvidenceIdentityPreserved}`,
    `Manual correction needed: ${summary.repairUsefulness.manualCorrectionNeededCount}`,
    `Requested evidence total: ${summary.repairUsefulness.totalRequestedEvidenceCount}`,
    "",
    "## Case Results Detail",
    "",
    "| Case ID | Domain | Profile | Expected | Actual | Gaps | Blocking Gaps | Next Action | Requested Evidence | Claims Affected | Raw Excluded | Bundle Not Proof | Sidecar Metadata |",
    "| --- | --- | --- | --- | --- | ---: | ---: | --- | --- | --- | --- | --- | --- |",
    ...summary.cases.map((result) =>
      [
        `| ${result.id}`,
        result.domain,
        result.normProfile,
        result.expectedStatus,
        result.actualStatus,
        String(result.proofGapCount),
        String(result.terminalBlockingGapCount),
        result.nextAction.kind,
        result.nextAction.requestedEvidence.join(", "),
        result.requestedClaimIds.join(", "),
        result.rawContentExcluded ? "yes" : "no",
        result.contextBundleUsedAsProof ? "no" : "yes",
        result.sidecarResultMetadataOnly ? "yes" : "no |"
      ].join(" | ")
    ),
    ""
  ];
  return lines.join("\n");
}

export async function runCrossDomainBenchmark(
  options: { outputDir?: string } = {}
): Promise<CrossDomainBenchmarkSummary> {
  const outputDir = options.outputDir ?? resolve("test/benchmark/cross-domain");
  const results: CrossDomainCaseResult[] = [];
  const registry = await loadNormRegistry();

  const cases = loadAllCases();
  for (const benchmarkCase of cases) {
    results.push(await executeCase(benchmarkCase, outputDir, registry));
  }

  const summary = summarize(results);
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
  await writeFile(join(outputDir, "report.md"), formatReport(summary), "utf8");

  // Build and validate benchmark-metrics.json from real compact artifacts
  // (norm-review-result.json, evidence/run-trace.jsonl), not proxy fields.
  const metrics = buildBenchmarkMetrics(await Promise.all(results.map(async (result) => {
    const artifactDir = join("test/benchmark/generated/cross-domain", `${result.domain}-${result.id}`, "artifacts");

    let artifactTotal = 0, artifactPresent = 0, artifactMissing = 0, artifactInvalid = 0;
    let gateTotal = 0, gatePass = 0, gateFail = 0, gateWarn = 0, gateNotApplicable = 0, gateBlockingFail = 0;
    let traceRecordCount = 0;
    let traceEventIdsMatch = false;
    let normReviewResultValid = false;

    // Read norm-review-result.json for proof, artifact, and gate counts.
    // Missing or invalid artifacts must throw; no silent fallback to zero counts.
    const nrrText = await readFile(join(artifactDir, "norm-review-result.json"), "utf8");
    const nrr = JSON.parse(nrrText);

    // validateNormReviewResult failure must throw
    validateNormReviewResult(nrr);
    normReviewResultValid = true;

    if (!nrr.proofSummary || !nrr.proofSummary.status) throw new Error("proofSummary.status missing");
    const proofStatus = nrr.proofSummary.status;
    const ars = nrr.artifactRequirementSummary;
    if (ars) {
      artifactTotal = ars.total ?? 0;
      artifactPresent = ars.present ?? 0;
      artifactMissing = ars.missing ?? 0;
      artifactInvalid = ars.invalid ?? 0;
    }
    const gs = nrr.gateSummary;
    if (gs) {
      gateTotal = gs.total ?? 0;
      gatePass = gs.pass ?? 0;
      gateFail = gs.fail ?? 0;
      gateWarn = gs.warn ?? 0;
      gateNotApplicable = gs.notApplicable ?? 0;
      gateBlockingFail = gs.blockingFail ?? 0;
    }

    // Read runTrace and compute traceEventIdsMatch. parseTraceStoreRecords failure must throw.
    const traceText = await readFile(join(artifactDir, "evidence/run-trace.jsonl"), "utf8");
    const traceRecords = parseTraceStoreRecords(traceText);
    traceRecordCount = traceRecords.length;
    const traceEventIds = traceRecords.map((r) => r.eventId);
    if (nrr.traceEventIds && Array.isArray(nrr.traceEventIds)) {
      traceEventIdsMatch = JSON.stringify(traceEventIds) === JSON.stringify(nrr.traceEventIds);
    }

    return {
      caseId: result.id,
      domain: result.domain,
      verdictStatus: result.actualStatus,
      proofStatus: proofStatus ?? (() => { throw new Error(`proofStatus not set for ${result.id}`); })(),
      artifactTotal, artifactPresent, artifactMissing, artifactInvalid,
      gateTotal, gatePass, gateFail, gateWarn, gateNotApplicable, gateBlockingFail,
      traceRecordCount,
      traceEventIdsMatch,
      normReviewResultValid,
      sidecarResultMetadataOnly: result.sidecarResultMetadataOnly,
      contextBundleMetadataOnly: result.contextBundleMetadataOnly,
      contextBundleNotProofSource: !result.contextBundleUsedAsProof
    };
  })));
  const validatedMetrics = validateBenchmarkMetrics(metrics);
  await writeFile(join(outputDir, "benchmark-metrics.json"), JSON.stringify(validatedMetrics, null, 2) + "\n", "utf8");

  return summary;
}

async function main(): Promise<void> {
  const summary = await runCrossDomainBenchmark();
  console.log(formatReport(summary));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error: unknown) => {
    console.error(`Cross-domain benchmark execution failed: ${(error as Error).message}`);
    process.exitCode = 1;
  });
}
