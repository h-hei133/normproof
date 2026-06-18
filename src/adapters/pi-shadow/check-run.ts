import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { join, resolve, basename, extname, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { logger } from "../../utils/event-logger.js";
import { compileNormProfile, evaluateCompiledRun } from "../../engine/norm-engine.js";
import { DEFAULT_NORM_PROFILE_ID, loadNormProfile } from "../../manifest/norm-profile.js";
import { buildProofLedger, type ProofObligationLedger } from "../../core/proof-ledger.js";
import { parseEnforcementMode, type EnforcementMode } from "../../policy/enforcement-mode.js";
import { evaluateEnforcement } from "../../policy/enforcement-policy.js";
import {
  createArtifactContractMetadata,
  validateLedgerArtifact,
  validateRepairPlanText,
  validateVerificationRunsText
} from "../../contracts/artifact-contracts.js";
import { parseTaskManifest } from "../../manifest/task-manifest.js";
import { evaluateRun } from "../../legacy/truth-kernel.js";
import type { Verdict, EvidencePointer, EvidenceContentReader, EvidenceContentResult, RunInputs } from "../../contracts/types.js";
import type { RepairPlan } from "../../policy/repair-plan.js";
import type { EnforcementResult } from "../../policy/enforcement-result.js";
import {
  generateOpenObligationsSummary,
  type OpenObligationsSummary
} from "../../core/open-obligations-summary.js";
import { formatReport } from "./report.js";
import { readEvidenceContent } from "../../contracts/interface-contracts.js";

async function readEvidences(evidenceDir: string): Promise<Record<string, EvidencePointer>> {
  const evidences: Record<string, EvidencePointer> = {};
  try {
    const files = await readdir(evidenceDir);
    for (const file of files) {
      if (file === "run-trace.jsonl") {
        continue;
      }
      const filePath = join(evidenceDir, file);
      try {
        const fileStat = await stat(filePath);
        if (fileStat.isFile()) {
          const rawName = basename(file, extname(file));
          let name = rawName.replace(/-/g, "_");
          if (name === "pi_final_answer") {
            name = "host_final_answer";
          }
          evidences[name] = {
            id: name,
            path: join("evidence", file),
            present: true,
            byteSize: fileStat.size,
            contentLoaded: false
          };
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  return evidences;
}

export const fsEvidenceReader = (runDir: string): EvidenceContentReader => async (pointer): Promise<EvidenceContentResult> => {
  try {
    const absoluteRunDir = resolve(runDir);
    const absolutePath = resolve(absoluteRunDir, pointer.path);

    // Path containment check
    const relativePath = relative(absoluteRunDir, absolutePath);
    const isContained = !relativePath.startsWith("..") && !isAbsolute(relativePath);

    if (!isContained) {
      return { content: null, error: "Access denied: Path is outside the run directory." };
    }

    const content = await readFile(absolutePath, "utf8");
    return { content };
  } catch (error) {
    return { content: null, error: (error as Error).message };
  }
};


async function readText(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

async function readOptionalText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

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

export type CheckRunOptions = {
  allowMutation?: boolean;
  enforcementMode?: EnforcementMode;
  generatedAt?: string;
};

export type CheckRunArtifacts = {
  verdict: Verdict;
  ledger: ProofObligationLedger;
  enforcement: EnforcementResult;
  openObligationsSummary?: OpenObligationsSummary;
};

type CheckRunCliArgs = {
  runDirInput?: string;
  allowMutation: boolean;
  enforcementMode?: EnforcementMode;
};

function parseCheckRunCliArgs(args: string[]): CheckRunCliArgs {
  let runDirInput: string | undefined;
  let enforcementMode: EnforcementMode | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--allow-mutation") {
      continue;
    }

    if (arg === "--enforcement") {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error("--enforcement requires a mode: shadow, advisory, or blocking.");
      }
      enforcementMode = parseEnforcementMode(value, "--enforcement");
      index += 1;
      continue;
    }

    if (arg.startsWith("--enforcement=")) {
      enforcementMode = parseEnforcementMode(arg.slice("--enforcement=".length), "--enforcement");
      continue;
    }

    if (!arg.startsWith("--") && runDirInput === undefined) {
      runDirInput = arg;
    }
  }

  return {
    runDirInput,
    allowMutation: args.includes("--allow-mutation"),
    enforcementMode
  };
}

async function pollVerificationStatus(
  evidenceDir: string,
  intervalMs = 10,
  maxWaitMs = 100
): Promise<boolean> {
  let attempts = 0;
  const maxAttempts = Math.ceil(maxWaitMs / intervalMs);
  while (attempts < maxAttempts) {
    try {
      const exitCodeText = await readOptionalText(join(evidenceDir, "verification-exit-code.txt"));
      if (exitCodeText !== undefined && exitCodeText.trim().length > 0) {
        logger.info("pi-shadow", `Async verification exit code detected after ${attempts * intervalMs}ms: ${exitCodeText.trim()}`);
        return true;
      }
    } catch {
      // ignore
    }
    attempts++;
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  return false;
}

export async function writeRunArtifacts(
  runDirInput = "../normproof-runs/pi-smoke-001",
  options: CheckRunOptions = {}
): Promise<CheckRunArtifacts> {
  const runDir = resolve(runDirInput);
  const runId = runDir.split("/").filter(Boolean).at(-1) ?? "unknown-run";
  const evidenceDir = join(runDir, "evidence");
  logger.info("check-run", `Starting check-run evaluation for run: ${runId}`);
  await pollVerificationStatus(evidenceDir);
  const manifestText = await readOptionalText(join(runDir, "task.json"));
  const repairPlanText = await readOptionalText(join(runDir, "repair-plan.json"));
  const taskManifest =
    manifestText !== undefined ? parseTaskManifest(manifestText, "task.json") : undefined;
  const enforcementMode = options.enforcementMode ?? taskManifest?.enforcementMode ?? "shadow";
  const taskAllowsMutation = options.allowMutation
    ? true
    : taskManifest?.allowsMutation ?? false;
  const effectiveTaskManifest = taskManifest
    ? {
        ...taskManifest,
        allowsMutation: taskAllowsMutation
      }
    : undefined;

  const runMetadataJson = await readOptionalText(join(runDir, "run-metadata.json"));
  const evidences = await readEvidences(evidenceDir);
  const inputs: RunInputs = {
    runId,
    taskText: await readText(join(runDir, "task.md")),
    taskAllowsMutation,
    evidences
  };
  const normalizedInputs = inputs;

  const compiledRun = effectiveTaskManifest
    ? await evaluateCompiledRun(
        normalizedInputs,
        compileNormProfile(
          await loadNormProfile(effectiveTaskManifest.normProfile ?? DEFAULT_NORM_PROFILE_ID),
          effectiveTaskManifest
        ),
        effectiveTaskManifest,
        fsEvidenceReader(runDir)
      )
    : undefined;
  let parsedRunMetadata: unknown = undefined;
  if (runMetadataJson) {
    try {
      parsedRunMetadata = JSON.parse(runMetadataJson);
    } catch {}
  }
  const verdict = compiledRun?.verdict ?? await evaluateRun(normalizedInputs, fsEvidenceReader(runDir));
  const ledger = await buildProofLedger(verdict, fsEvidenceReader(runDir), {
    generatedAt: options.generatedAt,
    taskManifest: effectiveTaskManifest,
    inputs: normalizedInputs,
    compiledObligations: compiledRun?.compiledObligations,
    runMetadata: parsedRunMetadata,
    enableLegacyFallback: !effectiveTaskManifest
  });

  const verificationRunsJson = normalizedInputs.evidences?.["verification_runs"]?.present
    ? await readEvidenceContent(normalizedInputs, "verification_runs", fsEvidenceReader(runDir), "check_run")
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
    repairPlanAvailable: repairPlanText !== undefined,
    createdAt: options.generatedAt
  });
  const summary = generateOpenObligationsSummary({
    verdict,
    ledger,
    enforcement,
    repairPlan: parseRepairPlanForReport(repairPlanText).repairPlan
  });
  let modelName = "unknown-model";
  if (runMetadataJson) {
    try {
      const meta = JSON.parse(runMetadataJson);
      if (meta && typeof meta.model === "string") {
        modelName = meta.model;
      }
    } catch {}
  }
  const finalAnswerSize = normalizedInputs.evidences?.["host_final_answer"]?.present
    ? normalizedInputs.evidences["host_final_answer"].byteSize
    : 0;

  const gitStatusSize = normalizedInputs.evidences?.["git_status"]?.present
    ? normalizedInputs.evidences["git_status"].byteSize
    : 0;

  const gitDiffSize = normalizedInputs.evidences?.["git_diff"]?.present
    ? normalizedInputs.evidences["git_diff"].byteSize
    : 0;

  const verificationCommand = normalizedInputs.evidences?.["verification_command"]?.present
    ? await readEvidenceContent(normalizedInputs, "verification_command", fsEvidenceReader(runDir), "check_run")
    : undefined;

  const verificationExitCode = normalizedInputs.evidences?.["verification_exit_code"]?.present
    ? (await readEvidenceContent(normalizedInputs, "verification_exit_code", fsEvidenceReader(runDir), "check_run")).trim()
    : undefined;

  const contextVolume =
    (normalizedInputs.taskText?.length ?? 0) +
    finalAnswerSize +
    gitStatusSize +
    gitDiffSize;
  const toolsInvoked = verificationCommand
    ? [{ command: verificationCommand, exitCode: verificationExitCode }]
    : [];
  logger.info("check-run", "Harness Check Event Trace", {
    model: modelName,
    normProfile: effectiveTaskManifest?.normProfile ?? DEFAULT_NORM_PROFILE_ID,
    contextVolume,
    tools: toolsInvoked,
    gateStatus: {
      mode: enforcementMode,
      wouldBlock: enforcement.wouldBlock,
      didBlock: enforcement.didBlock
    }
  });

  await writeFile(join(runDir, "verdict.json"), `${output}\n`, "utf8");
  await writeFile(join(runDir, "ledger.json"), `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
  await writeFile(join(runDir, "enforcement.json"), `${JSON.stringify(enforcement, null, 2)}\n`, "utf8");
  await writeFile(
    join(runDir, "open-obligations-summary.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
    "utf8"
  );
  await writeFile(
    join(runDir, "report.md"),
    formatReport(verdict, {
      taskManifest: effectiveTaskManifest,
      ledger,
      enforcement,
      openObligationsSummary: summary,
      ...parseRepairPlanForReport(repairPlanText)
    }),
    "utf8"
  );

  await logger.writeTraceFile(join(runDir, "evidence/run-trace.jsonl"));
  logger.info("check-run", `Check-run evaluation completed with status: ${verdict.status}`);
  return { verdict, ledger, enforcement, openObligationsSummary: summary };
}

async function main(): Promise<void> {
  const args = parseCheckRunCliArgs(process.argv.slice(2));
  const artifacts = await writeRunArtifacts(args.runDirInput, {
    allowMutation: args.allowMutation,
    enforcementMode: args.enforcementMode
  });

  console.log(JSON.stringify(artifacts.verdict, null, 2));
  if (artifacts.enforcement.exitCode !== 0) {
    process.exitCode = artifacts.enforcement.exitCode;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
