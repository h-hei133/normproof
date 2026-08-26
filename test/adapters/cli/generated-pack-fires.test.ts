import { mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";

/**
 * Criterion 1 in executable form: the generated pack has at least one obligation that fires on
 * real defects and stays silent on clean code. A dirty workspace (dependency cycle plus an
 * over-ceiling module) must produce findings; a clean two-module workspace must come back proven.
 *
 * This judges through the same sidecar entry the CLI uses, with the generated pack resolved the
 * way the command line resolves it — no hand-fed profile root.
 */

const firedWorkspaces = new Set<string>();

afterEach(async () => {
  await Promise.all([...firedWorkspaces].map((root) => rmSync(root, { recursive: true, force: true })));
  firedWorkspaces.clear();
});

async function makeWorkspace(name: string, files: Record<string, string>): Promise<{
  status: string;
  exitCode: number;
}> {
  const root = `/tmp/normproof-fires-${name}-${process.pid}`;
  firedWorkspaces.add(root);
  rmSync(root, { recursive: true, force: true });
  for (const [relativePath, contents] of Object.entries(files)) {
    const absolutePath = `${root}/${relativePath}`;
    mkdirSync(absolutePath.slice(0, absolutePath.lastIndexOf("/")), { recursive: true });
    writeFileSync(absolutePath, contents);
  }

  await runInit({ workspaceRoot: root });
  const outputDir = `${root}/.normproof/out`;
  const result = await runSidecarCli({
    inputPath: `${root}/.normproof/judge-input.json`,
    outputDir,
    evidenceManifestPath: `${root}/.normproof/evidence-manifest.json`,
    profileRootDir: `${root}/.normproof`
  });

  const verdict = JSON.parse(readFileSync(`${outputDir}/verdict.json`, "utf8")) as { status: string };
  return { status: verdict.status, exitCode: result.exitCode };
}

describe("generated pack fires and stays silent", () => {
  it("reports findings on a workspace with a cycle and an over-ceiling module", async () => {
    let manyNames = "";
    for (let i = 0; i < 25; i++) {
      manyNames += `export function fn${i}(): number { return ${i}; }\n`;
    }
    const dirty = await makeWorkspace("dirty", {
      "src/a.ts": 'import { b } from "./b.js";\nexport const a = () => b;\n',
      "src/b.ts": 'import { a } from "./a.js";\nexport const b = () => a;\n',
      "src/big.ts": manyNames,
      "src/small.ts": "export const small = 1;\n"
    });

    // Cycle is advisory; the ceiling is advisory; nothing blocking fired, so partial is the honest verdict.
    expect(dirty.status).toBe("partial");
    expect(dirty.exitCode).toBe(0);
  });

  it("returns proven on a clean two-module workspace", async () => {
    const clean = await makeWorkspace("clean", {
      "src/a.ts": 'import { b } from "./b.js";\nexport const a = () => b;\n',
      "src/b.ts": "export const b = 2;\n"
    });

    expect(clean.status).toBe("proven");
    expect(clean.exitCode).toBe(0);
  });
});
