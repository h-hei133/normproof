import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { SIDECAR_ARTIFACT_PATHS, SIDECAR_CONTRACT_VERSION } from "../../src/contracts/sidecar/sidecar-contracts.js";
import { SIDECAR_RESULT_ARTIFACT_PATHS } from "../../src/contracts/sidecar/sidecar-result-contracts.js";

async function readLines(path: string): Promise<string> {
  return readFile(path, "utf8");
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readLines(path));
}

const STALE_VERSIONS = ["0.21.0", "0.21.1", "0.21.2", "0.20.0", "0.19.0"];
const SOFTWARE_SUMMARY = "test/benchmark/summary.json";
const CROSS_DOMAIN_SUMMARY = "test/benchmark/cross-domain/summary.json";
const SOFTWARE_REPORT = "test/benchmark/report.md";
const CROSS_DOMAIN_REPORT = "test/benchmark/cross-domain/report.md";

function checkSidecarVersion(version: unknown, label: string) {
  if (version === undefined || version === null) {
    throw new Error(`${label}: sidecarContract.version is missing`);
  }
  expect(version).toBe(SIDECAR_CONTRACT_VERSION);
}

function checkStaleVersionText(text: string, label: string) {
  for (const v of STALE_VERSIONS) {
    if (text.includes(v)) {
      throw new Error(`${label}: contains stale sidecar version "${v}"`);
    }
  }
}

describe("v0.37.1 - Public surface contract guard", () => {
  // --- Artifact path constants ---

  it("SIDECAR_ARTIFACT_PATHS matches canonical set", () => {
    expect(SIDECAR_ARTIFACT_PATHS).toEqual({
      verdict: "verdict.json",
      ledger: "ledger.json",
      enforcement: "enforcement.json",
      openObligationsSummary: "open-obligations-summary.json",
      report: "report.md",
      runTrace: "evidence/run-trace.jsonl",
      contextBundle: "context-bundle.json",
      normReviewResult: "norm-review-result.json",
      feedbackToNormProposal: "feedback-to-norm-proposal.json",
    });
  });

  it("SIDECAR_RESULT_ARTIFACT_PATHS includes sidecar-result.json", () => {
    expect(SIDECAR_RESULT_ARTIFACT_PATHS.sidecarResult).toBe("sidecar-result.json");
    // Must contain all SIDECAR_ARTIFACT_PATHS entries plus sidecarResult
    for (const [k, v] of Object.entries(SIDECAR_ARTIFACT_PATHS)) {
      expect((SIDECAR_RESULT_ARTIFACT_PATHS as Record<string, string>)[k]).toBe(v);
    }
  });

  it("sidecar contract version is stable", () => {
    expect(SIDECAR_CONTRACT_VERSION).toBe("0.22.0");
  });

  // --- README checks ---

  it("README sidecar contract version matches source constant", async () => {
    const text = await readLines("README.md");
    expect(text).toContain(`version is \`${SIDECAR_CONTRACT_VERSION}\``);
  });

  it("README lists all artifact paths from constants", async () => {
    const text = await readLines("README.md");
    for (const path of Object.values(SIDECAR_RESULT_ARTIFACT_PATHS)) {
      expect(text).toContain(path);
    }
  });

  it("README mentions correct source file paths", async () => {
    const text = await readLines("README.md");
    expect(text).toContain("src/contracts/sidecar/sidecar-contracts.ts");
    expect(text).toContain("src/contracts/artifacts/context-bundle-contracts.ts");
    expect(text).toContain("src/runtime/context-bundle.ts");
  });

  // --- Package scripts ---

  it("package.json scripts exist", async () => {
    const text = await readLines("package.json");
    expect(text).toContain("\"sidecar:run\"");
    expect(text).toContain("\"benchmark:run\"");
    expect(text).toContain("\"benchmark:cross-domain\"");
  });

  // --- Benchmark baseline recursive scan ---

  it("benchmark summaries: every cases[].sidecarContract.version equals SIDECAR_CONTRACT_VERSION", async () => {
    for (const [path, label] of [[SOFTWARE_SUMMARY, "software"], [CROSS_DOMAIN_SUMMARY, "cross-domain"]] as const) {
      const sw = await readJson(path) as Record<string, unknown>;
      if (!Array.isArray(sw.cases)) continue;
      for (let i = 0; i < sw.cases.length; i++) {
        const c = sw.cases[i] as Record<string, unknown>;
        const sc = c.sidecarContract as Record<string, unknown> | undefined;
        // Only check if sidecarContract is present (software benchmark has it, cross-domain may not)
        if (sc) {
          checkSidecarVersion(sc.version, `${label} summary cases[${i}]`);
        }
      }
    }
  });

  // --- Stale version text scan ---

  it("software benchmark report contains no stale sidecar version text", async () => {
    const text = await readLines(SOFTWARE_REPORT);
    checkStaleVersionText(text, SOFTWARE_REPORT);
  });

  it("cross-domain benchmark report contains no stale sidecar version text", async () => {
    const text = await readLines(CROSS_DOMAIN_REPORT);
    checkStaleVersionText(text, CROSS_DOMAIN_REPORT);
  });

  it("software benchmark summary contains no stale sidecar version text", async () => {
    const text = await readLines(SOFTWARE_SUMMARY);
    checkStaleVersionText(text, SOFTWARE_SUMMARY);
  });

  it("cross-domain benchmark summary contains no stale sidecar version text", async () => {
    const text = await readLines(CROSS_DOMAIN_SUMMARY);
    checkStaleVersionText(text, CROSS_DOMAIN_SUMMARY);
  });
});
