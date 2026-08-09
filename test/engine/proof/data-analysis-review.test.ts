import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import { compileNormProfile } from "../../../src/engine/proof/norm-engine.js";
import { loadNormProfile } from "../../../src/manifest/norm-profile.js";

type ReviewCaseExpected = {
  verdictStatus: "proven" | "not_proven" | "failed";
  proofGapEvidenceNames: string[];
  nextActionKind: "none" | "provide-evidence" | "rerun-verification";
};

type ArtifactJson = Record<string, unknown>;

const casesDir = resolve("test/fixtures/v0.24-data-analysis-review/cases");
const requiredReviewObligations = [
  "input_data_declared",
  "data_dictionary_present",
  "missing_value_policy_declared",
  "analysis_steps_reproducible",
  "claims_trace_to_data",
  "causal_claims_marked_or_rejected"
];

const reviewCases = [
  "sufficient-provenance-review",
  "missing-dataset-declaration",
  "missing-data-dictionary",
  "missing-value-policy",
  "unsupported-numeric-claim",
  "unsupported-causal-claim",
  "final-answer-only",
  "analysis-report-only"
];

async function readJson<T = ArtifactJson>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

function uniqueEvidenceFromProofGaps(artifact: ArtifactJson): string[] {
  const gaps = artifact.proofGaps;
  expect(Array.isArray(gaps)).toBe(true);
  return [...new Set((gaps as Array<Record<string, unknown>>)
    .flatMap((gap) => {
      if (Array.isArray(gap.requiredEvidenceIds)) return gap.requiredEvidenceIds;
      return [gap.requiredEvidenceId ?? gap.requiredEvidenceKind ?? gap.evidenceId];
    })
    .filter((value): value is string => typeof value === "string"))].sort();
}

function contextBundleProofGapEvidence(artifact: ArtifactJson): string[] {
  const cards = artifact.proofGapCards;
  expect(Array.isArray(cards)).toBe(true);
  return [...new Set((cards as Array<Record<string, unknown>>)
    .map((card) => card.requiredEvidence)
    .filter((value): value is string => typeof value === "string"))].sort();
}

async function runReviewCase(caseId: string) {
  const caseDir = join(casesDir, caseId);
  const outputDir = await mkdtemp(join(tmpdir(), `normproof-${caseId}-`));
  const expected = await readJson<ReviewCaseExpected>(join(caseDir, "expected.json"));
  const cliResult = await runSidecarCli({
    inputPath: join(caseDir, "sidecar-input.json"),
    outputDir,
    // These fixtures assert on the context bundle, which is an audit artifact and therefore not
    // written by the default judgement path.
    includeAuditArtifacts: true
  });
  const result = await readJson(join(outputDir, "sidecar-result.json"));
  const ledger = await readJson(join(outputDir, "ledger.json"));
  const bundle = await readJson(join(outputDir, "context-bundle.json"));
  return { outputDir, expected, cliResult, result, ledger, bundle };
}

describe("data-analysis-review-v0 norm pack", () => {
  it("loads and compiles review-only obligations from the isolated profile", async () => {
    const profile = await loadNormProfile("data-analysis-review-v0");
    expect(profile.id).toBe("data-analysis-review-v0");
    expect(profile.obligationTemplates.map((template) => template.id)).toEqual(requiredReviewObligations);
    expect(profile.obligationTemplates.every((template) => template.requiredAuthority === "A0")).toBe(true);

    const compiled = compileNormProfile(profile, {
      version: "0.5",
      taskId: "data-analysis-review-compile",
      normProfile: "data-analysis-review-v0",
      mode: "read_only",
      goal: "Review the supplied data analysis evidence.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    });

    expect(compiled.profile).toEqual({ id: "data-analysis-review-v0", version: "0" });
    expect(compiled.obligations.map((obligation) => obligation.id)).toEqual(requiredReviewObligations);
    expect(compiled.obligations.map((obligation) => obligation.closureId)).toEqual([
      "data_analysis_review_evidence",
      "data_analysis_review_evidence",
      "data_analysis_review_evidence",
      "data_analysis_review_evidence",
      "data_analysis_claim_map",
      "data_analysis_causal_claims"
    ]);
  });

  it("runs review fixtures through the public sidecar file contract", async () => {
    for (const caseId of reviewCases) {
      const { outputDir, expected, cliResult, result, ledger, bundle } = await runReviewCase(caseId);
      try {
        // The exit code reports the verdict: 0 proven, 2 not proven, 1 could not judge.
        expect(cliResult.exitCode, caseId).toBe(expected.verdictStatus === "proven" ? 0 : 2);
        expect(result.verdictStatus, caseId).toBe(expected.verdictStatus);
        expect((ledger.normProfile as Record<string, unknown>).id, caseId).toBe("data-analysis-review-v0");
        expect((bundle.nextActionRequest as Record<string, unknown>).kind, caseId).toBe(expected.nextActionKind);

        const ledgerEvidence = uniqueEvidenceFromProofGaps(ledger);
        const bundleEvidence = contextBundleProofGapEvidence(bundle);
        for (const evidenceName of expected.proofGapEvidenceNames) {
          expect(ledgerEvidence, `${caseId}: ledger evidence identity`).toContain(evidenceName);
          expect(bundleEvidence, `${caseId}: bundle evidence identity`).toContain(evidenceName);
          expect(
            ((bundle.nextActionRequest as Record<string, unknown>).requestedEvidence as string[]) ?? [],
            `${caseId}: next action evidence identity`
          ).toContain(evidenceName);
        }
      } finally {
        await rm(outputDir, { recursive: true, force: true });
      }
    }
  });

  it("does not put raw dataset content in sidecar-result.json or context-bundle.json", async () => {
    const { outputDir, result, bundle } = await runReviewCase("sufficient-provenance-review");
    try {
      const serialized = `${JSON.stringify(result)}\n${JSON.stringify(bundle)}`;
      expect(serialized).not.toContain("RAW_DATASET_SENTINEL");
      expect(serialized).not.toContain("dataset rows should never be copied");
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("projects generic claim binding metadata through review artifacts", async () => {
    const { outputDir, ledger, bundle } = await runReviewCase("unsupported-numeric-claim");
    try {
      expect(ledger.claimBindings).toContainEqual(
        expect.objectContaining({
          claimId: "claim_revenue_change",
          claimType: "numeric",
          domain: "data-analysis-review",
          supportStatus: "unsupported",
          requiredEvidenceIds: ["calculation_artifact"],
          providedEvidenceIds: [],
          missingEvidenceIds: ["calculation_artifact"],
          bindingStatus: "missing",
          linkedObligationIds: ["claims_trace_to_data"]
        })
      );
      expect(ledger.proofGaps).toContainEqual(
        expect.objectContaining({
          obligationId: "claims_trace_to_data",
          claimId: "claim_revenue_change",
          requiredEvidenceId: "calculation_artifact"
        })
      );
      expect(bundle.claimCards).toContainEqual(
        expect.objectContaining({
          claimId: "claim_revenue_change",
          claimType: "numeric",
          domain: "data-analysis-review",
          supportStatus: "unsupported",
          requiredEvidence: ["calculation_artifact"],
          missingEvidence: ["calculation_artifact"],
          linkedObligationIds: ["claims_trace_to_data"],
          terminalBlocking: true
        })
      );
      expect(bundle.proofGapCards).toContainEqual(
        expect.objectContaining({
          claimId: "claim_revenue_change",
          requiredEvidence: "calculation_artifact"
        })
      );
      expect((bundle.nextActionRequest as Record<string, unknown>).requestedClaimIds).toContain(
        "claim_revenue_change"
      );
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});
