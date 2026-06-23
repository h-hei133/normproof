import { pathToFileURL } from "node:url";
import {
  formatSoftwareBenchmarkReport,
  runSoftwareSidecarBenchmark
} from "./software-sidecar-runner.js";

export async function runBenchmarks(): Promise<void> {
  const summary = await runSoftwareSidecarBenchmark();
  console.log(formatSoftwareBenchmarkReport(summary));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  runBenchmarks().catch((error: unknown) => {
    console.error(`Benchmark execution failed: ${(error as Error).message}`);
    process.exitCode = 1;
  });
}
