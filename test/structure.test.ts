import { describe, expect, it } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { SIDECAR_ARTIFACT_PATHS } from "../src/contracts/sidecar-contracts.js";
import { SIDECAR_RESULT_ARTIFACT_PATHS } from "../src/contracts/sidecar-result-contracts.js";

const EXPECTED_SRC_DIRS = [
  "adapters",
  "contracts",
  "core",
  "engine",
  "legacy",
  "manifest",
  "policy",
  "runtime",
  "utils"
];

const EXPECTED_TEST_DIRS = [
  "adapters",
  "benchmark",
  "contracts",
  "core",
  "engine",
  "fixtures",
  "legacy",
  "manifest",
  "policy",
  "runtime",
  "utils"
];

const PREFERRED_FLAT_FILE_LIMIT = 8;

const FLAT_DIRECTORY_EXCEPTIONS = {
  "src/adapters/pi-shadow": 10,
  "src/contracts": 21,
  "src/engine": 10,
  "src/engine/closures": 9
} as const;

const CLEAN_TS_FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.ts$/;

async function directoryNames(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function sourceDirectories(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const children = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const child = join(dir, entry.name);
        return [child, ...(await sourceDirectories(child))];
      })
  );
  return children.flat();
}

async function trackedTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return trackedTsFiles(path);
      return path.endsWith(".ts") ? [path] : [];
    })
  );
  return files.flat();
}

describe("structure baseline", () => {
  it("documents the v0.36 structure baseline and cleanup boundaries", async () => {
    const structure = await readFile("STRUCTURE.md", "utf8");

    for (const requiredText of [
      "Directory Purpose",
      "Dependency Direction",
      "Public Artifact Names",
      "Current Structure Inventory",
      "v0.36 Cleanup Boundaries",
      "src/contracts",
      "src/engine",
      "test/engine",
      "test/runtime",
      "test/benchmark",
      "v0.36.1",
      "v0.36.2",
      "v0.36.3",
      "v0.36.4",
      "verdict.json",
      "ledger.json",
      "report.md",
      "evidence/run-trace.jsonl",
      "sidecar-result.json"
    ]) {
      expect(structure).toContain(requiredText);
    }
  });

  it("keeps top-level source and test directories within the cleanup baseline", async () => {
    expect(await directoryNames("src")).toEqual(EXPECTED_SRC_DIRS);
    expect(await directoryNames("test")).toEqual(EXPECTED_TEST_DIRS);
  });

  it("keeps public artifact path constants unchanged", () => {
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

  it("does not add oversized flat source directories outside the v0.36 exception list", async () => {
    const dirs = ["src", ...(await sourceDirectories("src"))];

    for (const dir of dirs) {
      const files = (await readdir(dir, { withFileTypes: true })).filter(
        (entry) => entry.isFile() && entry.name.endsWith(".ts")
      );
      const normalized = relative(".", dir).replaceAll("\\", "/");
      const allowedCount =
        FLAT_DIRECTORY_EXCEPTIONS[normalized as keyof typeof FLAT_DIRECTORY_EXCEPTIONS] ??
        PREFERRED_FLAT_FILE_LIMIT;

      expect(
        files.length,
        `${normalized} has ${files.length} top-level TypeScript files, allowed ${allowedCount}`
      ).toBeLessThanOrEqual(allowedCount);
    }
  });

  it("keeps source and test TypeScript filenames short and domain-neutral", async () => {
    const files = [...(await trackedTsFiles("src")), ...(await trackedTsFiles("test"))];

    for (const file of files) {
      const name = file.split(/[\\/]/).at(-1) ?? file;
      expect(CLEAN_TS_FILE_NAME.test(name), `${file} should use lowercase kebab-case naming`).toBe(true);
    }
  });
});
