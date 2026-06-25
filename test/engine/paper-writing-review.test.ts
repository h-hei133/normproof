import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runSidecarCli } from "../../src/adapters/sidecar-file/cli.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import { compileNormProfile } from "../../src/engine/norm-engine.js";
import { loadNormProfile } from "../../src/manifest/norm-profile.js";
import { generateRepairPlan } from "../../src/policy/repair-plan.js";

type ReviewCaseExpected = {
  verdictStatus: "proven" | "not_proven" | "failed";
  proofGapEvidenceNames: string[];
  proofGapClaimIds: string[];
  nextActionKind: "none" | "provide-evidence" | "rerun-verification";
};

type ArtifactJson = Record<string, unknown>;

const casesDir = resolve("test/fixtures/v0.26-paper-writing-review/cases");
const requiredReviewObligations = [
  "major_claims_declared",
  "claim_evidence_map_present",
  "citations_bound_to_claims",
  "unsupported_claims_marked_not_proven",
  "limitations_present",
  "novelty_claim_marked_or_evidenced"
];

const reviewCases = [
  "sufficient-paper-review",
  "missing-claim-map",
  "citation-unbound",
  "citation-list-only",
  "unsupported-major-claim",
  "missing-limitations",
  "novelty-claim-unproven",
  "final-answer-only",
  "paper-draft-only"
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

function uniqueClaimIdsFromProofGaps(artifact: ArtifactJson): string[] {
  const gaps = artifact.proofGaps;
  expect(Array.isArray(gaps)).toBe(true);
  return [...new Set((gaps as Array<Record<string, unknown>>)
    .map((gap) => gap.claimId)
    .filter((value): value is string => typeof value === "string"))].sort();
}

function contextBundleProofGapEvidence(artifact: ArtifactJson): string[] {
  const cards = artifact.proofGapCards;
  expect(Array.isArray(cards)).toBe(true);
  return [...new Set((cards as Array<Record<string, unknown>>)
    .map((card) => card.requiredEvidence)
    .filter((value): value is string => typeof value === "string"))].sort();
}

function contextBundleProofGapClaimIds(artifact: ArtifactJson): string[] {
  const cards = artifact.proofGapCards;
  expect(Array.isArray(cards)).toBe(true);
  return [...new Set((cards as Array<Record<string, unknown>>)
    .map((card) => card.claimId)
    .filter((value): value is string => typeof value === "string"))].sort();
}

async function runReviewCase(caseId: string) {
  const caseDir = join(casesDir, caseId);
  const outputDir = await mkdtemp(join(tmpdir(), `normproof-paper-${caseId}-`));
  const expected = await readJson<ReviewCaseExpected>(join(caseDir, "expected.json"));
  const cliResult = await runSidecarCli({
    inputPath: join(caseDir, "sidecar-input.json"),
    outputDir
  });
  const result = await readJson(join(outputDir, "sidecar-result.json"));
  const ledger = await readJson(join(outputDir, "ledger.json"));
  const bundle = await readJson(join(outputDir, "context-bundle.json"));
  return { outputDir, expected, cliResult, result, ledger, bundle };
}

describe("paper-writing-review-v0 norm pack", () => {
  it("loads and compiles review-only obligations from the isolated profile", async () => {
    const profile = await loadNormProfile("paper-writing-review-v0");
    expect(profile.id).toBe("paper-writing-review-v0");
    expect(profile.obligationTemplates.map((template) => template.id)).toEqual(requiredReviewObligations);
    expect(profile.obligationTemplates.every((template) => template.requiredAuthority === "A0")).toBe(true);

    const compiled = compileNormProfile(profile, {
      version: "0.5",
      taskId: "paper-writing-review-compile",
      normProfile: "paper-writing-review-v0",
      mode: "read_only",
      goal: "Review the supplied paper writing evidence without writing a paper.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] }
    });

    expect(compiled.profile).toEqual({ id: "paper-writing-review-v0", version: "0" });
    expect(compiled.obligations.map((obligation) => obligation.id)).toEqual(requiredReviewObligations);
    expect(compiled.obligations.map((obligation) => obligation.closureId)).toEqual([
      "paper_writing_major_claims",
      "paper_writing_claim_evidence_map",
      "paper_writing_citations_bound",
      "paper_writing_claim_evidence_map",
      "paper_writing_review_evidence",
      "paper_writing_novelty_claims"
    ]);
  });

  it("runs review fixtures through the public sidecar file contract", async () => {
    for (const caseId of reviewCases) {
      const { outputDir, expected, cliResult, result, ledger, bundle } = await runReviewCase(caseId);
      try {
        expect(cliResult.exitCode, caseId).toBe(0);
        expect(result.verdictStatus, caseId).toBe(expected.verdictStatus);
        expect((ledger.normProfile as Record<string, unknown>).id, caseId).toBe("paper-writing-review-v0");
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

        const ledgerClaimIds = uniqueClaimIdsFromProofGaps(ledger);
        const bundleClaimIds = contextBundleProofGapClaimIds(bundle);
        for (const claimId of expected.proofGapClaimIds) {
          expect(ledgerClaimIds, `${caseId}: ledger claim identity`).toContain(claimId);
          expect(bundleClaimIds, `${caseId}: bundle claim identity`).toContain(claimId);
          expect(
            ((bundle.nextActionRequest as Record<string, unknown>).requestedClaimIds as string[]) ?? [],
            `${caseId}: next action claim identity`
          ).toContain(claimId);
        }
      } finally {
        await rm(outputDir, { recursive: true, force: true });
      }
    }
  });

  it("projects compact claim binding metadata through paper review artifacts", async () => {
    const { outputDir, ledger, bundle } = await runReviewCase("unsupported-major-claim");
    try {
      expect(ledger.claimBindings).toContainEqual(
        expect.objectContaining({
          claimId: "claim_main_result",
          claimType: "major",
          domain: "paper-writing-review",
          supportStatus: "unsupported",
          requiredEvidenceIds: ["source_snippets"],
          providedEvidenceIds: ["source_snippets"],
          missingEvidenceIds: [],
          bindingStatus: "unsupported",
          linkedObligationIds: ["claim_evidence_map_present"]
        })
      );
      expect(ledger.proofGaps).toContainEqual(
        expect.objectContaining({
          obligationId: "claim_evidence_map_present",
          claimId: "claim_main_result",
          requiredEvidenceId: "source_snippets"
        })
      );
      expect(bundle.claimCards).toContainEqual(
        expect.objectContaining({
          claimId: "claim_main_result",
          claimType: "major",
          domain: "paper-writing-review",
          supportStatus: "unsupported",
          requiredEvidence: ["source_snippets"],
          missingEvidence: [],
          linkedObligationIds: ["claim_evidence_map_present"],
          terminalBlocking: true
        })
      );
      expect(bundle.proofGapCards).toContainEqual(
        expect.objectContaining({
          claimId: "claim_main_result",
          requiredEvidence: "source_snippets"
        })
      );
      expect((bundle.nextActionRequest as Record<string, unknown>).requestedClaimIds).toContain("claim_main_result");
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("preserves paper claim identity and concrete evidence names in repair plans", async () => {
    const { outputDir, ledger } = await runReviewCase("unsupported-major-claim");
    try {
      const repairPlan = generateRepairPlan(ledger as ProofObligationLedger, {
        createdAt: "2026-06-25T00:00:00.000Z"
      });

      expect(repairPlan.items).toContainEqual(
        expect.objectContaining({
          claimId: "claim_main_result",
          nextEvidenceNeeded: expect.stringContaining("source_snippets")
        })
      );
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });

  it("keeps paper review sidecar-result.json and context-bundle.json metadata-only", async () => {
    const { outputDir, result, bundle } = await runReviewCase("sufficient-paper-review");
    try {
      const serialized = `${JSON.stringify(result)}\n${JSON.stringify(bundle)}`;
      expect(serialized).not.toContain("RAW_PAPER_BODY_SENTINEL");
      expect(serialized).not.toContain("RAW_SOURCE_SNIPPET_SENTINEL");
      expect(serialized).not.toContain("RAW_REVIEW_NOTE_SENTINEL");
      expect(serialized).not.toContain("Host final answer body should not prove this review");
    } finally {
      await rm(outputDir, { recursive: true, force: true });
    }
  });
});
