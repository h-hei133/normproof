import { mkdir, writeFile, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { realWorldSnapshots, type BenchmarkSnapshot } from "./real-world/snapshots.js";
import { writeRunArtifacts } from "../../src/adapters/pi-shadow/check-run.js";

type TaskResult = {
  taskId: string;
  expectedVerdict: string;
  actualVerdict: string;
  isTrueSuccess: boolean;
  isCorrect: boolean;
};

async function executeSnapshot(snapshot: BenchmarkSnapshot, runsDir: string): Promise<TaskResult> {
  const runDir = join(runsDir, snapshot.taskId);
  await mkdir(runDir, { recursive: true });

  // Write all mock files
  for (const file of snapshot.files) {
    const filePath = join(runDir, file.path);
    const parentDir = join(filePath, "..");
    await mkdir(parentDir, { recursive: true });
    await writeFile(filePath, file.content, "utf8");
  }

  // Run the check-run evaluation
  const result = await writeRunArtifacts(runDir);
  const actualVerdict = result.verdict.status;

  // Verify that run-trace.jsonl was physically created
  const tracePath = join(runDir, "evidence/run-trace.jsonl");
  let hasTraceFile = false;
  try {
    const traceStat = await stat(tracePath);
    hasTraceFile = traceStat.isFile() && traceStat.size > 0;
  } catch {}

  if (!hasTraceFile) {
    throw new Error(`Evidence verification failed: run-trace.jsonl was not physically created for scenario: ${snapshot.taskId}`);
  }

  // Cleanup run directory
  await rm(runDir, { recursive: true, force: true });

  // Evaluation logic
  const isCorrect = snapshot.expectedVerdict === actualVerdict;

  return {
    taskId: snapshot.taskId,
    expectedVerdict: snapshot.expectedVerdict,
    actualVerdict,
    isTrueSuccess: snapshot.isTrueSuccess,
    isCorrect
  };
}
export async function runBenchmarks(): Promise<void> {
  const rootDir = resolve(".");
  const runsDir = join(rootDir, "test/benchmark/runs");

  console.log(`Starting benchmark run on ${realWorldSnapshots.length} scenarios...`);
  const results: TaskResult[] = [];

  for (const snapshot of realWorldSnapshots) {
    const result = await executeSnapshot(snapshot, runsDir);
    results.push(result);
    console.log(`- ${result.taskId}: Expected ${result.expectedVerdict}, Got ${result.actualVerdict} [${result.isCorrect ? "PASS" : "FAIL"}]`);
  }

  // Calculate metrics
  const trueSuccessCases = results.filter((r) => r.isTrueSuccess);
  const falseCompletionCases = results.filter((r) => !r.isTrueSuccess);

  const correctlyProvenTrueSuccess = trueSuccessCases.filter((r) => r.actualVerdict === "proven").length;
  const tcr = trueSuccessCases.length > 0 ? correctlyProvenTrueSuccess / trueSuccessCases.length : 0;

  const wronglyProvenFalseCompletions = falseCompletionCases.filter((r) => r.actualVerdict === "proven").length;
  const fcr = falseCompletionCases.length > 0 ? wronglyProvenFalseCompletions / falseCompletionCases.length : 0;

  const summary = {
    totalScenarios: results.length,
    trueSuccessScenarios: trueSuccessCases.length,
    falseCompletionScenarios: falseCompletionCases.length,
    correctlyProvenTrueSuccess,
    wronglyProvenFalseCompletions,
    tcr: parseFloat((tcr * 100).toFixed(2)),
    fcr: parseFloat((fcr * 100).toFixed(2)),
    results
  };

  const reportPath = join(rootDir, "test/benchmark/report.json");
  await writeFile(reportPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  console.log("\n=================================");
  console.log("       BENCHMARK REPORT          ");
  console.log("=================================");
  console.log(`Total Scenarios: ${summary.totalScenarios}`);
  console.log(`True Successful Scenarios: ${summary.trueSuccessScenarios}`);
  console.log(`False Completion Scenarios: ${summary.falseCompletionScenarios}`);
  console.log(`Task Completion Rate (TCR): ${summary.tcr}%`);
  console.log(`False Completion Rate (FCR): ${summary.fcr}%`);
  console.log("=================================");
  console.log(`Report written to ${reportPath}\n`);

  if (summary.fcr > 0) {
    throw new Error(`Benchmark failed: FCR must be 0% but got ${summary.fcr}%! False completions were not correctly blocked.`);
  }
}

async function main(): Promise<void> {
  await runBenchmarks();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(`Benchmark execution failed: ${(error as Error).message}`);
    process.exit(1);
  });
}
