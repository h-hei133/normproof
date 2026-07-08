import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const RELEASE_MARKER_PATH = "docs/releases/v1.md";
const EXAMPLES_README_PATH = "examples/self-development-v1/README.md";
const DOGFOOD_DEMO_PATH = "docs/dogfood/v1-self-development-demo.md";
const README_PATH = "README.md";
const PACKAGE_JSON_PATH = "package.json";

const EXAMPLE_JSON_PATHS = [
  "examples/self-development-v1/01-prepare-agent-work.input.json",
  "examples/self-development-v1/02-agent-result.example.json",
  "examples/self-development-v1/03-intake-agent-result.input.json",
  "examples/self-development-v1/04-admit-evidence.input.json",
  "examples/self-development-v1/05-reevaluate-proof.input.json",
  "examples/self-development-v1/06-reevaluate-proof-local-preview.input.json"
] as const;

const MODES = [
  "prepare_agent_work",
  "intake_agent_result",
  "admit_evidence",
  "reevaluate_proof"
] as const;

async function readText(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("v1 release surface", () => {
  it("publishes the release marker, examples, and dogfood demo", async () => {
    await expect(readText(RELEASE_MARKER_PATH)).resolves.toContain("NormProof Project-development Self-development Workflow v1");
    await expect(readText(EXAMPLES_README_PATH)).resolves.toContain("Self-development v1 Examples");
    await expect(readText(DOGFOOD_DEMO_PATH)).resolves.toContain("v1 Self-development Dogfood Demo");
  });

  it("keeps example JSON files compact and valid", async () => {
    for (const path of EXAMPLE_JSON_PATHS) {
      const text = await readText(path);
      expect(() => JSON.parse(text), path).not.toThrow();
      expect(text.length, path).toBeLessThan(25000);
    }
  });

  it("documents the README quickstart and proof boundaries", async () => {
    const readme = await readText(README_PATH);

    expect(readme).toContain("NormProof v1 is an agent-assisted self-development proof workflow bridge.");
    expect(readme).toContain("`project-development:self-dev`");
    for (const mode of MODES) {
      expect(readme).toContain(`\`${mode}\``);
    }
    expect(readme).toContain("The command reads one compact JSON input file and writes deterministic JSON to stdout.");
    expect(readme).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/01-prepare-agent-work.input.json > examples/self-development-v1/out-01-prepared.json");
    expect(readme).toContain("docs/releases/v1.md");
    expect(readme).toContain("docs/dogfood/v1-self-development-demo.md");
    expect(readme).toContain("`verdict.json` and `ledger.json` remain proof truth surfaces");
    expect(readme).toContain("Admission does not make evidence proof");
    expect(readme).toContain("command-line `reevaluate_proof` stays blocked when neither injected proof runtime helpers nor explicit safe `localPreviewInput` are supplied");
    expect(readme).toContain("When `localPreviewInput` is supplied, the command can run a local controlled preview by reading only listed safe evidence files under `evidenceBaseDir`.");
  });

  it("documents the release marker boundaries", async () => {
    const release = await readText(RELEASE_MARKER_PATH);

    expect(release).toContain("Release stage: v1.0-rc2");
    expect(release).toContain("Public command: `project-development:self-dev`");
    expect(release).toContain("Internal command surface: `ProjectDevelopmentSelfDevelopmentWorkflowCommand` v0.99");
    expect(release).toContain("Supported modes: `prepare_agent_work`, `intake_agent_result`, `admit_evidence`, `reevaluate_proof`");
    expect(release).toContain("Proof truth surfaces: `verdict.json` and `ledger.json`");
    expect(release).toContain("Self-development command output is metadata.");
    expect(release).toContain("Controlled preview output is metadata.");
    expect(release).toContain("Admission does not make evidence proof.");
    expect(release).toContain("Agent work happens outside NormProof.");
    expect(release).toContain("Command-line `reevaluate_proof` stays blocked when neither explicit proof runtime helpers nor explicit safe `localPreviewInput` are supplied.");
    expect(release).toContain("The local preview path reads only files listed in `readerPolicy.allowedRelativePaths` under a safe relative `evidenceBaseDir`.");
  });

  it("documents example recipes and prior-step fields", async () => {
    const examples = await readText(EXAMPLES_README_PATH);

    expect(examples).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/01-prepare-agent-work.input.json > examples/self-development-v1/out-01-prepared.json");
    expect(examples).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/03-intake-agent-result.input.json > examples/self-development-v1/out-03-reconciled.json");
    expect(examples).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/04-admit-evidence.input.json > examples/self-development-v1/out-04-admitted.json");
    expect(examples).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/05-reevaluate-proof.input.json > examples/self-development-v1/out-05-blocked.json");
    expect(examples).toContain("npm run --silent project-development:self-dev -- examples/self-development-v1/06-reevaluate-proof-local-preview.input.json > examples/self-development-v1/out-06-proof-preview.json");
    expect(examples).toContain("Fields that normally come from the prior step");
    expect(examples).toContain("The blocked example is expected to return `blocked` because neither injected proof runtime helpers nor explicit local preview input are supplied.");
    expect(examples).toContain("`06-reevaluate-proof-local-preview.input.json`: command input for local controlled preview with explicit `localPreviewInput`.");
  });

  it("keeps the project-development public script surface unchanged", async () => {
    const packageJson = JSON.parse(await readText(PACKAGE_JSON_PATH)) as { scripts: Record<string, string> };
    const projectDevelopmentScripts = Object.keys(packageJson.scripts)
      .filter((scriptName) => scriptName.startsWith("project-development:"))
      .sort();

    expect(packageJson.scripts["project-development:self-dev"]).toBe("tsx src/adapters/project-development-feedback/self-development-workflow-command/index.ts");
    expect(projectDevelopmentScripts).toEqual(["project-development:guarded-loop", "project-development:self-dev"]);
  });
});
