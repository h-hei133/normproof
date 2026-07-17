import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function source(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("final candidate observation boundaries", () => {
  it("keeps final observation outside proof authority and reuses existing runtime capabilities", async () => {
    const observe = await source("src/runtime/final-candidate-observation/observe.ts");
    expect(observe).toContain("createStoredCheckpoint");
    expect(observe).toContain("runAndStoreVerification");
    expect(observe).toContain("buildAndStoreGateResult");
    expect(observe).toContain("loadCurrentCompletionClaim");
    expect(observe).not.toMatch(/from ["'][^"']*(?:evidence-admission|controlled-proof-reevaluation|proof-ledger|check-run|publication)/);
    expect(observe).not.toMatch(/verdict\.json|ledger\.json|evaluateCompiledRun|writeProof/);
    expect(observe).not.toMatch(/setInterval|setTimeout|\bwhile\s*\(/);
  });

  it("keeps external reads and orchestration out of central Supervisor files", async () => {
    const handler = await source("src/adapters/cli-supervisor/command-handler.ts");
    const durable = await source("src/adapters/cli-supervisor/session-lifecycle/durable-projection.ts");
    const control = await source("src/adapters/cli-supervisor/control-actions.ts");
    expect(handler).not.toMatch(/node:fs|readFile|writeFile|createStoredCheckpoint|runAndStoreVerification/);
    expect(durable).not.toMatch(/node:fs|readFile|writeFile/);
    expect(control).toContain("executeFinalCandidateObservation");
    expect(control).not.toContain("observeFinalCandidate(");
    const entry = await source("src/runtime/final-candidate-observation/index.ts");
    expect(entry).not.toMatch(/loadFinalCandidateObservations|storeFinalCandidateObservation/);
  });

  it("uses one existing manifest parser, norm loader, compiler, and durable snapshot", async () => {
    const resolved = await source("src/runtime/run-norm-context/resolve.ts");
    expect(resolved).toContain("loadNormProfileSource");
    expect(resolved).toContain("confirmNormProfileSource");
    expect(resolved).toContain("compileNormProfile");
    expect(resolved).not.toMatch(/readFile|parseNormProfile|JSON\.parse/);
    const finalizer = await source("src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.ts");
    expect(finalizer.match(/refreshDurableProjection/g)).toHaveLength(2);
    const execution = await source("src/adapters/cli-supervisor/final-candidate-observation/execution.ts");
    expect(execution).not.toMatch(/retry|poll|setInterval|setTimeout/);
  });

  it("keeps low-level run norm context storage private", async () => {
    const entry = await source("src/runtime/run-norm-context/index.ts");
    expect(entry).not.toMatch(/loadStoredRunNormContext|storeRunNormContext|LoadStoredRunNormContextResult/);
    expect(entry).toContain("resolveRunNormContext");
    expect(entry).toContain("confirmRunNormContextSource");
  });
});
