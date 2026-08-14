import { describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { SIDECAR_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-contracts.js";
import { SIDECAR_RESULT_ARTIFACT_PATHS } from "../src/contracts/sidecar/sidecar-result-contracts.js";

const EXPECTED_SRC_DIRS = ["adapters", "contracts", "core", "engine", "legacy", "manifest", "policy", "runtime", "utils"];
const EXPECTED_TEST_DIRS = ["adapters", "benchmark", "contracts", "core", "docs", "dogfood", "engine", "experiment", "fixtures", "guard", "legacy", "manifest", "norm-vacuity", "package", "policy", "runtime", "utils"];
const FLAT_DIRECTORY_EXCEPTIONS = {
  "src/adapters/cli-supervisor": 10,
  "src/core": 9,
  "src/runtime/agent-delivery": 9,
  "src/runtime/agent-reconciliation": 9,
  "src/runtime/repair-control": 15,
  "src/runtime/proof-publication-store": 10
} as const;
const REQUIRED_TEST_BENCHMARK_DIRS = ["assertions", "cases", "cross-domain", "runners"];
const OPTIONAL_BENCHMARK_OUTPUT_DIRS = new Set(["generated", "real-world", "runs"]);

async function directoryNames(dir: string): Promise<string[]> {
  return (await readdir(dir, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

async function sourceDirectories(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
    const child = join(dir, entry.name);
    return [child, ...(await sourceDirectories(child))];
  }))).flat();
}

describe("current source layout", () => {
  it("keeps top-level source and test directories stable", async () => {
    expect(await directoryNames("src")).toEqual(EXPECTED_SRC_DIRS);
    expect(await directoryNames("test")).toEqual(EXPECTED_TEST_DIRS);
  });

  it("keeps grouped contract and engine directories stable", async () => {
    expect(await directoryNames("src/contracts")).toEqual(["advisory", "artifacts", "base", "evaluation", "hooks", "norm-sources", "proof", "proof-publication-candidate", "proof-publication-store", "sidecar", "v2"]);
    expect(await directoryNames("src/engine")).toEqual(["advisory", "artifacts", "audit", "evaluation", "gates", "proof", "task"]);
    // `closures` holds rules compiled into the engine, one per domain rule. `expression` holds the
    // evaluator for declaratively stated rules, which is the alternative to adding a closure rather
    // than another closure.
    expect(await directoryNames("src/engine/proof")).toEqual(["closures", "expression"]);
    expect(await directoryNames("test/engine/proof")).toEqual(["expression"]);
    expect(await directoryNames("test/engine")).toEqual(["advisory", "artifacts", "audit", "evaluation", "gates", "proof", "task"]);
    expect((await readdir("src/contracts", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["index.ts"]);
    expect((await readdir("src/engine", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["index.ts"]);
    expect((await readdir("src/engine/proof", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["compiled-obligations.ts", "norm-engine.ts", "registry.ts"]);
    expect((await readdir("src/adapters/pi-shadow", { withFileTypes: true })).filter((entry) => entry.isFile() && entry.name.endsWith(".ts")).map((entry) => entry.name)).toEqual([]);
    expect((await readdir("test/engine", { withFileTypes: true })).filter((entry) => entry.isFile() && entry.name.endsWith(".ts")).map((entry) => entry.name)).toEqual([]);
  });

  it("keeps benchmark directories and generated outputs distinct", async () => {
    const directories = await directoryNames("test/benchmark");
    for (const directory of REQUIRED_TEST_BENCHMARK_DIRS) expect(directories).toContain(directory);
    expect(directories.filter((directory) => !REQUIRED_TEST_BENCHMARK_DIRS.includes(directory) && !OPTIONAL_BENCHMARK_OUTPUT_DIRS.has(directory))).toEqual([]);
    expect((await readdir("test/benchmark", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["report.md", "summary.json"]);
    expect((await readdir("test/benchmark/cross-domain", { withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => entry.name).sort()).toEqual(["benchmark-metrics.json", "report.md", "summary.json"]);
  });

  it("keeps GOAL validation commands backed by package scripts", async () => {
    const [goal, packageText] = await Promise.all([
      readFile("GOAL.md", "utf8"),
      readFile("package.json", "utf8")
    ]);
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

    expect(goal).toMatch(/## (?:Validation|Required checks|Required validation)/);
    for (const command of validationScripts) {
      expect(packageJson.scripts[command], command).toBeDefined();
    }
  });

  it("keeps flat source directories within explicit limits", async () => {
    for (const dir of ["src", ...(await sourceDirectories("src"))]) {
      const files = (await readdir(dir, { withFileTypes: true })).filter((entry) => entry.isFile() && entry.name.endsWith(".ts"));
      const normalized = relative(".", dir).replaceAll("\\", "/");
      const limit = FLAT_DIRECTORY_EXCEPTIONS[normalized as keyof typeof FLAT_DIRECTORY_EXCEPTIONS] ?? 8;
      expect(files.length, `${normalized} has ${files.length} top-level TypeScript files, allowed ${limit}`).toBeLessThanOrEqual(limit);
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
