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
    const workflow = await read(".github/workflows/ci.yml");

    for (const command of [
      "npm run build",
      "npm run verify:package-archive",
      "npm run verify:package-imports",
      "npm run test:package"
    ]) {
      expect(workflow).toContain(`run: ${command}`);
    }
    expect(workflow).toContain("name: Restore benchmark-generated artifacts");
    expect(workflow).toContain(
      "git restore -- test/benchmark/report.md test/benchmark/summary.json ':(glob)test/fixtures/*-data-analysis/**' ':(glob)test/fixtures/*-paper-writing/**'"
    );
    expect(workflow).toContain("name: Verify tracked working tree is clean");
    expect(workflow).toContain("git diff --exit-code");
  });
});
