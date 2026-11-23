import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateEvidenceManifest } from "../../../src/contracts/sidecar/evidence-manifest-contracts.js";
import { validateWriteRuleSet } from "../../../src/contracts/hooks/write-rule-contracts.js";
import {
  WORKSPACE_CONFIG_PATHS,
  workspaceProfilePath
} from "../../../src/contracts/base/workspace-config.js";
import { loadNormProfile } from "../../../src/manifest/norm-profile.js";
import { detectWorkspace } from "../../../src/adapters/cli/detect-workspace.js";
import { runBaselineAccept } from "../../../src/adapters/cli/baseline-accept.js";
import { PACKAGED_PROFILE_ID, renderHookConfig } from "../../../src/adapters/cli/generate-config.js";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runProseCommand } from "../../../src/adapters/cli/prose.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/run.js";
import { runWriteGate } from "../../../src/adapters/write-gate/hook.js";

/**
 * What `normproof init` generates, asserted against workspaces whose layout is not this repository's.
 *
 * The generator's whole claim is that it writes only what it observed. So every assertion here either
 * runs the generated file through the validator that will later admit it, or checks that a path it
 * names exists in the fixture. A generated configuration that names an absent path produces a judge
 * that fails for reasons its user cannot act on, which is worse than no judge at all.
 */

const workspaces = new Set<string>();

afterEach(async () => {
  await Promise.all([...workspaces].map((root) => rm(root, { recursive: true, force: true })));
  workspaces.clear();
});

/** Builds a workspace from a path-to-content map. Directories are created as needed. */
async function workspace(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-init-"));
  workspaces.add(root);
  for (const [relativePath, contents] of Object.entries(files)) {
    const absolutePath = join(root, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, contents, "utf8");
  }
  return root;
}

/** A layout deliberately unlike this repository's: `lib`, not `src`, and no governance documents. */
async function foreignWorkspace(): Promise<string> {
  return await workspace({
    "lib/api/handler.ts": "import { format } from '../shared/format.js';\nexport const handle = format;\n",
    "lib/shared/format.ts": "export const format = (value: string): string => value;\n",
    "lib/shared/parse.ts": "export const parse = (value: string): string => value;\n",
    "spec/handler.spec.ts": "export const covered = true;\n",
    "package.json": "{\"name\":\"foreign\"}\n"
  });
}

async function readJson(root: string, relativePath: string): Promise<unknown> {
  return JSON.parse(await readFile(join(root, relativePath), "utf8")) as unknown;
}

async function fileMap(root: string, relativePaths: readonly string[]): Promise<Record<string, string>> {
  const contents = await Promise.all(relativePaths.map((path) => readFile(join(root, path), "utf8")));
  return Object.fromEntries(relativePaths.map((path, index) => [path, contents[index] as string]));
}

describe("normproof init generation", () => {
  it("writes a manifest, a pack, a judge input, and write rules", async () => {
    const root = await foreignWorkspace();

    const result = await runInit({ workspaceRoot: root });

    expect(result.declined).toBe(false);
    expect([...result.written].sort()).toEqual([
      WORKSPACE_CONFIG_PATHS.evidenceManifest,
      WORKSPACE_CONFIG_PATHS.judgeInput,
      WORKSPACE_CONFIG_PATHS.writeRules,
      WORKSPACE_CONFIG_PATHS.ignore,
      workspaceProfilePath(PACKAGED_PROFILE_ID)
    ].sort());
    expect(result.skipped).toEqual([]);
  });

  it("writes a manifest the manifest validator admits", async () => {
    const root = await foreignWorkspace();
    await runInit({ workspaceRoot: root });

    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));

    expect(manifest.entries.length).toBeGreaterThan(0);
    expect(new Set(manifest.entries.map((entry) => entry.id)).size).toBe(manifest.entries.length);
  });

  it("writes write rules the rule validator admits", async () => {
    const root = await foreignWorkspace();
    await runInit({ workspaceRoot: root });

    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));

    expect(rules).toMatchObject({
      version: "0.2.0", graphPattern: "lib/**/*.ts",
      rules: [
        { kind: "noNewCycle", id: "source_graph_is_acyclic", pattern: "lib/**/*.ts" },
        { kind: "breakingExportImpact", id: "source_graph_has_no_unresolved_specifiers", pattern: "lib/**/*.ts" },
        { kind: "moduleFunctionBaseline", id: "declared_functions_within_module_ceiling", pattern: "lib/**/*.ts" }
      ]
    });
  });

  it("generates only pack-backed write rules and explicitly retires the orphan filename rule", async () => {
    const root = await foreignWorkspace();
    const result = await runInit({ workspaceRoot: root });
    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
    const profile = await loadNormProfile(PACKAGED_PROFILE_ID, { rootDir: join(root, ".normproof") });
    const obligationIds = new Set(profile.obligationTemplates.map((template) => template.id));

    for (const rule of rules.rules) {
      expect(obligationIds, `generated write rule ${rule.id} has no generated obligation`).toContain(rule.id);
    }
    expect(obligationIds).not.toContain("source_volume_within_ceiling");
    expect(result.notes.join("\n")).toContain("normproof baseline accept");
  });

  it("uses the generated rules at the write entry after explicit baseline acceptance", async () => {
    const root = await foreignWorkspace();
    await runInit({ workspaceRoot: root });
    const write = (content: string) => runWriteGate({
      workspaceRoot: root, toolName: "Edit", path: "lib/shared/format.ts", content
    });
    const keepFormat = "export const format = (value: string): string => value;";
    expect((await write(keepFormat)).decision).toMatchObject({ reasonCode: "could_not_decide" });
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    expect((await write(keepFormat)).decision).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect((await write(`import '../api/handler.js';\n${keepFormat}`)).decision).toMatchObject({
      decision: "deny", reason: expect.stringContaining("source_graph_is_acyclic")
    });
    expect((await write(`${keepFormat}\nexport function extra() {}`)).decision).toEqual({
      decision: "allow", reasonCode: "no_violation"
    });
    expect((await write("export function renamed(value: string): string { return value; }")).decision).toMatchObject({
      decision: "allow_with_advisory", reasonCode: "advisory",
      reason: expect.stringContaining('lib/api/handler.ts references "format"')
    });
    const overSeed = [keepFormat, ...Array.from({ length: 20 }, (_, i) => `export function extra${i}() {}`)].join("\n");
    expect((await write(overSeed)).decision).toMatchObject({
      decision: "deny", reason: expect.stringContaining("declared_functions_within_module_ceiling")
    });
  });

  it("generates an exact matcher for all canonical write tools", () => {
    const config = JSON.parse(renderHookConfig("normproof")) as {
      hooks: { PreToolUse: { matcher: string }[]; Stop: { hooks: { timeoutMs?: number }[] }[] };
    };
    const matcher = new RegExp(config.hooks.PreToolUse[0]!.matcher);
    expect(config.hooks.Stop[0]!.hooks[0]!.timeoutMs).toBe(20000);

    for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit"]) {
      expect(matcher.test(tool), tool).toBe(true);
      expect(matcher.test(`prefix${tool}`), `prefix${tool}`).toBe(false);
      expect(matcher.test(`${tool}Suffix`), `${tool}Suffix`).toBe(false);
    }
    for (const tool of ["write", "edit", "apply_patch", "Bash", "Read"]) {
      expect(matcher.test(tool), tool).toBe(false);
    }
  });

  it.each([
    ["npm", { "package.json": JSON.stringify({ workspaces: ["libraries/*", "apps/demo"] }) }],
    ["yarn", { "package.json": JSON.stringify({ workspaces: { packages: ["libraries/*", "apps/demo"] } }) }],
    ["pnpm", { "pnpm-workspace.yaml": 'packages:\n  - "libraries/*"\n  - apps/demo\n' }]
  ])("generates a single TS and TSX graph for %s declarations", async (_, declarations) => {
    const root = await workspace({
      ...declarations,
      "libraries/ui/package.json": JSON.stringify({ name: "@example/ui", exports: "./index.tsx", imports: { "#leaf": "./leaf.ts" } }),
      "libraries/ui/index.tsx": 'export { leaf } from "#leaf";',
      "libraries/ui/leaf.ts": "export const leaf = 1;",
      "apps/demo/package.json": JSON.stringify({ name: "@example/demo", exports: "./index.ts" }),
      "apps/demo/index.ts": 'import { leaf } from "@example/ui";\nimport { helper } from "@demo/helper";\nexport const value = leaf + helper;',
      "apps/demo/helper.ts": "export const helper = 2;",
      "apps/demo/helper.test.ts": "export function helperTest() {}",
      "apps/demo/helper.spec.tsx": "export function helperSpec() {}",
      "apps/demo/tests/helper.ts": "export function helperFixture() {}",
      "apps/demo/index.ts.snap": "not TypeScript",
      "tsconfig.json": JSON.stringify({ extends: "./tsconfig.base.json" }),
      "tsconfig.base.json": JSON.stringify({ compilerOptions: { paths: { "@demo/*": ["apps/demo/*"] } } })
    });
    const result = await runInit({ workspaceRoot: root });
    expect(result.declined).toBe(false);
    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));
    expect(manifest.entries.find(entry => entry.id === "source_module_graph")?.source).toMatchObject({
      pattern: "**/*.{ts,tsx}", tsconfigPath: "tsconfig.json", workspacePackages: true, checkExports: true
    });
    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
    expect(rules).toMatchObject({ graphPattern: "**/*.{ts,tsx}", tsconfigPath: "tsconfig.json", workspacePackages: true });
    const functions = manifest.entries.find(entry => entry.source.kind === "module-functions")?.source;
    const ceiling = rules.rules.find(rule => rule.kind === "moduleFunctionBaseline");
    expect(functions).toMatchObject({ pattern: ceiling?.pattern, exclude: ceiling?.exclude });
    expect(rules.rules.every(rule => rule.kind !== "noReachableDependency")).toBe(true);
    expect(await readFile(join(root, WORKSPACE_CONFIG_PATHS.ignore), "utf8")).toBe("/out/\n/cache/\n");
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    const baseline = await readJson(root, WORKSPACE_CONFIG_PATHS.baseline);
    expect(baseline).toMatchObject({ values: { moduleEdgeCount: 3 } });
    expect((baseline as { moduleFunctionCeilings: object }).moduleFunctionCeilings).toEqual({
      "apps/demo/helper.ts": 0, "apps/demo/index.ts": 0, "libraries/ui/index.tsx": 0, "libraries/ui/leaf.ts": 0
    });
    expect((await runWriteGate({
      workspaceRoot: root, toolName: "Edit", path: "libraries/ui/leaf.ts",
      content: 'import { value } from "@example/demo";\nexport const leaf = value;'
    })).decision).toMatchObject({ decision: "deny", reason: expect.stringContaining("source_graph_is_acyclic") });
  });

  it("uses the declared source condition for local exports and package imports", async () => {
    const root = await workspace({
      "pnpm-workspace.yaml": 'packages: ["packages/*"]\n',
      "tsconfig.json": '{"extends":"./tsconfig.base.json"}',
      "tsconfig.base.json": '{"compilerOptions":{"customConditions":["@fixture/source"]}}',
      "packages/view/package.json": JSON.stringify({ name: "@example/view",
        exports: { ".": { "@fixture/source": "./index.tsx", default: "./dist/index.js" },
          "./package.json": "./package.json" },
        imports: { "#value": { "@fixture/source": "./value.ts", default: "./dist/value.js" } }
      }),
      "packages/view/index.tsx": 'export { value } from "#value";',
      "packages/view/value.ts": 'export function value() { return "ready"; }',
      "packages/page/package.json": JSON.stringify({ name: "@example/page", exports: { import: "./index.ts" } }),
      "packages/page/index.ts": 'export { value } from "@example/view";',
      "packages/main/package.json": JSON.stringify({ name: "@example/main" }),
      "packages/main/index.ts": 'export { value } from "@example/page";'
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));
    expect(manifest.entries.find(entry => entry.source.kind === "module-graph")?.source).toMatchObject({
      workspacePackages: true, workspaceSourceCondition: "@fixture/source", checkExports: true
    });
    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
    expect(rules.workspaceSourceCondition).toBe("@fixture/source");
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written", written: { moduleEdgeCount: 3 } });
    const judge = () => runSidecarCli({ cwd: root, inputPath: WORKSPACE_CONFIG_PATHS.judgeInput,
      outputDir: ".normproof/out", evidenceManifestPath: WORKSPACE_CONFIG_PATHS.evidenceManifest, profileRootDir: ".normproof" });
    expect(await judge()).toMatchObject({ exitCode: 0, result: { verdictStatus: "proven" } });
    const path = "packages/view/value.ts";
    const content = 'export function revised() { return "ready"; }';
    expect((await runWriteGate({ workspaceRoot: root, toolName: "Edit", path, content })).decision).toMatchObject({
      decision: "allow_with_advisory", reasonCode: "advisory",
      reason: expect.stringContaining('packages/view/index.tsx references "value"')
    });
    await writeFile(join(root, path), content);
    expect(await judge()).toMatchObject({ exitCode: 2, result: { verdictStatus: "failed" } });
  });

  it("uses both TypeScript extensions in an ordinary source tree", async () => {
    const root = await workspace({
      "src/entry.ts": 'export { view } from "./view.js";',
      "src/view.tsx": 'export const view = "ready";',
      "src/entry.ts.snap": "snapshot data"
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));
    expect(manifest.entries.find(entry => entry.id === "source_module_graph")?.source).toMatchObject({ pattern: "src/**/*.{ts,tsx}" });
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    expect(await readJson(root, WORKSPACE_CONFIG_PATHS.baseline)).toMatchObject({
      values: { moduleEdgeCount: 1 }, moduleFunctionCeilings: { "src/view.tsx": 0 }
    });
  });

  it("declines when the root tsconfig has a missing local extends target", async () => {
    const root = await foreignWorkspace();
    await writeFile(join(root, "tsconfig.json"), '{"extends":"./missing.json"}\n');
    const result = await runInit({ workspaceRoot: root });
    expect(result.declined).toBe(true);
    expect(result.written).toEqual([]);
    expect(result.notes.join("\n")).toContain("tsconfig extends target does not exist");
  });

  it.each(["@fixture/preset", "@fixture/preset/node.json", "config-preset"])(
    "reports unavailable aliases and initializes a project extending %s", async preset => {
      const root = await foreignWorkspace();
      await writeFile(join(root, "tsconfig.json"), JSON.stringify({ extends: preset }));
      const result = await runInit({ workspaceRoot: root });
      expect(result.declined).toBe(false);
      expect(result.notes.join("\n")).toContain("tsconfig path aliases were not enabled");
      const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));
      const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
      expect(manifest.entries.find(entry => entry.source.kind === "module-graph")?.source).not.toHaveProperty("tsconfigPath");
      expect(rules).not.toHaveProperty("tsconfigPath");
      expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    }
  );

  it.each([
    { extends: "@fixture/preset", compilerOptions: { paths: { "@app/*": ["./lib/*"] } } },
    { extends: "@fixture/preset", compilerOptions: { baseUrl: "." } },
    { extends: "../outside.json" },
    { extends: "/outside.json" },
    { extends: "@fixture/preset/../outside.json" }
  ])("declines unresolved or escaping tsconfig inputs (%j)", async tsconfig => {
    const root = await foreignWorkspace();
    await writeFile(join(root, "tsconfig.json"), JSON.stringify(tsconfig));
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: true, written: [] });
  });

  it("declines when workspace declarations conflict or cannot be interpreted", async () => {
    const root = await workspace({
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "pnpm-workspace.yaml": 'packages: ["apps/*"]\n',
      "packages/one/package.json": JSON.stringify({ name: "@example/one" }),
      "packages/one/index.ts": "export const one = 1;"
    });
    const result = await runInit({ workspaceRoot: root });
    expect(result.notes.join("\n")).toContain("declare different workspace packages");
    expect(result.written).toEqual([]);
    await writeFile(join(root, "pnpm-workspace.yaml"), 'packages: ["packages/*"]\npackages: ["apps/*"]\n');
    expect((await runInit({ workspaceRoot: root })).notes.join("\n")).toContain("not valid YAML");
    await writeFile(join(root, "pnpm-workspace.yaml"), 'packages: ["!../packages/*"]\n');
    expect((await runInit({ workspaceRoot: root })).notes.join("\n")).toContain("contained relative paths");
  });

  it("shares a contained package scope and explicit fixture exclusions between judgement and writes", async () => {
    const root = await workspace({
      "package.json": '{"workspaces":["packages/*"]}',
      "packages/one/package.json": '{"name":"@fixture/one","exports":"./src/index.ts"}',
      "packages/one/src/index.ts": 'export { value } from "@fixture/two";',
      "packages/one/test/fixtures/sample.ts": "this is invalid TypeScript",
      "packages/two/package.json": '{"name":"@fixture/two","exports":"./src/index.tsx"}',
      "packages/two/src/index.tsx": "export function value() { return 1; }",
      "packages/README.md": "workspace packages"
    });
    await symlink("packages/README.md", join(root, "README.md"));
    await symlink("../../src", join(root, "packages/one/test/fixtures/linked"), "dir");
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    const manifestPath = join(root, WORKSPACE_CONFIG_PATHS.evidenceManifest);
    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));
    const graph = manifest.entries.find(entry => entry.source.kind === "module-graph")?.source;
    expect(graph).toMatchObject({ kind: "module-graph", pattern: "packages/**/*.{ts,tsx}" });
    if (graph?.kind !== "module-graph") throw new Error("missing graph");
    const rulePath = join(root, WORKSPACE_CONFIG_PATHS.writeRules);
    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
    expect(rules.graphPattern).toBe(graph.pattern);

    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed", evidenceFailureCause: "denied",
      failure: expect.stringContaining("denied: module traversal contains a symbolic link") });
    graph.exclude = ["packages/**/test/fixtures/**"];
    await writeFile(manifestPath, JSON.stringify(manifest));
    const output: string[] = [];
    const stream = { write: (text: string) => output.push(text) };
    const prose = () => runProseCommand([], { stdout: stream, stderr: stream }, root);
    expect(await prose()).toBe(1);
    expect(output.join("")).toContain("set matching module-graph exclude and writeRules.graphExclude");
    rules.graphExclude = graph.exclude;
    await writeFile(rulePath, JSON.stringify(rules));
    output.length = 0;
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written", written: { moduleEdgeCount: 1 } });
    expect(await prose()).toBe(0);
    expect(output.join("")).toContain("excluding packages/**/test/fixtures/**");
    expect(await runSidecarCli({ cwd: root, inputPath: WORKSPACE_CONFIG_PATHS.judgeInput,
      outputDir: ".normproof/out", evidenceManifestPath: WORKSPACE_CONFIG_PATHS.evidenceManifest, profileRootDir: ".normproof" }))
      .toMatchObject({ exitCode: 0, result: { verdictStatus: "proven" } });
    const gate = async (path: string, content: string) => (await runWriteGate({ workspaceRoot: root, toolName: "Edit", path, content })).decision;
    expect(await gate("packages/one/test/fixtures/sample.ts", "still invalid TypeScript")).toMatchObject({ decision: "allow", reasonCode: "no_violation" });
    expect(await gate("packages/two/src/index.tsx", 'export { value } from "@fixture/one";'))
      .toMatchObject({ decision: "deny", reason: expect.stringContaining("source_graph_is_acyclic") });

    await symlink("index.ts", join(root, "packages/one/src/linked.ts"));
    graph.exclude = [...graph.exclude, "packages/one/src/linked.ts"];
    await writeFile(manifestPath, JSON.stringify(manifest));
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed", evidenceFailureCause: "denied" });
  });

  it("retains the module path when export resolution is uncertain", async () => {
    const root = await workspace({
      "src/main.ts": 'import { value } from "./exports.js"; export { value };',
      "src/exports.ts": 'export * from "external-package";'
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed", evidenceFailureCause: "unsupported",
      failure: expect.stringContaining("export references could not be established within the declared source scope at src/exports.ts") });
  });

  it.each([false, true])("keeps missing or empty workspace declarations visible (source condition %s)", async useCondition => {
    const rootImports = { imports: { "#one": "./packages/one/index.ts" } };
    const original = JSON.stringify({ workspaces: ["packages/one"], ...rootImports });
    const root = await workspace({
      "package.json": original,
      ...(useCondition ? { "tsconfig.json": '{"compilerOptions":{"customConditions":["workspace-source"]}}' } : {}),
      "packages/one/package.json": JSON.stringify({ name: "@example/one",
        exports: useCondition ? { "workspace-source": "./index.ts", default: "./dist/index.js" } : "./index.ts" }),
      "packages/one/index.ts": "export const one = 1;"
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    const rules = validateWriteRuleSet(await readJson(root, WORKSPACE_CONFIG_PATHS.writeRules));
    expect(rules.workspaceSourceCondition).toBe(useCondition ? "workspace-source" : undefined);
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    for (const document of [rootImports, { ...rootImports, workspaces: [] }]) {
      const content = JSON.stringify(document);
      const result = await runWriteGate({ workspaceRoot: root, toolName: "Edit", path: "package.json", content });
      expect(result.decision).toMatchObject({ reasonCode: "could_not_decide" });
      await writeFile(join(root, "package.json"), content);
      expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "failed" });
      await writeFile(join(root, "package.json"), original);
    }
  });

  it("honors a resolved TypeScript alias that shares a workspace package name", async () => {
    const root = await workspace({
      "package.json": '{"workspaces":["packages/*"]}',
      "packages/one/package.json": '{"name":"@example/one","exports":"./index.ts"}',
      "packages/one/index.ts": "export const value = 1;",
      "packages/two/package.json": '{"name":"@example/two","exports":"./index.ts"}',
      "packages/two/index.ts": 'export { value } from "@example/one";',
      "packages/two/alias.ts": "export const value = 2;",
      "tsconfig.json": '{"compilerOptions":{"paths":{"@example/one":["./packages/two/alias.ts"]}}}'
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    const result = await runWriteGate({ workspaceRoot: root, toolName: "Edit", path: "packages/two/alias.ts",
      content: 'export { value } from "./index.js";' });
    expect(result.decision).toMatchObject({ decision: "deny", reason: expect.stringContaining("source_graph_is_acyclic") });
  });

  it("keeps root package imports in a standalone project", async () => {
    const root = await workspace({
      "package.json": JSON.stringify({ imports: { "#view": { import: "./src/view.tsx" } } }),
      "pnpm-workspace.yaml": "allowBuilds:\n  fixture: false\n",
      "src/index.ts": 'export { view } from "#view";',
      "src/view.tsx": 'export const view = "ready";'
    });
    expect(await runInit({ workspaceRoot: root })).toMatchObject({ declined: false });
    expect(await runBaselineAccept({ workspaceRoot: root })).toMatchObject({ status: "written" });
    expect(await readJson(root, WORKSPACE_CONFIG_PATHS.baseline)).toMatchObject({ values: { moduleEdgeCount: 1 } });
  });

  it("writes a pack the hardened profile loader admits from the workspace", async () => {
    const root = await foreignWorkspace();
    await runInit({ workspaceRoot: root });

    // Loaded through the real loader, from the workspace root rather than the package: a generated
    // pack that only a bespoke reader accepts is a second norm path, and there is exactly one.
    const profile = await loadNormProfile(PACKAGED_PROFILE_ID, { rootDir: join(root, ".normproof") });

    expect(profile.id).toBe(PACKAGED_PROFILE_ID);
    expect(profile.obligationTemplates.length).toBeGreaterThan(0);
  });

  it("names only paths the workspace has", async () => {
    const root = await foreignWorkspace();
    await runInit({ workspaceRoot: root });
    const manifest = validateEvidenceManifest(await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest));

    for (const entry of manifest.entries) {
      const { source } = entry;
      if (source.kind === "file" || source.kind === "record-projection") {
        // A named file must resolve, or the collector reports evidence the user never declared missing.
        await expect(readFile(join(root, source.path), "utf8"), entry.id).resolves.toBeTypeOf("string");
        continue;
      }
      if (source.kind === "baseline") {
        // The one named path that legitimately does not exist yet. A baseline is created by
        // `normproof baseline accept`, which is a deliberate act the operator performs after reading
        // the first judgement — so `init` declaring it is the declaration that makes the second step
        // reachable, not an evidence entry pointing at nothing. Asserted as a path shape rather than
        // as a file, because asserting existence here would require `init` to fabricate an accepted
        // state nobody reviewed.
        expect(source.path, entry.id).toBe(WORKSPACE_CONFIG_PATHS.baseline);
        continue;
      }
      // A pattern's leading directory must exist, or the set is empty and its obligation is vacuous.
      const patternRoot = (source.pattern.split("/**")[0] ?? "").trim();
      expect(patternRoot.length, entry.id).toBeGreaterThan(0);
      await expect(readdir(join(root, patternRoot)), entry.id).resolves.toBeInstanceOf(Array);
    }
  });

  it("omits an obligation whose subject it could not observe", async () => {
    // One flat module, no subdirectories: there is no layer boundary to state, so no dependency
    // direction obligation may be invented for one.
    const root = await workspace({
      "src/one.ts": "export const one = 1;\n",
      "src/two.ts": "export const two = 2;\n"
    });

    const result = await runInit({ workspaceRoot: root });
    const profile = await loadNormProfile(PACKAGED_PROFILE_ID, { rootDir: join(root, ".normproof") });

    expect(profile.obligationTemplates.map((template) => template.id)).not.toContain(
      "source_layers_respect_direction"
    );
    expect(result.notes.join("\n")).toContain("no layer boundary to state");
  });

  it("skips a module graph it cannot scan rather than writing a rule that cannot fail", async () => {
    const root = await workspace({
      "src/pkg/one.py": "VALUE = 1\n",
      "src/pkg/two.py": "VALUE = 2\n"
    });

    const result = await runInit({ workspaceRoot: root });

    // There is no supported graph to judge, and volume itself is no longer a quality obligation.
    expect(result.declined).toBe(true);
    expect(result.written).toEqual([]);
    expect(result.notes.join("\n")).toContain("imports are not scannable");
  });

  it("declines rather than writing a configuration whose only outcome is an error", async () => {
    const root = await workspace({ "README.md": "# no source here\n" });

    const result = await runInit({ workspaceRoot: root });

    expect(result.declined).toBe(true);
    expect(result.written).toEqual([]);
    expect(result.notes.join("\n")).toContain("No source directory recognized");
  });

  it("is idempotent: a second run changes nothing", async () => {
    const root = await foreignWorkspace();
    const first = await runInit({ workspaceRoot: root });
    const before = await fileMap(root, first.written);

    const second = await runInit({ workspaceRoot: root });

    expect(second.written).toEqual([]);
    expect([...second.skipped].sort()).toEqual([...first.written].sort());
    expect(await fileMap(root, first.written)).toEqual(before);
  });

  it("refuses to overwrite a file the user has edited", async () => {
    const root = await foreignWorkspace();
    const edited = "{\n  \"version\": \"0.1.0\",\n  \"rules\": []\n}\n";
    await mkdir(join(root, ".normproof"), { recursive: true });
    await writeFile(join(root, WORKSPACE_CONFIG_PATHS.writeRules), edited, "utf8");

    const result = await runInit({ workspaceRoot: root });

    expect(result.skipped).toEqual([WORKSPACE_CONFIG_PATHS.writeRules]);
    expect(await readFile(join(root, WORKSPACE_CONFIG_PATHS.writeRules), "utf8")).toBe(edited);
    // The remaining tiers are still generated, so re-running after adding one file is useful.
    expect(result.written).toContain(WORKSPACE_CONFIG_PATHS.evidenceManifest);
  });

  it("generates constitution obligation when .specify/ is present without writing under .specify/", async () => {
    const root = await workspace({
      ".specify/memory/constitution.md": "# Project Constitution\nPrinciples\n",
      "specs/auth/spec.md": "# Auth Spec\n",
      "src/auth.ts": "export const auth = 1;\n",
      "src/index.ts": "export const index = 1;\n"
    });

    const result = await runInit({ workspaceRoot: root });

    expect(result.notes.some((n) => n.includes("Spec-kit detected"))).toBe(true);
    // Generates nothing under .specify/
    for (const file of result.written) {
      expect(file.startsWith(".specify/")).toBe(false);
    }

    const manifest = (await readJson(root, WORKSPACE_CONFIG_PATHS.evidenceManifest)) as any;
    const constitutionEntry = manifest.entries.find((e: any) => e.id === "specify_constitution");
    expect(constitutionEntry).toEqual({
      id: "specify_constitution",
      source: { kind: "file", path: ".specify/memory/constitution.md" }
    });

    const profile = (await readJson(root, workspaceProfilePath(PACKAGED_PROFILE_ID))) as any;
    const constitutionObligation = profile.obligationTemplates.find((t: any) => t.id === "specify_constitution_declared");
    expect(constitutionObligation).toMatchObject({
      id: "specify_constitution_declared",
      severity: "blocking",
      expression: { kind: "present", evidenceId: "specify_constitution" }
    });
  });
});

describe("workspace detection", () => {
  it("reports the directories a project has rather than the ones this repository has", async () => {
    const detected = await detectWorkspace(await foreignWorkspace());

    expect(detected).toMatchObject({
      sourceRoot: "lib",
      testRoot: "spec",
      sourceExtension: ".ts"
    });
    expect([...detected.sourceLayers]).toEqual(["api", "shared"]);
  });

  it("reports nothing it did not observe", async () => {
    const detected = await detectWorkspace(await workspace({ "notes.txt": "no source\n" }));

    expect(detected.sourceRoot).toBeUndefined();
    expect(detected.testRoot).toBeUndefined();
    expect(detected.sourceExtension).toBeUndefined();
    expect([...detected.sourceLayers]).toEqual([]);
  });

  it("does not mistake generated or vendored trees for a project's own source", async () => {
    const detected = await detectWorkspace(await workspace({
      "src/keep/real.ts": "export const real = 1;\n",
      "src/keep/other.ts": "export const other = 2;\n",
      "src/node_modules/dep/index.js": "module.exports = 1;\n",
      "src/dist/bundle.js": "console.log(1);\n"
    }));

    expect([...detected.sourceLayers]).toEqual(["keep"]);
    expect(detected.sourceExtension).toBe(".ts");
  });

  it("detects .specify/ presence and stays silent when absent", async () => {
    const withSpecify = await workspace({
      ".specify/memory/constitution.md": "# Constitution\n",
      "src/app.ts": "export const a = 1;\n"
    });
    const detectedWith = await detectWorkspace(withSpecify);
    expect(detectedWith.hasSpecify).toBe(true);

    const withoutSpecify = await workspace({
      "src/app.ts": "export const a = 1;\n"
    });
    const detectedWithout = await detectWorkspace(withoutSpecify);
    expect(detectedWithout.hasSpecify).toBe(false);
  });
});
