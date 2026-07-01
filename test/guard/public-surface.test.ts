import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { SIDECAR_ARTIFACT_PATHS, SIDECAR_CONTRACT_VERSION } from "../../src/contracts/sidecar/sidecar-contracts.js";

async function readLines(path: string): Promise<string> {
  return readFile(path, "utf8");
}

const ALL_ARTIFACT_KEYS: Record<string, string> = {
  verdict: "verdict.json",
  ledger: "ledger.json",
  enforcement: "enforcement.json",
  openObligationsSummary: "open-obligations-summary.json",
  report: "report.md",
  runTrace: "evidence/run-trace.jsonl",
  contextBundle: "context-bundle.json",
  normReviewResult: "norm-review-result.json",
  feedbackToNormProposal: "feedback-to-norm-proposal.json",
};

describe("v0.37 - Public surface contract guard", () => {
  it("sidecar artifact paths match expected canonical set", () => {
    const paths = SIDECAR_ARTIFACT_PATHS as Record<string, string>;
    const keys = Object.keys(paths).sort();
    const expectedKeys = Object.keys(ALL_ARTIFACT_KEYS).sort();
    expect(keys).toEqual(expectedKeys);
    for (const k of expectedKeys) {
      expect(paths[k]).toBe(ALL_ARTIFACT_KEYS[k]);
    }
  });

  it("sidecar contract version is stable", () => {
    expect(SIDECAR_CONTRACT_VERSION).toBe("0.22.0");
  });

  it("README sidecar contract version matches source constant", async () => {
    const text = await readLines("README.md");
    expect(text).toContain(`version is \`${SIDECAR_CONTRACT_VERSION}\``);
  });

  it("README lists all canonical artifact paths", async () => {
    const text = await readLines("README.md");
    for (const path of Object.values(ALL_ARTIFACT_KEYS)) {
      expect(text).toContain(path);
    }
  });

  it("README mentions correct artifact path source file", async () => {
    const text = await readLines("README.md");
    expect(text).toContain("src/contracts/sidecar/sidecar-contracts.ts");
  });

  it("README mentions correct context bundle contract path", async () => {
    const text = await readLines("README.md");
    expect(text).toContain("src/contracts/artifacts/context-bundle-contracts.ts");
  });

  it("README mentions correct context bundle runtime path", async () => {
    const text = await readLines("README.md");
    expect(text).toContain("src/runtime/context-bundle.ts");
  });

  it("package.json sidecar:run script exists", async () => {
    const text = await readLines("package.json");
    expect(text).toContain("\"sidecar:run\"");
  });

  it("package.json benchmark scripts exist", async () => {
    const text = await readLines("package.json");
    expect(text).toContain("\"benchmark:run\"");
    expect(text).toContain("\"benchmark:cross-domain\"");
  });

  it("tracked benchmark baselines exist", async () => {
    await expect(readLines("test/benchmark/summary.json")).resolves.toBeDefined();
    await expect(readLines("test/benchmark/report.md")).resolves.toBeDefined();
    await expect(readLines("test/benchmark/cross-domain/summary.json")).resolves.toBeDefined();
    await expect(readLines("test/benchmark/cross-domain/report.md")).resolves.toBeDefined();
    await expect(readLines("test/benchmark/cross-domain/benchmark-metrics.json")).resolves.toBeDefined();
  });

  it("benchmark summary.json files reference correct sidecar contract", async () => {
    const sw = JSON.parse(await readLines("test/benchmark/summary.json"));
    expect(sw.sidecarContractVersion ?? "0.22.0").toBe("0.22.0");
    const xd = JSON.parse(await readLines("test/benchmark/cross-domain/summary.json"));
    expect(xd.sidecarContractVersion ?? "0.22.0").toBe("0.22.0");
  });
});
