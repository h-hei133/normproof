import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function read(path: string): Promise<string> {
  return readFile(path, "utf8");
}

describe("package documentation and continuous integration", () => {
  it("documents the executable-only installed boundary on user and Supervisor surfaces", async () => {
    const documents = await Promise.all([
      read("README.md"),
      read("docs/runbooks/internal-supervisor.md")
    ]);

    for (const document of documents) {
      for (const required of [
        "npm run build",
        "npm pack",
        "npm install --offline",
        "node_modules/.bin/np",
        "Node.js 24",
        "Linux",
        "norm-packs",
        "executable-only public surface",
        "ERR_PACKAGE_PATH_NOT_EXPORTED",
        "source execution",
        "installed execution"
      ]) {
        expect(document).toContain(required);
      }
      expect(document).not.toMatch(/package installation[^.\n]*(?:not implemented|unimplemented)/i);
      expect(document).not.toMatch(/packaging[^.\n]*(?:remain|remains)[^.\n]*outside/i);
    }
  });

  it("runs every local package gate and checks final tracked cleanliness in the existing workflow", async () => {
    const [workflow, packageMetadata] = await Promise.all([
      read(".github/workflows/ci.yml"),
      read("package.json")
    ]);

    for (const command of [
      "npm run build",
      "npm run verify:package-archive",
      "npm run verify:package-imports",
      "npm run test:package",
      "npm run test:dogfood"
    ]) {
      expect(workflow).toContain(`run: ${command}`);
    }
    expect(JSON.parse(packageMetadata)).toMatchObject({
      scripts: {
        "test:dogfood": "node --import tsx test/dogfood/installed-workflow-acceptance.ts"
      }
    });
    expect(workflow.indexOf("run: npm run test:dogfood"))
      .toBeGreaterThan(workflow.indexOf("run: npm run test:package"));
    expect(workflow.indexOf("run: npm run test:dogfood"))
      .toBeLessThan(workflow.indexOf("run: npm run benchmark:run"));
    expect(workflow).toContain("name: Restore benchmark-generated artifacts");
    expect(workflow).toContain(
      "git restore -- test/benchmark/report.md test/benchmark/summary.json ':(glob)test/fixtures/*-data-analysis/**' ':(glob)test/fixtures/*-paper-writing/**'"
    );
    expect(workflow).toContain("name: Verify tracked working tree is clean");
    expect(workflow).toContain("git diff --exit-code");
  });

  it("documents installed workflow automation and a bounded human usability pass", async () => {
    const document = await read("docs/dogfood/installed-workflow.md");

    for (const required of [
      "npm run test:dogfood",
      "one inspected archive",
      "node_modules/.bin/np",
      "fresh restart",
      "publication recovery",
      "human acceptance has not been completed",
      "confusing command names",
      "unclear next actions",
      "excessive or missing output",
      "child input and Supervisor commands",
      "operator handoff",
      "no handoff operation changes PTY bytes",
      "Bounded native Codex smoke",
      "authentication is already configured",
      "no keyboard injection",
      "/np handoff task",
      "publication authority",
      "unexpected shutdown behavior",
      "restart state"
    ]) {
      expect(document).toContain(required);
    }
  });
});
