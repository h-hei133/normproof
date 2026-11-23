import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { PassThrough, Readable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFrames } from "../../src/adapters/protocol/frames.js";
import { byteHash } from "../../src/adapters/sidecar-file/capture.js";
import { ConfigParseCache, parseConfig } from "../../src/adapters/sidecar-file/workspace/parse-cache.js";
import { runWriteGate, runWriteGateHook, runWriteGateStdio } from "../../src/adapters/write-gate/hook.js";
import type { WriteRule, WriteRuleSet } from "../../src/contracts/hooks/write-rule-contracts.js";
import type { WriteGateResultOutput } from "../../src/contracts/hooks/write-gate-contracts.js";

const baseline: WriteRule = { kind: "moduleFunctionBaseline", id: "functions", message: "Extract a responsibility." };
const cycles: WriteRule = { kind: "noNewCycle", id: "cycles", message: "Break the cycle at its value edge." };
const exports: WriteRule = { kind: "breakingExportImpact", id: "exports", message: "Update the references and export together." };
const roots: string[] = [];

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

async function workspace(rules: WriteRuleSet, files: Readonly<Record<string, string>> = {}): Promise<string> {
  const temp = resolve(".tmp");
  await mkdir(temp, { recursive: true });
  const root = await mkdtemp(join(temp, "workspace-write-"));
  roots.push(root);
  await mkdir(join(root, ".normproof"));
  await writeFile(join(root, ".normproof/write-rules.json"), JSON.stringify(rules));
  for (const [path, content] of Object.entries(files)) {
    const target = join(root, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  return root;
}

async function write(root: string, path: string, content: string) {
  return (await runWriteGate({ workspaceRoot: root, toolName: "Write", path, content })).decision;
}

async function hook(root: string, toolName: string, input: object, emitResult = false): Promise<string> {
  const stdout: string[] = [];
  const stderr: string[] = [];
  await runWriteGateHook({
    cwd: root,
    stdin: Readable.from([JSON.stringify({ hook_event_name: "PreToolUse", cwd: root, tool_name: toolName, tool_input: input })]) as unknown as NodeJS.ReadStream,
    stdout: { write: text => stdout.push(text) },
    stderr: { write: text => stderr.push(text) },
    emitResult
  });
  expect(stderr).toEqual([]);
  return stdout.join("");
}

async function patch(root: string, writes: readonly { path: string; content: string | null }[]): Promise<WriteGateResultOutput> {
  return JSON.parse(await hook(root, "apply_patch", { prepared_writes: writes }, true));
}

describe("workspace write rules through the gate", () => {
  it("resolves root imports in a condition-only configuration with no workspace members", async () => {
    const root = await workspace({
      version: "0.2.0", graphPattern: "src/**/*.ts", workspaceSourceCondition: "source-check", rules: [cycles]
    }, {
      "package.json": JSON.stringify({ workspaces: [], imports: { "#entry": "./src/entry.ts" } }),
      "src/entry.ts": 'import "./target.js";',
      "src/target.ts": "export {};"
    });
    expect(await write(root, "src/target.ts", 'import "#entry";')).toMatchObject({ decision: "deny" });
  });

  it("reuses only successful base parses of the same content and format", () => {
    const cache = new ConfigParseCache();
    const parser = vi.fn((text: string) => text === "{}" ? undefined : { text });
    const captured = (text: string) => {
      const bytes = Buffer.from(text);
      return { bytes, hash: byteHash(bytes) };
    };
    const base = '{"a":1}';
    const overlay = '{"a":2}';
    expect(parseConfig("package", captured(base), parser, cache)).toEqual({ text: base });
    expect(parseConfig("package", captured(base), parser, cache)).toEqual({ text: base });
    expect(parser).toHaveBeenCalledTimes(1);
    expect(parseConfig("tsconfig:tsconfig.json", captured(base), parser, cache)).toEqual({ text: base });
    expect(parseConfig("package", { text: overlay }, parser, cache)).toEqual({ text: overlay });
    expect(parseConfig("package", captured(overlay), parser, cache)).toEqual({ text: overlay });
    expect(parser).toHaveBeenCalledTimes(4);
    expect(parseConfig("package", captured("{}"), parser, cache)).toBeUndefined();
    expect(parseConfig("package", captured("{}"), parser, cache)).toBeUndefined();
    expect(parser).toHaveBeenCalledTimes(6);
  });

  it("reacquires package manifests and inherited tsconfig in a warm worker", async () => {
    const packagePath = "packages/lib/package.json";
    const configPath = "tsconfig.base.json";
    const sourcePath = "packages/host/index.ts";
    const packagePublic = JSON.stringify({ name: "@fixture/lib", exports: "./public.ts" });
    const packagePrivate = packagePublic.replace("public.ts", "secret.ts");
    const configPublic = '{ /* inherited */ "compilerOptions": { "paths": { "@alias/lib": ["./packages/lib/public.ts"] } } }';
    const configPrivate = configPublic.replace("public.ts", "secret.ts");
    const root = await workspace({
      version: "0.2.0", graphPattern: "packages/**/*.ts", workspacePackages: true, tsconfigPath: "tsconfig.json",
      rules: [{ kind: "noReachableDependency", id: "private", from: "packages/host/**", to: "packages/lib/secret.ts",
        message: "Use the public entry." }]
    }, {
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "packages/host/package.json": JSON.stringify({ name: "@fixture/host" }),
      [packagePath]: packagePublic,
      [sourcePath]: "export {};",
      "packages/lib/public.ts": "export {};",
      "packages/lib/secret.ts": "export {};",
      "tsconfig.json": '{"extends":"./tsconfig.base.json"}',
      [configPath]: configPublic
    });

    const input = new PassThrough();
    const output = new PassThrough();
    const serve = runWriteGateStdio(input, output, root);
    const responses = readFrames(output, 16_384);
    let id = 0;
    const check = async (specifier: string, overlay?: { path: string; content: string | null }) => {
      const write = { path: sourcePath, content: `import "${specifier}";` };
      input.write(JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "writeGate/check", params: {
        tool_name: "apply_patch", tool_input: { prepared_writes: overlay ? [write, overlay] : [write] }
      } }) + "\n");
      const frame = await responses.next();
      if (frame.done) throw new Error("Write gate did not return a frame");
      const response = JSON.parse(frame.value) as { id: number; result: WriteGateResultOutput };
      expect(response.id).toBe(id);
      return response.result;
    };

    const allowed = { decision: "allow", reasonCode: "no_violation" };
    const blocked = { decision: "block", reasonCode: "violation", reason: expect.stringContaining("packages/lib/secret.ts") };
    const incomplete = { decision: "allow", reasonCode: "could_not_decide" };
    try {
      expect(await check("@fixture/lib")).toMatchObject(allowed);
      expect(await check("@alias/lib")).toMatchObject(allowed);
      expect(await check("@fixture/lib", { path: packagePath, content: packagePrivate })).toMatchObject(blocked);
      expect(await check("@fixture/lib")).toMatchObject(allowed);
      expect(await check("@alias/lib", { path: configPath, content: configPrivate })).toMatchObject(blocked);
      expect(await check("@alias/lib", { path: configPath, content: null })).toMatchObject(incomplete);
      expect(await check("@alias/lib")).toMatchObject(allowed);

      await writeFile(join(root, packagePath), packagePrivate);
      expect(await check("@fixture/lib")).toMatchObject(blocked);
      expect(await check("@fixture/lib", { path: packagePath, content: null })).toMatchObject(allowed);
      expect(await check("@fixture/lib")).toMatchObject(blocked);
      await writeFile(join(root, configPath), configPrivate);
      expect(await check("@alias/lib")).toMatchObject(blocked);

      await writeFile(join(root, packagePath), "{ invalid");
      expect(await check("@fixture/lib")).toMatchObject(incomplete);
      await writeFile(join(root, packagePath), packagePublic);
      await rm(join(root, configPath));
      expect(await check("@alias/lib")).toMatchObject(incomplete);
      await writeFile(join(root, configPath), configPublic);
      expect(await check("@fixture/lib")).toMatchObject(allowed);
      expect(await check("@alias/lib")).toMatchObject(allowed);

      await mkdir(join(root, "packages/another"));
      await writeFile(join(root, "packages/another/package.json"), packagePublic);
      expect(await check("@fixture/lib")).toMatchObject(incomplete);
    } finally {
      input.end();
      await serve;
      output.destroy();
    }
  });

  it("denies a newly authored relative dependency across package roots with a concrete path", async () => {
    const root = await workspace({
      version: "0.2.0", graphPattern: "packages/**/*.ts", workspaceSourceCondition: "source",
      rules: [cycles, { kind: "noReachableDependency", id: "layer", from: "packages/domain/**", to: "packages/shell/**",
        message: "Keep the shell dependency out of the domain." }, exports]
    }, {
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "packages/domain/package.json": JSON.stringify({ name: "domain" }),
      "packages/shell/package.json": JSON.stringify({ name: "shell" }),
      "packages/domain/src/index.ts": "export { value } from './value.js';",
      "packages/domain/src/value.ts": "export const value = 1;",
      "packages/shell/src/index.ts": "export const service = 1;"
    });
    expect(await patch(root, [{ path: "packages/domain/src/value.ts",
      content: "import { service } from '../../shell/src/index.js'; export const value = service;" }]))
      .toMatchObject({ decision: "block", reasonCode: "violation", reason: expect.stringContaining(
        "layer: new forbidden dependency packages/domain/src/index.ts -> packages/domain/src/value.ts -> packages/shell/src/index.ts"
      ) });
    expect(await patch(root, [{ path: "packages/domain/src/value.ts",
      content: "import './local.js'; export const value = 1;" }]))
      .toMatchObject({ decision: "allow", reasonCode: "could_not_decide" });
  });

  it("preserves a cached export surface when an edit only adds a type import", async () => {
    const source = "export const value = 1;\n";
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [exports] }, {
      "src/value.ts": source,
      "src/shape.ts": "export type Shape = number;\n",
      "src/client.ts": "void import('./value.js');\n"
    });
    expect(await write(root, "src/value.ts", source)).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/value.ts", `${source}import type { Shape } from './shape.js';\n`))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
  });

  it("preserves higher legacy v2 ceilings while flooring under-seed and new paths at the configured seed", async () => {
    const root = await workspace({ version: "0.2.0", rules: [baseline] }, {
      "src/old.ts": "function first() {}\nfunction second() {}\n",
      "src/zero.ts": "export const zero = 0;\n",
      ".normproof/baseline.json": JSON.stringify({
        version: 2, values: {}, moduleFunctionSeed: 1,
        moduleFunctionCeilings: { "src/old.ts": 2, "src/zero.ts": 0, "src/new.ts": 9 }
      })
    });
    const one = "function first() {}\n";
    const two = `${one}function second() {}\n`;
    expect(await write(root, "src/old.ts", two)).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/old.ts", `${two}function third() {}\n`)).toMatchObject({
      decision: "deny", reason: expect.stringContaining("1 over its accepted ceiling of 2")
    });
    expect(await write(root, "src/zero.ts", "export const zero = 1;\n")).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/zero.ts", one)).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/zero.ts", two)).toMatchObject({ decision: "deny", reason: expect.stringContaining("ceiling of 1") });
    expect(await write(root, "src/new.ts", one)).toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/new.ts", two)).toMatchObject({ decision: "deny", reason: expect.stringContaining("ceiling of 1") });
  });

  it.each([["missing", undefined], ["stale", '{"sourceFileCount":3}']] as const)(
    "keeps a %s baseline separate from a clean assessment", async (_status, data) => {
      const root = await workspace({ version: "0.2.0", rules: [baseline] },
        data === undefined ? {} : { ".normproof/baseline.json": data });
      const result = JSON.parse(await hook(root, "Write", { file_path: "src/new.ts", content: "export function first() {}\n" }, true));
      expect(result).toMatchObject({
        decision: "allow", reasonCode: "could_not_decide", additionalContext: expect.stringContaining("accepted v2 baseline")
      });
    }
  );

  it("blocks a known value cycle and admits mixed and pure type cycles", async () => {
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [cycles] }, {
      "src/a.ts": "export type A = { size: number };\n",
      "src/b.ts": "import type { A } from './a.js';\nimport './c.js';\nexport type B = A;\n",
      "src/c.ts": "import './a.js';\n"
    });
    const denied = JSON.parse(await hook(root, "Write", { file_path: "src/a.ts", content: "import './b.js';\nexport type A = number;\n" }));
    expect(denied).toEqual({ hookSpecificOutput: {
      hookEventName: "PreToolUse", permissionDecision: "deny",
      permissionDecisionReason: expect.stringContaining("src/a.ts -> src/b.ts -> src/c.ts -> src/a.ts (value edge src/a.ts -> src/b.ts)")
    } });
    expect(await hook(root, "Edit", { file_path: "src/a.ts", content: "import type { B } from './b.js';\nexport type A = B;\n" }, true))
      .toContain('"reasonCode":"no_violation"');
    await writeFile(join(root, "src/b.ts"), "import type { A } from './a.js';\nexport type B = A;\n");
    expect(await write(root, "src/a.ts", "import type { B } from './b.js';\nexport type A = B;\n"))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "src/a.ts", "import './b.js';\nexport type A = number;\n"))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
  });

  it("names the unchanged upstream source and the permitted layer in a reachability denial", async () => {
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [{
      kind: "noReachableDependency", id: "layer", from: "src/core/**", to: "src/internal/**", allowed: ["src/api/**"],
      message: "Import the public API."
    }] }, {
      "src/core/root.ts": "import '../shared/start.js';\n",
      "src/shared/start.ts": "import './bridge.js';\n",
      "src/shared/bridge.ts": "export {};\n",
      "src/internal/owner.ts": "export {};\n"
    });
    const result = await write(root, "src/shared/bridge.ts", "import '../internal/owner.js';\n");
    expect(result).toMatchObject({ decision: "deny", reason: expect.stringContaining(
      "src/core/root.ts -> src/shared/start.ts -> src/shared/bridge.ts -> src/internal/owner.ts. Allowed dependency layers src/api/**"
    ) });
  });

  it("puts concrete broken references in advisory context without issuing a permission decision", async () => {
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [exports] }, {
      "src/lib.ts": "export const former = 1;\n",
      "src/use.ts": "import { former } from './lib.js';\nexport const value = former;\n"
    });
    const input = { file_path: "src/lib.ts", content: "export const replacement = 1;\n" };
    const result = JSON.parse(await hook(root, "Edit", input, true)) as WriteGateResultOutput;
    expect(result).toMatchObject({ decision: "allow_with_advisory", reasonCode: "advisory", reason: expect.stringContaining(
      'src/use.ts references "former" from src/lib.ts'
    ) });
    expect(result.additionalContext).toBe(result.reason);
    expect(JSON.parse(await hook(root, "Edit", input))).toEqual({ hookSpecificOutput: {
      hookEventName: "PreToolUse", additionalContext: result.reason
    } });
  });

  it("checks workspace package exports from the same declared public source", async () => {
    const packagePath = "packages/library/package.json";
    const metadata = JSON.stringify({
      name: "@fixture/library",
      exports: { ".": { types: "./api.d.ts", "source-check": "./src/index.ts" } }
    });
    const root = await workspace({
      version: "0.2.0", graphPattern: "packages/**/*.ts", workspaceSourceCondition: "source-check", rules: [exports]
    }, {
      "package.json": JSON.stringify({ workspaces: ["packages/library"] }),
      [packagePath]: metadata,
      "packages/library/src/index.ts": "export const former = 1;",
      "packages/library/api.d.ts": "export declare const former: number;",
      "packages/host/index.ts": 'import { former } from "@fixture/library";'
    });
    expect(await write(root, "packages/library/src/index.ts", "export const replacement = 1;")).toMatchObject({
      decision: "allow_with_advisory", reason: expect.stringContaining('packages/host/index.ts references "former"')
    });
    expect(await patch(root, [
      { path: packagePath, content: metadata },
      { path: "packages/library/src/index.ts", content: "export const replacement = 1;" }
    ])).toMatchObject({
      decision: "allow_with_advisory", reason: expect.stringContaining('packages/host/index.ts references "former"')
    });
    expect(await patch(root, [
      { path: packagePath, content: JSON.stringify({ name: "@fixture/library", exports: { ".": { "source-check": "./src/alt.ts" } } }) },
      { path: "packages/library/src/alt.ts", content: "export const former = 1;" }
    ])).toMatchObject({ decision: "allow", reasonCode: "no_violation" });
    expect(await patch(root, [
      { path: packagePath, content: "{not json" },
      { path: "packages/library/src/index.ts", content: "export const replacement = 1;" }
    ])).toMatchObject({
      decision: "allow", reasonCode: "could_not_decide", additionalContext: expect.stringContaining("workspace package manifest")
    });
  });

  it("reports could_not_decide instead of not_a_judged_write when apply_patch exceeds target limits", async () => {
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [cycles] });
    const oversized = Array.from({ length: 129 }, (_, index) => ({
      path: `src/f${index}.ts`, content: "export const value = 1;\n"
    }));
    expect(await patch(root, oversized)).toMatchObject({
      decision: "allow", reasonCode: "could_not_decide", additionalContext: expect.stringContaining("128 targets")
    });
  });

  it("assesses simultaneous replacements and deletes as one proposed graph without writing the files", async () => {
    const original = "export const former = 1;\n";
    const root = await workspace({ version: "0.2.0", graphPattern: "src/**/*.ts", rules: [exports] }, {
      "src/lib.ts": original,
      "src/use.ts": "import { former } from './lib.js';\nexport const value = former;\n"
    });
    expect(await patch(root, [{ path: "src/lib.ts", content: null }])).toMatchObject({
      decision: "allow_with_advisory", additionalContext: expect.stringContaining("src/use.ts")
    });
    expect(await patch(root, [
      { path: "src/lib.ts", content: "export const replacement = 1;\n" },
      { path: "src/use.ts", content: "import { replacement } from './lib.js';\nexport const value = replacement;\n" }
    ])).toMatchObject({ decision: "allow", reasonCode: "no_violation" });
    expect(await patch(root, [
      { path: "src/lib.ts", content: null },
      { path: "src/moved.ts", content: original },
      { path: "src/use.ts", content: "import { former } from './moved.js';\nexport const value = former;\n" }
    ])).toMatchObject({ decision: "allow", reasonCode: "no_violation" });
    expect(await readFile(join(root, "src/lib.ts"), "utf8")).toBe(original);
    await expect(readFile(join(root, "src/moved.ts"), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("advises when a new module lacks a counterpart and resolves it within an atomic patch", async () => {
    const root = await workspace({ version: "0.2.0", rules: [{
      kind: "counterpartAdvisory", id: "counterpart", pattern: "src/*.ts", transform: { from: "src/*.ts", to: "test/*.test.ts" },
      message: "Add a focused counterpart."
    }] });
    const proposed = { path: "src/worker.ts", content: "export const worker = 1;\n" };
    expect(await write(root, proposed.path, proposed.content)).toMatchObject({
      decision: "allow_with_advisory", reason: expect.stringContaining("test/worker.test.ts")
    });
    expect(await patch(root, [proposed, { path: "test/worker.test.ts", content: "export {};\n" }]))
      .toMatchObject({ decision: "allow", reasonCode: "no_violation" });
  });

  it("honors excludeFrom/excludeTo on noReachableDependency and exclude on moduleFunctionBaseline", async () => {
    const root = await workspace({
      version: "0.2.0",
      graphPattern: "packages/**/*.ts",
      rules: [
        {
          kind: "noReachableDependency",
          id: "domain_not_shell",
          from: "packages/**",
          excludeFrom: ["packages/shell/**"],
          to: "packages/shell/**",
          excludeTo: ["packages/shell/src/public.ts"],
          message: "Domain packages must not reach shell internals."
        },
        {
          kind: "moduleFunctionBaseline",
          id: "functions",
          pattern: "packages/**/*.ts",
          exclude: ["**/*.test.ts"],
          message: "Extract a responsibility."
        }
      ]
    }, {
      "packages/shell/src/internal.ts": "export const secret = 1;\n",
      "packages/shell/src/public.ts": "export const ok = 1;\n",
      "packages/shell/src/host.ts": "export {};\n",
      "packages/core/src/domain.ts": "export {};\n",
      ".normproof/baseline.json": JSON.stringify({
        version: 2,
        values: {},
        moduleFunctionSeed: 1,
        moduleFunctionCeilings: {}
      })
    });

    expect(await write(root, "packages/core/src/domain.ts", "import '../../shell/src/internal.js';\n")).toMatchObject({
      decision: "deny",
      reason: expect.stringContaining("packages/core/src/domain.ts -> packages/shell/src/internal.ts")
    });
    expect(await write(root, "packages/core/src/domain.ts", "import '../../shell/src/public.js';\n"))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "packages/shell/src/host.ts", "import './internal.js';\n"))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "packages/core/src/domain.test.ts", "function a() {}\nfunction b() {}\n"))
      .toEqual({ decision: "allow", reasonCode: "no_violation" });
    expect(await write(root, "packages/core/src/domain.ts", "function a() {}\nfunction b() {}\n")).toMatchObject({
      decision: "deny",
      reason: expect.stringContaining("1 over its accepted ceiling of 1")
    });
  });

  it("evaluates tsconfigPath aliases and in-memory tsconfig overlays in write-gate", async () => {
    const root = await workspace({
      version: "0.2.0",
      graphPattern: "src/**/*.ts",
      tsconfigPath: "tsconfig.json",
      rules: [cycles]
    }, {
      "tsconfig.json": JSON.stringify({
        compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"] } }
      }),
      "src/a.ts": "export const a = 1;\n",
      "src/b.ts": 'import { a } from "@/a.js";\nexport const b = a;\n'
    });

    expect(await write(root, "src/a.ts", 'import { b } from "@/b.js";\nexport const a = b;\n')).toMatchObject({
      decision: "deny",
      reason: expect.stringContaining("src/a.ts -> src/b.ts -> src/a.ts")
    });
    expect(await patch(root, [
      { path: "tsconfig.json", content: JSON.stringify({ compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"], "@alt/*": ["src/*"] } } }) },
      { path: "src/a.ts", content: 'import { b } from "@alt/b.js";\nexport const a = b;\n' }
    ])).toMatchObject({
      decision: "block",
      reason: expect.stringContaining("src/a.ts -> src/b.ts -> src/a.ts")
    });
  });

  it("evaluates a proposed change to a locally inherited alias configuration", async () => {
    const root = await workspace({
      version: "0.2.0", graphPattern: "src/**/*.ts", tsconfigPath: "tsconfig.json", rules: [cycles]
    }, {
      "tsconfig.json": '{"extends":"./config/base.json"}',
      "config/base.json": '{"compilerOptions":{"paths":{"@entry":["../src/a.js"]}}}',
      "src/a.ts": "export const a = 1;",
      "src/b.ts": 'import { a } from "@entry"; export const b = a;',
      "src/c.ts": 'export { b as a } from "./b.js";'
    });

    expect(await patch(root, [{ path: "config/base.json",
      content: '{"compilerOptions":{"paths":{"@entry":["../src/c.js"]}}}' }])).toMatchObject({
      decision: "block", reason: expect.stringContaining("src/b.ts -> src/c.ts -> src/b.ts")
    });
    expect(await patch(root, [{ path: "other.json", content: "{}" }])).toMatchObject({
      decision: "allow", reasonCode: "no_violation"
    });
  });
});
