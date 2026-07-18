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
import { buildImmutableRunInputs } from "../../src/core/run-inputs/index.js";
import { evaluateProofPreviewPair } from "../../src/runtime/proof-preview/index.js";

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
