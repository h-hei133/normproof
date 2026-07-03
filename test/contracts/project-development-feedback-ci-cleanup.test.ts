import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  collectFeedbackMetadataProofSurfaceIds,
  readFeedbackMetadataProofSurfaceFixture
} from "./proof-surface-fixture.js";

const projectDevelopmentContractTests = [
  "test/contracts/project-development-feedback-profile.test.ts",
  "test/contracts/project-development-feedback-packet-fixture.test.ts",
  "test/contracts/project-development-feedback-packet-builder.test.ts",
  "test/contracts/project-development-feedback-exchange-harness.test.ts",
  "test/contracts/project-development-feedback-loop-harness.test.ts"
];

const generatedArtifactIndependentTests = [
  ...projectDevelopmentContractTests,
  "test/contracts/norm-source-contracts.test.ts"
];

const directionDocsDir = "docs/architecture/normproof_direction_docs_v049";
const expectedDirectionDocs = [
  "01_direction_and_scope.md",
  "02_principles_and_boundaries.md",
  "03_current_state_v049.md",
  "04_target_design.md",
  "05_next_implementation_plan.md",
  "06_agent_execution_rules.md"
];

describe("v0.50 - project development feedback CI cleanup", () => {
  it("keeps contract tests independent from ignored generated benchmark artifacts", async () => {
    for (const filePath of generatedArtifactIndependentTests) {
      const source = await readFile(resolve(filePath), "utf8");
      expect(source, filePath).not.toContain("test/benchmark/generated");
      expect(source, filePath).not.toContain("generatedArtifactDirs");
    }
    for (const filePath of projectDevelopmentContractTests) {
      const source = await readFile(resolve(filePath), "utf8");
      expect(source, filePath).not.toContain(["benchmark", "runners"].join("/"));
    }
  });

  it("validates the tracked proof surface fixture used for feedback metadata exclusion", async () => {
    const fixture = await readFeedbackMetadataProofSurfaceFixture();
    const { ledgerSurfaceIds, evidenceCardSurfaceIds, requiredEvidence } = collectFeedbackMetadataProofSurfaceIds(fixture);

    expect(fixture.ledger.evidenceRegistry?.items?.length).toBeGreaterThan(0);
    expect(fixture.ledger.evidenceBindings?.length).toBeGreaterThan(0);
    expect(fixture.contextBundle.evidenceCards?.length).toBeGreaterThan(0);
    expect(ledgerSurfaceIds).toContain("software_evidence_alpha");
    expect(ledgerSurfaceIds).toContain("software_verification_result");
    expect(evidenceCardSurfaceIds).toContain("software_context_card");
    expect(evidenceCardSurfaceIds).toContain("software_context_support");
    expect(requiredEvidence).toContain("software_required_evidence");
    expect(requiredEvidence).toContain("software_nested_required_evidence");
  });

  it("keeps direction docs indexed and identifies v0.50 as CI failure cleanup", async () => {
    const index = await readFile(resolve(directionDocsDir, "00_docs_index.md"), "utf8");
    const implementationPlan = await readFile(resolve(directionDocsDir, "05_next_implementation_plan.md"), "utf8");

    for (const docName of expectedDirectionDocs) {
      expect(index).toContain(docName);
      await expect(readFile(resolve(directionDocsDir, docName), "utf8")).resolves.toEqual(expect.any(String));
    }

    expect(implementationPlan).toContain("## v0.50：CI failure cleanup");
    expect(implementationPlan).not.toContain("## v0.50：Document set adoption");
    expect(implementationPlan).toContain("## v0.51：Host Feedback Adapter Boundary Contract");
  });
});
