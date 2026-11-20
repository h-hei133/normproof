import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import { parseModuleGraph, parseUnresolvedSpecifiers } from "../../src/adapters/sidecar-file/module-graph.js";
import { parseModuleSource, SOURCE_BUNDLE, SOURCE_PARSER } from "../../src/adapters/sidecar-file/source-parser.js";
import { byteHash } from "../../src/adapters/sidecar-file/capture.js";
import { validateEvidenceEnvelope } from "../../src/contracts/sidecar/evidence-envelope.js";
import { validateEvidenceManifest } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";
import { formatModuleGraphRecord } from "../../src/contracts/sidecar/module-graph.js";
import { runSidecarCheck } from "../../src/runtime/sidecar-check-run.js";

const corpus = resolve("test/fixtures/module-extraction");
type Fixture = {
  id: string; files: Record<string, string>; pattern?: string; workspace?: string;
  knownDependency?: string; generated?: "symlink" | "symlink-entry" | "edges" | "paths";
  generatedNodes?: number; generatedEdges?: number; generatedPaths?: number;
  expected: { status: string; edges: string[]; unresolved: string[]; functions: Record<string, string[]>; verdict: string };
};
const manifest = JSON.parse(await readFile(join(corpus, "manifest.json"), "utf8")) as { cases: Fixture[] };
const roots: string[] = [];
afterEach(async () => { for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); });

async function materialize(fixture: Fixture) {
  await mkdir(".tmp", { recursive: true });
  const root = await mkdtemp(resolve(".tmp/module-corpus-"));
  roots.push(root);
  await mkdir(join(root, "workspace/src"), { recursive: true });
  await mkdir(join(root, "norm-packs/module-extraction"), { recursive: true });
  await writeFile(join(root, "norm-packs/module-extraction/profile.json"), await readFile(join(corpus, "profile.json")));
  for (const [source, target] of Object.entries(fixture.files)) {
    const path = join(root, "workspace", target);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, await readFile(join(corpus, source)));
  }
  if (fixture.generated === "symlink") {
    await rm(join(root, "workspace/src"), { recursive: true });
    await mkdir(join(root, "outside"));
    await writeFile(join(root, "outside/main.ts"), await readFile(join(corpus, "single.ts")));
    await symlink("../outside", join(root, "workspace/src"));
  } else if (fixture.generated === "symlink-entry") {
    await mkdir(join(root, "outside"));
    await writeFile(join(root, "outside/main.ts"), await readFile(join(corpus, "single.ts")));
    await symlink("../../outside/main.ts", join(root, "workspace/src/main.ts"));
  } else if (fixture.generated === "edges") {
    const count = fixture.generatedNodes!;
    for (let i = 0; i < count; i += 1) {
      const imports = Array.from({ length: count }, (_, j) => j === i ? "" : `import './m${j}.js';`).join("\n");
      await writeFile(join(root, `workspace/src/m${i}.ts`), imports);
    }
    expect(count * (count - 1)).toBe(fixture.generatedEdges);
  } else if (fixture.generated === "paths") {
    for (let i = 0; i < fixture.generatedPaths!; i += 1) await writeFile(join(root, `workspace/src/m${i}.ts`), "export {};\n");
  }
  return root;
}

async function run(root: string, fixture: Fixture, checkExports?: true) {
  const pattern = fixture.pattern ?? "src/**/*";
  const captured = await collectEvidence(validateEvidenceManifest({ version: "0.1.0", workspace: fixture.workspace ?? "workspace", entries: [
    { id: "source_module_graph", source: { kind: "module-graph", pattern, ...(checkExports ? { checkExports } : {}) } },
    { id: "source_module_functions", source: { kind: "module-functions", pattern } }
  ] }), root);
  const artifacts: Record<string, string> = {};
  const result = await runSidecarCheck({
    runId: "module-corpus", taskText: "Judge declared modules.", taskAllowsMutation: false, evidences: captured.evidences,
    taskManifest: { version: "0.5", taskId: "module-corpus", normProfile: "module-extraction", mode: "read_only",
      goal: "Judge declared modules.", workspace: ".", allowsMutation: false, verification: { required: false, commands: [] } }
  }, {
    reader: async pointer => ({ content: captured.fileSetListings[pointer.id] ?? null }),
    captureMetadata: captured.captureMetadata, authorities: captured.authorities, profileRootDir: root,
    graphBudgets: captured.graphBudgets,
    artifactWriter: async (path, text) => { artifacts[path] = text; }
  });
  return { captured, artifacts, result };
}

describe("frozen module extraction corpus", () => {
  for (const fixture of manifest.cases) it(fixture.id, async () => {
    const root = await materialize(fixture);
    const first = await run(root, fixture);
    const { captured, artifacts } = first;
    const graph = captured.captureMetadata.captures.source_module_graph;
    expect(graph.status).toBe(fixture.expected.status);
    expect(graph.collector.parser).toEqual(SOURCE_PARSER);
    const ledger = JSON.parse(artifacts["ledger.json"]);
    expect(validateEvidenceEnvelope(ledger.evidenceEnvelope)).toEqual([]);
    if (fixture.id === "single") {
      for (const change of [
        { version: "5.9.2" }, { dependencyVersion: "^5.9.3" }, { lockfileHash: "unknown" }, { rawContent: "forbidden" }
      ]) {
        const mutated = structuredClone(ledger.evidenceEnvelope);
        Object.assign(mutated.captures.source_module_graph.collector.parser, change);
        expect(validateEvidenceEnvelope(mutated).length).toBeGreaterThan(0);
      }
      const missing = structuredClone(ledger.evidenceEnvelope);
      delete missing.captures.source_module_graph.collector.parser;
      expect(validateEvidenceEnvelope(missing).length).toBeGreaterThan(0);
    }
    let actualEdges: string[] | undefined;
    if (graph.status === "present") {
      const listing = captured.fileSetListings.source_module_graph;
      const edges = parseModuleGraph(listing).map(formatModuleGraphRecord);
      actualEdges = edges;
      const unresolved = parseUnresolvedSpecifiers(listing).map(edge => `${edge.from} -> ${edge.specifier}`);
      // Two directions independently diagnose fabricated and omitted edges against the frozen oracle.
      expect(edges.filter(edge => !fixture.expected.edges.includes(edge)), "soundness").toEqual([]);
      expect(fixture.expected.edges.filter(edge => !edges.includes(edge)), "completeness").toEqual([]);
      expect(edges).toEqual(fixture.expected.edges);
      expect(unresolved).toEqual(fixture.expected.unresolved);
      expect(captured.moduleFunctionCounts.source_module_functions).toEqual(Object.fromEntries(
        Object.entries(fixture.expected.functions).map(([path, names]) => [path, names.length])
      ));
      expect(captured.fileSetListings.source_module_functions).toBe(Object.entries(fixture.expected.functions)
        .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).flatMap(([path, names]) => names.map(name => `${path} -> ${name}`)).join("\n"));
    } else {
      expect(captured.evidences.source_module_graph.error).toMatch(new RegExp(`^${fixture.expected.status}:`));
      expect(captured.fileSetListings).not.toHaveProperty("source_module_graph");
      expect(captured.moduleEdges).not.toHaveProperty("source_module_graph");
      if (fixture.generated !== "edges") {
        expect(captured.captureMetadata.captures.source_module_functions.status).toBe(fixture.expected.status);
        expect(captured.fileSetListings).not.toHaveProperty("source_module_functions");
      }
    }
    if (fixture.id === "long-import") expect((await readFile(join(corpus, "long-import.ts"), "utf8")).indexOf("from")).toBeGreaterThan(512);
    if (fixture.knownDependency) {
      // Literal dependency exists in the rejected source; rejection cannot mean an empty graph.
      expect(await readFile(join(corpus, "unsupported.vue"), "utf8")).toContain('import "./target.js"');
      expect(fixture.knownDependency).toBe("src/main.vue -> src/target.ts");
      expect(parseModuleSource(await readFile(join(corpus, "unsupported.vue"), "utf8"), "src/main.vue").status).toBe("unsupported");
    }
    expect(ledger.evidenceEnvelope.verdictStatus).toBe(fixture.expected.verdict);
    const replay = await run(root, fixture);
    expect(replay.captured).toEqual(captured);
    const withoutTime = (text: string) => text.replace(/("generatedAt"\s*:\s*)"[^"]*"/g, '$1"<timestamp>"');
    for (const name of ["ledger.json", "verdict.json"]) expect(withoutTime(replay.artifacts[name])).toBe(withoutTime(artifacts[name]));
    console.log(`${fixture.id}: ${graph.status}; edges=${actualEdges?.length ?? "unavailable"}; verdict=${ledger.evidenceEnvelope.verdictStatus}; replay=stable${fixture.id === "long-import" ? `; ${actualEdges?.join(", ")}` : ""}`);
  }, 30_000);

  it("distinguishes runtime cycles from type links and keeps missing type targets visible", async () => {
    const fixture = manifest.cases.find(item => item.id === "type-only")!;
    const root = await materialize(fixture);
    const a = join(root, "workspace/src/main.ts");
    const b = join(root, "workspace/src/target.ts");
    await writeFile(a, 'import type { B } from "./target.js";\nexport type A = B;\nexport function value() {}\n');
    await writeFile(b, 'import { type A } from "./main.js";\nexport type B = { ref?: A };\n');

    const pure = await run(root, fixture);
    expect(JSON.parse(pure.artifacts["verdict.json"]).status).toBe("proven");
    expect(pure.captured.fileSetListings.source_module_graph).toBe(
      "src/main.ts -> type-only -> src/target.ts\nsrc/target.ts -> type-only -> src/main.ts\n"
    );

    await writeFile(b, 'import { type A, value } from "./main.js";\nexport type B = { ref?: A };\nvalue();\n');
    const mixed = await run(root, fixture);
    expect(JSON.parse(mixed.artifacts["verdict.json"]).status).toBe("proven");
    expect(mixed.captured.fileSetListings.source_module_graph).toBe(
      "src/main.ts -> type-only -> src/target.ts\nsrc/target.ts -> src/main.ts\n"
    );

    await writeFile(a, 'import { type B, other } from "./target.js";\nexport type A = B;\nexport function value() { return other; }\n');
    await writeFile(b, 'import { type A, value } from "./main.js";\nexport type B = A;\nexport const other = value;\n');
    const runtime = await run(root, fixture);
    expect(JSON.parse(runtime.artifacts["verdict.json"]).obligations).toContainEqual(expect.objectContaining({
      id: "source_graph_is_acyclic",
      status: "failed",
      reason: expect.stringContaining("src/main.ts -> src/target.ts -> src/main.ts")
    }));

    await writeFile(b, 'import type { Missing } from "./absent.js";\nexport type B = Missing;\n');
    const unresolved = await run(root, fixture);
    expect(JSON.parse(unresolved.artifacts["verdict.json"]).status).toBe("failed");
    expect(unresolved.captured.fileSetListings.source_module_graph).toContain(
      "unresolved: src/target.ts -> ./absent.js"
    );
  });

  it("binds parser metadata to the exact runtime dependency and lockfile", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8"));
    const lock = await readFile("package-lock.json");
    expect(pkg.dependencies.typescript).toBe("5.9.3");
    expect(SOURCE_PARSER.version).toBe(pkg.dependencies.typescript);
    expect(SOURCE_BUNDLE).toEqual({ name: pkg.name, version: pkg.version, collectorVersion: "3" });
    expect(SOURCE_PARSER.lockfileHash).toBe(byteHash(lock));
    expect(JSON.parse(lock.toString()).packages["node_modules/typescript"].dev).toBeUndefined();
    const profile = JSON.parse(await readFile(join(corpus, "profile.json"), "utf8"));
    const shipped = JSON.parse(await readFile("norm-packs/repository-engineering-v0/profile.json", "utf8"));
    const ids = profile.obligationTemplates.map((item: { id: string }) => item.id);
    expect(profile.obligationTemplates).toEqual(shipped.obligationTemplates.filter((item: { id: string }) => ids.includes(item.id)));
  });

  it("blocks a confirmed missing named export in the cold terminal judgement", async () => {
    const fixture = manifest.cases.find(item => item.id === "type-only")!;
    const root = await materialize(fixture);
    await writeFile(join(root, "workspace/src/main.ts"), 'import { removed } from "./target.js";\nremoved();\n');
    await writeFile(join(root, "workspace/src/target.ts"), 'export function retained() {}\n');
    const result = await run(root, fixture, true);
    expect(result.result.verdict.status).toBe("failed");
    expect(result.captured.fileSetListings.source_module_graph).toContain(
      "unresolved: src/main.ts -> ./target.js#removed"
    );
    await writeFile(join(root, "workspace/src/main.ts"), 'import { retained } from "./target.js";\nretained();\n');
    expect((await run(root, fixture, true)).result.verdict.status).toBe("proven");
  });
});
