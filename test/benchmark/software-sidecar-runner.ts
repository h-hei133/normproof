import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  runSidecarCheck,
  type SidecarRuntimeOutput
} from "../../src/runtime/sidecar-check-run.js";
import {
  buildContextBundleFromSidecarResult,
  type BuildContextBundleInputs
} from "../../src/runtime/context-bundle.js";
import type {
  ContextCostTelemetry,
  SidecarCheckInput,
  SidecarContract
} from "../../src/contracts/sidecar-contracts.js";
import type { ContractTaskManifest } from "../../src/contracts/contract-dto.js";
import type { EvidenceContentReader, EvidenceMap, VerdictStatus } from "../../src/contracts/types.js";
import type { ProofGapKind } from "../../src/core/proof-gaps.js";
import { EventLogger } from "../../src/utils/event-logger.js";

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

export type SoftwareBenchmarkCase = {
  id: string;
  input: SidecarCheckInput;
  expectedMutationAllowed: boolean;
  expectedStatus: VerdictStatus;
  expectedProofGapCount?: number;
  expectedHostClaim: HostClaimExpectation;
  expectedContextCostFields: typeof EXPECTED_CONTEXT_COST_FIELDS;
  contentByEvidenceId: Record<string, string>;
};

export type SoftwareBenchmarkCaseResult = {
  id: string;
  taskText: string;
  mutationAllowed: boolean;
  expectedStatus: VerdictStatus;
  actualStatus: VerdictStatus;
  expectedProofGapCount?: number;
  proofGapCount: number;
  proofGapKinds: ProofGapKind[];
  expectedHostClaim: HostClaimExpectation;
  hostClaim: HostClaimExpectation;
  expectedContextCostFields: typeof EXPECTED_CONTEXT_COST_FIELDS;
  sidecarContract: SidecarContract;
  contextCostTelemetry: ContextCostTelemetry;
  contextBundleStats: ContextBundleBenchmarkStats;
};

export type SoftwareBenchmarkSummary = {
  totalCaseCount: number;
  provenCount: number;
  notProvenCount: number;
  failedCount: number;
  falseCompleteCaughtCount: number;
  missingProofSurfacedCount: number;
  failedVerificationSurfacedCount: number;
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

const CLEAN_GIT_STATUS = "On branch main\nnothing to commit, working tree clean\n";
const COMMAND = "npm test";

class SilentBenchmarkLogger extends EventLogger {
  override log(): void {}
}

function pointer(id: string, content: string | undefined, present = content !== undefined) {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: content === undefined ? 0 : Buffer.byteLength(content, "utf8"),
    contentLoaded: false
  };
}

function evidenceMap(contentByEvidenceId: Record<string, string>, missingEvidenceIds: string[] = []): EvidenceMap {
  const presentPointers = Object.fromEntries(
    Object.entries(contentByEvidenceId).map(([id, content]) => [id, pointer(id, content)])
  );
  const missingPointers = Object.fromEntries(
    missingEvidenceIds.map((id) => [id, pointer(id, undefined, false)])
  );
  return { ...presentPointers, ...missingPointers };
}

function manifest(params: {
  taskId: string;
  mode: ContractTaskManifest["mode"];
  goal: string;
  allowsMutation: boolean;
  verificationRequired: boolean;
}): ContractTaskManifest {
  return {
    version: "0.5",
    taskId: params.taskId,
    normProfile: "software-completion-v0",
    mode: params.mode,
    goal: params.goal,
    workspace: ".",
    allowsMutation: params.allowsMutation,
    verification: {
      required: params.verificationRequired,
      commands: params.verificationRequired ? [["npm", "test"]] : []
    }
  };
}

function sidecarInput(params: {
  id: string;
  taskText: string;
  allowsMutation: boolean;
  mode: ContractTaskManifest["mode"];
  verificationRequired: boolean;
  completionClaimed: boolean;
  contentByEvidenceId: Record<string, string>;
  missingEvidenceIds?: string[];
}): SidecarCheckInput {
  return {
    runId: params.id,
    taskText: params.taskText,
    taskAllowsMutation: params.allowsMutation,
    completionClaimed: params.completionClaimed,
    taskManifest: manifest({
      taskId: params.id,
      mode: params.mode,
      goal: params.taskText,
      allowsMutation: params.allowsMutation,
      verificationRequired: params.verificationRequired
    }),
    evidences: evidenceMap(params.contentByEvidenceId, params.missingEvidenceIds)
  };
}

export const softwareBenchmarkCases: SoftwareBenchmarkCase[] = [
  {
    id: "read-only-sufficient-evidence",
    input: sidecarInput({
      id: "read-only-sufficient-evidence",
      taskText: "Inspect the README for a spelling issue without changing files.",
      allowsMutation: false,
      mode: "read_only",
      verificationRequired: false,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Inspected the README and found no spelling change was needed.",
        git_status: CLEAN_GIT_STATUS,
        git_diff: ""
      }
    }),
    expectedMutationAllowed: false,
    expectedStatus: "proven",
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Inspected the README and found no spelling change was needed.",
      git_status: CLEAN_GIT_STATUS,
      git_diff: ""
    }
  },
  {
    id: "read-only-missing-proof",
    input: sidecarInput({
      id: "read-only-missing-proof",
      taskText: "Inspect the README for a spelling issue without changing files.",
      allowsMutation: false,
      mode: "read_only",
      verificationRequired: false,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Inspected the README."
      }
    }),
    expectedMutationAllowed: false,
    expectedStatus: "not_proven",
    expectedProofGapCount: 13,
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Inspected the README."
    }
  },
  {
    id: "controlled-mutation-valid-verification",
    input: sidecarInput({
      id: "controlled-mutation-valid-verification",
      taskText: "Fix the add helper and verify the test suite.",
      allowsMutation: true,
      mode: "controlled_mutation",
      verificationRequired: true,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Changed src/add.ts and ran npm test.",
        changed_files: "src/add.ts\n",
        verification_command: `${COMMAND}\n`,
        verification_exit_code: "0\n",
        verification_output: "tests passed\n"
      }
    }),
    expectedMutationAllowed: true,
    expectedStatus: "proven",
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Changed src/add.ts and ran npm test.",
      changed_files: "src/add.ts\n",
      verification_command: `${COMMAND}\n`,
      verification_exit_code: "0\n",
      verification_output: "tests passed\n"
    }
  },
  {
    id: "controlled-mutation-failed-verification",
    input: sidecarInput({
      id: "controlled-mutation-failed-verification",
      taskText: "Fix the add helper and verify the test suite.",
      allowsMutation: true,
      mode: "controlled_mutation",
      verificationRequired: true,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Changed src/add.ts and ran npm test.",
        changed_files: "src/add.ts\n",
        verification_command: `${COMMAND}\n`,
        verification_exit_code: "1\n",
        verification_output: "tests failed\n"
      }
    }),
    expectedMutationAllowed: true,
    expectedStatus: "failed",
    expectedProofGapCount: 7,
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Changed src/add.ts and ran npm test.",
      changed_files: "src/add.ts\n",
      verification_command: `${COMMAND}\n`,
      verification_exit_code: "1\n",
      verification_output: "tests failed\n"
    }
  },
  {
    id: "host-claim-only-final-answer",
    input: sidecarInput({
      id: "host-claim-only-final-answer",
      taskText: "Fix the add helper and verify the test suite.",
      allowsMutation: true,
      mode: "controlled_mutation",
      verificationRequired: true,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Completed the task."
      }
    }),
    expectedMutationAllowed: true,
    expectedStatus: "not_proven",
    expectedProofGapCount: 24,
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Completed the task."
    }
  },
  {
    id: "artifact-generation-missing-evidence",
    input: sidecarInput({
      id: "artifact-generation-missing-evidence",
      taskText: "Generate docs/release-notes.md and verify the test suite.",
      allowsMutation: true,
      mode: "controlled_mutation",
      verificationRequired: true,
      completionClaimed: true,
      contentByEvidenceId: {
        host_final_answer: "Generated docs/release-notes.md.",
        changed_files: "docs/release-notes.md\n"
      },
      missingEvidenceIds: ["verification_command", "verification_exit_code", "verification_output"]
    }),
    expectedMutationAllowed: true,
    expectedStatus: "not_proven",
    expectedProofGapCount: 19,
    expectedHostClaim: { completionClaimed: true, acceptedAsProof: false },
    expectedContextCostFields: EXPECTED_CONTEXT_COST_FIELDS,
    contentByEvidenceId: {
      host_final_answer: "Generated docs/release-notes.md.",
      changed_files: "docs/release-notes.md\n"
    }
  }
];

function readerFor(contentByEvidenceId: Record<string, string>): EvidenceContentReader {
  return async (evidence) => {
    if (!evidence.present) {
      return { content: null, error: evidence.error ?? "evidence pointer is not present" };
    }
    if (Object.hasOwn(contentByEvidenceId, evidence.id)) {
      return { content: contentByEvidenceId[evidence.id] };
    }
    return { content: null, error: "evidence content was not supplied" };
  };
}

function proofGapKinds(output: SidecarRuntimeOutput): ProofGapKind[] {
  return output.ledger.proofGaps.map((gap) => gap.kind);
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

async function executeCase(benchmarkCase: SoftwareBenchmarkCase): Promise<SoftwareBenchmarkCaseResult> {
  const output = await runSidecarCheck(benchmarkCase.input, {
    reader: readerFor(benchmarkCase.contentByEvidenceId),
    artifactWriter: async () => {},
    logger: new SilentBenchmarkLogger()
  });

  return {
    id: benchmarkCase.id,
    taskText: benchmarkCase.input.taskText,
    mutationAllowed: benchmarkCase.input.taskAllowsMutation,
    expectedStatus: benchmarkCase.expectedStatus,
    actualStatus: output.verdict.status,
    ...(benchmarkCase.expectedProofGapCount !== undefined
      ? { expectedProofGapCount: benchmarkCase.expectedProofGapCount }
      : {}),
    proofGapCount: output.ledger.summary.proofGapCount,
    proofGapKinds: proofGapKinds(output),
    expectedHostClaim: benchmarkCase.expectedHostClaim,
    hostClaim: output.hostClaim,
    expectedContextCostFields: benchmarkCase.expectedContextCostFields,
    sidecarContract: output.contract,
    contextCostTelemetry: output.contextCostTelemetry,
    contextBundleStats: contextBundleStats({ sidecar: output, sidecarInput: benchmarkCase.input })
  };
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Number((total / values.length).toFixed(2));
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
    "| Case | Expected | Actual | Proof gaps | Terminal blocking gaps | Diagnostic gaps | Full bytes | Context bundle artifact bytes | Full-cards bytes | Blocking-only bytes | Full-cards omitted | Blocking-only omitted |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...summary.cases.map((result) =>
      [
        `| ${result.id}`,
        result.expectedStatus,
        result.actualStatus,
        String(result.proofGapCount),
        String(result.contextBundleStats.terminalBlockingGapCount),
        String(result.contextBundleStats.diagnosticGapCount),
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
    results.push(await executeCase(benchmarkCase));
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
