import { describe, expect, it } from "vitest";
import {
  SIDECAR_ARTIFACT_PATHS,
  validateSidecarCheckInput,
  validateSidecarCheckOutput
} from "../../src/contracts/sidecar/sidecar-contracts.js";
import { buildSidecarResultFile } from "../../src/contracts/sidecar/sidecar-result-contracts.js";

const manifest = {
  version: "0.5" as const,
  taskId: "sidecar-run",
  normProfile: "software-completion-v0",
  mode: "controlled_mutation" as const,
  goal: "Fix the failing test.",
  workspace: ".",
  allowsMutation: true,
  verification: { required: true, commands: [["npm", "test"]] }
};

const telemetry = {
  taskTextBytes: 21,
  evidencePointerCount: 2,
  evidencePointerMetadataBytes: 211,
  declaredEvidenceContentBytes: 17,
  presentEvidenceCount: 1,
  missingEvidenceCount: 1,
  openObligationCount: 3,
  failedObligationCount: 1,
  proofGapCount: 4,
  reportArtifactBytes: 100,
  ledgerArtifactBytes: 200,
  contextBundleArtifactBytes: 300,
  fullContextEstimatedBytes: 338,
  minimalContextEstimatedBytes: 121,
  omittedEstimatedBytes: 217
};
const legacyTelemetryField = ["total", "EvidencePointerBytes"].join("");

function validationMetadata() {
  return {
    version: "0.8.1",
    ledger: {
      artifactPath: "ledger.json",
      schemaId: "https://normproof.local/schemas/ledger-v0.8.schema.json",
      schemaVersion: "0.8",
      validationStatus: "pass",
      errors: []
    },
    validationResults: [
      {
        artifactPath: "ledger.json",
        schemaId: "https://normproof.local/schemas/ledger-v0.8.schema.json",
        schemaVersion: "0.8",
        status: "pass",
        errors: []
      }
    ]
  };
}

function validLedger() {
  return {
    version: "0.8",
    runId: "sidecar-run",
    generatedAt: "2026-06-23T00:00:00.000Z",
    schemaContracts: validationMetadata(),
    evidenceRegistry: {
      version: "0.8",
      items: [],
      summary: {
        presentCount: 0,
        missingCount: 0,
        byAuthority: {}
      }
    },
    obligations: [],
    evidenceBindings: [],
    proofGaps: [],
    summary: {
      statusCounts: {},
      openCount: 0,
      failedCount: 0,
      proofGapCount: 0,
      obligationFirings: {}
    },
    derivation: {
      verdictStatus: "not_proven",
      ledgerStatus: "not_proven",
      inputVerdictStatus: "not_proven",
      blockingProblemCount: 0,
      failedBlockingObligationCount: 0,
      missingBlockingObligationCount: 0,
      blockingProofGapCount: 0,
      failedBlockingProofGapCount: 0,
      summary: "No blocking proof gaps."
    }
  };
}

function validEnforcement() {
  return {
    enforcementVersion: "0.10",
    runId: "sidecar-run",
    mode: "shadow",
    sourceVerdict: "not_proven",
    wouldBlock: true,
    didBlock: false,
    exitCode: 0,
    reason: "Shadow mode does not block.",
    openBlockingObligationCount: 0,
    openBlockingObligations: [],
    proofGapSummary: [],
    repairPlanAvailable: false,
    createdAt: "2026-06-23T00:00:00.000Z"
  };
}

function validOpenObligationsSummary() {
  return {
    summaryVersion: "0.10.1",
    runId: "sidecar-run",
    sourceVerdict: "not_proven",
    enforcementMode: "shadow",
    wouldBlock: true,
    didBlock: false,
    openBlockingObligationCount: 0,
    openBlockingObligations: [],
    topProofGaps: [],
    nextEvidenceNeeded: [],
    repairItemSummaries: [],
    artifactPaths: {
      verdict: "verdict.json",
      ledger: "ledger.json",
      enforcement: "enforcement.json",
      report: "report.md"
    },
    scopeHints: {
      capacityStatus: "healthy",
      totalGapsCount: 0,
      totalObligationsCount: 0,
      totalRepairItemsCount: 0,
      isTruncated: false,
      message: "No truncation."
    },
    tokenBudgetHint: {
      estimatedCategory: "low",
      recommendedLimit: 4000,
      contextSizeRecommendation: "Use compact context."
    },
    createdAt: "2026-06-23T00:00:00.000Z"
  };
}

function validSidecarOutput() {
  return {
    contract: {
      name: "normproof.sidecar.check-run",
      version: "0.22.0",
      compatibility: {
        hostNeutral: true,
        piShadowInternalsRequired: false,
        rawEvidenceContentRequired: false
      }
    },
    verdict: {
      runId: "sidecar-run",
      status: "not_proven",
      obligations: [],
      evidence: [],
      summary: "missing proof"
    },
    ledger: validLedger(),
    enforcement: validEnforcement(),
    openObligationsSummary: validOpenObligationsSummary(),
    artifactPaths: SIDECAR_ARTIFACT_PATHS,
    validationMetadata: validationMetadata(),
    contextCostTelemetry: telemetry,
    hostClaim: { completionClaimed: true, acceptedAsProof: false },
    errors: []
  };
}

describe("sidecar contracts", () => {
  it("validates host-neutral sidecar input without raw evidence content", () => {
    const input = validateSidecarCheckInput({
      runId: "sidecar-run",
      taskText: "Fix the failing test.",
      taskAllowsMutation: true,
      completionClaimed: true,
      taskManifest: manifest,
      evidences: {
        verification_exit_code: {
          id: "verification_exit_code",
          path: "evidence/verification-exit-code.txt",
          present: true,
          byteSize: 2,
          contentLoaded: false
        }
      }
    });

    expect(input.runId).toBe("sidecar-run");
    expect(input.completionClaimed).toBe(true);
    expect(input.evidences.verification_exit_code.byteSize).toBe(2);
  });

  it("rejects raw evidence content on sidecar input", () => {
    expect(() =>
      validateSidecarCheckInput({
        runId: "sidecar-run",
        taskText: "Fix the failing test.",
        taskAllowsMutation: true,
        completionClaimed: true,
        taskManifest: manifest,
        evidences: {},
        finalAnswerText: "host says complete"
      })
    ).toThrow("forbidden field");
  });

  it("rejects invalid task manifest mode on sidecar input", () => {
    expect(() =>
      validateSidecarCheckInput({
        runId: "sidecar-run",
        taskText: "Fix the failing test.",
        taskAllowsMutation: true,
        taskManifest: { ...manifest, mode: "unknown-mode" },
        evidences: {}
      })
    ).toThrow("taskManifest.mode");
  });

  it("preserves task manifest path constraints on sidecar input", () => {
    const input = validateSidecarCheckInput({
      runId: "sidecar-run",
      taskText: "Fix the failing test.",
      taskAllowsMutation: true,
      taskManifest: {
        ...manifest,
        constraints: {
          allowedPaths: ["src/**"],
          forbiddenPaths: ["dist/**"],
          includePatterns: ["src/**/*.ts"],
          excludePatterns: ["test/**/*.ts"]
        }
      },
      evidences: {}
    });

    expect(input.taskManifest?.constraints).toEqual({
      allowedPaths: ["src/**"],
      forbiddenPaths: ["dist/**"],
      includePatterns: ["src/**/*.ts"],
      excludePatterns: ["test/**/*.ts"]
    });
  });

  it("validates sidecar output with stable artifact paths and telemetry", () => {
    const output = validateSidecarCheckOutput(validSidecarOutput());

    expect(output.artifactPaths).toEqual(SIDECAR_ARTIFACT_PATHS);
    expect(output.artifactPaths.contextBundle).toBe("context-bundle.json");
    expect(output.contract.version).toBe("0.22.0");
    expect(output.contract.compatibility.hostNeutral).toBe(true);
    expect(output.contract.compatibility.piShadowInternalsRequired).toBe(false);
    expect(output.contract.compatibility.rawEvidenceContentRequired).toBe(false);
    expect(legacyTelemetryField in output.contextCostTelemetry).toBe(false);
    expect(output.contextCostTelemetry.evidencePointerMetadataBytes).toBe(211);
    expect(output.contextCostTelemetry.declaredEvidenceContentBytes).toBe(17);
    expect(output.contextCostTelemetry.reportArtifactBytes).toBe(100);
    expect(output.contextCostTelemetry.ledgerArtifactBytes).toBe(200);
    expect(output.contextCostTelemetry.contextBundleArtifactBytes).toBe(300);
    expect(output.contextCostTelemetry.omittedEstimatedBytes).toBe(217);
    expect("report" in output).toBe(false);
  });

  it("rejects stale and unknown sidecar contract versions deterministically", () => {
    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        contract: {
          ...validSidecarOutput().contract,
          version: "0.19"
        },
        artifactPaths: {
          verdict: "verdict.json",
          ledger: "ledger.json",
          enforcement: "enforcement.json",
          openObligationsSummary: "open-obligations-summary.json",
          report: "report.md",
          runTrace: "evidence/run-trace.jsonl"
        }
      })
    ).toThrow("contract.version must be 0.22.0");

    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        contract: {
          ...validSidecarOutput().contract,
          version: "9.99"
        }
      })
    ).toThrow("contract.version must be 0.22.0");
  });

  it("requires context-bundle.json in the current sidecar artifact shape", () => {
    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        artifactPaths: {
          verdict: "verdict.json",
          ledger: "ledger.json",
          enforcement: "enforcement.json",
          openObligationsSummary: "open-obligations-summary.json",
          report: "report.md",
          runTrace: "evidence/run-trace.jsonl"
        }
      })
    ).toThrow("artifactPaths.contextBundle must be context-bundle.json");
  });

  it("rejects stale artifact cost telemetry names", () => {
    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        contextCostTelemetry: {
          ...telemetry,
          reportBytes: 100
        }
      })
    ).toThrow("contextCostTelemetry contains unknown field");
  });

  it("rejects changed sidecar artifact paths", () => {
    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        artifactPaths: { ...SIDECAR_ARTIFACT_PATHS, ledger: "out/ledger.json" },
      })
    ).toThrow("artifactPaths.ledger");
  });

  it("rejects unknown sidecar artifact path keys", () => {
    expect(() =>
      validateSidecarCheckOutput({
        ...validSidecarOutput(),
        artifactPaths: { ...SIDECAR_ARTIFACT_PATHS, extra: "extra.json" },
      })
    ).toThrow("artifactPaths contains unknown field");
  });

  it("rejects malformed sidecar output artifacts and metadata", () => {
    const cases = [
      {
        label: "ledger",
        patch: {
          ledger: { ...validLedger(), evidenceRegistry: { version: "0.8", items: "invalid" } }
        }
      },
      {
        label: "enforcement",
        patch: {
          enforcement: { ...validEnforcement(), exitCode: "0" }
        }
      },
      {
        label: "openObligationsSummary",
        patch: {
          openObligationsSummary: { ...validOpenObligationsSummary(), nextEvidenceNeeded: "verification_output" }
        }
      },
      {
        label: "validationMetadata",
        patch: {
          validationMetadata: { ...validationMetadata(), validationResults: "pass" }
        }
      },
      {
        label: "hostClaim",
        patch: {
          hostClaim: { completionClaimed: true, acceptedAsProof: true }
        }
      }
    ];

    for (const entry of cases) {
      expect(() => validateSidecarCheckOutput({ ...validSidecarOutput(), ...entry.patch }), entry.label).toThrow();
    }
  });
});

describe("v0.32.3 - normReviewResult in sidecar contract", () => {
  it("SIDECAR_ARTIFACT_PATHS includes normReviewResult", () => {
    expect(SIDECAR_ARTIFACT_PATHS.normReviewResult).toBe("norm-review-result.json");
  });

  it("sidecar-result artifactPaths rejects stale output missing normReviewResult", () => {
    const invalidPaths = { ...SIDECAR_ARTIFACT_PATHS };
    delete (invalidPaths as Record<string, unknown>).normReviewResult;
    expect(() => validateSidecarCheckOutput({
      ...validSidecarOutput(),
      artifactPaths: invalidPaths
    })).toThrow();
  });

  it("sidecar-result does not contain normReviewResult body fields", () => {
    const output = validSidecarOutput();
    const json = JSON.stringify(output);
    expect(json).not.toContain("taskIrSummary");
    expect(json).not.toContain("artifactRequirementSummary");
    expect(json).not.toContain("gateSummary");
  });

  it("buildSidecarResultFile exposes audit paths only on request", () => {
    const output = validateSidecarCheckOutput(validSidecarOutput());
    const result = buildSidecarResultFile(output, [], { includeAuditArtifacts: true });
    expect(result.artifactPaths.normReviewResult).toBe("norm-review-result.json");
    const defaultResult = buildSidecarResultFile(output);
    expect(defaultResult.artifactPaths).not.toHaveProperty("normReviewResult");
    expect(defaultResult.artifactPaths).not.toHaveProperty("contextBundle");
    expect(defaultResult.artifactPaths).not.toHaveProperty("feedbackToNormProposal");
    expect(buildSidecarResultFile(null).artifactPaths).toEqual({ sidecarResult: "sidecar-result.json" });
  });

  it("buildSidecarResultFile does not inline NormReviewResult body fields", () => {
    const result = buildSidecarResultFile(null);
    const json = JSON.stringify(result);
    expect(json).not.toContain("taskIrSummary");
    expect(json).not.toContain("artifactRequirementSummary");
    expect(json).not.toContain("gateSummary");
    expect(json).not.toContain("proofSummary");
    expect(json).not.toContain("traceEventIds");
  });
});
