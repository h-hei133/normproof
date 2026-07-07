import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  proofOwnedEvidenceAdmissionBoundaryFlags,
  proofOwnedEvidenceAdmissionRuntimeBoundaryFlags,
  type ProofOwnedEvidenceAdmissionSet
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import { createArtifactContractMetadata } from "../../src/contracts/artifacts/artifact-contracts.js";
import type { RunInputs, Verdict } from "../../src/contracts/base/types.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../src/engine/proof/compiled-obligations.js";
import type { EvaluatedCompiledRun } from "../../src/engine/proof/norm-engine.js";
import type { TaskManifest } from "../../src/manifest/task-manifest.js";
import { runProjectDevelopmentControlledProofReevaluation } from "../../src/runtime/project-development-feedback/controlled-proof-reevaluation/index.js";

const CREATED_AT = "2026-07-07T00:00:00Z";
const SOURCE_PATH = "src/runtime/project-development-feedback/controlled-proof-reevaluation/index.ts";

function runInputs(overrides: Partial<RunInputs> = {}): RunInputs {
  return {
    runId: "run_1",
    taskText: "Complete the controlled proof re-evaluation task.",
    taskAllowsMutation: false,
    evidences: {
      host_final_answer: {
        id: "host_final_answer",
        path: "artifacts/final-answer.md",
        present: true,
        byteSize: 42,
        contentLoaded: false,
        hash: "baseline_hash"
      }
    },
    ...overrides
  };
}

function admittedPointer(overrides: Record<string, unknown> = {}) {
  return {
    admittedEvidencePointerId: "admitted_pointer_1",
    targetEvidenceId: "verification_runs",
    sourceSelectedReadItemId: "selected_read_1",
    sourceEvidenceReturnId: "evidence_return_1",
    normalizedPath: "artifacts/verification-runs.json",
    authority: "A0",
    byteSize: 128,
    hashStrategy: "sha256",
    hashValue: "admitted_hash",
    admissionReason: "accepted_observed_selected_read",
    runInputsProjection: {
      projectionKind: "metadata_only",
      mayConvertLater: true,
      mutatesRunInputs: false,
      writesVerdict: false,
      writesLedger: false,
      closesObligations: false,
      runsProofReevaluation: false
    },
    ...overrides
  };
}

function admissionSet(overrides: Partial<ProofOwnedEvidenceAdmissionSet> = {}): ProofOwnedEvidenceAdmissionSet {
  return {
    contract: PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    admissionSetId: "admission_set_1",
    reconciliationId: "reconciliation_1",
    intakeId: "intake_1",
    packetId: "packet_1",
    agentResultId: "agent_result_1",
    admissionDecision: "admitted",
    admittedEvidencePointers: [admittedPointer()] as ProofOwnedEvidenceAdmissionSet["admittedEvidencePointers"],
    rejectedAdmissionItems: [],
    admissionReadySource: {
      reconciliationId: "reconciliation_1",
      proofAdmissionReady: true,
      postWorkSelectedReadResultId: "selected_read_result_1",
      candidateResultId: "candidate_result_1",
      approvalGateResultId: "approval_gate_1",
      shadowLedgerPreviewResultId: "shadow_ledger_preview_1"
    },
    createdAt: CREATED_AT,
    proofBoundary: proofOwnedEvidenceAdmissionBoundaryFlags(),
    ...proofOwnedEvidenceAdmissionRuntimeBoundaryFlags(),
    ...overrides
  };
}

function verdict(status: Verdict["status"], obligationStatus: Verdict["obligations"][number]["status"]): Verdict {
  return {
    runId: "run_1",
    status,
    obligations: [
      {
        id: "verification_passed",
        title: "Verification passed if required",
        blocking: true,
        status: obligationStatus,
        evidenceIds: obligationStatus === "satisfied" ? ["verification_runs"] : [],
        reason: obligationStatus === "satisfied" ? "Verification evidence is present." : "Verification evidence is missing."
      }
    ],
    evidence: [
      {
        id: obligationStatus === "satisfied" ? "verification_runs" : "host_final_answer",
        kind: obligationStatus === "satisfied" ? "verification" : "final_answer",
        path: obligationStatus === "satisfied" ? "artifacts/verification-runs.json" : "artifacts/final-answer.md",
        authority: obligationStatus === "satisfied" ? "A0" : "A4",
        summary: obligationStatus === "satisfied" ? "Projected verification pointer." : "Host final answer."
      }
    ],
    summary: status
  };
}

function ledger(runId = "run_1"): ProofObligationLedger {
  return {
    version: "0.8",
    runId,
    generatedAt: CREATED_AT,
    schemaContracts: createArtifactContractMetadata({ verificationRunsPresent: false }),
    evidenceRegistry: { version: "0.8", items: [], summary: { presentCount: 0, missingCount: 0, byAuthority: {} } },
    obligations: [],
    evidenceBindings: [],
    proofGaps: [],
    summary: { statusCounts: { open: 0, satisfied: 0, failed: 0, not_proven: 0, waived: 0 }, openCount: 0, failedCount: 0, proofGapCount: 0 },
    derivation: {
      verdictStatus: "not_proven",
      blockingProblemCount: 0,
      failedBlockingObligationCount: 0,
      missingBlockingObligationCount: 0,
      blockingProofGapCount: 0,
      failedBlockingProofGapCount: 0,
      ledgerStatus: "not_proven",
      inputVerdictStatus: "not_proven",
      summary: "preview"
    }
  };
}

function task(): TaskManifest {
  return {
    version: "0.5",
    taskId: "task_1",
    mode: "no-mutation",
    goal: "Complete the controlled proof re-evaluation task.",
    workspace: ".",
    allowsMutation: false,
    verification: { required: false, commands: [] }
  };
}

function compiled(): CompiledObligationDocument {
  return {
    profile: { id: "profile_1", version: "0.1.0" },
    obligations: [],
    sourceSummary: { "norm-profile": 0 }
  };
}

function reader() {
  return async () => ({ content: null, error: "not_loaded" });
}

describe("project-development controlled proof re-evaluation runtime", () => {
  it("recomputes baseline and integrated previews using supplied proof evaluator and ledger builder", async () => {
    const proofInputs: RunInputs[] = [];
    const ledgerInputs: RunInputs[] = [];
    const baseline = runInputs();
    const before = structuredClone(baseline);

    const output = await runProjectDevelopmentControlledProofReevaluation({
      admissionSet: admissionSet(),
      baselineRunInputs: baseline,
      compiledObligations: compiled(),
      task: task(),
      reader: reader(),
      evaluateProof: async (inputs): Promise<EvaluatedCompiledRun> => {
        proofInputs.push(structuredClone(inputs));
        const hasProjectedEvidence = inputs.evidences?.verification_runs !== undefined;
        return {
          verdict: hasProjectedEvidence ? verdict("proven", "satisfied") : verdict("not_proven", "missing"),
          compiledObligations: compiled()
        };
      },
      buildLedger: async (previewVerdict, _reader, options): Promise<ProofObligationLedger> => {
        if (options?.inputs) ledgerInputs.push(structuredClone(options.inputs));
        return ledger(previewVerdict.runId);
      },
      resultId: "controlled_result_1",
      augmentationId: "augmentation_1",
      createdAt: CREATED_AT
    });

    expect(baseline).toEqual(before);
    expect(proofInputs).toHaveLength(2);
    expect(ledgerInputs).toHaveLength(2);
    expect(proofInputs[0]?.evidences?.verification_runs).toBeUndefined();
    expect(proofInputs[1]?.evidences?.verification_runs).toMatchObject({
      id: "verification_runs",
      path: "artifacts/verification-runs.json",
      present: true,
      contentLoaded: false,
      hash: "admitted_hash"
    });
    expect(output.result.status).toBe("integrated");
    expect(output.result.baselineVerdictPreview?.status).toBe("not_proven");
    expect(output.result.integratedVerdictPreview?.status).toBe("proven");
    expect(output.result.delta.newlySatisfiedObligationIds).toEqual(["verification_passed"]);
    expect(output.audit.status).toBe("passed");
    expect(output.result.noArtifactWrite).toBe(true);
  });

  it("returns blocked without proof evaluation when the admission set is not admitted", async () => {
    let proofCalls = 0;
    let ledgerCalls = 0;
    const output = await runProjectDevelopmentControlledProofReevaluation({
      admissionSet: admissionSet({
        admissionDecision: "rejected",
        admittedEvidencePointers: [],
        rejectedAdmissionItems: [
          {
            rejectedAdmissionItemId: "rejected_item_1",
            targetEvidenceId: "verification_runs",
            sourceSelectedReadItemId: "selected_read_1",
            sourceEvidenceReturnId: "evidence_return_1",
            reasonCode: "selected_read_result_not_passed"
          }
        ]
      }),
      baselineRunInputs: runInputs(),
      compiledObligations: compiled(),
      task: task(),
      reader: reader(),
      evaluateProof: async (): Promise<EvaluatedCompiledRun> => {
        proofCalls += 1;
        return { verdict: verdict("not_proven", "missing"), compiledObligations: compiled() };
      },
      buildLedger: async (): Promise<ProofObligationLedger> => {
        ledgerCalls += 1;
        return ledger();
      },
      resultId: "controlled_result_1",
      augmentationId: "augmentation_1",
      createdAt: CREATED_AT
    });

    expect(proofCalls).toBe(0);
    expect(ledgerCalls).toBe(0);
    expect(output.result.status).toBe("blocked");
    expect(output.result.baselineVerdictPreview).toBeNull();
    expect(output.result.integratedLedgerPreview).toBeNull();
    expect(output.result.delta.newlySatisfiedObligationIds).toEqual([]);
  });

  it("does not report obligation closure from projected metadata when proof results do not change", async () => {
    const output = await runProjectDevelopmentControlledProofReevaluation({
      admissionSet: admissionSet(),
      baselineRunInputs: runInputs(),
      compiledObligations: compiled(),
      task: task(),
      reader: reader(),
      evaluateProof: async (): Promise<EvaluatedCompiledRun> => ({
        verdict: verdict("not_proven", "missing"),
        compiledObligations: compiled()
      }),
      buildLedger: async (): Promise<ProofObligationLedger> => ledger(),
      resultId: "controlled_result_1",
      augmentationId: "augmentation_1",
      createdAt: CREATED_AT
    });

    expect(output.result.status).toBe("no_change");
    expect(output.result.augmentation.projectedEvidenceInputs[0]?.projectionStatus).toBe("projected");
    expect(output.result.delta.newlySatisfiedObligationIds).toEqual([]);
    expect(output.result.delta.verdictChanged).toBe(false);
  });

  it("keeps the runtime entry outside command, artifact writer, and Continuous Integration adapters", () => {
    const source = readFileSync(SOURCE_PATH, "utf8");
    expect(source).not.toMatch(/node:child_process|child_process|spawn\(|execFile\(|exec\(/);
    expect(source).not.toMatch(/writeFile|appendFile|verdict\\.json|ledger\\.json/);
    expect(source).not.toMatch(/continuous-integration|ContinuousIntegration|ci-runner|github-actions/i);
  });
});
