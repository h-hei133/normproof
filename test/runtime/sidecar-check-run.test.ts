import { describe, expect, it } from "vitest";
import { runSidecarCheck, buildContextCostTelemetry } from "../../src/runtime/sidecar-check-run.js";
import { runCheckFlow } from "../../src/runtime/check-run.js";
import { validateContextBundleOutput } from "../../src/runtime/context-bundle.js";
import type { EvidenceContentReader, EvidenceMap } from "../../src/contracts/base/types.js";
import { logger } from "../../src/utils/event-logger.js";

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
const legacyTelemetryField = ["total", "EvidencePointerBytes"].join("");

function pointer(id: string, present: boolean, byteSize: number) {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize,
    contentLoaded: false
  };
}

function pointerMetadataBytes(evidence: ReturnType<typeof pointer>): number {
  return Buffer.byteLength(
    JSON.stringify({
      id: evidence.id,
      path: evidence.path,
      present: evidence.present,
      byteSize: evidence.byteSize,
      contentLoaded: evidence.contentLoaded
    }),
    "utf8"
  );
}

describe("sidecar check-run", () => {
  it("keeps a host completion claim from deciding the terminal verdict", async () => {
    const writtenFiles = new Map<string, string>();
    const reader: EvidenceContentReader = async (evidence) => {
      if (evidence.id === "host_final_answer") {
        return { content: "Completed the task." };
      }
      return { content: null, error: "not available" };
    };

    const output = await runSidecarCheck(
      {
        runId: "sidecar-claim-only",
        taskText: "Fix the failing test.",
        taskAllowsMutation: true,
        completionClaimed: true,
        taskManifest: { ...manifest, taskId: "sidecar-claim-only" },
        evidences: {
          host_final_answer: pointer("host_final_answer", true, 19)
        }
      },
      {
        reader,
        artifactWriter: async (path, content) => {
          writtenFiles.set(path, content);
        },
        logger
      },
      // This case asserts on the context bundle and norm review result, which are audit artifacts
      // and therefore not written by the default judgement path.
      { includeAuditArtifacts: true }
    );

    expect(output.hostClaim).toEqual({ completionClaimed: true, acceptedAsProof: false });
    expect(output.verdict.status).toBe("not_proven");
    expect(output.enforcement.sourceVerdict).toBe("not_proven");
    expect(output.artifactPaths.ledger).toBe("ledger.json");
    expect(output.artifactPaths.openObligationsSummary).toBe("open-obligations-summary.json");
    expect(output.artifactPaths.contextBundle).toBe("context-bundle.json");
    expect(output.contextCostTelemetry.evidencePointerCount).toBe(1);
    expect(writtenFiles.has("report.md")).toBe(true);
    expect(writtenFiles.has("context-bundle.json")).toBe(true);
    const normReviewResult = JSON.parse(writtenFiles.get("norm-review-result.json") ?? "{}") as {
      taskWorkspace?: { artifactIndex?: Array<{ artifactId: string }> };
      contextSelection?: { selectedCards?: Array<{ reasonCode: string; sourceArtifactId: string }> };
    };
    expect(normReviewResult.taskWorkspace?.artifactIndex?.length).toBeGreaterThan(0);
    expect(normReviewResult.contextSelection?.selectedCards?.some((card) => card.reasonCode === "terminal_blocking_gap")).toBe(true);
    expect(output.contextCostTelemetry.contextBundleArtifactBytes).toBe(
      Buffer.byteLength(writtenFiles.get("context-bundle.json") ?? "", "utf8")
    );
    const bundle = validateContextBundleOutput(JSON.parse(writtenFiles.get("context-bundle.json") ?? "{}"));
    expect(bundle.bundleMode).toBe("blocking-only");
    expect(bundle.terminalVerdictStatus).toBe(output.verdict.status);
    expect("report" in output).toBe(false);
  });

  it("returns proven when valid deterministic evidence closes required obligations", async () => {
    const contentById: Record<string, string> = {
      host_final_answer: "Changed src/add.ts and ran npm test.",
      changed_files: "src/add.ts\n",
      verification_command: "npm test\n",
      verification_exit_code: "0\n",
      verification_output: "tests passed\n"
    };
    const evidences: EvidenceMap = Object.fromEntries(
      Object.entries(contentById).map(([id, content]) => [id, pointer(id, true, Buffer.byteLength(content, "utf8"))])
    );
    const reader: EvidenceContentReader = async (evidence) => {
      return { content: contentById[evidence.id] ?? null, error: contentById[evidence.id] ? undefined : "missing" };
    };

    const output = await runSidecarCheck(
      {
        runId: "sidecar-proven",
        taskText: "Fix the failing test.",
        taskAllowsMutation: true,
        completionClaimed: true,
        taskManifest: { ...manifest, taskId: "sidecar-proven" },
        evidences
      },
      {
        reader,
        artifactWriter: async () => {},
        logger
      }
    );

    expect(output.verdict.status).toBe("proven");
    expect(output.hostClaim.acceptedAsProof).toBe(false);
    expect(output.validationMetadata.validationResults).toContainEqual(
      expect.objectContaining({ artifactPath: "ledger.json", status: "pass" })
    );
    expect(output.contextCostTelemetry.proofGapCount).toBe(output.ledger.summary.proofGapCount);
  });

  it("computes context cost telemetry from metadata without an evidence reader", () => {
    const evidences = {
      host_final_answer: pointer("host_final_answer", true, 120),
      verification_output: pointer("verification_output", false, 0),
      verification_exit_code: pointer("verification_exit_code", true, 2)
    };

    const telemetry = buildContextCostTelemetry({
      taskText: "Fix the failing test.",
      evidences,
      ledger: {
        summary: { openCount: 2, failedCount: 1, proofGapCount: 3 },
        proofGaps: [
          { obligationId: "verification_passed", kind: "missing_evidence", reason: "missing", requiredEvidenceKind: "verification_output" }
        ]
      },
      openObligationsSummary: { nextEvidenceNeeded: ["verification_output"] },
      artifactByteSizes: {
        "ledger.json": 400,
        "report.md": 250,
        "context-bundle.json": 600
      }
    });

    expect(telemetry).toMatchObject({
      evidencePointerCount: 3,
      declaredEvidenceContentBytes: 122,
      presentEvidenceCount: 2,
      missingEvidenceCount: 1,
      openObligationCount: 2,
      failedObligationCount: 1,
      proofGapCount: 3,
      ledgerArtifactBytes: 400,
      reportArtifactBytes: 250,
      contextBundleArtifactBytes: 600
    });
    const expectedPointerMetadataBytes = Object.values(evidences).reduce(
      (sum, evidence) => sum + pointerMetadataBytes(evidence),
      0
    );
    expect(telemetry.evidencePointerMetadataBytes).toBe(expectedPointerMetadataBytes);
    expect(legacyTelemetryField in telemetry).toBe(false);
    expect(telemetry.fullContextEstimatedBytes).toBeGreaterThan(telemetry.minimalContextEstimatedBytes);
    expect(telemetry.omittedEstimatedBytes).toBe(
      telemetry.fullContextEstimatedBytes - telemetry.minimalContextEstimatedBytes
    );
  });

  it("does not let telemetry change the underlying terminal verdict", async () => {
    const evidences = {
      host_final_answer: pointer("host_final_answer", true, 19)
    };
    const reader: EvidenceContentReader = async (evidence) => {
      if (evidence.id === "host_final_answer") {
        return { content: "Completed the task." };
      }
      return { content: null, error: "not available" };
    };
    const taskManifest = { ...manifest, taskId: "sidecar-telemetry-verdict" };
    const common = {
      runId: "sidecar-telemetry-verdict",
      taskText: "Fix the failing test.",
      taskAllowsMutation: true,
      evidences
    };

    const direct = await runCheckFlow({
      ...common,
      manifestText: JSON.stringify(taskManifest),
      reader,
      artifactWriter: async () => {},
      logger
    });
    const sidecar = await runSidecarCheck(
      {
        ...common,
        taskManifest,
        completionClaimed: true
      },
      {
        reader,
        artifactWriter: async () => {},
        logger
      }
    );

    expect(sidecar.verdict.status).toBe(direct.verdict.status);
    expect(sidecar.ledger.derivation).toEqual(direct.ledger.derivation);
    expect(sidecar.contextCostTelemetry.fullContextEstimatedBytes).toBeGreaterThan(0);
  });

  it("does not use context-bundle.json as proof evidence", async () => {
    const reader: EvidenceContentReader = async (evidence) => {
      if (evidence.id === "host_final_answer") {
        return { content: "Completed the task." };
      }
      if (evidence.id === "context_bundle") {
        return { content: JSON.stringify({ terminalVerdictStatus: "proven" }) };
      }
      return { content: null, error: "not available" };
    };
    const taskManifest = { ...manifest, taskId: "sidecar-context-bundle-evidence" };
    const common = {
      runId: "sidecar-context-bundle-evidence",
      taskText: "Fix the failing test.",
      taskAllowsMutation: true,
      completionClaimed: true,
      taskManifest
    };

    const withoutBundleEvidence = await runSidecarCheck(
      {
        ...common,
        evidences: {
          host_final_answer: pointer("host_final_answer", true, 19)
        }
      },
      {
        reader,
        artifactWriter: async () => {},
        logger
      }
    );
    const withBundleEvidence = await runSidecarCheck(
      {
        ...common,
        evidences: {
          host_final_answer: pointer("host_final_answer", true, 19),
          context_bundle: {
            ...pointer("context_bundle", true, 35),
            path: "context-bundle.json"
          }
        }
      },
      {
        reader,
        artifactWriter: async () => {},
        logger
      }
    );

    expect(withBundleEvidence.verdict.status).toBe("not_proven");
    expect(withBundleEvidence.verdict.status).toBe(withoutBundleEvidence.verdict.status);
    expect(withBundleEvidence.ledger.derivation).toEqual(withoutBundleEvidence.ledger.derivation);
    expect(withBundleEvidence.ledger.obligations).toEqual(withoutBundleEvidence.ledger.obligations);
    expect(withBundleEvidence.ledger.proofGaps).toEqual(withoutBundleEvidence.ledger.proofGaps);
  });
});
