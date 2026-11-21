import { describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { SIDECAR_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-contracts.js";
import { SIDECAR_RESULT_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-result-contracts.js";

const EXPECTED_SRC_DIRS = ["adapters", "contracts", "core", "engine", "manifest", "policy", "runtime", "utils"];
const EXPECTED_TEST_DIRS = ["adapters", "benchmark", "contracts", "core", "docs", "dogfood", "engine", "experiment", "fixtures", "guard", "manifest", "norm-vacuity", "package", "policy", "runtime", "utils"];
const REQUIRED_TEST_BENCHMARK_DIRS = ["assertions", "cases", "cross-domain", "runners"];
const OPTIONAL_BENCHMARK_OUTPUT_DIRS = new Set(["generated", "real-world", "runs"]);

async function directoryNames(dir: string): Promise<string[]> {
  return (await readdir(dir, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

describe("current source layout", () => {
  it("keeps top-level source and test directories stable", async () => {
    expect(await directoryNames("src")).toEqual(EXPECTED_SRC_DIRS);
    expect(await directoryNames("test")).toEqual(EXPECTED_TEST_DIRS);
  });

  it("keeps grouped contract and engine layer directories stable", async () => {
    expect(await directoryNames("src/contracts")).toEqual(["advisory", "artifacts", "base", "evaluation", "hooks", "proof", "sidecar"]);
    expect(await directoryNames("src/engine")).toEqual(["advisory", "artifacts", "evaluation", "gates", "proof", "task"]);
    expect(await directoryNames("src/engine/proof")).toEqual(["closures", "expression"]);
    expect(await directoryNames("test/engine/proof")).toEqual(["expression"]);
    expect(await directoryNames("test/engine")).toEqual(["advisory", "artifacts", "evaluation", "gates", "proof"]);
    expect((await readdir("src/contracts", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual([]);
    expect((await readdir("src/adapters/pi-shadow", { withFileTypes: true })).filter((entry) => entry.isFile() && entry.name.endsWith(".ts")).map((entry) => entry.name)).toEqual([]);
  });

  it("keeps benchmark directories and generated outputs distinct", async () => {
    const directories = await directoryNames("test/benchmark");
    for (const directory of REQUIRED_TEST_BENCHMARK_DIRS) expect(directories).toContain(directory);
    expect(directories.filter((directory) => !REQUIRED_TEST_BENCHMARK_DIRS.includes(directory) && !OPTIONAL_BENCHMARK_OUTPUT_DIRS.has(directory))).toEqual([]);
    expect((await readdir("test/benchmark", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["report.md", "summary.json"]);
    expect((await readdir("test/benchmark/cross-domain", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["benchmark-metrics.json", "report.md", "summary.json"]);
  });

  it("keeps core validation commands backed by package scripts", async () => {
    const packageText = await readFile("package.json", "utf8");
    const packageJson = JSON.parse(packageText) as { scripts: Record<string, string> };
    const validationScripts = [
      "typecheck",
      "test",
      "benchmark:run",
      "benchmark:cross-domain",
      "build",
      "verify:package-archive",
      "verify:package-imports",
      "test:package",
      "test:dogfood"
    ];

    for (const command of validationScripts) {
      expect(packageJson.scripts[command], command).toBeDefined();
    }
  });

  it("keeps public artifact paths stable", () => {
    expect(SIDECAR_ARTIFACT_PATHS).toEqual({
      verdict: "verdict.json",
      ledger: "ledger.json",
      enforcement: "enforcement.json",
      openObligationsSummary: "open-obligations-summary.json",
      report: "report.md",
      runTrace: "evidence/run-trace.jsonl",
      contextBundle: "context-bundle.json",
      normReviewResult: "norm-review-result.json",
      feedbackToNormProposal: "feedback-to-norm-proposal.json"
    });
    expect(SIDECAR_RESULT_ARTIFACT_PATHS).toEqual({
      ...SIDECAR_ARTIFACT_PATHS,
      sidecarResult: "sidecar-result.json"
    });
  });
});
