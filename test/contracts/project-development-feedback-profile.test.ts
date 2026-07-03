import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  parseProjectDevelopmentFeedbackProfileText,
  validateProjectDevelopmentFeedbackProfile
} from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import { HOST_FEEDBACK_CONTRACT_VERSION } from "../../src/contracts/proof/host-feedback-contracts.js";

const repoRoot = resolve(".");
const profilePath = "norm-packs/project-development-v0/feedback-profile.json";
const rawCommandOutputSentinel = String.fromCodePoint(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

async function readProfile() {
  const text = await readFile(resolve(profilePath), "utf8");
  return parseProjectDevelopmentFeedbackProfileText(text);
}

function collectRequiredEvidence(value: unknown, output: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectRequiredEvidence(item, output);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value)) {
    if (key === "requiredEvidence") {
      if (typeof nested === "string") output.add(nested);
      if (Array.isArray(nested)) {
        for (const item of nested) {
          if (typeof item === "string") output.add(item);
        }
      }
    }
    collectRequiredEvidence(nested, output);
  }
}

async function generatedArtifactDirs(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true }).catch((error: unknown) => {
    throw new Error(`Expected tracked generated artifacts at ${root}; run benchmark commands explicitly if they are missing. Cause: ${String(error)}`);
  });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => join(root, entry.name, "artifacts")).sort();
}

describe("v0.45 - project development feedback profile", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-profile.test.ts"), "utf8");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("validates the metadata-only project development feedback profile", async () => {
    const profile = await readProfile();
    expect(profile.profileVersion).toBe("0.45");
    expect(profile.profileId).toBe(PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID);
    expect(profile.domain).toBe("project-development");
    expect(profile.status).toBe("profile_only");
    expect(profile.hostFeedbackContractVersion).toBe("0.44.1");
    expect(HOST_FEEDBACK_CONTRACT_VERSION).toBe("0.44.1");
    expect(profile.noRuntimeProofBehavior).toBe(true);
    expect(profile.currentBenchmarkTotalsUnchanged).toBe(true);

    expect(profile.obligations.map((obligation) => obligation.id)).toEqual([
      "goal_understood",
      "scope_bounded",
      "changed_files_declared",
      "contract_impact_checked",
      "test_plan_declared",
      "typecheck_evidence_present",
      "test_evidence_present",
      "benchmark_evidence_present",
      "public_artifact_impact_checked",
      "proof_surface_unchanged_or_declared",
      "diff_reviewed",
      "known_notes_reported",
      "commit_readiness_declared"
    ]);

    const evidenceIds = new Set(profile.evidenceRequirements.map((requirement) => requirement.id));
    const templateIds = new Set(profile.feedbackTemplates.map((template) => template.id));
    const obligationIds = new Set(profile.obligations.map((obligation) => obligation.id));

    for (const obligation of profile.obligations) {
      expect(obligation.currentEnforcement).toBe("none");
      for (const evidenceRequirementId of obligation.evidenceRequirementIds) {
        expect(evidenceIds.has(evidenceRequirementId), `${obligation.id} evidence ${evidenceRequirementId}`).toBe(true);
      }
      for (const feedbackTemplateId of obligation.feedbackTemplateIds) {
        expect(templateIds.has(feedbackTemplateId), `${obligation.id} template ${feedbackTemplateId}`).toBe(true);
      }
    }

    for (const requirement of profile.evidenceRequirements) {
      expect(requirement.compactOnly).toBe(true);
      expect(requirement.rawContentAllowed).toBe(false);
    }

    for (const template of profile.feedbackTemplates) {
      const obligation = profile.obligations.find((candidate) => candidate.id === template.obligationId);
      expect(obligationIds.has(template.obligationId), `${template.id} obligation ${template.obligationId}`).toBe(true);
      expect(template.severity, `${template.id} severity`).toBe(obligation?.severity);
      for (const missingEvidenceId of template.missingEvidenceIds) {
        expect(evidenceIds.has(missingEvidenceId), `${template.id} missing evidence ${missingEvidenceId}`).toBe(true);
      }
    }
  });

  it("rejects raw content sentinel strings", async () => {
    const profile = await readProfile();
    const bad = {
      ...profile,
      feedbackTemplates: [
        {
          ...profile.feedbackTemplates[0],
          message: rawCommandOutputSentinel
        },
        ...profile.feedbackTemplates.slice(1)
      ]
    };
    expect(() => validateProjectDevelopmentFeedbackProfile(bad)).toThrow("raw content sentinel");
  });

  it("rejects linkage to missing compact evidence requirements", async () => {
    const profile = await readProfile();
    const bad = {
      ...profile,
      obligations: [
        {
          ...profile.obligations[0],
          evidenceRequirementIds: ["missing_compact_evidence"]
        },
        ...profile.obligations.slice(1)
      ]
    };
    expect(() => validateProjectDevelopmentFeedbackProfile(bad)).toThrow("unknown evidence requirement");
  });

  it("rejects feedback templates whose severity differs from the target obligation severity", async () => {
    const profile = await readProfile();
    const bad = {
      ...profile,
      feedbackTemplates: [
        {
          ...profile.feedbackTemplates[0],
          severity: "info"
        },
        ...profile.feedbackTemplates.slice(1)
      ]
    };
    expect(() => validateProjectDevelopmentFeedbackProfile(bad)).toThrow("severity must match target obligation");
  });

  it("does not enter tracked benchmark ledger or context-bundle proof surfaces", async () => {
    const profile = await readProfile();
    const forbiddenIds = new Set([
      profile.profileId,
      ...profile.obligations.map((obligation) => obligation.id),
      ...profile.evidenceRequirements.map((requirement) => requirement.id),
      ...profile.feedbackTemplates.map((template) => template.id)
    ]);

    const artifactDirs = [
      ...(await generatedArtifactDirs(resolve("test/benchmark/generated/cases"))),
      ...(await generatedArtifactDirs(resolve("test/benchmark/generated/cross-domain")))
    ];
    expect(artifactDirs.length).toBeGreaterThan(0);

    for (const artifactDir of artifactDirs) {
      const ledger = JSON.parse(await readFile(join(artifactDir, "ledger.json"), "utf8")) as {
        evidenceRegistry?: { items?: Array<{ id?: string }> };
        evidenceBindings?: Array<{ evidenceId?: string; evidenceIds?: string[] }>;
      };
      const ledgerSurfaceIds = new Set([
        ...(ledger.evidenceRegistry?.items ?? []).map((item) => item.id).filter((id): id is string => typeof id === "string"),
        ...(ledger.evidenceBindings ?? []).flatMap((binding) => [
          ...(typeof binding.evidenceId === "string" ? [binding.evidenceId] : []),
          ...(binding.evidenceIds ?? [])
        ])
      ]);

      const contextBundle = JSON.parse(await readFile(join(artifactDir, "context-bundle.json"), "utf8")) as {
        evidenceCards?: Array<{ evidenceId?: string; closesOrSupportsIds?: string[] }>;
      };
      const requiredEvidence = new Set<string>();
      collectRequiredEvidence(contextBundle, requiredEvidence);
      const evidenceCardSurfaceIds = new Set(
        (contextBundle.evidenceCards ?? []).flatMap((card) => [
          ...(typeof card.evidenceId === "string" ? [card.evidenceId] : []),
          ...(card.closesOrSupportsIds ?? [])
        ])
      );

      for (const forbiddenId of forbiddenIds) {
        expect(ledgerSurfaceIds.has(forbiddenId), `${artifactDir} ledger ${forbiddenId}`).toBe(false);
        expect(evidenceCardSurfaceIds.has(forbiddenId), `${artifactDir} context evidenceCards ${forbiddenId}`).toBe(false);
        expect(requiredEvidence.has(forbiddenId), `${artifactDir} context requiredEvidence ${forbiddenId}`).toBe(false);
      }
    }
  });
});
