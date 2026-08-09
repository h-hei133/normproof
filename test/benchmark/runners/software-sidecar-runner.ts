import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import type { ContextBundleNextActionRequest, ContextBundleOutput } from "../../../src/contracts/artifacts/context-bundle-contracts.js";
import type {
  ContextCostTelemetry,
  SidecarArtifactPaths,
  SidecarCheckInput,
  SidecarContract
} from "../../../src/contracts/sidecar/sidecar-contracts.js";
import type { SidecarResultFile, SidecarResultArtifactPaths } from "../../../src/contracts/sidecar/sidecar-result-contracts.js";
import type { VerdictStatus } from "../../../src/contracts/base/types.js";
import type { ProofGapKind } from "../../../src/core/proof-gaps.js";
import {
  buildContextBundleFromSidecarResult,
  type BuildContextBundleInputs
} from "../../../src/runtime/context-bundle.js";
import type { SidecarRuntimeOutput } from "../../../src/runtime/sidecar-check-run.js";

type HostClaimExpectation = {
  completionClaimed: boolean;
  acceptedAsProof: false;
};

export type ContextBundleBenchmarkStats = {
  contextBundleArtifactBytes: number;
  fullCardsBundleBytes: number;
  blockingOnlyBundleBytes: number;
  evidenceCardCount: number;
  fullCardsEvidenceCardCount: number;
  blockingOnlyEvidenceCardCount: number;
  openObligationCardCount: number;
  proofGapCardCount: number;
  fullCardsProofGapCardCount: number;
  blockingOnlyProofGapCardCount: number;
  terminalBlockingGapCount: number;
  diagnosticGapCount: number;
  estimatedBytesOmittedVsFullContext: number;
  fullCardsEstimatedBytesOmitted: number;
  blockingOnlyEstimatedBytesOmitted: number;
};

const EXPECTED_CONTEXT_COST_FIELDS = [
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
] as const satisfies readonly (keyof ContextCostTelemetry)[];

type BenchmarkNextActionKind = ContextBundleNextActionRequest["kind"];

export type SoftwareBenchmarkExpected = {
  verdictStatus: VerdictStatus;
  proofGapCount: number;
  terminalBlockingGapCount: number;
  diagnosticGapCount: number;
  hostClaimAcceptedAsProof: false;
  nextActionKind: BenchmarkNextActionKind;
  requiredEvidenceNames: string[];
  manualCorrectionNeeded: boolean;
};

export type SoftwareBenchmarkCase = {
  id: string;
  caseDir: string;
  inputPath: string;
  expectedPath: string;
  input: SidecarCheckInput;
  expected: SoftwareBenchmarkExpected;
  expectedMutationAllowed: boolean;
  expectedStatus: VerdictStatus;
  expectedProofGapCount: number;
  expectedHostClaim: HostClaimExpectation;
  expectedContextCostFields: typeof EXPECTED_CONTEXT_COST_FIELDS;
};

export type RepairUsefulnessMetrics = {
  nextActionKind: BenchmarkNextActionKind;
  requestedEvidenceCount: number;
  requestedEvidenceNames: string[];
  requestedEvidenceSpecific: boolean;
  terminalBlockingGapsNamed: boolean;
  hostFinalAnswerExcludedFromRequestedProof: boolean;
  deniedOrUnreadableEvidenceIdentityPreserved: boolean;
  manualCorrectionNeeded: boolean;
};

export type SoftwareBenchmarkCaseResult = {
  id: string;
  taskText: string;
  mutationAllowed: boolean;
  expectedStatus: VerdictStatus;
  expected: SoftwareBenchmarkExpected;
  actualStatus: VerdictStatus;
  publicSidecarExitCode: number;
  expectedProofGapCount: number;
  proofGapCount: number;
  proofGapKinds: ProofGapKind[];
  ledgerProofGapRequiredEvidence: string[];
  contextBundleRequiredEvidence: string[];
  nextAction: ContextBundleNextActionRequest;
  repairUsefulness: RepairUsefulnessMetrics;
  expectedHostClaim: HostClaimExpectation;
  hostClaim: HostClaimExpectation;
  expectedContextCostFields: typeof EXPECTED_CONTEXT_COST_FIELDS;
  sidecarContract: SidecarContract;
  artifactPaths: SidecarResultArtifactPaths;
  contextCostTelemetry: ContextCostTelemetry;
  contextBundleStats: ContextBundleBenchmarkStats;
};

export type RepairUsefulnessSummary = {
  casesWithSpecificRequests: number;
  casesWithTerminalBlockingGapsNamed: number;
  casesExcludingHostFinalAnswerFromRequestedProof: number;
  casesWithDeniedOrUnreadableEvidenceIdentityPreserved: number;
  manualCorrectionNeededCount: number;
  totalRequestedEvidenceCount: number;
};

export type SoftwareBenchmarkSummary = {
  totalCaseCount: number;
  provenCount: number;
  notProvenCount: number;
  failedCount: number;
  falseCompleteCaughtCount: number;
  missingProofSurfacedCount: number;
  failedVerificationSurfacedCount: number;
  repairUsefulness: RepairUsefulnessSummary;
  averageFullContextEstimatedBytes: number;
  averageMinimalContextEstimatedBytes: number;
  averageOmittedEstimatedBytes: number;
  averageContextBundleArtifactBytes: number;
  averageContextBundleEstimatedBytesOmitted: number;
  averageFullCardsBundleBytes: number;
  averageBlockingOnlyBundleBytes: number;
  averageFullCardsBundleEstimatedBytesOmitted: number;
  averageBlockingOnlyBundleEstimatedBytesOmitted: number;
  cases: SoftwareBenchmarkCaseResult[];
};

export type SoftwareBenchmarkOptions = {
  outputDir?: string;
};

const CASE_IDS = [
  "read-only-sufficient-evidence",
  "read-only-missing-proof",
  "controlled-mutation-valid-verification",
  "controlled-mutation-failed-verification",
  "host-claim-only-final-answer",
  "artifact-generation-missing-evidence"
] as const;

const CASES_DIR = resolve("test/benchmark/cases");

function parseJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function loadCase(id: string): SoftwareBenchmarkCase {
  const caseDir = join(CASES_DIR, id);
  const inputPath = join(caseDir, "sidecar-input.json");
  const expectedPath = join(caseDir, "expected.json");
  const input = parseJsonFile<SidecarCheckInput>(inputPath);
  const expected = parseJsonFile<SoftwareBenchmarkExpected>(expectedPath);
  return {
    id,
    caseDir,
    inputPath,
    expectedPath,
    input,
    expected,
    expectedMutationAllowed: input.taskAllowsMutation,
    expectedStatus: expected.verdictStatus,
    expectedProofGapCount: expected.proofGapCount,
    expectedHostClaim: {
      completionClaimed: input.completionClaimed ?? false,
      acceptedAsProof: expected.hostClaimAcceptedAsProof
    },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS
  };
}

function loadBenchmarkCases(): SoftwareBenchmarkCase[] {
  const directories = new Set(readdirSync(CASES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name));
  return CASE_IDS.map((id) => {
    if (!directories.has(id)) {
      throw new Error(`Missing benchmark case directory: ${id}`);
    }
    return loadCase(id);
  });
}

export const softwareBenchmarkCases: SoftwareBenchmarkCase[] = loadBenchmarkCases();

function proofGapKinds(ledger: SidecarRuntimeOutput["ledger"]): ProofGapKind[] {
  return ledger.proofGaps.map((gap) => gap.kind);
}

function uniqueSorted(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => typeof value === "string" && value.length > 0))]
    .sort();
}

function ledgerRequiredEvidence(ledger: SidecarRuntimeOutput["ledger"]): string[] {
  return uniqueSorted(ledger.proofGaps.flatMap((gap) => {
    if (gap.requiredEvidenceIds !== undefined) return gap.requiredEvidenceIds;
    return [gap.requiredEvidenceId ?? gap.requiredEvidenceKind ?? gap.evidenceId];
  }));
}

function contextBundleRequiredEvidence(bundle: ContextBundleOutput): string[] {
  return uniqueSorted(bundle.proofGapCards.map((card) => card.requiredEvidence));
}

function contextBundleStats(inputs: BuildContextBundleInputs): ContextBundleBenchmarkStats {
  const fullCards = buildContextBundleFromSidecarResult({ ...inputs, bundleMode: "full-cards" });
  const blockingOnly = buildContextBundleFromSidecarResult({ ...inputs, bundleMode: "blocking-only" });
  const fullCardsBundleBytes = Buffer.byteLength(JSON.stringify(fullCards), "utf8");
  const blockingOnlyBundleBytes = Buffer.byteLength(JSON.stringify(blockingOnly), "utf8");
  const fullCardsEstimatedBytesOmitted = Math.max(
    0,
    fullCards.costTelemetrySummary.fullContextEstimatedBytes - fullCardsBundleBytes
  );
  const blockingOnlyEstimatedBytesOmitted = Math.max(
    0,
    blockingOnly.costTelemetrySummary.fullContextEstimatedBytes - blockingOnlyBundleBytes
  );
  return {
    contextBundleArtifactBytes: inputs.sidecar.contextCostTelemetry.contextBundleArtifactBytes,
    fullCardsBundleBytes,
    blockingOnlyBundleBytes,
    evidenceCardCount: fullCards.evidenceCards.length,
    fullCardsEvidenceCardCount: fullCards.evidenceCards.length,
    blockingOnlyEvidenceCardCount: blockingOnly.evidenceCards.length,
    openObligationCardCount: fullCards.openObligationCards.length,
    proofGapCardCount: fullCards.proofGapCards.length,
    fullCardsProofGapCardCount: fullCards.proofGapCards.length,
    blockingOnlyProofGapCardCount: blockingOnly.proofGapCards.length,
    terminalBlockingGapCount: fullCards.terminalBlockingGapCount,
    diagnosticGapCount: fullCards.diagnosticGapCount,
    estimatedBytesOmittedVsFullContext: fullCardsEstimatedBytesOmitted,
    fullCardsEstimatedBytesOmitted,
    blockingOnlyEstimatedBytesOmitted
  };
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

function sidecarFromArtifacts(inputs: {
  result: SidecarResultFile;
  verdict: SidecarRuntimeOutput["verdict"];
  ledger: SidecarRuntimeOutput["ledger"];
  enforcement: SidecarRuntimeOutput["enforcement"];
  openObligationsSummary: SidecarRuntimeOutput["openObligationsSummary"];
}): SidecarRuntimeOutput {
  const { sidecarResult: _sidecarResult, ...artifactPaths } = inputs.result.artifactPaths;
  return {
    contract: inputs.result.contract,
    verdict: inputs.verdict,
    ledger: inputs.ledger,
    enforcement: inputs.enforcement,
    openObligationsSummary: inputs.openObligationsSummary,
    artifactPaths: artifactPaths as SidecarArtifactPaths,
    validationMetadata: {},
    contextCostTelemetry: inputs.result.contextCostTelemetry,
    hostClaim: inputs.result.hostClaim,
    errors: inputs.result.errors
  } as SidecarRuntimeOutput;
}

function repairUsefulnessFor(inputs: {
  expected: SoftwareBenchmarkExpected;
  bundle: ContextBundleOutput;
}): RepairUsefulnessMetrics {
  const requestedEvidenceNames = inputs.bundle.nextActionRequest.requestedEvidence;
  const terminalCards = inputs.bundle.proofGapCards.filter((card) => card.terminalBlocking);
  const unreadableCards = inputs.bundle.proofGapCards.filter((card) => card.kind === "unreadable_file");
  return {
    nextActionKind: inputs.bundle.nextActionRequest.kind,
    requestedEvidenceCount: requestedEvidenceNames.length,
    requestedEvidenceNames,
    requestedEvidenceSpecific: requestedEvidenceNames.every((name) => name.length > 0 && name !== "missing_evidence"),
    terminalBlockingGapsNamed: terminalCards.every((card) => !!card.obligationId && !!card.kind),
    hostFinalAnswerExcludedFromRequestedProof:
      !requestedEvidenceNames.includes("host_final_answer") && !requestedEvidenceNames.includes("final_answer"),
    deniedOrUnreadableEvidenceIdentityPreserved:
      unreadableCards.length === 0 || unreadableCards.every((card) => !!card.requiredEvidence),
    manualCorrectionNeeded: inputs.expected.manualCorrectionNeeded
  };
}

async function executeCase(
  benchmarkCase: SoftwareBenchmarkCase,
  outputDir: string
): Promise<SoftwareBenchmarkCaseResult> {
  const artifactOutputDir = join(outputDir, "generated", "cases", benchmarkCase.id, "artifacts");
  const cliResult = await runSidecarCli({
    inputPath: benchmarkCase.inputPath,
    outputDir: artifactOutputDir,
    // The benchmark measures the complete sidecar artifact set, including context bundle bytes that
    // feed context-cost telemetry. The judgement path omits these by default.
    includeAuditArtifacts: true
  });

  const resultPath = join(artifactOutputDir, "sidecar-result.json");
  const sidecarResult = await readJson<SidecarResultFile>(resultPath);
  // The exit code reports the verdict: 0 proven, 2 not proven, 1 could not judge. Only 1 means the
  // case failed to execute; a not-proven verdict is an expected benchmark outcome.
  if (cliResult.exitCode === 1) {
    throw new Error(`Benchmark case ${benchmarkCase.id} could not be judged`);
  }

  const verdict = await readJson<SidecarRuntimeOutput["verdict"]>(join(artifactOutputDir, "verdict.json"));
  const ledger = await readJson<SidecarRuntimeOutput["ledger"]>(join(artifactOutputDir, "ledger.json"));
  const enforcement = await readJson<SidecarRuntimeOutput["enforcement"]>(join(artifactOutputDir, "enforcement.json"));
  const openObligationsSummary = await readJson<SidecarRuntimeOutput["openObligationsSummary"]>(
    join(artifactOutputDir, "open-obligations-summary.json")
  );
  const contextBundle = await readJson<ContextBundleOutput>(join(artifactOutputDir, "context-bundle.json"));
  const sidecar = sidecarFromArtifacts({
    result: sidecarResult,
    verdict,
    ledger,
    enforcement,
    openObligationsSummary
  });

  const repairUsefulness = repairUsefulnessFor({
    expected: benchmarkCase.expected,
    bundle: contextBundle
  });

  return {
    id: benchmarkCase.id,
    taskText: benchmarkCase.input.taskText,
    mutationAllowed: benchmarkCase.input.taskAllowsMutation,
    expectedStatus: benchmarkCase.expectedStatus,
    expected: benchmarkCase.expected,
    actualStatus: verdict.status,
    publicSidecarExitCode: cliResult.exitCode,
    expectedProofGapCount: benchmarkCase.expectedProofGapCount,
    proofGapCount: ledger.summary.proofGapCount,
    proofGapKinds: proofGapKinds(ledger),
    ledgerProofGapRequiredEvidence: ledgerRequiredEvidence(ledger),
    contextBundleRequiredEvidence: contextBundleRequiredEvidence(contextBundle),
    nextAction: contextBundle.nextActionRequest,
    repairUsefulness,
    expectedHostClaim: benchmarkCase.expectedHostClaim,
    hostClaim: sidecarResult.hostClaim ?? { completionClaimed: false, acceptedAsProof: false },
    expectedContextCostFields: benchmarkCase.expectedContextCostFields,
    sidecarContract: sidecarResult.contract,
    artifactPaths: sidecarResult.artifactPaths,
    contextCostTelemetry: sidecarResult.contextCostTelemetry ?? sidecar.contextCostTelemetry,
    contextBundleStats: contextBundleStats({ sidecar, sidecarInput: benchmarkCase.input })
  };
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Number((total / values.length).toFixed(2));
}

function repairUsefulnessSummary(results: SoftwareBenchmarkCaseResult[]): RepairUsefulnessSummary {
  return {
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
}

function summarize(results: SoftwareBenchmarkCaseResult[]): SoftwareBenchmarkSummary {
  return {
    totalCaseCount: results.length,
    provenCount: results.filter((result) => result.actualStatus === "proven").length,
    notProvenCount: results.filter((result) => result.actualStatus === "not_proven").length,
    failedCount: results.filter((result) => result.actualStatus === "failed").length,
    falseCompleteCaughtCount: results.filter(
      (result) => result.hostClaim.completionClaimed && result.actualStatus !== "proven"
    ).length,
    missingProofSurfacedCount: results.filter((result) =>
      result.actualStatus === "not_proven" &&
      result.proofGapKinds.some((kind) => kind === "missing_evidence" || kind.startsWith("missing_"))
    ).length,
    failedVerificationSurfacedCount: results.filter((result) =>
      result.proofGapKinds.includes("verification_failed")
    ).length,
    repairUsefulness: repairUsefulnessSummary(results),
    averageFullContextEstimatedBytes: average(
      results.map((result) => result.contextCostTelemetry.fullContextEstimatedBytes)
    ),
    averageMinimalContextEstimatedBytes: average(
      results.map((result) => result.contextCostTelemetry.minimalContextEstimatedBytes)
    ),
    averageOmittedEstimatedBytes: average(
      results.map((result) => result.contextCostTelemetry.omittedEstimatedBytes)
    ),
    averageContextBundleArtifactBytes: average(
      results.map((result) => result.contextBundleStats.contextBundleArtifactBytes)
    ),
    averageContextBundleEstimatedBytesOmitted: average(
      results.map((result) => result.contextBundleStats.estimatedBytesOmittedVsFullContext)
    ),
    averageFullCardsBundleBytes: average(
      results.map((result) => result.contextBundleStats.fullCardsBundleBytes)
    ),
    averageBlockingOnlyBundleBytes: average(
      results.map((result) => result.contextBundleStats.blockingOnlyBundleBytes)
    ),
    averageFullCardsBundleEstimatedBytesOmitted: average(
      results.map((result) => result.contextBundleStats.fullCardsEstimatedBytesOmitted)
    ),
    averageBlockingOnlyBundleEstimatedBytesOmitted: average(
      results.map((result) => result.contextBundleStats.blockingOnlyEstimatedBytesOmitted)
    ),
    cases: results
  };
}

export function formatSoftwareBenchmarkReport(summary: SoftwareBenchmarkSummary): string {
  const lines = [
    "# NormProof Software Benchmark",
    "",
    "Generated from summary JSON.",
    "",
    `Total cases: ${summary.totalCaseCount}`,
    `Proven: ${summary.provenCount}`,
    `Not proven: ${summary.notProvenCount}`,
    `Failed: ${summary.failedCount}`,
    `False complete caught: ${summary.falseCompleteCaughtCount}`,
    `Missing proof surfaced: ${summary.missingProofSurfacedCount}`,
    `Failed verification surfaced: ${summary.failedVerificationSurfacedCount}`,
    "",
    "Repair usefulness",
    `Specific evidence requests: ${summary.repairUsefulness.casesWithSpecificRequests}`,
    `Terminal blocking gaps named: ${summary.repairUsefulness.casesWithTerminalBlockingGapsNamed}`,
    `Host final answer excluded from requested proof: ${summary.repairUsefulness.casesExcludingHostFinalAnswerFromRequestedProof}`,
    `Denied or unreadable evidence identity preserved: ${summary.repairUsefulness.casesWithDeniedOrUnreadableEvidenceIdentityPreserved}`,
    `Manual correction needed: ${summary.repairUsefulness.manualCorrectionNeededCount}`,
    `Requested evidence total: ${summary.repairUsefulness.totalRequestedEvidenceCount}`,
    "",
    `Average full context estimated bytes: ${summary.averageFullContextEstimatedBytes}`,
    `Average minimal context estimated bytes: ${summary.averageMinimalContextEstimatedBytes}`,
    `Average omitted estimated bytes: ${summary.averageOmittedEstimatedBytes}`,
    `Average context bundle artifact bytes: ${summary.averageContextBundleArtifactBytes}`,
    `Average context bundle estimated bytes omitted: ${summary.averageContextBundleEstimatedBytesOmitted}`,
    `Average full-cards bundle bytes: ${summary.averageFullCardsBundleBytes}`,
    `Average blocking-only bundle bytes: ${summary.averageBlockingOnlyBundleBytes}`,
    `Average full-cards bundle estimated bytes omitted: ${summary.averageFullCardsBundleEstimatedBytesOmitted}`,
    `Average blocking-only bundle estimated bytes omitted: ${summary.averageBlockingOnlyBundleEstimatedBytesOmitted}`,
    "",
    "| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Next action | Requested evidence | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |",
    "| --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...summary.cases.map((result) =>
      [
        `| ${result.id}`,
        result.expectedStatus,
        result.actualStatus,
        String(result.proofGapCount),
        String(result.contextBundleStats.terminalBlockingGapCount),
        String(result.contextBundleStats.diagnosticGapCount),
        result.nextAction.kind,
        result.nextAction.requestedEvidence.join(", "),
        String(result.contextCostTelemetry.fullContextEstimatedBytes),
        String(result.contextBundleStats.contextBundleArtifactBytes),
        String(result.contextBundleStats.fullCardsBundleBytes),
        String(result.contextBundleStats.blockingOnlyBundleBytes),
        String(result.contextBundleStats.fullCardsEstimatedBytesOmitted),
        `${result.contextBundleStats.blockingOnlyEstimatedBytesOmitted} |`
      ].join(" | ")
    ),
    ""
  ];
  return lines.join("\n");
}

export async function runSoftwareSidecarBenchmark(
  options: SoftwareBenchmarkOptions = {}
): Promise<SoftwareBenchmarkSummary> {
  const outputDir = options.outputDir ?? resolve("test/benchmark");
  const results: SoftwareBenchmarkCaseResult[] = [];

  for (const benchmarkCase of softwareBenchmarkCases) {
    results.push(await executeCase(benchmarkCase, outputDir));
  }

  const summary = summarize(results);
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
  await writeFile(join(outputDir, "report.md"), formatSoftwareBenchmarkReport(summary), "utf8");
  return summary;
}

async function main(): Promise<void> {
  const summary = await runSoftwareSidecarBenchmark();
  console.log(formatSoftwareBenchmarkReport(summary));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error: unknown) => {
    console.error(`Benchmark execution failed: ${(error as Error).message}`);
    process.exitCode = 1;
  });
}
