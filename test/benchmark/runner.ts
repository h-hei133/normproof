import { pathToFileURL } from "node:url";
import {
  formatSoftwareBenchmarkReport,
  runSoftwareSidecarBenchmark
} from "./software-sidecar-runner.js";
import {
  formatReport as formatCrossDomainReport,
  runCrossDomainBenchmark
} from "./cross-domain-runner.js";

export async function runBenchmarks(): Promise<void> {
  const softwareSummary = await runSoftwareSidecarBenchmark();
  console.log(formatSoftwareBenchmarkReport(softwareSummary));

  console.log("\n========================================\n");

  const crossDomainSummary = await runCrossDomainBenchmark();
  console.log(formatCrossDomainReport(crossDomainSummary));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  runBenchmarks().catch((error: unknown) => {
    console.error(`Benchmark execution failed: ${(error as Error).message}`);
    process.exitCode = 1;
  });
}
