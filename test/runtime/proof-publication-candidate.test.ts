import { describe, expect, it, vi } from "vitest";
import type { EvidenceContentReader } from "../../src/contracts/base/types.js";
import { identityFromCanonicalValue } from "../../src/core/canonical-json.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../src/core/run-inputs/index.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import { evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import {
  auditProofPublicationCandidate,
  constructAuditedProofPublicationCandidate
} from "../../src/runtime/proof-publication-candidate/index.js";
import { fingerprintRunNormValue } from "../../src/runtime/run-norm-context/model.js";

const checkpointCreatedAt = "2026-07-19T02:03:04.000Z";
const task = {
  version: "0.5",
  taskId: "run-publication-candidate",
  mode: "software-dev",
  goal: "Construct one in-memory candidate.",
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
const compiled: CompiledObligationDocument = {
  profile: { id: "software-completion", version: "current" },
  obligations: [],
  sourceSummary: { "norm-profile": 0 }
};
const reader: EvidenceContentReader = async () => ({ content: null, error: "missing" });
const identityFields = {
  runId: task.taskId,
  manifestHash: "a".repeat(64),
  canonicalTaskFingerprint: identityFromCanonicalValue("canonical-proof-task", {
    manifestHash: "a".repeat(64),
    task
  }),
  normContextIdentity: "norm-context",
  compiledObligationsFingerprint: fingerprintRunNormValue(compiled),
  profileSourceIdentity: "profile-source",
  profileSourceFingerprint: "d".repeat(64),
  workspaceRevision: { headSha: "e".repeat(40), dirtyDiffHash: "f".repeat(64) },
  completionClaimIdentity: "claim-current",
  completionCandidateIdentity: "candidate-current",
  finalObservationIdentity: "observation-final",
  finalCheckpointIdentity: "checkpoint-final",
  finalCheckpointCreatedAt: checkpointCreatedAt,
  finalGateIdentity: "gate-final",
  finalDecisionIdentity: "decision-final",
  admissionSourceIdentity: "admission-source",
  admissionAttemptIdentity: "admission-attempt",
  admissionResultIdentity: "admission-result",
  admissionAuditIdentity: "admission-audit",
  evidenceTargetPlanFingerprint: "1".repeat(64),
  integratedRunInputsFingerprint: fingerprintRunNormValue(runInputs)
};

function runtimeInput(evaluateProof = vi.fn(evaluateCompiledRun)) {
  return {
    identityFields,
    runInputs,
    compiledObligations: compiled,
    task,
    reader,
    evaluateProof,
    buildLedger: vi.fn(buildProofLedger),
    finalCheckpoint: {
      checkpointId: "checkpoint-final",
      createdAt: checkpointCreatedAt
    }
  };
}

describe("audited proof publication candidate runtime", () => {
  it("evaluates integrated proof twice independently and returns one audited candidate", async () => {
    const input = runtimeInput();
    const result = await constructAuditedProofPublicationCandidate(input);

    expect(result.status).toBe("ready");
    expect(input.evaluateProof).toHaveBeenCalledTimes(2);
    if (result.status !== "ready") throw new Error("expected ready candidate");
    expect(result.candidate.ledger.generatedAt).toBe(checkpointCreatedAt);
    expect(result.candidate.finalProofSummary).toMatchObject({
      runId: task.taskId,
      checkpointId: "checkpoint-final",
      verdictPath: "verdict.json",
      ledgerPath: "ledger.json",
      verdictStatus: "proven"
    });
    expect(JSON.stringify(result)).not.toContain("baseline");
    expect(JSON.stringify(result)).not.toContain("delta");
    expect(result.durableMutationPerformed).toBe(false);
    expect(result.proofArtifactsWritten).toBe(false);
  });

  it("is independent of wall-clock changes", async () => {
    vi.setSystemTime("2030-01-01T00:00:00.000Z");
    const first = await constructAuditedProofPublicationCandidate(runtimeInput());
    vi.setSystemTime("2040-01-01T00:00:00.000Z");
    const second = await constructAuditedProofPublicationCandidate(runtimeInput());
    vi.useRealTimers();

    expect(first).toEqual(second);
  });

  it("discards candidate content when semantic audit fails", async () => {
    const evaluateProof = vi.fn(async (...args: Parameters<typeof evaluateCompiledRun>) => {
      const proof = await evaluateCompiledRun(...args);
      proof.verdict.status = "failed";
      return proof;
    });
    const result = await constructAuditedProofPublicationCandidate(runtimeInput(evaluateProof));

    expect(result.status).toBe("failed");
    expect("candidate" in result).toBe(false);
    if (result.status === "ready") throw new Error("expected failed audit");
    expect(result.issueIds).toContain("verdict_status_mismatch");
  });

  it("fails closed when evidence changes between primary and independent evaluation", async () => {
    let readCount = 0;
    const changingReader: EvidenceContentReader = async () => ({
      content: `content-${++readCount}`
    });
    const evaluateProof = vi.fn(async (...args: Parameters<typeof evaluateCompiledRun>) => {
      const result = await evaluateCompiledRun(...args);
      const observed = await args[3]({
        id: "changing",
        path: "changing.txt",
        present: true,
        byteSize: 1,
        contentLoaded: false
      });
      result.verdict.summary = observed.content ?? "missing";
      return result;
    });
    const result = await constructAuditedProofPublicationCandidate({
      ...runtimeInput(evaluateProof),
      reader: changingReader
    });

    expect(result.status).toBe("failed");
    if (result.status === "ready") throw new Error("expected failed audit");
    expect(result.issueIds).toContain("independent_proof_mismatch");
    expect("candidate" in result).toBe(false);
  });

  it("rejects a ledger that fails the existing artifact contract during independent rebuild", async () => {
    let buildCount = 0;
    const buildLedger = vi.fn(async (...args: Parameters<typeof buildProofLedger>) => {
      const value: any = await buildProofLedger(...args);
      buildCount += 1;
      if (buildCount === 2) value.version = "invalid";
      return value;
    });
    const result = await constructAuditedProofPublicationCandidate({
      ...runtimeInput(),
      buildLedger
    });

    expect(result.status).toBe("failed");
    if (result.status === "ready") throw new Error("expected failed audit");
    expect(result.issueIds).toContain("ledger_contract_invalid");
    expect("candidate" in result).toBe(false);
  });

  it("rejects a forged ready candidate without invoking Proof Kernel", async () => {
    const input = runtimeInput();
    const ready = await constructAuditedProofPublicationCandidate(input);
    if (ready.status !== "ready") throw new Error("expected ready candidate");
    const forged: any = structuredClone(ready.candidate);
    forged.artifacts.verdict.sha256 = "0".repeat(64);

    const audited = await auditProofPublicationCandidate({
      candidate: forged,
      identityFields,
      result: {
        proof: {
          verdict: ready.candidate.verdict,
          compiledObligations: compiled
        },
        ledger: ready.candidate.ledger
      },
      runInputs,
      compiledObligations: compiled,
      task,
      reader,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger,
      finalCheckpoint: input.finalCheckpoint
    });

    expect(audited.status).toBe("failed");
    expect("candidate" in audited).toBe(false);
    if (audited.status === "ready") throw new Error("expected failed audit");
    expect(audited.issueIds).toContain("artifact_hash_mismatch");
    expect(input.evaluateProof).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["canonicalTaskFingerprint", "canonical_task_fingerprint_mismatch"],
    ["compiledObligationsFingerprint", "compiled_obligations_fingerprint_mismatch"],
    ["integratedRunInputsFingerprint", "integrated_run_inputs_fingerprint_mismatch"]
  ] as const)("rejects a forged %s before Proof Kernel evaluation", async (field, issueId) => {
    const input = runtimeInput();
    const result = await constructAuditedProofPublicationCandidate({
      ...input,
      identityFields: { ...identityFields, [field]: "0".repeat(64) }
    });

    expect(result.status).toBe("failed");
    expect(input.evaluateProof).not.toHaveBeenCalled();
    if (result.status === "ready") throw new Error("expected failed input audit");
    expect(result.issueIds).toContain(issueId);
  });
});
