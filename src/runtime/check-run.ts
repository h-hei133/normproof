import { compileNormProfile, evaluateCompiledRun } from "../engine/proof/norm-engine.js";
import { DEFAULT_NORM_PROFILE_ID, loadNormProfile } from "../manifest/norm-profile.js";
import { buildProofLedger, type ProofObligationLedger } from "../core/proof-ledger.js";
import { evaluateEnforcement } from "../policy/enforcement-policy.js";
import type { EnforcementMode } from "../policy/enforcement-mode.js";
import { parseTaskManifest } from "../manifest/task-manifest.js";
import { evaluateRun } from "../legacy/truth-kernel.js";
import type { Verdict, EvidenceAuthority, EvidencePointer, EvidenceContentReader } from "../contracts/base/types.js";
import type { RepairPlan } from "../policy/repair-plan.js";
import type { EnforcementResult } from "../policy/enforcement-result.js";
import {
  generateOpenObligationsSummary,
  type OpenObligationsSummary
} from "../core/open-obligations-summary.js";
import { formatReport } from "./report.js";
import { readEvidenceContent } from "../contracts/base/interface-contracts.js";
import {
  createArtifactContractMetadata,
  validateLedgerArtifact,
  validateRepairPlanText,
  validateVerificationRunsText
} from "../contracts/artifacts/artifact-contracts.js";
import type { EventLogger } from "../utils/event-logger.js";
import { buildRunInputs } from "../core/run-inputs/index.js";

function parseRepairPlanForReport(
  text: string | undefined
): { repairPlan?: RepairPlan; repairPlanValidationErrors?: string[] } {
  if (text === undefined) return {};

  const validation = validateRepairPlanText(text, "repair-plan.json");
  if (validation.status !== "pass") {
    return { repairPlanValidationErrors: validation.errors };
  }

  return { repairPlan: JSON.parse(text) as RepairPlan };
}

export type CheckRunRuntimeInputs = {
  runId: string;
  taskText: string;
  taskAllowsMutation: boolean;
  evidences: Record<string, EvidencePointer>;
  manifestText?: string;
  repairPlanText?: string;
  runMetadataJson?: string;
  allowMutationOption?: boolean;
  enforcementModeOption?: EnforcementMode;
  generatedAt?: string;
  reader: EvidenceContentReader;
  /**
   * The authority each collected fact carries, keyed by evidence id, as established by the
   * collection layer. Read by obligations that assert over authority; never declarable by the run.
   */
  authorities?: Readonly<Record<string, EvidenceAuthority>>;
  artifactWriter: (relativePath: string, content: string) => Promise<void>;
  logger: EventLogger;
};

export type CheckRunRuntimeResult = {
  verdict: Verdict;
  ledger: ProofObligationLedger;
  enforcement: EnforcementResult;
  openObligationsSummary?: OpenObligationsSummary;
};

export async function runCheckFlow(inputs: CheckRunRuntimeInputs): Promise<CheckRunRuntimeResult> {
  const taskManifest =
    inputs.manifestText !== undefined ? parseTaskManifest(inputs.manifestText, "task.json") : undefined;

  const enforcementMode = inputs.enforcementModeOption ?? taskManifest?.enforcementMode ?? "shadow";
  const taskAllowsMutation = inputs.allowMutationOption
    ? true
    : taskManifest
      ? taskManifest.allowsMutation
      : inputs.taskAllowsMutation;

  const effectiveTaskManifest = taskManifest
    ? {
        ...taskManifest,
        allowsMutation: taskAllowsMutation
      }
    : undefined;

  const runInputs = buildRunInputs({
    runId: inputs.runId,
    taskText: inputs.taskText,
    taskAllowsMutation,
    evidences: inputs.evidences
  });

  const compiledRun = effectiveTaskManifest
    ? await evaluateCompiledRun(
        runInputs,
        compileNormProfile(
          await loadNormProfile(effectiveTaskManifest.normProfile ?? DEFAULT_NORM_PROFILE_ID),
          effectiveTaskManifest
        ),
        effectiveTaskManifest,
        inputs.reader,
        inputs.authorities !== undefined ? { authorities: inputs.authorities } : undefined
      )
    : undefined;

  let parsedRunMetadata: unknown = undefined;
  let modelName = "unknown-model";
  if (inputs.runMetadataJson) {
    try {
      parsedRunMetadata = JSON.parse(inputs.runMetadataJson);
      if (parsedRunMetadata && typeof parsedRunMetadata === "object" && "model" in parsedRunMetadata && typeof parsedRunMetadata.model === "string") {
        modelName = parsedRunMetadata.model;
      }
    } catch {}
  }

  const verdict = compiledRun?.verdict ?? await evaluateRun(runInputs, inputs.reader);
  const ledger = await buildProofLedger(verdict, inputs.reader, {
    generatedAt: inputs.generatedAt,
    taskManifest: effectiveTaskManifest,
    inputs: runInputs,
    compiledObligations: compiledRun?.compiledObligations,
    runMetadata: parsedRunMetadata,
    enableLegacyFallback: !effectiveTaskManifest
  });

  const verificationRunsJson = runInputs.evidences?.["verification_runs"]?.present
    ? await readEvidenceContent(runInputs, "verification_runs", inputs.reader, "check_run")
    : undefined;

  const validationResults = [
    ...(verificationRunsJson !== undefined
      ? [validateVerificationRunsText(verificationRunsJson)]
      : []),
    validateLedgerArtifact(ledger)
  ];

  ledger.schemaContracts = createArtifactContractMetadata({
    verificationRunsPresent: verificationRunsJson !== undefined,
    validationResults
  });

  const output = JSON.stringify(verdict, null, 2);
  const enforcement = evaluateEnforcement(verdict, {
    mode: enforcementMode,
    repairPlanAvailable: inputs.repairPlanText !== undefined,
    createdAt: inputs.generatedAt
  });

  const repairPlanForReport = parseRepairPlanForReport(inputs.repairPlanText);
  const summary = generateOpenObligationsSummary({
    verdict,
    ledger,
    enforcement,
    repairPlan: repairPlanForReport.repairPlan
  });


  const finalAnswerSize = runInputs.evidences?.["host_final_answer"]?.present
    ? runInputs.evidences["host_final_answer"].byteSize
    : 0;

  const gitStatusSize = runInputs.evidences?.["git_status"]?.present
    ? runInputs.evidences["git_status"].byteSize
    : 0;

  const gitDiffSize = runInputs.evidences?.["git_diff"]?.present
    ? runInputs.evidences["git_diff"].byteSize
    : 0;

  const contextVolume =
    (runInputs.taskText?.length ?? 0) +
    finalAnswerSize +
    gitStatusSize +
    gitDiffSize;

  inputs.logger.info("check-run", "Harness Check Event Trace", {
    model: modelName,
    normProfile: effectiveTaskManifest?.normProfile ?? DEFAULT_NORM_PROFILE_ID,
    contextVolume,
    gateStatus: {
      mode: enforcementMode,
      wouldBlock: enforcement.wouldBlock,
      didBlock: enforcement.didBlock
    }
  });

  await inputs.artifactWriter("verdict.json", output + "\n");
  await inputs.artifactWriter("ledger.json", JSON.stringify(ledger, null, 2) + "\n");
  await inputs.artifactWriter("enforcement.json", JSON.stringify(enforcement, null, 2) + "\n");
  await inputs.artifactWriter("open-obligations-summary.json", JSON.stringify(summary, null, 2) + "\n");
  await inputs.artifactWriter(
    "report.md",
    formatReport(verdict, {
      taskManifest: effectiveTaskManifest,
      ledger,
      enforcement,
      openObligationsSummary: summary,
      ...repairPlanForReport
    })
  );
  inputs.logger.info("check-run", `Check-run evaluation completed with status: ${verdict.status}`);

  const jsonlContent = inputs.logger.getEvents().map((e) => JSON.stringify(e)).join("\n") + "\n";
  await inputs.artifactWriter("evidence/run-trace.jsonl", jsonlContent);
  inputs.logger.clear();

  return { verdict, ledger, enforcement, openObligationsSummary: summary };
}
