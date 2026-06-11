import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compileNormProfile, evaluateCompiledRun } from "../../core/norm-engine.js";
import { DEFAULT_NORM_PROFILE_ID, loadNormProfile } from "../../core/norm-profile.js";
import { buildProofLedger } from "../../core/proof-ledger.js";
import {
  createArtifactContractMetadata,
  validateLedgerArtifact,
  validateRepairPlanText,
  validateVerificationRunsText
} from "../../core/artifact-contracts.js";
import { parseTaskManifest } from "../../core/task-manifest.js";
import { evaluateRun } from "../../core/truth-kernel.js";
import type { Verdict } from "../../core/types.js";
import type { RepairPlan } from "../../core/repair-plan.js";
import { formatReport } from "./report.js";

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
  generatedAt?: string;
};

export type CheckRunArtifacts = {
  verdict: Verdict;
  ledger: ReturnType<typeof buildProofLedger>;
};

export async function writeRunArtifacts(
  runDirInput = "../normproof-runs/pi-smoke-001",
  options: CheckRunOptions = {}
): Promise<CheckRunArtifacts> {
  const runDir = resolve(runDirInput);
  const runId = runDir.split("/").filter(Boolean).at(-1) ?? "unknown-run";
  const evidenceDir = join(runDir, "evidence");
  const manifestText = await readOptionalText(join(runDir, "task.json"));
  const repairPlanText = await readOptionalText(join(runDir, "repair-plan.json"));
  const taskManifest =
    manifestText !== undefined ? parseTaskManifest(manifestText, "task.json") : undefined;
  const taskAllowsMutation = options.allowMutation
    ? true
    : taskManifest?.allowsMutation ?? false;
  const effectiveTaskManifest = taskManifest
    ? {
        ...taskManifest,
        allowsMutation: taskAllowsMutation
      }
    : undefined;

  const inputs = {
    runId,
    taskText: await readText(join(runDir, "task.md")),
    finalAnswer: await readText(join(evidenceDir, "pi-final-answer.md")),

    gitStatus: await readText(join(evidenceDir, "git-status.txt")),
    gitDiff: await readText(join(evidenceDir, "git-diff.patch")),

    gitStatusBeforePorcelain: await readOptionalText(join(evidenceDir, "git-status-before.porcelain")),
    gitStatusAfterPorcelain: await readOptionalText(join(evidenceDir, "git-status-after.porcelain")),
    gitDiffBefore: await readOptionalText(join(evidenceDir, "git-diff-before.patch")),
    gitDiffAfter: await readOptionalText(join(evidenceDir, "git-diff-after.patch")),

    packageScriptsJson: await readOptionalText(join(evidenceDir, "package-scripts.json")),

    changedFilesText: await readOptionalText(join(evidenceDir, "changed-files.txt")),
    verificationCommand: await readOptionalText(join(evidenceDir, "verification-command.txt")),
    verificationOutput: await readOptionalText(join(evidenceDir, "verification-output.txt")),
    verificationExitCode: await readOptionalText(join(evidenceDir, "verification-exit-code.txt")),
    verificationRunsJson: await readOptionalText(join(evidenceDir, "verification-runs.json")),
    taskManifestText: manifestText,
    runMetadataJson: await readOptionalText(join(runDir, "run-metadata.json")),
    taskAllowsMutation
  };

  const compiledRun = effectiveTaskManifest
    ? evaluateCompiledRun(
        inputs,
        compileNormProfile(
          await loadNormProfile(effectiveTaskManifest.normProfile ?? DEFAULT_NORM_PROFILE_ID),
          effectiveTaskManifest
        ),
        effectiveTaskManifest
      )
    : undefined;
  const verdict = compiledRun?.verdict ?? evaluateRun(inputs);
  const ledger = buildProofLedger(verdict, {
    generatedAt: options.generatedAt,
    taskManifest: effectiveTaskManifest,
    inputs,
    compiledObligations: compiledRun?.compiledObligations
  });
  const validationResults = [
    ...(inputs.verificationRunsJson !== undefined
      ? [validateVerificationRunsText(inputs.verificationRunsJson)]
      : []),
    validateLedgerArtifact(ledger)
  ];
  ledger.schemaContracts = createArtifactContractMetadata({
    verificationRunsPresent: inputs.verificationRunsJson !== undefined,
    validationResults
  });
  const output = JSON.stringify(verdict, null, 2);

  await writeFile(join(runDir, "verdict.json"), `${output}\n`, "utf8");
  await writeFile(join(runDir, "ledger.json"), `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
  await writeFile(
    join(runDir, "report.md"),
    formatReport(verdict, {
      taskManifest: effectiveTaskManifest,
      ledger,
      ...parseRepairPlanForReport(repairPlanText)
    }),
    "utf8"
  );

  return { verdict, ledger };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const runDirArg = args.find((arg) => !arg.startsWith("--"));
  const artifacts = await writeRunArtifacts(runDirArg, {
    allowMutation: args.includes("--allow-mutation")
  });

  console.log(JSON.stringify(artifacts.verdict, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
