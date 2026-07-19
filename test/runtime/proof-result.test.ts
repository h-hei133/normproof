import { describe, expect, it, vi } from "vitest";
import type { EvidenceContentReader, RunInputs } from "../../src/contracts/base/types.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../src/core/run-inputs/index.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import {
  auditIntegratedProofResult,
  evaluateIntegratedProofResult
} from "../../src/runtime/proof-result/index.js";

const generatedAt = "2026-07-19T00:00:00.000Z";
const reader: EvidenceContentReader = async () => ({ content: null, error: "missing" });
const task = {
  version: "0.5",
  taskId: "run-proof-result",
  mode: "software-dev",
  goal: "Audit one integrated proof result.",
  workspace: ".",
  allowsMutation: true,
  verification: { required: false, commands: [] }
} as TaskManifest;
const runInputs = buildImmutableRunInputs({
  runId: task.taskId,
  taskText: task.goal,
  taskAllowsMutation: task.allowsMutation,
  evidences: {}
});
const compiledInput: CompiledObligationDocument = {
  profile: { id: "software-completion", version: "current" },
  obligations: [{
    id: "artifact_present",
    templateId: "artifact-present",
    title: "Artifact is present",
    source: "norm-profile",
    type: "presence",
    severity: "blocking",
    status: "missing",
    reason: "artifact is missing",
    requiredWhen: "always",
    requiredEvidence: ["artifact"],
    evidenceRefs: [],
    requiredAuthority: "A0",
    proofGap: { kind: "missing_evidence", reason: "artifact is missing" },
    profile: { id: "software-completion", version: "current" },
    closureId: "presence"
  }],
  sourceSummary: { "norm-profile": 1 }
};
const proof: EvaluatedCompiledRun = {
  compiledObligations: compiledInput,
  verdict: {
    runId: task.taskId,
    status: "not_proven",
    obligations: [{
      id: "artifact_present",
      title: "Artifact is present",
      blocking: true,
      status: "missing",
      evidenceIds: [],
      reason: "artifact is missing"
    }],
    evidence: [{
      id: "task",
      kind: "task",
      path: "task.md",
      authority: "A1",
      summary: "Original user task."
    }],
    summary: "1 blocking obligation(s) are open or failed; 1 blocking proof gap(s) remain."
  }
};

async function canonicalResult() {
  return {
    proof: structuredClone(proof),
    ledger: await buildProofLedger(proof.verdict, reader, {
      generatedAt,
      taskManifest: task,
      inputs: runInputs,
      compiledObligations: proof.compiledObligations
    })
  };
}

async function audit(result: unknown, inputs: RunInputs = runInputs) {
  return auditIntegratedProofResult({
    result,
    runInputs: inputs,
    compiledObligations: compiledInput,
    task,
    reader,
    evaluateProof: async () => structuredClone(proof),
    buildLedger: buildProofLedger,
    ledgerGeneratedAt: generatedAt
  });
}

describe("integrated proof result", () => {
  it("evaluates Proof Kernel once and builds one ledger", async () => {
    const evaluateProof = vi.fn(async () => structuredClone(proof));
    const buildLedger = vi.fn(buildProofLedger);

    const result = await evaluateIntegratedProofResult({
      runInputs,
      compiledObligations: compiledInput,
      task,
      reader,
      evaluateProof,
      buildLedger,
      ledgerGeneratedAt: generatedAt
    });

    expect(evaluateProof).toHaveBeenCalledTimes(1);
    expect(buildLedger).toHaveBeenCalledTimes(1);
    expect(result.proof.verdict.status).toBe("not_proven");
    expect(result.ledger.generatedAt).toBe(generatedAt);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("independently accepts complete proof, RunInputs, and ledger bindings", async () => {
    await expect(audit(await canonicalResult())).resolves.toEqual({
      status: "passed",
      issueIds: []
    });
  });

  it("independently re-evaluates Proof Kernel and rebuilds the ledger", async () => {
    const evaluateProof = vi.fn(async () => structuredClone(proof));
    const buildLedger = vi.fn(buildProofLedger);
    const result = await canonicalResult();

    await expect(auditIntegratedProofResult({
      result,
      runInputs,
      compiledObligations: compiledInput,
      task,
      reader,
      evaluateProof,
      buildLedger,
      ledgerGeneratedAt: generatedAt
    })).resolves.toEqual({ status: "passed", issueIds: [] });

    expect(evaluateProof).toHaveBeenCalledTimes(1);
    expect(buildLedger).toHaveBeenCalledTimes(1);
  });

  it("rejects a consistently forged result and evaluator nondeterminism", async () => {
    const forged = await canonicalResult();
    forged.proof.compiledObligations.obligations[0]!.status = "satisfied";
    forged.proof.compiledObligations.obligations[0]!.reason = "forged";
    forged.proof.compiledObligations.obligations[0]!.proofGap = undefined;
    forged.proof.verdict.obligations[0]!.status = "satisfied";
    forged.proof.verdict.obligations[0]!.reason = "forged";
    forged.proof.verdict.status = "proven";
    forged.ledger = await buildProofLedger(forged.proof.verdict, reader, {
      generatedAt,
      taskManifest: task,
      inputs: runInputs,
      compiledObligations: forged.proof.compiledObligations
    });

    const audited = await auditIntegratedProofResult({
      result: forged,
      runInputs,
      compiledObligations: compiledInput,
      task,
      reader,
      evaluateProof: async () => structuredClone(proof),
      buildLedger: buildProofLedger,
      ledgerGeneratedAt: generatedAt
    });

    expect(audited.status).toBe("failed");
    expect(audited.issueIds).toContain("independent_proof_mismatch");
  });

  it("rejects duplicate, missing, and unexpected obligation identities", async () => {
    const duplicate = await canonicalResult();
    duplicate.proof.verdict.obligations.push(structuredClone(duplicate.proof.verdict.obligations[0]!));
    expect((await audit(duplicate)).issueIds).toContain("verdict_obligation_mismatch");

    const missing = await canonicalResult();
    missing.proof.verdict.obligations = [];
    expect((await audit(missing)).issueIds).toContain("verdict_obligation_mismatch");

    const unexpected = await canonicalResult();
    unexpected.proof.verdict.obligations[0]!.id = "unexpected";
    expect((await audit(unexpected)).issueIds).toContain("verdict_obligation_mismatch");
  });

  it("rejects forged compiled, evidence, verdict status, and ledger values", async () => {
    const compiled = await canonicalResult();
    compiled.proof.compiledObligations.obligations[0]!.title = "forged";
    expect((await audit(compiled)).issueIds).toContain("compiled_obligation_mismatch");

    const evidence = await canonicalResult();
    evidence.proof.verdict.evidence.push({
      id: "hidden",
      kind: "file",
      path: "hidden.txt",
      authority: "A0",
      summary: "hidden"
    });
    expect((await audit(evidence)).issueIds).toContain("run_inputs_binding_mismatch");

    const status = await canonicalResult();
    status.proof.verdict.status = "proven";
    expect((await audit(status)).issueIds).toContain("verdict_status_mismatch");

    const ledger = await canonicalResult();
    ledger.ledger.summary.openCount = 0;
    expect((await audit(ledger)).issueIds).toContain("ledger_binding_mismatch");
  });

  it("rejects task and RunInputs mismatches without invoking Proof Kernel", async () => {
    const mismatchedInputs = buildImmutableRunInputs({
      ...runInputs,
      taskText: "different task"
    });
    const result = await canonicalResult();

    expect((await audit(result, mismatchedInputs)).issueIds).toContain("task_binding_mismatch");
  });
});
