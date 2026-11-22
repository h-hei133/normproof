import { dirname, join } from "node:path/posix";
import { describe, expect, it } from "vitest";
import type { ModuleSymbols } from "../../src/contracts/sidecar/module-symbols.js";
import { breakingExportImpact } from "../../src/runtime/write-gate/impact.js";

type Modules = Record<string, Partial<ModuleSymbols>>;

function compare(beforeModules: Modules, afterModules: Modules, touched: string[]) {
  const create = (modules: Modules) => new Map(Object.entries(modules).map(([path, facts]) => [path, {
    exports: [], imports: [], reexports: [], gaps: [], ...facts
  }]));
  const before = create(beforeModules);
  const after = create(afterModules);
  return breakingExportImpact(before, after, new Set(touched), (view, source, specifier) => {
    if (!specifier.startsWith(".")) return undefined;
    const target = join(dirname(source), specifier);
    return (view === "before" ? before : after).has(target) ? target : undefined;
  });
}

describe("breaking export impact", () => {
  it("ignores namespace and opaque references to an additive surface through re-exports", () => {
    const rest: Modules = {
      "src/api.ts": { reexports: [{ specifier: "./provider.ts", form: "star", kind: "value" }] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: null, kind: "value" }],
        gaps: [{ kind: "dynamic-import", specifier: "./provider.ts" }] }
    };
    const existing = { name: "old", kind: "both" } as const;
    const before = { ...rest, "src/provider.ts": { exports: [existing] } };
    const after = { ...rest, "src/provider.ts": { exports: [existing, { name: "new", kind: "type-only" as const }] } };
    expect(compare(before, after, ["src/provider.ts"])).toEqual({});
    expect(compare(after, before, ["src/provider.ts"])).toEqual({ uncertain: true,
      uncertainty: 'src/app.ts: namespace import from "./api.ts" (src/api.ts)\nsrc/app.ts: dynamic-import from "./provider.ts" (src/provider.ts)' });
  });

  it("keeps new star collisions uncertain even for namespace-only consumers", () => {
    const rest: Modules = {
      "src/api.ts": { reexports: [
        { specifier: "./first.ts", form: "star", kind: "value" },
        { specifier: "./second.ts", form: "star", kind: "value" }
      ] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: null, kind: "value" }] },
      "src/second.ts": { exports: [{ name: "shared", kind: "value" }] }
    };
    const before = { ...rest, "src/first.ts": {} };
    const add = (name: string): Modules => ({ ...rest, "src/first.ts": { exports: [{ name, kind: "value" }] } });
    expect(compare(before, add("fresh"), ["src/first.ts"])).toEqual({});
    expect(compare(before, add("shared"), ["src/first.ts"])).toMatchObject({ uncertain: true });
  });

  it("preserves uncertainty when a concrete candidate redirects a namespace to another module", () => {
    const unchanged: Modules = {
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: null, kind: "value" }] },
      "src/api/index.ts": { exports: [{ name: "keep", kind: "value" }] }
    };
    const create = (modules: Modules) => new Map(Object.entries(modules).map(([path, facts]) => [path, {
      exports: [], imports: [], reexports: [], gaps: [], ...facts
    }]));
    const before = create(unchanged);
    const after = create({ ...unchanged, "src/api.ts": {} });
    expect(breakingExportImpact(before, after, new Set(["src/api.ts"]), view =>
      view === "before" ? "src/api/index.ts" : "src/api.ts")).toMatchObject({ uncertain: true });
  });

  it("keeps a new explicit alias additive and reports a retargeted alias to opaque users", () => {
    const rest: Modules = {
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: null, kind: "value" }] },
      "src/first.ts": { exports: [{ name: "start", kind: "value" }] },
      "src/second.ts": { exports: [{ name: "start", kind: "value" }] }
    };
    const before = { ...rest, "src/api.ts": {} };
    const withAlias = (specifier: string): Modules => ({
      ...rest, "src/api.ts": { reexports: [{ form: "named", name: "start", exported: "start", kind: "value", specifier }] }
    });
    expect(compare(before, withAlias("./first.ts"), ["src/api.ts"])).toEqual({});
    expect(compare(withAlias("./first.ts"), withAlias("./second.ts"), ["src/api.ts"])).toMatchObject({ uncertain: true });
  });

  it("names surviving named, default and type references while ignoring existing breaks", () => {
    const app: Modules = {
      "src/app.ts": { imports: [
        { specifier: "./api.ts", name: "old", kind: "value" },
        { specifier: "./api.ts", name: "default", kind: "value" },
        { specifier: "./api.ts", name: "Shape", kind: "type-only" },
        { specifier: "./api.ts", name: "alreadyMissing", kind: "value" }
      ] }
    };
    const result = compare({
      ...app,
      "src/api.ts": { exports: [
        { name: "old", kind: "value" },
        { name: "default", kind: "both" },
        { name: "Shape", kind: "type-only" }
      ] }
    }, {
      ...app,
      "src/api.ts": { exports: [{ name: "replacement", kind: "value" }] }
    }, ["src/api.ts"]);
    for (const name of ["old", "default", "Shape"]) {
      expect(result.detail).toContain(`src/app.ts references "${name}" from src/api.ts`);
    }
    expect(result.detail).not.toContain("alreadyMissing");
    expect(result.uncertain).toBeUndefined();
  });

  it("evaluates provider and consumer edits together", () => {
    const result = compare({
      "src/api.ts": { exports: [{ name: "old", kind: "value" }] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "old", kind: "value" }] },
      "src/deleted.ts": { imports: [{ specifier: "./api.ts", name: "old", kind: "value" }] }
    }, {
      "src/api.ts": { exports: [{ name: "new", kind: "value" }] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "new", kind: "value" }] }
    }, ["src/api.ts", "src/app.ts", "src/deleted.ts"]);
    expect(result).toEqual({});
  });

  it("follows named aliases and a single-origin star re-export", () => {
    const rest: Modules = {
      "src/barrel.ts": { reexports: [
        { specifier: "./provider.ts", form: "named", name: "entry", exported: "start", kind: "value" }
      ] },
      "src/api.ts": { reexports: [{ specifier: "./barrel.ts", form: "star", kind: "value" }] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "start", kind: "value" }] }
    };
    const result = compare({
      ...rest,
      "src/provider.ts": { exports: [{ name: "entry", kind: "value" }] }
    }, {
      ...rest,
      "src/provider.ts": {}
    }, ["src/provider.ts"]);
    expect(result.detail).toContain('src/barrel.ts references "entry" from src/provider.ts');
    expect(result.detail).toContain('src/app.ts references "start" from src/api.ts');
    expect(result.uncertain).toBeUndefined();
  });

  it("preserves aliases after an atomic re-export retargeting", () => {
    const rest: Modules = {
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "start", kind: "value" }] },
      "src/new.ts": { exports: [{ name: "replacement", kind: "value" }] }
    };
    const result = compare({
      ...rest,
      "src/old.ts": { exports: [{ name: "entry", kind: "value" }] },
      "src/api.ts": { reexports: [
        { specifier: "./old.ts", form: "named", name: "entry", exported: "start", kind: "value" }
      ] }
    }, {
      ...rest,
      "src/api.ts": { reexports: [
        { specifier: "./new.ts", form: "named", name: "replacement", exported: "start", kind: "value" }
      ] }
    }, ["src/old.ts", "src/api.ts"]);
    expect(result).toEqual({});
  });

  it("does not claim specific breaks through ambiguous exports or namespace access", () => {
    const rest: Modules = {
      "src/api.ts": { reexports: [
        { specifier: "./first.ts", form: "star", kind: "value" },
        { specifier: "./second.ts", form: "star", kind: "value" }
      ] },
      "src/app.ts": { imports: [
        { specifier: "./api.ts", name: "entry", kind: "value" },
        { specifier: "./first.ts", name: null, kind: "value" }
      ] },
      "src/second.ts": { exports: [{ name: "entry", kind: "value" }] }
    };
    const result = compare({
      ...rest,
      "src/first.ts": { exports: [{ name: "entry", kind: "value" }] }
    }, {
      ...rest,
      "src/first.ts": {}
    }, ["src/first.ts"]);
    expect(result).toMatchObject({ uncertain: true });
    expect(result.detail).toBeUndefined();
  });

  it("keeps opaque export and compiler-dependent value-use cases uncertain", () => {
    const rest: Modules = {
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "Shape", kind: "value" }] }
    };
    const before: Modules = { ...rest, "src/api.ts": { exports: [{ name: "Shape", kind: "both" }] } };
    for (const api of [
      { exports: [{ name: "Shape", kind: "type-only" }] } as const,
      { gaps: [{ kind: "commonjs-export" }] } as const
    ]) {
      expect(compare(before, { ...rest, "src/api.ts": api }, ["src/api.ts"])).toMatchObject({ uncertain: true });
    }
  });

  it("does not infer a replacement named export from a re-export cycle", () => {
    const rest: Modules = {
      "src/barrel.ts": { reexports: [{ specifier: "./api.ts", form: "star", kind: "value" }] },
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "start", kind: "value" }] }
    };
    expect(compare({
      ...rest,
      "src/api.ts": { exports: [{ name: "start", kind: "value" }] }
    }, {
      ...rest,
      "src/api.ts": { reexports: [{ specifier: "./barrel.ts", form: "star", kind: "value" }] }
    }, ["src/api.ts"])).toMatchObject({ uncertain: true });
  });

  it("limits feedback to five witnesses and counts the rest", () => {
    const consumers: Modules = Object.fromEntries(Array.from({ length: 6 }, (_, index) =>
      [`src/app${index}.ts`, { imports: [{ specifier: "./api.ts", name: "start", kind: "value" }] }] as const
    ));
    const result = compare({
      ...consumers,
      "src/api.ts": { exports: [{ name: "start", kind: "value" }] }
    }, { ...consumers }, ["src/api.ts"]);
    expect(result.detail).toContain("src/app4.ts");
    expect(result.detail).toContain("1 more reference(s)");
    expect(result.detail).not.toContain("src/app5.ts");
  });
});
