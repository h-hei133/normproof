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

    expect(documents[0]).toContain("npm install --omit=dev");
    expect(documents[0]).toContain("TypeScript 5.9.3");
    for (const document of documents) {
      for (const required of [
        "npm run build",
        "npm pack",
        "npm install",
        // The one command the package ships. `np` was the terminal supervisor's entry; it stays
        // reachable through source execution and is no longer installed.
        "node_modules/.bin/normproof",
        "Node.js 20.3.0",
        "Linux",
        "norm-packs",
        "executable-only public surface",
        "ERR_PACKAGE_PATH_NOT_EXPORTED",
        "source execution",
        "installed execution"
      ]) {
        expect(document).toContain(required);
      }
      expect(document).not.toContain("node_modules/.bin/np ");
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
    expect(workflow).toContain("git restore -- test/benchmark/report.md test/benchmark/summary.json\n");
    expect(workflow).not.toMatch(/git restore .*test\/fixtures/);
    expect(workflow).toContain("node: ['20.3.0', '24']");
    expect(workflow).toContain("node --test test/package/runtime.test.mjs");
    expect(workflow).toContain("name: Verify tracked working tree is clean");
    expect(workflow).toContain("git diff --exit-code");
  });

  it("documents installed workflow automation and a bounded human usability pass", async () => {
    const document = await read("docs/dogfood/installed-workflow.md");

    for (const required of [
      "npm run test:dogfood",
      "one inspected archive",
      "node_modules/.bin/normproof",
      // The claim the harness now makes: the shipped binary and source execution agree over this
      // repository. What it replaced — attach, leases, publication recovery, PTY bytes — is retired
      // transport, and a document still promising them would describe a check that no longer exists.
      "the same verdict status, the same exit code",
      "resolving `norm-packs/<id>/profile.json` from",
      "re-entrant `Stop` yields",
      "tracked state is unchanged",
      "human acceptance has not been completed",
      "confusing command names",
      "unclear next actions",
      "excessive or missing output",
      "publication authority",
      "not a record that the smoke has been executed"
    ]) {
      expect(document).toContain(required);
    }
    // The retired transport must not be documented as something this dogfood drives.
    for (const retired of ["np attach", "np control", "/np handoff", "PTY bytes", "publication recovery"]) {
      expect(document).not.toContain(retired);
    }
  });
});
