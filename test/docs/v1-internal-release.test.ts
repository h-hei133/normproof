import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const INTERNAL_RELEASE_PATH = "docs/releases/v1-internal.md";
const INTERNAL_RUNBOOK_PATH = "docs/compatibility/project-development/internal-self-development-v1.md";
const FIRST_RUN_PATH = "docs/dogfood/runs/2026-07-08-v1-internal-first-run.md";
const README_PATH = "README.md";
const PACKAGE_JSON_PATH = "package.json";

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("v1 internal release closure", () => {
  it("publishes the internal release marker, runbook, and first run record", async () => {
    await expect(readText(INTERNAL_RELEASE_PATH)).resolves.toContain("Status: v1.0 internal release");
    await expect(readText(INTERNAL_RUNBOOK_PATH)).resolves.toContain("Internal Self-development v1 Runbook");
    await expect(readText(FIRST_RUN_PATH)).resolves.toContain("first v1.0-internal dogfood run gate");
  });

  it("documents the internal release marker boundaries", async () => {
    const marker = await readText(INTERNAL_RELEASE_PATH);

    expect(marker).toContain("Audience: single-maintainer internal use");
    expect(marker).toContain("Public command: `project-development:self-dev`");
    expect(marker).toContain("Internal command surface: `ProjectDevelopmentSelfDevelopmentWorkflowCommand` v0.99");
    expect(marker).toContain("`prepare_agent_work`");
    expect(marker).toContain("`intake_agent_result`");
    expect(marker).toContain("`admit_evidence`");
    expect(marker).toContain("`reevaluate_proof` with explicit `localPreviewInput`");
    expect(marker).toContain("Proof truth surfaces: `verdict.json` and `ledger.json`");
    expect(marker).toContain("Self-development command output is metadata.");
    expect(marker).toContain("Controlled preview output is metadata.");
    expect(marker).toContain("Admission does not make evidence proof.");
    expect(marker).toContain("first real dogfood run is required before future feature work");
    expect(marker).toContain("not a general product release");
  });

  it("documents the recurring internal loop", async () => {
    const runbook = await readText(INTERNAL_RUNBOOK_PATH);

    for (const requiredText of [
      "Create a run directory under `.normproof/self-dev/<run-id>`.",
      "Run `prepare_agent_work` and save stdout as `01-prepared.json`.",
      "Give the `promptProjection` text to the external agent.",
      "Save the structured agent result as `02-agent-result.json`.",
      "Produce post-work inventory metadata through the existing read-only inventory flow.",
      "Produce post-work selected-read metadata through the existing selected evidence reader flow.",
      "Run `intake_agent_result` and save stdout as `03-reconciled.json`.",
      "Run `admit_evidence` and save stdout as `04-admitted.json`.",
      "Run `reevaluate_proof` with explicit `localPreviewInput` and save stdout as `06-proof-preview.json`.",
      "Use the preview delta before final sidecar proof review."
    ]) {
      expect(runbook).toContain(requiredText);
    }
    expect(runbook).toContain("Post-work observation remains a manual explicit input step in v1.0-internal.");
  });

  it("records the first internal dogfood run gate", async () => {
    const runRecord = await readText(FIRST_RUN_PATH);

    for (const heading of [
      "## Task",
      "## Allowed Mutation Paths",
      "## Evidence Returns",
      "## Verification Claims",
      "## Prepare Output Location",
      "## Agent Prompt Summary",
      "## Agent Result Summary",
      "## Post-work Observation Summary",
      "## Admission Result",
      "## Local Proof Preview Result",
      "## Final Decision",
      "## Remaining Manual Checks"
    ]) {
      expect(runRecord).toContain(heading);
    }
    expect(runRecord).toContain("Admission result:");
    expect(runRecord).toContain("Local proof preview result:");
    expect(runRecord).toContain("controlled preview status `integrated`");
  });

  it("adds the short README internal quickstart and keeps the public script surface unchanged", async () => {
    const readme = await readText(README_PATH);
    const packageJson = JSON.parse(await readText(PACKAGE_JSON_PATH)) as { scripts: Record<string, string> };
    const projectDevelopmentScripts = Object.keys(packageJson.scripts)
      .filter((scriptName) => scriptName.startsWith("project-development:"))
      .sort();

    expect(readme).toContain("## Internal Self-development Quickstart");
    expect(readme).toContain("Create a run directory under `.normproof/self-dev`.");
    expect(readme).toContain("Run `prepare_agent_work`.");
    expect(readme).toContain("Give the prompt projection to the external agent.");
    expect(readme).toContain("Save the structured agent result.");
    expect(readme).toContain("Run intake, admit, and local preview.");
    expect(readme).toContain("Use the preview delta before final proof review.");
    expect(projectDevelopmentScripts).toEqual(["project-development:guarded-loop", "project-development:self-dev"]);
  });
});
