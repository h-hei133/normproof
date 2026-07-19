import { describe, expect, it, vi } from "vitest";
import type {
  EvidenceContentReader,
  RunInputs,
  Verdict
} from "../../src/contracts/base/types.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import { buildProofLedger } from "../../src/core/proof-ledger.js";
import { buildImmutableRunInputs } from "../../src/core/run-inputs/index.js";
import { evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import {
  auditProofPreviewPair,
  buildProofPreviewTask,
  evaluateProofPreviewPair,
  proofPreviewTaskFingerprint
} from "../../src/runtime/proof-preview/index.js";

function verdict(
  status: Verdict["status"],
  obligations: Array<[string, Verdict["obligations"][number]["status"]]>
): Verdict {
  return {
    runId: "run_preview_pair",
    status,
    obligations: obligations.map(([id, obligationStatus]) => ({
      id,
      title: id,
      blocking: true,
      status: obligationStatus,
      evidenceIds: [],
      reason: id
    })),
    evidence: [],
    summary: status
  };
}

const compiled = {
  profile: { id: "software-completion", version: "current" },
  obligations: [],
  sourceSummary: {}
} as unknown as CompiledObligationDocument;

const task = {
  version: "0.5",
  taskId: "run_preview_pair",
  mode: "software-dev",
  goal: "Preview admitted proof evidence.",
  workspace: ".",
  allowsMutation: true,
  verification: { required: false, commands: [] }
} as TaskManifest;

const reader: EvidenceContentReader = async () => ({ content: "" });

function ledger(runId: string, generatedAt: string): ProofObligationLedger {
  return {
    version: "0.8",
    runId,
    generatedAt,
    schemaContracts: {} as ProofObligationLedger["schemaContracts"],
    evidenceRegistry: { items: [] } as unknown as ProofObligationLedger["evidenceRegistry"],
    obligations: [],
    evidenceBindings: [],
    proofGaps: [],
    summary: {
      statusCounts: { open: 0, satisfied: 0, failed: 0, not_proven: 0, waived: 0 },
      openCount: 0,
      failedCount: 0,
      proofGapCount: 0
    },
    derivation: {} as ProofObligationLedger["derivation"]
  };
}

describe("in-memory proof preview pair", () => {
  it("evaluates baseline and integrated inputs once and returns a deterministic sorted delta", async () => {
    const baseline = buildImmutableRunInputs({
      runId: "run_preview_pair",
      taskText: task.goal,
      taskAllowsMutation: true,
      evidences: {}
    });
    const integrated = buildImmutableRunInputs({
      ...baseline,
      evidences: {
        verification_output: {
          id: "verification_output",
          path: "verification/check/record/stdout.txt",
          present: true,
          byteSize: 2,
          contentLoaded: false,
          hash: "a".repeat(64)
        }
      }
    });
    const snapshots = [structuredClone(baseline), structuredClone(integrated)];
    const evaluateProof = vi.fn(async (inputs: RunInputs): Promise<EvaluatedCompiledRun> => ({
      verdict: inputs.evidences?.verification_output === undefined
        ? verdict("not_proven", [["zeta", "missing"], ["beta", "satisfied"], ["alpha", "missing"]])
        : verdict("not_proven", [["zeta", "satisfied"], ["beta", "failed"], ["alpha", "missing"]]),
      compiledObligations: compiled
    }));
    const buildLedger = vi.fn(async (
      value: Verdict,
      _reader: EvidenceContentReader,
      options: { generatedAt?: string }
    ) => ledger(value.runId, options.generatedAt!));

    const first = await evaluateProofPreviewPair({
      baselineRunInputs: baseline,
      integratedRunInputs: integrated,
      compiledObligations: compiled,
      task,
      reader,
      evaluateProof,
      buildLedger
    });
    const second = await evaluateProofPreviewPair({
      baselineRunInputs: baseline,
      integratedRunInputs: integrated,
      compiledObligations: compiled,
      task,
      reader,
      evaluateProof,
      buildLedger
    });

    expect(evaluateProof).toHaveBeenCalledTimes(4);
    expect(evaluateProof.mock.calls.slice(0, 2).map(([inputs]) => inputs)).toEqual([
      baseline,
      integrated
    ]);
    expect(buildLedger).toHaveBeenCalledTimes(4);
    expect(first.pairId).toBe(second.pairId);
    expect(first.delta).toEqual({
      newlySatisfiedObligationIds: ["zeta"],
      stillOpenObligationIds: ["alpha", "beta"],
      regressedObligationIds: ["beta"]
    });
    expect(first.baselineLedgerPreview.generatedAt).toBe(
      "1970-01-01T00:00:00.000Z"
    );
    expect(first.integratedLedgerPreview.generatedAt).toBe(
      "1970-01-01T00:00:00.000Z"
    );
    expect(baseline).toEqual(snapshots[0]);
    expect(integrated).toEqual(snapshots[1]);
  });
});

const manifestHash = "b".repeat(64);

async function semanticFixture(withObligation = false) {
  const canonicalTask = buildProofPreviewTask(task);
  const taskFingerprint = proofPreviewTaskFingerprint(canonicalTask, manifestHash);
  const baselineRunInputs = buildImmutableRunInputs({
    runId: task.taskId,
    taskText: task.goal,
    taskAllowsMutation: task.allowsMutation,
    evidences: {}
  });
  const integratedRunInputs = buildImmutableRunInputs({
    ...baselineRunInputs,
    evidences: {
      verification_output: {
        id: "verification_output",
        path: "verification/check/record/stdout.txt",
        present: true,
        byteSize: 2,
        contentLoaded: false,
        hash: "a".repeat(64)
      }
    }
  });
  const compiledObligations: CompiledObligationDocument = {
    profile: { id: "software-completion", version: "current" },
    obligations: withObligation ? [{
      id: "verification_output_present",
      templateId: "verification_output_present",
      title: "verification output present",
      source: "norm-profile",
      type: "evidence",
      severity: "blocking",
      status: "missing",
      reason: "not evaluated",
      requiredWhen: "always",
      requiredEvidence: ["verification_output"],
      evidenceRefs: [],
      requiredAuthority: "A0",
      profile: { id: "software-completion", version: "current" },
      closureId: "evidence_presence_only"
    }] : [],
    sourceSummary: { "norm-profile": withObligation ? 1 : 0 }
  };
  const pair = await evaluateProofPreviewPair({
    baselineRunInputs,
    integratedRunInputs,
    compiledObligations,
    task: canonicalTask,
    taskFingerprint,
    reader,
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger
  });
  const audit = (candidate: unknown) => auditProofPreviewPair({
    pair: candidate,
    baselineRunInputs,
    integratedRunInputs,
    compiledObligations,
    task: canonicalTask,
    taskManifestHash: manifestHash,
    taskFingerprint,
    reader,
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger
  });
  return {
    audit,
    baselineRunInputs,
    canonicalTask,
    compiledObligations,
    integratedRunInputs,
    pair,
    taskFingerprint
  };
}

describe("proof preview semantic audit", () => {
  it("accepts shared evaluator output and binds a deeply immutable canonical task", async () => {
    const fixture = await semanticFixture();

    const result = await fixture.audit(fixture.pair);
    expect(result.status).toBe("passed");
    if (result.status !== "passed") throw new Error("expected passed audit");
    expect(result.issueIds).toEqual([]);
    expect(result.validated).toEqual({
      pairId: fixture.pair.pairId,
      baselineVerdictStatus: fixture.pair.baselineProof.verdict.status,
      integratedVerdictStatus: fixture.pair.integratedProof.verdict.status,
      delta: fixture.pair.delta
    });
    expect(Object.isFrozen(result.validated)).toBe(true);
    expect(Object.isFrozen(result.validated.delta)).toBe(true);
    expect(Object.isFrozen(result.validated.delta.newlySatisfiedObligationIds)).toBe(true);
    expect(Object.isFrozen(fixture.canonicalTask)).toBe(true);
    expect(Object.isFrozen(fixture.canonicalTask.verification)).toBe(true);
    expect(Object.isFrozen(fixture.canonicalTask.verification.commands)).toBe(true);
    expect(fixture.pair.taskFingerprint).toBe(fixture.taskFingerprint);
  });

  it("returns a bounded failure for malformed nested pair data", async () => {
    const fixture = await semanticFixture();
    await expect(fixture.audit({
      ...fixture.pair,
      baselineProof: { verdict: null }
    })).resolves.toEqual({
      status: "failed",
      issueIds: ["pair_shape_invalid"]
    });
  });

  it("recomputes the compiled fingerprint and verdict status", async () => {
    const fixture = await semanticFixture(true);
    const forgedStatus = {
      ...fixture.pair,
      baselineProof: {
        ...fixture.pair.baselineProof,
        verdict: { ...fixture.pair.baselineProof.verdict, status: "proven" as const }
      }
    };
    await expect(fixture.audit(forgedStatus)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["verdict_status_mismatch"])
    });

    const forgedCompiledDocument = {
      ...fixture.pair,
      baselineProof: {
        ...fixture.pair.baselineProof,
        compiledObligations: {
          ...fixture.pair.baselineProof.compiledObligations,
          sourceSummary: { "norm-profile": 999 }
        }
      }
    };
    await expect(fixture.audit(forgedCompiledDocument)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["compiled_obligation_mismatch"])
    });

    await expect(auditProofPreviewPair({
      pair: { ...fixture.pair, compiledObligationsFingerprint: "forged" },
      baselineRunInputs: fixture.baselineRunInputs,
      integratedRunInputs: fixture.integratedRunInputs,
      compiledObligations: fixture.pair.baselineProof.compiledObligations,
      compiledObligationsFingerprint: "forged",
      task: fixture.canonicalTask,
      taskManifestHash: manifestHash,
      taskFingerprint: fixture.taskFingerprint,
      reader,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger
    })).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["compiled_obligation_mismatch"])
    });
  });

  it("rejects forged pair identity and delta", async () => {
    const fixture = await semanticFixture();
    const forgedIdentity = { ...fixture.pair, pairId: "proof_preview_pair_forged" };
    const forgedDelta = {
      ...fixture.pair,
      delta: {
        ...fixture.pair.delta,
        newlySatisfiedObligationIds: ["forged_obligation"]
      }
    };

    await expect(fixture.audit(forgedIdentity)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["pair_identity_mismatch"])
    });
    await expect(fixture.audit(forgedDelta)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["delta_mismatch"])
    });
  });

  it("rejects verdict and compiled obligation mismatches", async () => {
    const fixture = await semanticFixture();
    const unexpected = {
      id: "unexpected_obligation",
      title: "unexpected_obligation",
      blocking: true,
      status: "satisfied" as const,
      evidenceIds: [],
      reason: "unexpected_obligation"
    };
    const verdictMismatch = {
      ...fixture.pair,
      baselineProof: {
        ...fixture.pair.baselineProof,
        verdict: {
          ...fixture.pair.baselineProof.verdict,
          obligations: [unexpected]
        }
      }
    };
    const compiledMismatch = {
      ...fixture.pair,
      integratedProof: {
        ...fixture.pair.integratedProof,
        compiledObligations: {
          ...fixture.pair.integratedProof.compiledObligations,
          obligations: [{
            id: "unexpected_obligation",
            templateId: "unexpected_obligation",
            title: "unexpected_obligation",
            source: "norm-profile" as const,
            type: "evidence",
            severity: "blocking" as const,
            status: "satisfied" as const,
            reason: "unexpected_obligation",
            requiredWhen: "always" as const,
            requiredEvidence: [],
            evidenceRefs: [],
            requiredAuthority: "A0" as const,
            profile: { id: "software-completion", version: "current" },
            closureId: "evidence_presence_only"
          }]
        }
      }
    };
    const evidenceMismatch = {
      ...fixture.pair,
      baselineProof: {
        ...fixture.pair.baselineProof,
        verdict: { ...fixture.pair.baselineProof.verdict, evidence: [] }
      }
    };

    await expect(fixture.audit(verdictMismatch)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["verdict_obligation_mismatch"])
    });
    await expect(fixture.audit(compiledMismatch)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["compiled_obligation_mismatch"])
    });
    await expect(fixture.audit(evidenceMismatch)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["run_inputs_binding_mismatch"])
    });
  });

  it("rejects duplicate, missing, and unexpected obligation identities", async () => {
    const fixture = await semanticFixture(true);
    const expected = fixture.pair.baselineProof.verdict.obligations[0]!;
    const obligation = {
      id: "unexpected_obligation",
      title: "unexpected_obligation",
      blocking: true,
      status: "satisfied" as const,
      evidenceIds: [],
      reason: "unexpected_obligation"
    };
    const candidates = [
      [expected, expected],
      [],
      [expected, obligation]
    ].map((obligations) => ({
      ...fixture.pair,
      baselineProof: {
        ...fixture.pair.baselineProof,
        verdict: { ...fixture.pair.baselineProof.verdict, obligations }
      }
    }));

    for (const candidate of candidates) {
      await expect(fixture.audit(candidate)).resolves.toMatchObject({
        status: "failed",
        issueIds: expect.arrayContaining(["verdict_obligation_mismatch"])
      });
    }
  });

  it("rejects ledgers bound to the wrong verdict or RunInputs", async () => {
    const fixture = await semanticFixture();
    const wrongRun = {
      ...fixture.pair,
      baselineLedgerPreview: {
        ...fixture.pair.baselineLedgerPreview,
        runId: "different_run"
      }
    };
    const wrongRegistry = {
      ...fixture.pair,
      integratedLedgerPreview: {
        ...fixture.pair.integratedLedgerPreview,
        evidenceRegistry: fixture.pair.baselineLedgerPreview.evidenceRegistry
      }
    };

    for (const candidate of [wrongRun, wrongRegistry]) {
      await expect(fixture.audit(candidate)).resolves.toMatchObject({
        status: "failed",
        issueIds: expect.arrayContaining(["ledger_binding_mismatch"])
      });
    }
  });

  it("rejects inconsistent ledger summary, proof gaps, evidence bindings, and derivation", async () => {
    const fixture = await semanticFixture();
    const baseline = fixture.pair.baselineLedgerPreview;
    const candidates = [
      {
        ...baseline,
        summary: { ...baseline.summary, proofGapCount: baseline.summary.proofGapCount + 1 }
      },
      {
        ...baseline,
        proofGaps: [{ obligationId: "forged", kind: "missing_evidence" as const, reason: "forged" }]
      },
      {
        ...baseline,
        evidenceBindings: [{ obligationId: "forged", evidenceId: "forged", status: "missing" as const }]
      },
      {
        ...baseline,
        derivation: { ...baseline.derivation, inputVerdictStatus: "failed" as const }
      }
    ].map((baselineLedgerPreview) => ({ ...fixture.pair, baselineLedgerPreview }));

    for (const candidate of candidates) {
      await expect(fixture.audit(candidate)).resolves.toMatchObject({
        status: "failed",
        issueIds: expect.arrayContaining(["ledger_binding_mismatch"])
      });
    }
  });

  it("rejects a shallow synthetic ledger", async () => {
    const fixture = await semanticFixture();
    const candidate = {
      ...fixture.pair,
      baselineLedgerPreview: ledger(task.taskId, "1970-01-01T00:00:00.000Z")
    };

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["ledger_binding_mismatch"])
    });
  });

  it("includes the task fingerprint in pair identity", async () => {
    const fixture = await semanticFixture();
    const changedTask = buildProofPreviewTask({ ...task, goal: "Changed preview task." });
    const changedFingerprint = proofPreviewTaskFingerprint(changedTask, manifestHash);
    const changedPair = await evaluateProofPreviewPair({
      baselineRunInputs: fixture.baselineRunInputs,
      integratedRunInputs: fixture.integratedRunInputs,
      compiledObligations: {
        profile: { id: "software-completion", version: "current" },
        obligations: [],
        sourceSummary: { "norm-profile": 0 }
      },
      task: changedTask,
      taskFingerprint: changedFingerprint,
      reader,
      evaluateProof: evaluateCompiledRun,
      buildLedger: buildProofLedger
    });

    expect(changedFingerprint).not.toBe(fixture.taskFingerprint);
    expect(changedPair.pairId).not.toBe(fixture.pair.pairId);
  });

  it("rejects a satisfied obligation carrying a missing-evidence proof gap", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output === undefined) return proof;
      const next = structuredClone(proof);
      next.compiledObligations.obligations[0]!.proofGap = {
        kind: "missing_evidence",
        reason: "forged missing evidence"
      };
      return next;
    });

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["obligation_semantic_mismatch"])
    });
  });

  it("rejects a satisfied obligation when required evidence and its binding are missing", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output !== undefined) return proof;
      const next = structuredClone(proof);
      const obligation = next.compiledObligations.obligations[0]!;
      obligation.status = "satisfied";
      obligation.reason = "forged satisfied closure";
      obligation.evidenceRefs = [];
      delete obligation.proofGap;
      delete obligation.proofGaps;
      next.verdict.obligations[0] = {
        ...next.verdict.obligations[0]!,
        status: "satisfied",
        evidenceIds: [],
        reason: obligation.reason
      };
      next.verdict.status = "not_proven";
      return next;
    });

    const result = await fixture.audit(candidate);
    expect(result).toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["obligation_semantic_mismatch"])
    });
    expect("validated" in result).toBe(false);
  });

  it("rejects a satisfied obligation when the successful evidence binding is omitted", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(
      fixture,
      (proof) => proof,
      async (value, contentReader, options) => {
        const next = structuredClone(await buildProofLedger(value, contentReader, options));
        if (next.obligations.some((item) => item.status === "satisfied")) {
          next.evidenceBindings = [];
        }
        return next;
      }
    );

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["ledger_binding_mismatch"])
    });
  });

  it("rejects an evidence binding whose authority is weaker than required", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(
      fixture,
      (proof) => proof,
      async (value, contentReader, options) => {
        const next = structuredClone(await buildProofLedger(value, contentReader, options));
        const binding = next.evidenceBindings.find((item) => item.bindingStatus === "bound");
        if (binding !== undefined) binding.authority = "A4";
        const obligation = next.obligations.find((item) => item.status === "satisfied");
        if (obligation !== undefined) obligation.providedAuthorities = ["A4"];
        return next;
      }
    );

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["ledger_binding_mismatch"])
    });
  });

  it("rejects verdict evidence ids that differ from successful bindings", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output === undefined) return proof;
      const next = structuredClone(proof);
      next.compiledObligations.obligations[0]!.evidenceRefs = ["forged_evidence"];
      next.verdict.obligations[0]!.evidenceIds = ["forged_evidence"];
      return next;
    });

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["obligation_semantic_mismatch"])
    });
  });

  it("rejects missing and failed statuses backed by the wrong proof-gap semantics", async () => {
    const fixture = await semanticFixture(true);
    const missingCandidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output !== undefined) return proof;
      const next = structuredClone(proof);
      next.compiledObligations.obligations[0]!.proofGap = {
        kind: "verification_failed",
        reason: "forged failure"
      };
      next.verdict.status = "failed";
      return next;
    });
    const failedCandidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output === undefined) return proof;
      const next = structuredClone(proof);
      const obligation = next.compiledObligations.obligations[0]!;
      obligation.status = "failed";
      obligation.reason = "forged failure";
      obligation.proofGap = { kind: "missing_evidence", reason: "ordinary missing evidence" };
      next.verdict.obligations[0] = {
        ...next.verdict.obligations[0]!,
        status: "failed",
        reason: obligation.reason
      };
      next.verdict.status = "failed";
      return next;
    });

    for (const candidate of [missingCandidate, failedCandidate]) {
      await expect(fixture.audit(candidate)).resolves.toMatchObject({
        status: "failed",
        issueIds: expect.arrayContaining(["obligation_semantic_mismatch"])
      });
    }
  });

  it("rejects a forged claim binding even when the ledger and pair identity are recomputed", async () => {
    const fixture = await semanticFixture(true);
    const candidate = await pairWithProofTransform(fixture, (proof, inputs) => {
      if (inputs.evidences?.verification_output === undefined) return proof;
      const next = structuredClone(proof);
      next.compiledObligations.obligations[0]!.claimBindings = [{
        claimId: "forged_claim",
        claimType: "completion",
        domain: "proof-preview",
        supportStatus: "supported",
        requiredEvidenceIds: ["verification_output"],
        providedEvidenceIds: ["verification_output"],
        missingEvidenceIds: [],
        bindingStatus: "bound"
      }];
      return next;
    });

    await expect(fixture.audit(candidate)).resolves.toMatchObject({
      status: "failed",
      issueIds: expect.arrayContaining(["obligation_semantic_mismatch"])
    });
  });

  it("keeps validated output detached from later mutations of the evaluated pair", async () => {
    const fixture = await semanticFixture(true);
    const result = await fixture.audit(fixture.pair);
    expect(result.status).toBe("passed");
    if (result.status !== "passed") throw new Error("expected passed audit");
    const snapshot = structuredClone(result.validated);

    fixture.pair.integratedProof.verdict.status = "failed";
    fixture.pair.integratedProof.verdict.obligations[0]!.status = "failed";
    fixture.pair.integratedProof.compiledObligations.obligations[0]!.status = "failed";

    expect(result.validated).toEqual(snapshot);
  });
});

async function pairWithProofTransform(
  fixture: Awaited<ReturnType<typeof semanticFixture>>,
  transform: (proof: EvaluatedCompiledRun, inputs: RunInputs) => EvaluatedCompiledRun,
  ledgerBuilder: typeof buildProofLedger = buildProofLedger
) {
  return evaluateProofPreviewPair({
    baselineRunInputs: fixture.baselineRunInputs,
    integratedRunInputs: fixture.integratedRunInputs,
    compiledObligations: fixture.compiledObligations,
    task: fixture.canonicalTask,
    taskFingerprint: fixture.taskFingerprint,
    reader,
    evaluateProof: async (inputs, compiledDocument, currentTask, contentReader, options) =>
      transform(
        await evaluateCompiledRun(inputs, compiledDocument, currentTask, contentReader, options),
        inputs
      ),
    buildLedger: ledgerBuilder
  });
}
