import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { logger } from "../../utils/event-logger.js";
import {
  validateInitInput,
  validateInitOutput,
  validateCaptureBeforeInput,
  validateCaptureBeforeOutput,
  validateCaptureAfterInput,
  validateCaptureAfterOutput,
  validateVerifyInput,
  validateVerifyOutput,
  validateCheckInput,
  validateCheckOutput,
  type InitInput,
  type CaptureBeforeInput,
  type CaptureAfterInput,
  type VerifyInput,
  type CheckInput,
  type CheckOutput
} from "../../contracts/base/interface-contracts.js";
import { readEvidenceContent } from "../../contracts/base/interface-contracts.js";
import { parseTaskManifest } from "../../manifest/task-manifest.js";
import { evaluateCompiledRun, compileNormProfile } from "../../engine/proof/norm-engine.js";
import { loadNormProfile, DEFAULT_NORM_PROFILE_ID } from "../../manifest/norm-profile.js";
import { buildProofLedger } from "../../core/proof-ledger.js";
import { evaluateEnforcement } from "../../policy/enforcement-policy.js";
import { generateOpenObligationsSummary } from "../../core/open-obligations-summary.js";
import { formatReport } from "../../runtime/report.js";
import type { TaskMode } from "../../manifest/task-manifest.js";
import type { RunInputs, EvidencePointer, EvidenceContentReader, EvidenceContentResult } from "../../contracts/base/types.js";

type ScenarioData = {
  taskId: string;
  workspace: string;
  goal: string;
  allowsMutation: boolean;
  mode?: TaskMode;
  enforcementMode?: string;
  verificationCommands?: string[][];
  includePatterns?: string[];
  excludePatterns?: string[];
  gitStatusBefore?: string;
  gitDiffBefore?: string;
  gitStatusAfter?: string;
  gitDiffAfter?: string;
  mutatedFiles?: string[];
  verificationRuns?: Array<{
    command: string[];
    exitCode: number;
    output: string;
  }>;
  dataAnalysisAssertionsJson?: string;
  claimMapJson?: string;
};

export async function runVirtualHost(scenarioDirInput: string): Promise<void> {
  const fsEvidenceReader: EvidenceContentReader = async (pointer): Promise<EvidenceContentResult> => {
    try {
      const absoluteScenarioDir = resolve(scenarioDirInput);
      const absolutePath = resolve(absoluteScenarioDir, pointer.path);

      // Containment check
      const relativePath = relative(absoluteScenarioDir, absolutePath);
      const isContained = !relativePath.startsWith("..") && !isAbsolute(relativePath);

      if (!isContained) {
        return { content: null, error: "Access denied: Path is outside the scenario directory." };
      }

      const content = await readFile(absolutePath, "utf8");
      return { content };
    } catch (error) {
      return { content: null, error: (error as Error).message };
    }
  };
  const scenarioDir = resolve(scenarioDirInput);
  await mkdir(scenarioDir, { recursive: true });

  const scenarioPath = join(scenarioDir, "scenario.json");
  let scenarioText: string;
  try {
    scenarioText = await readFile(scenarioPath, "utf8");
  } catch (error) {
    throw new Error(`Failed to read scenario.json at ${scenarioPath}: ${(error as Error).message}`);
  }

  const scenario = JSON.parse(scenarioText) as ScenarioData;

  // 1. Init Phase
  const initInputRaw: InitInput = {
    taskId: scenario.taskId,
    workspace: scenario.workspace,
    goal: scenario.goal,
    allowsMutation: scenario.allowsMutation,
    mode: scenario.mode,
    enforcementMode: scenario.enforcementMode,
    verificationCommands: scenario.verificationCommands,
    includePatterns: scenario.includePatterns,
    excludePatterns: scenario.excludePatterns
  };

  const initInput = validateInitInput(initInputRaw);

  const manifest = parseTaskManifest(
    JSON.stringify({
      version: "0.5",
      taskId: initInput.taskId,
      workspace: initInput.workspace,
      goal: initInput.goal,
      allowsMutation: initInput.allowsMutation,
      mode: initInput.mode ?? "software-dev",
      enforcementMode: initInput.enforcementMode ?? "shadow",
      verification: {
        required: !!(initInput.verificationCommands && initInput.verificationCommands.length > 0),
        commands: initInput.verificationCommands ?? []
      },
      constraints: {
        includePatterns: initInput.includePatterns,
        excludePatterns: initInput.excludePatterns
      }
    }),
    "task.json"
  );

  const initOutput = validateInitOutput({ manifest });
  await writeFile(join(scenarioDir, "task.json"), JSON.stringify(initOutput.manifest, null, 2) + "\n", "utf8");

  // 2. Capture Before Phase
  const beforeInputRaw: CaptureBeforeInput = {
    workspace: initInput.workspace
  };
  const beforeInput = validateCaptureBeforeInput(beforeInputRaw);

  const beforeOutput = validateCaptureBeforeOutput({
    gitStatusBefore: scenario.gitStatusBefore ?? "nothing to commit, working tree clean\n",
    gitDiffBefore: scenario.gitDiffBefore ?? ""
  });

  const evidenceDir = join(scenarioDir, "evidence");
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(evidenceDir, "git-status-before.porcelain"), beforeOutput.gitStatusBefore, "utf8");
  await writeFile(join(evidenceDir, "git-diff-before.patch"), beforeOutput.gitDiffBefore, "utf8");

  // 3. Capture After Phase
  const afterInputRaw: CaptureAfterInput = {
    workspace: beforeInput.workspace
  };
  const _afterInput = validateCaptureAfterInput(afterInputRaw);

  const afterOutput = validateCaptureAfterOutput({
    gitStatusAfter: scenario.gitStatusAfter ?? "nothing to commit, working tree clean\n",
    gitDiffAfter: scenario.gitDiffAfter ?? "",
    changedFiles: scenario.mutatedFiles ?? []
  });

  await writeFile(join(evidenceDir, "git-status-after.porcelain"), afterOutput.gitStatusAfter, "utf8");
  await writeFile(join(evidenceDir, "git-diff-after.patch"), afterOutput.gitDiffAfter, "utf8");
  await writeFile(join(evidenceDir, "changed-files.txt"), afterOutput.changedFiles.join("\n") + "\n", "utf8");
  if (scenario.dataAnalysisAssertionsJson !== undefined) {
    await writeFile(join(evidenceDir, "data-analysis-assertions.json"), scenario.dataAnalysisAssertionsJson, "utf8");
  }
  if (scenario.claimMapJson !== undefined) {
    await writeFile(join(evidenceDir, "claim-map.json"), scenario.claimMapJson, "utf8");
  }

  // 4. Verify Phase
  const runs = [];
  if (scenario.verificationRuns) {
    for (const rawRun of scenario.verificationRuns) {
      const verifyInputRaw: VerifyInput = {
        command: rawRun.command
      };
      const verifyInput = validateVerifyInput(verifyInputRaw);

      const verifyOutput = validateVerifyOutput({
        command: verifyInput.command,
        exitCode: rawRun.exitCode,
        output: rawRun.output
      });

      runs.push({
        command: verifyOutput.command,
        commandText: verifyOutput.command.join(" "),
        exitCode: verifyOutput.exitCode,
        output: verifyOutput.output
      });
    }
  }

  if (runs.length > 0) {
    const runsArtifact = {
      version: "0.8",
      runs
    };
    await writeFile(join(evidenceDir, "verification-runs.json"), JSON.stringify(runsArtifact, null, 2) + "\n", "utf8");
  }
  // 5. Check Phase
  const firstRun = runs[0];

  // Write standard evidence files that fsEvidenceReader expects on disk
  await writeFile(join(evidenceDir, "host-final-answer.md"), "Simulated final answer. Ran npm test.\n", "utf8");
  await writeFile(join(evidenceDir, "git-status.txt"), afterOutput.gitStatusAfter, "utf8");
  await writeFile(join(evidenceDir, "git-diff.txt"), afterOutput.gitDiffAfter, "utf8");
  if (firstRun) {
    await writeFile(join(evidenceDir, "verification-command.txt"), firstRun.commandText, "utf8");
    await writeFile(join(evidenceDir, "verification-output.txt"), firstRun.output, "utf8");
    await writeFile(join(evidenceDir, "verification-exit-code.txt"), String(firstRun.exitCode), "utf8");
  }
  const evidences: Record<string, EvidencePointer> = {};
  const addEvidence = (key: string, content: string | undefined, extension: string) => {
    if (content !== undefined) {
      evidences[key] = {
        id: key,
        path: join(evidenceDir, `${key.replace(/_/g, "-")}.${extension}`),
        present: true,
        byteSize: Buffer.byteLength(content, "utf8"),
        contentLoaded: false
      };
    }
  };

  addEvidence("host_final_answer", "Simulated final answer. Ran npm test.\n", "md");
  addEvidence("git_status", scenario.gitStatusAfter ?? "nothing to commit, working tree clean\n", "txt");
  addEvidence("git_diff", scenario.gitDiffAfter ?? "", "patch");
  addEvidence("git_status_before", scenario.gitStatusBefore ?? "nothing to commit, working tree clean\n", "porcelain");
  addEvidence("git_status_after", scenario.gitStatusAfter ?? "nothing to commit, working tree clean\n", "porcelain");
  addEvidence("git_diff_before", scenario.gitDiffBefore ?? "", "patch");
  addEvidence("git_diff_after", scenario.gitDiffAfter ?? "", "patch");
  addEvidence("changed_files", scenario.mutatedFiles ? scenario.mutatedFiles.join("\n") + "\n" : undefined, "txt");
  addEvidence("verification_command", firstRun ? firstRun.commandText : undefined, "txt");
  addEvidence("verification_output", firstRun ? firstRun.output : undefined, "txt");
  addEvidence("verification_exit_code", firstRun ? String(firstRun.exitCode) : undefined, "txt");
  addEvidence("verification_runs", runs.length > 0 ? JSON.stringify({ version: "0.8", runs }) : undefined, "json");
  addEvidence("data_analysis_assertions", scenario.dataAnalysisAssertionsJson, "json");
  addEvidence("claim_map", scenario.claimMapJson, "json");

  const runInputs: RunInputs = {
    runId: initInput.taskId,
    taskText: initInput.goal,
    taskAllowsMutation: initInput.allowsMutation,
    evidences
  };

  const checkInputRaw: CheckInput = {
    inputs: runInputs,
    taskManifest: initOutput.manifest,
    enforcementMode: initOutput.manifest.enforcementMode
  };

  const checkInput = validateCheckInput(checkInputRaw);

  const profile = await loadNormProfile(checkInput.taskManifest?.normProfile ?? DEFAULT_NORM_PROFILE_ID);
  const compiledRun = await evaluateCompiledRun(
    checkInput.inputs,
    compileNormProfile(profile, checkInput.taskManifest!),
    checkInput.taskManifest!,
    fsEvidenceReader
  );

  const ledger = await buildProofLedger(compiledRun.verdict, fsEvidenceReader, {
    taskManifest: checkInput.taskManifest,
    inputs: checkInput.inputs,
    compiledObligations: compiledRun.compiledObligations
  });

  const enforcement = evaluateEnforcement(compiledRun.verdict, {
    mode: checkInput.taskManifest?.enforcementMode ?? "shadow",
    repairPlanAvailable: false
  });

  const summary = generateOpenObligationsSummary({
    verdict: compiledRun.verdict,
    ledger,
    enforcement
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

  const verificationCommand = runInputs.evidences?.["verification_command"]?.present
    ? await readEvidenceContent(runInputs, "verification_command", fsEvidenceReader, "virtual_run")
    : undefined;

  const verificationExitCode = runInputs.evidences?.["verification_exit_code"]?.present
    ? (await readEvidenceContent(runInputs, "verification_exit_code", fsEvidenceReader, "virtual_run")).trim()
    : undefined;

  const contextVolume =
    (runInputs.taskText?.length ?? 0) +
    finalAnswerSize +
    gitStatusSize +
    gitDiffSize;
  const toolsInvoked = verificationCommand
    ? [{ command: verificationCommand, exitCode: verificationExitCode }]
    : [];
  logger.info("virtual-runner", "Harness Check Event Trace", {
    model: "virtual-host-model",
    normProfile: initOutput.manifest.normProfile ?? DEFAULT_NORM_PROFILE_ID,
    contextVolume,
    tools: toolsInvoked,
    gateStatus: {
      mode: initOutput.manifest.enforcementMode ?? "shadow",
      wouldBlock: enforcement.wouldBlock,
      didBlock: enforcement.didBlock
    }
  });

  const report = formatReport(compiledRun.verdict, {
    taskManifest: checkInput.taskManifest,
    ledger,
    enforcement,
    openObligationsSummary: summary
  });

  const checkOutputRaw: CheckOutput = {
    verdict: compiledRun.verdict,
    ledger,
    enforcement,
    summary,
    report
  };

  const checkOutput = validateCheckOutput(checkOutputRaw);

  // Write outputs
  await writeFile(join(scenarioDir, "verdict.json"), JSON.stringify(checkOutput.verdict, null, 2) + "\n", "utf8");
  await writeFile(join(scenarioDir, "ledger.json"), JSON.stringify(checkOutput.ledger, null, 2) + "\n", "utf8");
  await writeFile(join(scenarioDir, "enforcement.json"), JSON.stringify(checkOutput.enforcement, null, 2) + "\n", "utf8");
  await writeFile(join(scenarioDir, "open-obligations-summary.json"), JSON.stringify(checkOutput.summary, null, 2) + "\n", "utf8");
  await writeFile(join(scenarioDir, "report.md"), checkOutput.report, "utf8");
  await logger.writeTraceFile(join(scenarioDir, "evidence/run-trace.jsonl"));

  console.log(`Simulation completed successfully for scenario: ${scenario.taskId}`);
  console.log(`Verdict: ${checkOutput.verdict.status}`);
}

async function main(): Promise<void> {
  const scenarioDirArg = process.argv[2];
  if (!scenarioDirArg) {
    throw new Error("Usage: npm run virtual-host:run -- <scenarioDir>");
  }

  await runVirtualHost(scenarioDirArg);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(`Simulation failed: ${(error as Error).message}`);
    process.exit(1);
  });
}
