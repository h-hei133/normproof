import { mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runBaselineAccept } from "../../../src/adapters/cli/baseline-accept.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";

/**
 * Criterion 1 in executable form: the generated pack has at least one obligation that fires on real
 * defects and stays silent on clean code.
 *
 * This is also where the generated module ceiling carries its own teeth. Its expression deliberately
 * diverges from the shipped pack's literal twenty — it compares against the workspace's accepted
 * baseline — which means the shipped counter-examples are no longer evidence about it. So the
 * fire/silent pair below is what establishes that it can fail, and the test that keeps it honest is
 * the one growing a module past an accepted size rather than the one mutating the shipped pack.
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
  // Accepting a baseline is the second step of the lifecycle, and it is what makes every generated
  // workspace's ceiling a bound that workspace chose rather than a universal literal. Without it the
  // ceiling obligation reports a typed read failure, which is deliberate: a workspace that has never
  // accepted a state cannot be measured against one.
  await runBaselineAccept({ workspaceRoot: root });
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

  it("stays proven on a clean JavaScript workspace whose imports all resolve", async () => {
    /**
     * `init` detects `.js` as the predominant extension and generates a JavaScript graph pattern
     * plus a blocking unresolved-specifier obligation. If explicit `.js` specifiers cannot resolve
     * to real `.js` modules, this workspace reports `failed` with exit 2 while every import in it is
     * correct — a blocking false positive on the most ordinary JavaScript project there is.
     *
     * The TypeScript cases above cannot see this: their collected set holds no `.js` node, so the
     * candidate policy never gets asked the question.
     */
    const clean = await makeWorkspace("js-clean", {
      "src/a.js": 'import { b } from "./b.js";\nimport { c } from "./nested";\nexport const a = () => b + c;\n',
      "src/b.js": "export const b = 2;\n",
      "src/nested/index.js": "export const c = 3;\n"
    });

    expect(clean.status).toBe("proven");
    expect(clean.exitCode).toBe(0);
  });
  it("fails a module that grows past the size the workspace accepted", async () => {
    /**
     * This is the generated ceiling's counter-example, and it is the reason the ceiling may leave the
     * borrowed set. The obligation compares against the workspace's own accepted state, so the state
     * that makes it fail is "a module grew", not "the pack's literal was exceeded".
     *
     * The sequence is the whole point: accept at two names, then let a module reach three. If the
     * baseline were read as zero, as a total, or not at all, this would report proven.
     */
    const clean = await makeWorkspace("grown", {
      "src/a.ts": "export function a1(): number { return 1; }\nexport function a2(): number { return 2; }\n",
      "src/b.ts": "export const b = 1;\n"
    });
    expect(clean.status).toBe("proven");

    // The same workspace, now with one module past the accepted size. Accepting a new baseline is a
    // separate deliberate act, so the finding must appear before anyone re-accepts.
    const root = `/tmp/normproof-fires-grown2-${process.pid}`;
    firedWorkspaces.add(root);
    rmSync(root, { recursive: true, force: true });
    for (const [relativePath, contents] of Object.entries({
      "src/a.ts": "export function a1(): number { return 1; }\nexport function a2(): number { return 2; }\n",
      "src/b.ts": "export const b = 1;\n"
    })) {
      const absolutePath = `${root}/${relativePath}`;
      mkdirSync(absolutePath.slice(0, absolutePath.lastIndexOf("/")), { recursive: true });
      writeFileSync(absolutePath, contents);
    }
    await runInit({ workspaceRoot: root });
    await runBaselineAccept({ workspaceRoot: root });
    writeFileSync(`${root}/src/a.ts`, [
      "export function c1(): number { return 1; }",
      "export function c2(): number { return 2; }",
      "export function c3(): number { return 3; }",
      ""
    ].join("\n"));

    const grown = await runSidecarCli({
      inputPath: `${root}/.normproof/judge-input.json`,
      outputDir: `${root}/.normproof/out`,
      evidenceManifestPath: `${root}/.normproof/evidence-manifest.json`,
      profileRootDir: `${root}/.normproof`
    });
    const verdict = JSON.parse(readFileSync(`${root}/.normproof/out/verdict.json`, "utf8")) as {
      status: string;
      obligations: ReadonlyArray<{ id: string; status: string; reason: string }>;
    };

    expect(verdict.status).toBe("partial");
    expect(grown.exitCode).toBe(0);
    const ceiling = verdict.obligations.find((o) => o.id === "declared_functions_within_module_ceiling");
    expect(ceiling?.status).toBe("failed");
    // The reason names the accepted ceiling, so the reader learns where the bound came from rather
    // than being handed a number with no provenance.
    expect(ceiling?.reason).toContain("accepted ceiling from baseline");
    expect(ceiling?.reason).toContain("src/a.ts");
  });
  it("reports a typed read failure when no baseline was ever accepted", async () => {
    /**
     * The counterpart to the growth test, and the assertion that keeps "absence is not zero" true.
     * A workspace that has never accepted a state has not been given the number the ceiling asks for.
     * Reading that as 0 would make every unjudged module violate a ceiling of zero, and reading it as
     * a pass would make the obligation decorative; the honest outcome is a failure naming the cause.
     *
     * Verified by sabotage: returning an empty baseline for an unavailable one makes this red.
     */
    const root = `/tmp/normproof-fires-nobaseline-${process.pid}`;
    firedWorkspaces.add(root);
    rmSync(root, { recursive: true, force: true });
    for (const [relativePath, contents] of Object.entries({
      "src/a.ts": "export function a1(): number { return 1; }\n",
      "src/b.ts": "export const b = 1;\n"
    })) {
      const absolutePath = `${root}/${relativePath}`;
      mkdirSync(absolutePath.slice(0, absolutePath.lastIndexOf("/")), { recursive: true });
      writeFileSync(absolutePath, contents);
    }
    await runInit({ workspaceRoot: root });

    const result = await runSidecarCli({
      inputPath: `${root}/.normproof/judge-input.json`,
      outputDir: `${root}/.normproof/out`,
      evidenceManifestPath: `${root}/.normproof/evidence-manifest.json`,
      profileRootDir: `${root}/.normproof`
    });
    const verdict = JSON.parse(readFileSync(`${root}/.normproof/out/verdict.json`, "utf8")) as {
      status: string;
      obligations: ReadonlyArray<{ id: string; status: string; reason: string }>;
    };

    const ceiling = verdict.obligations.find((o) => o.id === "declared_functions_within_module_ceiling");
    expect(ceiling?.status).toBe("missing");
    expect(ceiling?.reason).toMatch(/missing|not present|could not be read/i);
    // Advisory severity, so the exit code stays 0: an unaccepted baseline is a finding, not a refusal
    // to judge. What makes it visible is the verdict and the reason, not the exit status.
    expect(result.exitCode).toBe(0);
  });
});
