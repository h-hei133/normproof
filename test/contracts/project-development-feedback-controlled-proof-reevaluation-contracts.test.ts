import { describe, expect, it } from "vitest";

import {
  type ControlledProofReevaluationInput,
  type ControlledProofReevaluationPolicy,
  type ControlledProofReevaluationResult,
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
  auditControlledProofReevaluation,
  buildControlledProofReevaluationDelta,
  buildControlledRunInputsAugmentation,
  controlledProofReevaluationAudit,
  controlledProofReevaluationBoundaryFlags,
  controlledProofReevaluationInput,
  controlledProofReevaluationPolicy,
  controlledProofReevaluationResult,
  parseControlledProofReevaluationInputText,
  parseControlledProofReevaluationPolicyText,
  parseControlledProofReevaluationResultText,
  validateControlledProofReevaluationAudit,
  validateControlledProofReevaluationDelta,
  validateControlledProofReevaluationInput,
  validateControlledProofReevaluationPolicy,
  validateControlledProofReevaluationResult,
  validateControlledRunInputsAugmentation
} from "../../src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME as CentralContractName,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION as CentralVersion,
  buildControlledRunInputsAugmentation as CentralBuildAugmentation
} from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  proofOwnedEvidenceAdmissionBoundaryFlags,
  proofOwnedEvidenceAdmissionRuntimeBoundaryFlags,
  type ProofOwnedEvidenceAdmissionSet
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import type { RunInputs, Verdict } from "../../src/contracts/base/types.js";
import { createArtifactContractMetadata } from "../../src/contracts/artifacts/artifact-contracts.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";

const CREATED_AT = "2026-07-07T00:00:00Z";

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

function policy(): ControlledProofReevaluationPolicy {
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    policyId: "controlled_proof_reevaluation_policy",
    requiresAdmittedAdmissionSet: true,
    requiresMetadataOnlyProjection: true,
    allowedAuthorities: ["A0", "A1"],
    requiresHashMetadata: true,
    proofBoundary: controlledProofReevaluationBoundaryFlags()
  };
}

function input(overrides: Partial<ControlledProofReevaluationInput> = {}): ControlledProofReevaluationInput {
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    inputId: "controlled_input_1",
    policy: policy(),
    admissionSet: admissionSet(),
    baselineRunInputs: runInputs(),
    resultId: "controlled_result_1",
    augmentationId: "augmentation_1",
    createdAt: CREATED_AT,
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

function result(overrides: Partial<ControlledProofReevaluationResult> = {}): ControlledProofReevaluationResult {
  const augmentation = buildControlledRunInputsAugmentation({
    augmentationId: "augmentation_1",
    admissionSet: admissionSet(),
    baselineRunInputs: runInputs(),
    createdAt: CREATED_AT
  });
  const baselineVerdictPreview = verdict("not_proven", "missing");
  const integratedVerdictPreview = verdict("proven", "satisfied");
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    resultId: "controlled_result_1",
    admissionSetId: "admission_set_1",
    baselineRunId: "run_1",
    status: "integrated",
    augmentation,
    baselineVerdictPreview,
    integratedVerdictPreview,
    baselineLedgerPreview: ledger(),
    integratedLedgerPreview: ledger(),
    delta: buildControlledProofReevaluationDelta({
      baselineVerdictPreview,
      integratedVerdictPreview,
      augmentation,
      notes: ["computed_from_proof_results"]
    }),
    createdAt: CREATED_AT,
    proofBoundary: controlledProofReevaluationBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true,
    ...overrides
  };
}

describe("project-development controlled proof re-evaluation contracts", () => {
  it("exports v0.98 contract helpers from both barrels", () => {
    expect(controlledProofReevaluationPolicy).toBe("controlledProofReevaluationPolicy");
    expect(controlledProofReevaluationInput).toBe("controlledProofReevaluationInput");
    expect(controlledProofReevaluationResult).toBe("controlledProofReevaluationResult");
    expect(controlledProofReevaluationAudit).toBe("controlledProofReevaluationAudit");
    expect(CentralContractName).toBe(PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME);
    expect(CentralVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION);
    expect(CentralBuildAugmentation).toBe(buildControlledRunInputsAugmentation);
  });

  it("validates policy, input, augmentation, result, delta, and audit", () => {
    const augmentation = buildControlledRunInputsAugmentation({
      augmentationId: "augmentation_1",
      admissionSet: admissionSet(),
      baselineRunInputs: runInputs(),
      createdAt: CREATED_AT
    });
    const output = result({ augmentation });
    const audit = auditControlledProofReevaluation(output);

    expect(validateControlledProofReevaluationPolicy(policy()).policyId).toBe("controlled_proof_reevaluation_policy");
    expect(validateControlledProofReevaluationInput(input()).baselineRunInputs.runId).toBe("run_1");
    expect(validateControlledRunInputsAugmentation(augmentation).projectedEvidenceInputs).toHaveLength(1);
    expect(validateControlledProofReevaluationDelta(output.delta).newlySatisfiedObligationIds).toEqual(["verification_passed"]);
    expect(validateControlledProofReevaluationResult(output).status).toBe("integrated");
    expect(validateControlledProofReevaluationAudit(audit).status).toBe("passed");
  });

  it("parses deterministic JSON payloads", () => {
    const reevaluationInput = input();
    const output = result();
    expect(parseControlledProofReevaluationPolicyText(JSON.stringify(policy()))).toEqual(policy());
    expect(parseControlledProofReevaluationInputText(JSON.stringify(reevaluationInput))).toEqual(reevaluationInput);
    expect(parseControlledProofReevaluationResultText(JSON.stringify(output))).toEqual(output);
  });

  it("projects admitted pointers into controlled evidence inputs without mutating baseline RunInputs", () => {
    const baseline = runInputs();
    const before = structuredClone(baseline);
    const augmentation = buildControlledRunInputsAugmentation({
      augmentationId: "augmentation_1",
      admissionSet: admissionSet(),
      baselineRunInputs: baseline,
      createdAt: CREATED_AT
    });

    expect(baseline).toEqual(before);
    expect(augmentation.mutatesBaselineRunInputs).toBe(false);
    expect(augmentation.writesArtifacts).toBe(false);
    expect(augmentation.closesObligations).toBe(false);
    expect(augmentation.admittedEvidencePointerIds).toEqual(["admitted_pointer_1"]);
    expect(augmentation.projectedEvidenceInputs).toEqual([
      {
        projectedEvidenceInputId: "projected_admitted_pointer_1",
        sourceAdmittedEvidencePointerId: "admitted_pointer_1",
        targetEvidenceId: "verification_runs",
        normalizedPath: "artifacts/verification-runs.json",
        authority: "A0",
        hashStrategy: "sha256",
        hashValue: "admitted_hash",
        byteSize: 128,
        projectionStatus: "projected"
      }
    ]);
  });

  it("rejects unsafe admitted pointer projection metadata", () => {
    const augmentation = buildControlledRunInputsAugmentation({
      augmentationId: "augmentation_1",
      admissionSet: admissionSet({
        admittedEvidencePointers: [
          admittedPointer({
            authority: "A2",
            runInputsProjection: {
              projectionKind: "metadata_only",
              mayConvertLater: true,
              mutatesRunInputs: true,
              writesVerdict: false,
              writesLedger: false,
              closesObligations: false,
              runsProofReevaluation: false
            }
          }) as ProofOwnedEvidenceAdmissionSet["admittedEvidencePointers"][number]
        ]
      }),
      baselineRunInputs: runInputs(),
      createdAt: CREATED_AT
    });

    expect(augmentation.projectedEvidenceInputs[0]?.projectionStatus).toBe("rejected");
    expect(buildControlledProofReevaluationDelta({
      baselineVerdictPreview: verdict("not_proven", "missing"),
      integratedVerdictPreview: verdict("not_proven", "missing"),
      augmentation
    }).rejectedProjectedEvidenceInputIds).toEqual(["projected_admitted_pointer_1"]);
  });

  it("rejects projection when required pointer metadata is missing or unsafe", () => {
    const unsafePointers = [
      admittedPointer({ targetEvidenceId: "Invalid Target" }),
      admittedPointer({ normalizedPath: "../escape.json" }),
      admittedPointer({ hashStrategy: "none" }),
      admittedPointer({ hashValue: "" }),
      admittedPointer({
        runInputsProjection: {
          projectionKind: "metadata_only",
          mayConvertLater: true,
          mutatesRunInputs: false,
          writesVerdict: true,
          writesLedger: false,
          closesObligations: false,
          runsProofReevaluation: false
        }
      })
    ];

    for (const unsafePointer of unsafePointers) {
      const augmentation = buildControlledRunInputsAugmentation({
        augmentationId: "augmentation_1",
        admissionSet: admissionSet({
          admittedEvidencePointers: [
            unsafePointer as ProofOwnedEvidenceAdmissionSet["admittedEvidencePointers"][number]
          ]
        }),
        baselineRunInputs: runInputs(),
        createdAt: CREATED_AT
      });

      expect(augmentation.projectedEvidenceInputs[0]?.projectionStatus).toBe("rejected");
    }
  });

  it("keeps every v0.98 proof boundary flag false", () => {
    expect(Object.values(controlledProofReevaluationBoundaryFlags()).every((value) => value === false)).toBe(true);
  });

  it("audit fails unsafe boundary flags without making metadata proof evidence", () => {
    const output = result({
      proofBoundary: {
        ...controlledProofReevaluationBoundaryFlags(),
        canWriteLedger: true as false
      }
    });
    const audit = auditControlledProofReevaluation(output);
    expect(audit.status).toBe("failed");
    expect(audit.invalidBoundaryFlagIds).toContain("canWriteLedger");
    expect(audit.proofBoundary.admissionSetIsProof).toBe(false);
  });

  it("audit reports raw content carriers as failed metadata", () => {
    const audit = auditControlledProofReevaluation({
      ...result(),
      rawContent: "not allowed"
    });

    expect(audit.status).toBe("failed");
    expect(audit.rawContentCarrierIds).toContain("$.rawContent");
    expect(audit.proofBoundary.rawContentAllowed).toBe(false);
  });
});
