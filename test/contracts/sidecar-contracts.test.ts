import { describe, expect, it } from "vitest";
import {
  SIDECAR_ARTIFACT_PATHS,
  validateSidecarCheckInput,
  validateSidecarCheckOutput
} from "../../src/contracts/sidecar-contracts.js";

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
  reportBytes: 100,
  ledgerBytes: 200,
  fullContextEstimatedBytes: 338,
  minimalContextEstimatedBytes: 121,
  omittedEstimatedBytes: 217
};
const legacyTelemetryField = ["total", "EvidencePointerBytes"].join("");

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
    const output = validateSidecarCheckOutput({
      contract: {
        name: "normproof.sidecar.check-run",
        version: "0.19",
        compatibility: {
          hostNeutral: true,
          piShadowInternalsRequired: false,
          rawEvidenceContentRequired: false
        }
      },
      verdict: { runId: "sidecar-run", status: "not_proven", obligations: [], evidence: [], summary: "missing proof" },
      ledger: { schemaContracts: { version: "0.8.1", ledger: { artifactPath: "ledger.json", schemaId: "id", schemaVersion: "0.8" }, validationResults: [] } },
      enforcement: { mode: "shadow", exitCode: 0 },
      openObligationsSummary: { artifactPaths: SIDECAR_ARTIFACT_PATHS },
      artifactPaths: SIDECAR_ARTIFACT_PATHS,
      validationMetadata: {
        version: "0.8.1",
        ledger: { artifactPath: "ledger.json", schemaId: "id", schemaVersion: "0.8", validationStatus: "pass" },
        validationResults: []
      },
      contextCostTelemetry: telemetry,
      hostClaim: { completionClaimed: true, acceptedAsProof: false },
      errors: []
    });

    expect(output.artifactPaths).toEqual(SIDECAR_ARTIFACT_PATHS);
    expect(legacyTelemetryField in output.contextCostTelemetry).toBe(false);
    expect(output.contextCostTelemetry.evidencePointerMetadataBytes).toBe(211);
    expect(output.contextCostTelemetry.declaredEvidenceContentBytes).toBe(17);
    expect(output.contextCostTelemetry.omittedEstimatedBytes).toBe(217);
    expect("report" in output).toBe(false);
  });

  it("rejects changed sidecar artifact paths", () => {
    expect(() =>
      validateSidecarCheckOutput({
        contract: {
          name: "normproof.sidecar.check-run",
          version: "0.19",
          compatibility: {
            hostNeutral: true,
            piShadowInternalsRequired: false,
            rawEvidenceContentRequired: false
          }
        },
        verdict: {},
        ledger: {},
        enforcement: {},
        openObligationsSummary: {},
        artifactPaths: { ...SIDECAR_ARTIFACT_PATHS, ledger: "out/ledger.json" },
        validationMetadata: {
          version: "0.8.1",
          ledger: { artifactPath: "ledger.json", schemaId: "id", schemaVersion: "0.8" },
          validationResults: []
        },
        contextCostTelemetry: telemetry,
        hostClaim: { completionClaimed: false, acceptedAsProof: false },
        errors: []
      })
    ).toThrow("artifactPaths.ledger");
  });
});
