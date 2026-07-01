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
import { parseTaskManifest } from "../../manifest/task-manifest.js";
import { runCheckFlow } from "../../runtime/check-run.js";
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

  const manifestText = JSON.stringify({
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
  });
  const manifest = parseTaskManifest(manifestText, "task.json");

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

  const runtimeOutput = await runCheckFlow({
    runId: checkInput.inputs.runId,
    taskText: checkInput.inputs.taskText,
    taskAllowsMutation: checkInput.inputs.taskAllowsMutation ?? initInput.allowsMutation,
    evidences: checkInput.inputs.evidences ?? {},
    manifestText,
    enforcementModeOption: checkInput.taskManifest?.enforcementMode,
    reader: fsEvidenceReader,
    artifactWriter: async (relativePath, content) => {
      await writeFile(join(scenarioDir, relativePath), content, "utf8");
    },
    logger
  });
  const report = await readFile(join(scenarioDir, "report.md"), "utf8");

  const checkOutputRaw: CheckOutput = {
    verdict: runtimeOutput.verdict,
    ledger: runtimeOutput.ledger,
    enforcement: runtimeOutput.enforcement,
    summary: runtimeOutput.openObligationsSummary,
    report
  };

  const checkOutput = validateCheckOutput(checkOutputRaw);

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
