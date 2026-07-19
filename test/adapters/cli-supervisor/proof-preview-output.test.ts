import { describe, expect, it } from "vitest";
import type { SupervisorProofPreviewResult } from "../../../src/adapters/cli-supervisor/proof-preview/execution.js";
import { renderSupervisorProofPreviewResult } from "../../../src/adapters/cli-supervisor/proof-preview/output.js";

function evaluated(): SupervisorProofPreviewResult {
  return {
    operation: "proof_preview",
    status: "evaluated",
    reason: null,
    message: "proof preview evaluated in memory",
    previewId: `proof_preview_${"a".repeat(64)}`,
    runId: "run_preview_output",
    admissionSourceId: `supervisor_admission_source_${"b".repeat(64)}`,
    admissionAttemptId: "evidence_admission_attempt_output",
    projectedEvidenceCount: 3,
    blockedEvidenceCount: 0,
    baselineVerdictStatus: "not_proven",
    integratedVerdictStatus: "proven",
    newlySatisfiedObligationIds: Array.from(
      { length: 80 },
      (_, index) => `obligation_${String(79 - index).padStart(3, "0")}`
    ),
    stillOpenObligationIds: ["zeta", "alpha"],
    regressedObligationIds: [],
    previewAuditStatus: "passed",
    canonicalDurableFailureReason: null,
    mutationPerformed: false,
    proofArtifactsWritten: false,
    finalizationAllowed: false,
    quarantineRequired: false
  };
}

describe("Supervisor proof preview output", () => {
  it("renders only bounded sorted non-proof summary fields", () => {
    const output = renderSupervisorProofPreviewResult(evaluated());
    const lines = output.split("\n");
    const newlySatisfied = lines.find((line) =>
      line.startsWith("newlySatisfiedObligationIds="))!
      .slice("newlySatisfiedObligationIds=".length)
      .split(",")
      .filter(Boolean);

    expect(lines).toEqual(expect.arrayContaining([
      "normproof proof preview",
      "previewStatus=evaluated",
      `previewId=proof_preview_${"a".repeat(64)}`,
      "runId=run_preview_output",
      `admissionSourceId=supervisor_admission_source_${"b".repeat(64)}`,
      "admissionAttemptId=evidence_admission_attempt_output",
      "projectedEvidenceCount=3",
      "blockedEvidenceCount=0",
      "baselineVerdictStatus=not_proven",
      "integratedVerdictStatus=proven",
      "stillOpenObligationIds=alpha,zeta",
      "regressedObligationIds=",
      "previewAuditStatus=passed",
      "mutationPerformed=false",
      "proofArtifactsWritten=false",
      "finalizationAllowed=false",
      "quarantineRequired=false"
    ]));
    expect(newlySatisfied).toHaveLength(64);
    expect(newlySatisfied).toEqual([...newlySatisfied].sort());
    expect(output.length).toBeLessThan(8_192);
    for (const forbidden of [
      "raw evidence",
      "stdout content",
      "stderr content",
      "taskText=",
      "evidences=",
      "verdict={",
      "ledger={",
      "hashValue=",
      "normalizedPath="
    ]) {
      expect(output).not.toContain(forbidden);
    }
  });

  it("renders a bounded failure without internal diagnostics", () => {
    const output = renderSupervisorProofPreviewResult({
      ...evaluated(),
      status: "failed",
      reason: "proof_evaluation_failed",
      message: "raw internal detail",
      previewId: null,
      baselineVerdictStatus: null,
      integratedVerdictStatus: null,
      newlySatisfiedObligationIds: [],
      stillOpenObligationIds: [],
      regressedObligationIds: [],
      previewAuditStatus: "not_run"
    });

    expect(output).toContain("previewReason=proof_evaluation_failed");
    expect(output).not.toContain("raw internal detail");
  });

  it("enforces a hard UTF-8 byte limit for oversized identities", () => {
    const oversized = "界".repeat(100_000);
    const output = renderSupervisorProofPreviewResult({
      ...evaluated(),
      previewId: oversized,
      runId: oversized,
      admissionSourceId: oversized,
      admissionAttemptId: oversized,
      newlySatisfiedObligationIds: [oversized],
      stillOpenObligationIds: [oversized],
      regressedObligationIds: [oversized]
    });

    expect(Buffer.byteLength(output, "utf8")).toBeLessThanOrEqual(8_192);
    expect(output).toContain("proofArtifactsWritten=false");
    expect(output).toContain("finalizationAllowed=false");
  });
});
