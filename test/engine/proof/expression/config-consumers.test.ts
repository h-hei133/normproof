import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { captureConfigSources } from "../../../../src/adapters/sidecar-file/config-sources.js";
import { collectConfigConsumers } from "../../../../src/engine/proof/expression/config-consumers.js";
import { configEvidence } from "../../../../src/engine/proof/expression/config-evidence.js";
import { evaluateObligationExpression } from "../../../../src/engine/proof/expression/evaluate.js";
import { parseCanonicalRecords, CONFIG_SOURCE_LIMITS, type CanonicalCollection } from "../../../../src/contracts/proof/canonical-records.js";
import { CONFIG_CORPUS, runConfigCase, judgeConfigCollection } from "../../../experiment/config-consumers.js";

async function sourcesFor(name = "positive") {
  const captured = await captureConfigSources(resolve(CONFIG_CORPUS, name));
  if (captured.status !== "captured") throw new Error(captured.status);
  return captured.sources;
}

async function mutateReader(content: string) {
  return collectConfigConsumers((await sourcesFor()).map(source => source.path === "readers.ts" ? { ...source, content } : source), "runtime-config.ts");
}

describe("registered configuration declaration experiment", () => {
  it.each([
    ["positive", "proven"], ["missing-reader", "not_proven"], ["alias", "proven"], ["shadow", "not_proven"],
    ["both-branches", "proven"], ["one-branch", "proven"], ["no-branch", "not_proven"]
  ])("%s has the registered kernel verdict %s", async (name, status) => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, name));
    expect(result.collection.status).toBe("collected");
    expect(result.verdict.status).toBe(status);
    if (status === "not_proven") expect(result.verdict.obligations[0].reason).toContain("RuntimeConfig.maxTurns");
  });

  it("joins aliases by the original property symbol and keeps identity under alias renaming", async () => {
    const sources = await sourcesFor("alias");
    const original = collectConfigConsumers(sources, "runtime-config.ts");
    const renamed = collectConfigConsumers(sources.map(source => ({ ...source, content: source.content.replaceAll("Settings", "Options").replaceAll("current", "options") })), "runtime-config.ts");
    expect(original.status).toBe("collected");
    expect(renamed.status).toBe("collected");
    if (original.status !== "collected" || renamed.status !== "collected") throw new Error("collection failed");
    expect(renamed.value.records.filter(record => record.role === "declaration").map(record => record.id))
      .toEqual(original.value.records.filter(record => record.role === "declaration").map(record => record.id));
    const declaration = original.value.records.find(record => record.declaredName === "maxTurns" && record.role === "declaration")!;
    const reader = original.value.records.find(record => record.role === "reader" && record.symbolId === declaration.id)!;
    expect(declaration.references).toContain(reader.id);
    expect(reader.references).toEqual([declaration.id]);
  });

  it("makes the stronger every-branch claim unproven: removing one arm still satisfies the registered existential rule", async () => {
    const both = await runConfigCase(resolve(CONFIG_CORPUS, "both-branches"));
    const one = await runConfigCase(resolve(CONFIG_CORPUS, "one-branch"));
    expect(both.verdict.status).toBe("proven");
    expect(one.verdict.status).toBe("proven");
    if (both.collection.status !== "collected" || one.collection.status !== "collected") throw new Error("collection failed");
    expect(both.collection.value.records.filter(record => record.role === "reader")).toHaveLength(4);
    expect(one.collection.value.records.filter(record => record.role === "reader")).toHaveLength(2);
  });

  it.each([["parse-failure", "invalid"], ["unsupported", "unsupported"]])("%s returns typed %s without records and cannot prove the obligation", async (name, status) => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, name));
    expect(result.collection.status).toBe(status);
    expect(result.collection).not.toHaveProperty("value");
    expect(result.collection).not.toHaveProperty("records");
    expect(result.verdict.status).not.toBe("proven");
    const evidence = configEvidence(result.collection);
    expect((await evidence.reader(evidence.pointer)).content).toBeNull();
    expect(evidence.pointer.error).toMatch(new RegExp(`^${status}:`));
  });

  it("empty references are valid observed absence; test-only reads never satisfy a production reader", async () => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, "missing-reader"));
    if (result.collection.status !== "collected") throw new Error("collection failed");
    expect(result.collection.value.records.find(record => record.role === "declaration" && record.declaredName === "maxTurns")?.references).toEqual([]);
    expect(result.collection.value.records.some(record => record.source.path.endsWith(".spec.ts"))).toBe(false);
    expect(result.verdict.status).toBe("not_proven");
  });

  it("rejects missing and malformed required fields before the generic predicate can see them", async () => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, "positive"));
    if (result.collection.status !== "collected") throw new Error("collection failed");
    for (const field of ["references", "source", "authority", "declaredName", "symbolId", "unsupportedReason", "id"]) {
      const value = structuredClone(result.collection.value);
      delete (value.records[0] as unknown as Record<string, unknown>)[field];
      const malformed = { status: "collected", value } as CanonicalCollection;
      expect(parseCanonicalRecords(value).status).toBe("invalid");
      const evidence = configEvidence(malformed);
      expect(evidence.pointer.error).toMatch(/^invalid:/);
      expect((await judgeConfigCollection(malformed)).verdict.status).not.toBe("proven");
    }
    for (const references of [null, "", [2], ["duplicate", "duplicate"]]) {
      const value = structuredClone(result.collection.value);
      Object.assign(value.records[0], { references });
      expect(parseCanonicalRecords(value).status).toBe("invalid");
    }
  });

  it("reproduces the bare predicate vacuity and closes it at canonical admission", async () => {
    const pointer = { id: "config_records", path: "config-records.json", present: true, contentLoaded: false, byteSize: 64 };
    const inputs = { runId: "config-consumers", taskText: "Check the admission boundary.", evidences: { config_records: pointer } };
    const result = await evaluateObligationExpression({ kind: "everyReferenceResolves", evidenceId: pointer.id,
      referencesField: "references", onEmpty: "unsatisfied" }, {
      inputs, reader: async () => ({ content: JSON.stringify([{ id: "field_without_references" }]) })
    });
    expect(result.satisfied).toBe(true);
    expect(parseCanonicalRecords({ schema: "canonical-records", version: 1, records: [{ id: "field_without_references" }] }).status).toBe("invalid");
  });

  it("rejects duplicate identity, unknown fields, invalid source coordinates and excessive records", async () => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, "positive"));
    if (result.collection.status !== "collected") throw new Error("collection failed");
    const value = result.collection.value;
    expect(parseCanonicalRecords({ ...value, extra: true }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: [{ ...value.records[0], authority: ["A0"] }] }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: [value.records[0], value.records[0]] }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: [{ ...value.records[0], source: { path: "../escape.ts", start: 0, end: 1 } }] }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: [{ ...value.records[0], source: { path: "valid.ts", start: 1, end: 0 } }] }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: Array(1025).fill(value.records[0]) }).status).toBe("oversized");
    const declarations = value.records.filter(record => record.role === "declaration");
    expect(parseCanonicalRecords({ ...value, records: declarations.map(record => ({ ...record, references: [record.id] })) }).status).toBe("invalid");
    expect(parseCanonicalRecords({ ...value, records: declarations.map((record, index) => ({ ...record, references: [declarations[1 - index].id] })) }).status).toBe("invalid");
  });

  it("does not accept dangling or mismatched back-references, or an empty declaration set", async () => {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, "positive"));
    if (result.collection.status !== "collected") throw new Error("collection failed");
    for (const kind of ["target", "backref", "empty"]) {
      const value = structuredClone(result.collection.value);
      const records = value.records;
      const broken = kind === "empty" ? [] : kind === "target" ? records.filter(record => record.role !== "reader") :
        records.map(record => record.role === "reader" ? { ...record, references: [] } : record);
      const admitted = parseCanonicalRecords({ ...value, records: broken });
      expect(admitted.status).toBe("collected");
      expect((await judgeConfigCollection(admitted)).verdict.status).toBe(kind === "empty" ? "failed" : "not_proven");
    }
  });

  it("replays identical records and verdicts regardless of source enumeration", async () => {
    const sources = await sourcesFor();
    const a = collectConfigConsumers(sources, "runtime-config.ts");
    const b = collectConfigConsumers([...sources].reverse(), "runtime-config.ts");
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(JSON.stringify(await judgeConfigCollection(a))).toBe(JSON.stringify(await judgeConfigCollection(b)));
  });

  it("preserves missing declarations and field lists as typed gaps", async () => {
    expect(collectConfigConsumers([], "runtime-config.ts").status).toBe("missing");
    for (const content of ["export interface Different {}", "export interface RuntimeConfig {}"])
      expect(collectConfigConsumers([{ path: "runtime-config.ts", content }], "runtime-config.ts").status).toBe("missing");
  });

  it("rejects unsupported import resolution and indirect reads instead of inventing identities", async () => {
    expect((await mutateReader('import type { RuntimeConfig } from "./absent.js";')).status).toBe("unsupported");
    expect((await mutateReader('import type { RuntimeConfig } from "./runtime-config.js"; export function read(config: RuntimeConfig) { const {maxTurns: turns} = config; return turns; }')).status).toBe("unsupported");
    expect((await mutateReader('import type { RuntimeConfig } from "./runtime-config.js"; export function read(config: RuntimeConfig) { return config.unknown; }')).status).toBe("invalid");
    expect((await mutateReader('import type { RuntimeConfig } from "./runtime-config.js"; export function read({maxTurns}: RuntimeConfig) { return maxTurns; }')).status).toBe("unsupported");
    expect((await mutateReader('import type { RuntimeConfig } from "./runtime-config.js"; export function read(config: RuntimeConfig) { const alias = config as any; return alias.maxTurns; }')).status).toBe("unsupported");
  });

  it("bounds emitted records and AST traversal before admitting a truncated relation", async () => {
    const pre = 'import type { RuntimeConfig } from "./runtime-config.js"; export function read(config: RuntimeConfig) {';
    expect((await mutateReader(pre + 'config.maxTurns;'.repeat(1024) + '}')).status).toBe("oversized");
    expect(collectConfigConsumers([{ path: "runtime-config.ts", content: 'export interface RuntimeConfig { maxTurns: number; }' + '0;'.repeat(10_000) }], "runtime-config.ts").status).toBe("oversized");
  });

  it("does not mistake comments, strings, writes or type-only property references for reads", async () => {
    const sources = await sourcesFor();
    const declaration = sources.find(source => source.path === "runtime-config.ts")!;
    const result = collectConfigConsumers([{ ...declaration, content: declaration.content.replaceAll("readonly ", "") }, {
      path: "readers.ts", content: 'import type { RuntimeConfig } from "./runtime-config.js"; export function assign(config: RuntimeConfig) { (config.maxTurns) = 1; type Count = typeof config.maxTurns; const text = "config.maxTurns"; /* config.maxTurns */ return config.enableMcpTools; }'
    }], "runtime-config.ts");
    expect(result.status).toBe("collected");
    expect((await judgeConfigCollection(result)).verdict.status).toBe("not_proven");
  });

  it("bounds input and rejects foreign or stale evidence pointers and non-collector authority", async () => {
    expect(collectConfigConsumers([{ path: "../escape.ts", content: "" }], "runtime-config.ts").status).toBe("invalid");
    expect(collectConfigConsumers([{ path: "runtime-config.ts", content: " ".repeat(CONFIG_SOURCE_LIMITS.fileBytes + 1) }], "runtime-config.ts").status).toBe("oversized");
    const result = await runConfigCase(resolve(CONFIG_CORPUS, "positive"));
    const evidence = configEvidence(result.collection);
    expect((await evidence.reader({ ...evidence.pointer, hash: "foreign" })).error).toMatch(/^stale:/);
    expect((await evidence.reader({ ...evidence.pointer, id: "foreign" })).content).toBeNull();
    if (result.collection.status !== "collected") throw new Error("collection failed");
    const value = structuredClone(result.collection.value);
    Object.assign(value.records[0], { authority: "A4" });
    expect(configEvidence({ status: "collected", value }).pointer.error).toMatch(/^invalid:/);
  });
});
