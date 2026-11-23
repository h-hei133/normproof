import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import { collectModuleFunctions, collectModuleGraph } from "../../src/adapters/sidecar-file/module-graph.js";
import { createFunctionFacts } from "../../src/adapters/sidecar-file/source-facts.js";
import * as sourceParser from "../../src/adapters/sidecar-file/source-parser.js";
import { GRAPH_SAFETY } from "../../src/contracts/sidecar/graph-budget.js";
import { readModuleGraph } from "../../src/engine/proof/expression/graph.js";
import { classifyEvidenceFailure } from "../../src/contracts/proof/obligation-expression.js";
import {
  EVIDENCE_MANIFEST_VERSION,
  parseEvidenceManifestText,
  validateEvidenceManifest,
  type EvidenceManifest
} from "../../src/contracts/sidecar/evidence-manifest-contracts.js";

type Fixture = { rootDir: string; manifestDir: string; workspace: string };

async function makeFixture(): Promise<Fixture> {
  const rootDir = await mkdtemp(join(tmpdir(), "normproof-evidence-manifest-"));
  const manifestDir = join(rootDir, "manifest");
  const workspace = join(rootDir, "workspace");
  await mkdir(manifestDir, { recursive: true });
  await mkdir(join(workspace, "src", "runtime", "nested"), { recursive: true });
  await mkdir(join(workspace, "src", "adapters"), { recursive: true });
  await writeFile(join(workspace, "AGENTS.md"), "invariants\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "run.ts"), "export const run = 1;\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "nested", "deep.ts"), "export const deep = 2;\n", "utf8");
  await writeFile(join(workspace, "src", "runtime", "notes.md"), "not typescript\n", "utf8");
  await writeFile(join(workspace, "src", "adapters", "adapter.ts"), "export const a = 3;\n", "utf8");
  return { rootDir, manifestDir, workspace };
}

function manifestFor(entries: EvidenceManifest["entries"]): EvidenceManifest {
  return { version: EVIDENCE_MANIFEST_VERSION, workspace: "../workspace", entries };
}

describe("evidence manifest contract", () => {
  it("admits one bounded workspace source condition on a module-graph source", () => {
    const manifest = (workspaceSourceCondition: string) => ({
      version: EVIDENCE_MANIFEST_VERSION, workspace: ".", entries: [{
        id: "graph", source: { kind: "module-graph", pattern: "src/**/*.ts", workspaceSourceCondition }
      }]
    });
    expect(validateEvidenceManifest(manifest("source-check")).entries[0]?.source).toHaveProperty(
      "workspaceSourceCondition", "source-check"
    );
    expect(() => validateEvidenceManifest(manifest("types"))).toThrow(/workspaceSourceCondition/);
    expect(() => validateEvidenceManifest(manifest("default"))).toThrow(/workspaceSourceCondition/);
  });
  it("rejects unknown fields, bad versions, and duplicate ids", () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }],
      extra: true
    })).toThrow(/unknown field: extra/);

    expect(() => validateEvidenceManifest({
      version: "9.9.9",
      workspace: ".",
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }]
    })).toThrow(/version must be/);

    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [
        { id: "a", source: { kind: "file", path: "a.txt" } },
        { id: "a", source: { kind: "file", path: "b.txt" } }
      ]
    })).toThrow(/duplicated: a/);
  });

  it("rejects unsafe paths before any filesystem access", () => {
    for (const path of ["/etc/passwd", "../outside.txt", "src/../../outside.txt", "C:\\win.txt"]) {
      expect(() => validateEvidenceManifest({
        version: EVIDENCE_MANIFEST_VERSION,
        workspace: ".",
        entries: [{ id: "unsafe", source: { kind: "file", path } }]
      }), path).toThrow(/must be relative|must not traverse/);
    }
  });

  it("rejects a maxFileBytes above the contract ceiling", () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      maxFileBytes: 1_048_577,
      entries: [{ id: "a", source: { kind: "file", path: "a.txt" } }]
    })).toThrow(/must not exceed/);
  });

  it("reports invalid JSON with its own error code", () => {
    try {
      parseEvidenceManifestText("{ not json");
      expect.unreachable("expected a parse failure");
    } catch (error) {
      expect((error as { code?: string }).code).toBe("invalid_evidence_manifest_json");
    }
  });
});

describe("evidence collection", () => {
  it("reuses graph parsing when function evidence has an earlier id", async () => {
    const fixture = await makeFixture();
    const parse = vi.spyOn(sourceParser, "parseModuleSource");
    try {
      await writeFile(join(fixture.workspace, "src", "runtime", "run.ts"), "export function run() {}\n");
      const manifest = manifestFor([
        { id: "functions", source: { kind: "module-functions", pattern: "src/runtime/**/*.ts" } },
        { id: "graph", source: { kind: "module-graph", pattern: "src/**/*.ts", checkExports: true } }
      ]);
      const result = await collectEvidence(manifest, fixture.manifestDir);
      expect(Object.keys(result.evidences)).toEqual(["functions", "graph"]);
      expect(Object.keys(result.captureMetadata.captures)).toEqual(["functions", "graph"]);
      expect(result.moduleFunctionCounts.functions["src/runtime/run.ts"]).toBe(1);
      expect(result.evidences.graph.present).toBe(true);
      expect(parse.mock.calls.filter(([, file]) => file === "src/runtime/run.ts")).toHaveLength(1);
    } finally {
      parse.mockRestore();
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("reacquires function source bytes before reusing parsed facts", async () => {
    const fixture = await makeFixture();
    const observe = () => ({ paths: [], sources: {}, limits: {} });
    const graph = { id: "graph", source: { kind: "module-graph", pattern: "src/**/*.ts", checkExports: true } } as const;
    const counts = { id: "functions", source: { kind: "module-functions", pattern: "src/**/*.ts" } } as const;
    const collection = { functions: createFunctionFacts() };
    const file = join(fixture.workspace, "src", "runtime", "run.ts");
    try {
      await writeFile(file, "export function first() {}\n");
      await collectModuleGraph(graph, fixture.workspace, 1_024, observe(), collection);
      await writeFile(file, "export function other() {}\n");
      const observed = observe(), direct = observe();
      const result = await collectModuleFunctions(counts, fixture.workspace, 1_024, observed, collection);
      expect(result).toEqual(await collectModuleFunctions(counts, fixture.workspace, 1_024, direct));
      expect(observed).toEqual(direct);
      expect(result.listing).toContain("src/runtime/run.ts -> other");
    } finally { await rm(fixture.rootDir, { recursive: true, force: true }); }
  });

  it("collects files and file sets from the workspace", async () => {
    const fixture = await makeFixture();
    try {
      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          { id: "agents", source: { kind: "file", path: "AGENTS.md" } },
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } }
        ]),
        fixture.manifestDir
      );

      expect(evidences.agents).toMatchObject({ present: true, contentLoaded: false });
      expect(evidences.agents?.byteSize).toBeGreaterThan(0);
      expect(evidences.agents?.error).toBeUndefined();

      // The set spans nested directories and excludes non-matching extensions and sibling trees.
      expect(fileSetListings.runtime_ts).toBe("src/runtime/nested/deep.ts\nsrc/runtime/run.ts\n");
      expect(evidences.runtime_ts?.present).toBe(true);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("keeps each read failure attributed to its own cause", async () => {
    const fixture = await makeFixture();
    try {
      await mkdir(join(fixture.workspace, "a-directory"), { recursive: true });
      await writeFile(join(fixture.workspace, "big.txt"), "x".repeat(64), "utf8");

      const manifest: EvidenceManifest = {
        ...manifestFor([
          { id: "absent", source: { kind: "file", path: "nope.txt" } },
          { id: "directory", source: { kind: "file", path: "a-directory" } },
          { id: "oversized", source: { kind: "file", path: "big.txt" } }
        ]),
        maxFileBytes: 8
      };

      const { evidences } = await collectEvidence(manifest, fixture.manifestDir);

      expect(evidences.absent?.present).toBe(false);
      expect(evidences.absent?.error).toMatch(/^missing:/);

      expect(evidences.directory?.present).toBe(false);
      expect(evidences.directory?.error).toMatch(/^denied:/);

      // Oversized evidence is present and attributed, never truncated into readable content.
      expect(evidences.oversized?.present).toBe(true);
      expect(evidences.oversized?.byteSize).toBe(64);
      expect(evidences.oversized?.error).toMatch(/^oversized:/);
      expect(evidences.oversized?.contentLoaded).toBe(false);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("treats an empty file set as present and empty rather than missing", async () => {
    const fixture = await makeFixture();
    try {
      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([{ id: "none", source: { kind: "file-set", pattern: "src/runtime/**/*.rs" } }]),
        fixture.manifestDir
      );

      expect(evidences.none?.present).toBe(true);
      expect(evidences.none?.byteSize).toBe(0);
      expect(evidences.none?.error).toBeUndefined();
      expect(fileSetListings.none).toBe("");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("does not follow symbolic links out of the workspace", async () => {
    const fixture = await makeFixture();
    try {
      const outside = join(fixture.rootDir, "outside");
      await mkdir(outside, { recursive: true });
      await writeFile(join(outside, "secret.ts"), "export const secret = 1;\n", "utf8");
      await symlink(outside, join(fixture.workspace, "src", "runtime", "linked"));
      await symlink(join(outside, "secret.ts"), join(fixture.workspace, "escape.ts"));

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } },
          { id: "escape", source: { kind: "file", path: "escape.ts" } }
        ]),
        fixture.manifestDir
      );

      // The linked tree is neither walked nor reported.
      expect(fileSetListings.runtime_ts).not.toContain("secret.ts");
      expect(fileSetListings.runtime_ts).toBe("src/runtime/nested/deep.ts\nsrc/runtime/run.ts\n");

      // A link that resolves outside the workspace is denied rather than read.
      expect(evidences.escape?.present).toBe(false);
      expect(evidences.escape?.error).toMatch(/^denied:/);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});

describe("file-set content filtering", () => {
  it("narrows a set to the files containing a literal", async () => {
    // This is what lets a norm assert over what a file contains while packs keep no filesystem
    // access: the collector does the reading, and the obligation sees a path list it can count.
    const fixture = await makeFixture();
    try {
      await writeFile(
        join(fixture.workspace, "src", "runtime", "leaky.ts"),
        'import { thing } from "../adapters/thing.js";\n',
        "utf8"
      );

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([
          {
            id: "runtime_adapter_references",
            source: { kind: "file-set", pattern: "src/runtime/**/*.ts", contains: "adapters/" }
          }
        ]),
        fixture.manifestDir
      );

      expect(evidences.runtime_adapter_references?.present).toBe(true);
      expect(fileSetListings.runtime_adapter_references).toBe("src/runtime/leaky.ts\n");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("fails the whole set when a candidate cannot be read rather than dropping it", async () => {
    // Dropping an unreadable candidate would turn it into a passing member of a `count == 0`
    // obligation — a failed read coerced into silent absence, which is exactly what the evidence
    // model forbids. The set fails instead, and the obligation over it becomes a proof gap.
    const fixture = await makeFixture();
    try {
      await writeFile(
        join(fixture.workspace, "src", "runtime", "big.ts"),
        `// ${"x".repeat(200)}\n`,
        "utf8"
      );

      const { evidences, fileSetListings } = await collectEvidence(
        {
          ...manifestFor([
            {
              id: "runtime_adapter_references",
              source: { kind: "file-set", pattern: "src/runtime/**/*.ts", contains: "adapters/" }
            }
          ]),
          maxFileBytes: 64
        },
        fixture.manifestDir
      );

      expect(evidences.runtime_adapter_references?.present).toBe(false);
      expect(evidences.runtime_adapter_references?.error).toMatch(/^oversized: src\/runtime\/big\.ts/);
      expect(fileSetListings.runtime_adapter_references).toBeUndefined();
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("rejects a contains literal longer than the contract ceiling", async () => {
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "wide",
        source: { kind: "file-set", pattern: "src/**/*.ts", contains: "x".repeat(257) }
      }]
    })).toThrow(/contains must not exceed 256 characters/);
  });
});

describe("collected evidence authority", () => {
  it("establishes authority from the source kind, including for failed reads", async () => {
    const fixture = await makeFixture();
    try {
      const { authorities } = await collectEvidence(
        manifestFor([
          { id: "agents", source: { kind: "file", path: "AGENTS.md" } },
          { id: "absent", source: { kind: "file", path: "nope.txt" } },
          { id: "runtime_ts", source: { kind: "file-set", pattern: "src/runtime/**/*.ts" } }
        ]),
        fixture.manifestDir
      );

      // Both source kinds read the workspace deterministically through a contained reader.
      expect(authorities).toEqual({ agents: "A0", absent: "A0", runtime_ts: "A0" });
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("does not let a manifest declare its own authority", async () => {
    // Authority is a property of where a fact came from. A manifest that could assert it would let
    // the party being judged raise the trust level of its own evidence.
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{ id: "claim", source: { kind: "file", path: "claim.txt", authority: "A0" } }]
    })).toThrow(/unknown field: authority/);
  });
});

describe("record projection evidence", () => {
  it("validates record-projection source configuration", () => {
    const valid = validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "claims",
        source: {
          kind: "record-projection",
          path: "claims.json",
          recordsPath: "claims",
          fields: ["id", "text", "requiredEvidenceIds"]
        }
      }]
    });
    expect(valid.entries[0].source).toEqual({
      kind: "record-projection",
      path: "claims.json",
      recordsPath: "claims",
      fields: ["id", "text", "requiredEvidenceIds"]
    });

    // Rejects unknown fields
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "bad",
        source: { kind: "record-projection", path: "claims.json", fields: ["id"], extra: 1 }
      }]
    })).toThrow(/unknown field: extra/);

    // Rejects empty fields
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "bad",
        source: { kind: "record-projection", path: "claims.json", fields: [] }
      }]
    })).toThrow(/fields must be a non-empty array/);

    // Rejects duplicate fields
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "bad",
        source: { kind: "record-projection", path: "claims.json", fields: ["id", "id"] }
      }]
    })).toThrow(/duplicate field: id/);

    // Rejects traversing path
    expect(() => validateEvidenceManifest({
      version: EVIDENCE_MANIFEST_VERSION,
      workspace: ".",
      entries: [{
        id: "bad",
        source: { kind: "record-projection", path: "../outside.json", fields: ["id"] }
      }]
    })).toThrow(/must not traverse outside the workspace/);
  });

  it("projects declared records and fields from a structured document", async () => {
    const fixture = await makeFixture();
    try {
      const document = {
        version: "1",
        metadata: { author: "test" },
        claims: [
          { id: "c1", text: "claim 1", requiredEvidenceIds: ["e1"], extra: "ignored" },
          { id: "c2", text: "claim 2", requiredEvidenceIds: ["e2"], extra: "also ignored" }
        ]
      };
      await writeFile(join(fixture.workspace, "claims.json"), JSON.stringify(document), "utf8");

      const { evidences, fileSetListings, authorities } = await collectEvidence(
        manifestFor([{
          id: "projected_claims",
          source: {
            kind: "record-projection",
            path: "claims.json",
            recordsPath: "claims",
            fields: ["id", "requiredEvidenceIds"]
          }
        }]),
        fixture.manifestDir
      );

      expect(authorities.projected_claims).toBe("A0");
      expect(evidences.projected_claims.present).toBe(true);
      expect(evidences.projected_claims.error).toBeUndefined();
      expect(JSON.parse(fileSetListings.projected_claims!)).toEqual([
        { id: "c1", requiredEvidenceIds: ["e1"] },
        { id: "c2", requiredEvidenceIds: ["e2"] }
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("projects from root array when recordsPath is omitted", async () => {
    const fixture = await makeFixture();
    try {
      const records = [
        { id: "r1", val: 10, other: "x" },
        { id: "r2", val: 20, other: "y" }
      ];
      await writeFile(join(fixture.workspace, "records.json"), JSON.stringify(records), "utf8");

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([{
          id: "root_records",
          source: {
            kind: "record-projection",
            path: "records.json",
            fields: ["id", "val"]
          }
        }]),
        fixture.manifestDir
      );

      expect(evidences.root_records.present).toBe(true);
      expect(JSON.parse(fileSetListings.root_records!)).toEqual([
        { id: "r1", val: 10 },
        { id: "r2", val: 20 }
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("fails with typed cause when document is malformed, location is missing, or field is absent", async () => {
    const fixture = await makeFixture();
    try {
      // Malformed JSON
      await writeFile(join(fixture.workspace, "bad.json"), "{ not json", "utf8");
      // Missing records location
      await writeFile(join(fixture.workspace, "no-records.json"), JSON.stringify({ version: "1" }), "utf8");
      // Missing field in a record
      await writeFile(
        join(fixture.workspace, "missing-field.json"),
        JSON.stringify({ claims: [{ id: "c1" }] }),
        "utf8"
      );

      const { evidences } = await collectEvidence(
        manifestFor([
          {
            id: "bad_json",
            source: { kind: "record-projection", path: "bad.json", fields: ["id"] }
          },
          {
            id: "missing_loc",
            source: { kind: "record-projection", path: "no-records.json", recordsPath: "claims", fields: ["id"] }
          },
          {
            id: "missing_field",
            source: { kind: "record-projection", path: "missing-field.json", recordsPath: "claims", fields: ["id", "text"] }
          }
        ]),
        fixture.manifestDir
      );

      expect(evidences.bad_json.present).toBe(false);
      expect(evidences.bad_json.error).toMatch(/^invalid: document is not valid JSON/);

      expect(evidences.missing_loc.present).toBe(false);
      expect(evidences.missing_loc.error).toMatch(/^invalid: records location 'claims' is missing/);

      expect(evidences.missing_field.present).toBe(false);
      expect(evidences.missing_field.error).toMatch(/^invalid: record at index 0 is missing required field 'text'/);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("refuses documents exceeding the record count ceiling", async () => {
    const fixture = await makeFixture();
    try {
      const records = Array.from({ length: 1025 }, (_, i) => ({ id: `r${i}` }));
      await writeFile(join(fixture.workspace, "huge.json"), JSON.stringify(records), "utf8");

      const { evidences } = await collectEvidence(
        manifestFor([{
          id: "huge",
          source: { kind: "record-projection", path: "huge.json", fields: ["id"] }
        }]),
        fixture.manifestDir
      );

      expect(evidences.huge.present).toBe(false);
      expect(evidences.huge.error).toMatch(/^oversized: record count 1025 exceeds the 1024 ceiling/);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("shares explicit path, source, edge, hole, specifier and listing budgets with the reader", async () => {
    const fixture = await makeFixture();
    try {
      const source = 'import "./adapter.js";\nimport "./missing.js";\n';
      await writeFile(join(fixture.workspace, "src", "adapters", "main.ts"), source, "utf8");
      const listing = "src/adapters/main.ts -> src/adapters/adapter.ts\nunresolved: src/adapters/main.ts -> ./missing.js\n";
      const accepted = {
        ...GRAPH_SAFETY, paths: 2, totalSourceBytes: Buffer.byteLength(source) + Buffer.byteLength("export const a = 3;\n"),
        resolvedEdges: 1, unresolvedHoles: 1, specifierBytes: Buffer.byteLength("./adapter.js"), listingBytes: Buffer.byteLength(listing)
      };
      const collect = (quantities: typeof accepted) => collectEvidence(manifestFor([{
        id: "graph", source: {
          kind: "module-graph", pattern: "src/adapters/*.ts",
          resources: { version: "1", sourceSnapshot: `sha256:${"a".repeat(64)}`, accepted: quantities, growth: {} }
        }
      }]), fixture.manifestDir);
      const exact = await collect(accepted);
      expect(exact.fileSetListings.graph).toBe(listing);
      expect(exact.graphBudgets.graph).toEqual(accepted);
      const read = (captured: typeof exact, graphBudgets = captured.graphBudgets) => readModuleGraph("graph", {
        inputs: { runId: "graph-run", taskText: "graph", evidences: captured.evidences }, graphBudgets,
        reader: async pointer => ({ content: captured.fileSetListings[pointer.id] ?? null })
      });
      expect(await read(exact)).toMatchObject({ edges: [{ kind: "value" }], unresolved: [{ specifier: "./missing.js" }] });
      const dimensions = ["paths", "totalSourceBytes", "resolvedEdges", "unresolvedHoles", "listingBytes", "specifierBytes"] as const;
      for (const dimension of dimensions) {
        const reduced = { ...accepted, [dimension]: accepted[dimension] - 1 };
        const over = await collect(reduced);
        expect(over.fileSetListings.graph, dimension).toBeUndefined();
        expect(over.captureMetadata.captures.graph.status, dimension).toBe("oversized");
        const failure = await read(over);
        expect("failure" in failure && classifyEvidenceFailure(failure.failure), dimension).toBe("oversized");
        if (dimension !== "totalSourceBytes") {
          expect(await read(exact, { graph: reduced }), dimension).toMatchObject({ failure: expect.stringMatching(/^oversized:/) });
        }
      }
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});

describe("module-functions source", () => {
  it("collects one module -> name line per declared function, comments and strings masked", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(
        join(fixture.workspace, "src", "runtime", "run.ts"),
        "// function fakeComment(): void {}\nexport function runOne(): void {}\nconst runTwo = (): void => {};\nconst note = \"function inString(): void {}\";\n",
        "utf8"
      );

      const { evidences, fileSetListings } = await collectEvidence(
        manifestFor([{ id: "fns", source: { kind: "module-functions", pattern: "src/**/*.ts" } }]),
        fixture.manifestDir
      );

      expect(evidences.fns.present).toBe(true);
      const listing = fileSetListings?.fns ?? "";
      const entries = listing.split("\n").filter((line) => line.startsWith("src/runtime/run.ts -> "));
      expect(entries).toEqual([
        "src/runtime/run.ts -> runOne",
        "src/runtime/run.ts -> runTwo"
      ]);
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("carries A0 authority from the declared source kind", async () => {
    const fixture = await makeFixture();
    try {
      const { authorities } = await collectEvidence(
        manifestFor([{ id: "fns", source: { kind: "module-functions", pattern: "src/**/*.ts" } }]),
        fixture.manifestDir
      );
      expect(authorities.fns).toBe("A0");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("excludes matched patterns from module-functions listings and counts", async () => {
    const fixture = await makeFixture();
    try {
      await writeFile(join(fixture.workspace, "src", "runtime", "prod.ts"), "export function prodFn(): void {}\n", "utf8");
      await writeFile(join(fixture.workspace, "src", "runtime", "prod.test.ts"), "function helperOne() {}\nfunction helperTwo() {}\n", "utf8");

      const { evidences, fileSetListings, moduleFunctionCounts } = await collectEvidence(
        manifestFor([{
          id: "fns",
          source: { kind: "module-functions", pattern: "src/**/*.ts", exclude: ["**/*.test.ts"] }
        }]),
        fixture.manifestDir
      );

      expect(evidences.fns.present).toBe(true);
      expect(fileSetListings.fns).toContain("src/runtime/prod.ts -> prodFn");
      expect(fileSetListings.fns).not.toContain("prod.test.ts");
      expect(moduleFunctionCounts.fns["src/runtime/prod.ts"]).toBe(1);
      expect(moduleFunctionCounts.fns).not.toHaveProperty("src/runtime/prod.test.ts");
    } finally {
      await rm(fixture.rootDir, { recursive: true, force: true });
    }
  });
});
