import { dirname, join } from "node:path/posix";
import { describe, expect, it } from "vitest";
import type { ModuleSymbols } from "../../src/contracts/sidecar/module-symbols.js";
import { findUnresolvedModuleReferences } from "../../src/contracts/sidecar/symbol-resolution.js";

function inspect(files: Record<string, Partial<ModuleSymbols>>, limits?: { maxMissing?: number; maxSteps?: number }) {
  const symbols = new Map(Object.entries(files).map(([path, facts]) => [path, {
    exports: [], imports: [], reexports: [], gaps: [], ...facts
  }]));
  return findUnresolvedModuleReferences(symbols, (source, specifier) => {
    if (!specifier.startsWith(".")) return undefined;
    const target = join(dirname(source), specifier);
    return symbols.has(target) ? target : undefined;
  }, limits);
}

describe("terminal module references", () => {
  it("reports definite named and default absences in a current snapshot", () => {
    const state = inspect({
      "src/api.ts": { exports: [{ name: "publicType", kind: "type-only" }] },
      "src/app.ts": { imports: [
        { specifier: "./api.ts", name: "publicType", kind: "type-only" },
        { specifier: "./api.ts", name: "missing", kind: "value" },
        { specifier: "./api.ts", name: "missing", kind: "type-only" },
        { specifier: "./api.ts", name: "default", kind: "value" },
        { specifier: "./api.ts", name: null, kind: "value" },
        { specifier: "./absent.ts", name: "unresolvedTarget", kind: "value" },
        { specifier: "external", name: "unavailable", kind: "value" }
      ] },
      "src/facade.ts": { reexports: [
        { specifier: "./api.ts", form: "named", name: "old", exported: "compatibility", kind: "value" }
      ] }
    });
    expect(state).toEqual({
      missing: [
        { from: "src/app.ts", specifier: "./api.ts", symbol: "missing" },
        { from: "src/app.ts", specifier: "./api.ts", symbol: "default" },
        { from: "src/facade.ts", specifier: "./api.ts", symbol: "old" }
      ],
      uncertain: false
    });
  });

  it("follows captured named exports through a star while leaving the default local", () => {
    const state = inspect({
      "src/api.ts": { reexports: [{ specifier: "./provider.ts", form: "star", kind: "value" }] },
      "src/provider.ts": { exports: [{ name: "value", kind: "value" }, { name: "default", kind: "value" }] },
      "src/app.ts": { imports: [
        { specifier: "./api.ts", name: "value", kind: "value" },
        { specifier: "./api.ts", name: "default", kind: "value" }
      ] }
    });
    expect(state).toEqual({
      missing: [{ from: "src/app.ts", specifier: "./api.ts", symbol: "default" }],
      uncertain: false
    });
  });

  it("reports uncertainty from ambiguous origins, opaque exports and missing re-export resolution", () => {
    expect(inspect({
      "src/api.ts": { reexports: [
        { specifier: "./first.ts", form: "star", kind: "value" },
        { specifier: "./second.ts", form: "star", kind: "value" }
      ] },
      "src/first.ts": { exports: [{ name: "value", kind: "value" }] },
      "src/second.ts": { exports: [{ name: "value", kind: "value" }] },
      "src/opaque.ts": { gaps: [{ kind: "ambient-module" }] },
      "src/delegate.ts": { reexports: [
        { specifier: "external", form: "star", kind: "value" }
      ] },
      "src/app.ts": { imports: [
        { specifier: "./api.ts", name: "value", kind: "value" },
        { specifier: "./opaque.ts", name: "opaque", kind: "value" },
        { specifier: "./delegate.ts", name: "external", kind: "value" }
      ] }
    })).toEqual({ missing: [], uncertain: true, uncertainModule: "src/api.ts" });
  });

  it("keeps exact and oversized limits distinct", () => {
    const files = {
      "src/api.ts": {},
      "src/app.ts": { imports: [{ specifier: "./api.ts", name: "old", kind: "value" }] }
    } satisfies Record<string, Partial<ModuleSymbols>>;
    expect(inspect(files, { maxSteps: 4, maxMissing: 1 })).toMatchObject({
      missing: [{ from: "src/app.ts", specifier: "./api.ts", symbol: "old" }]
    });
    expect(inspect(files, { maxSteps: 3 })).toEqual({
      failure: "oversized: module symbol resolution exceeds its evalSteps ceiling of 3"
    });
    expect(inspect(files, { maxMissing: 0 })).toEqual({
      failure: "oversized: module symbol resolution exceeds its unresolvedHoles ceiling of 0"
    });
  });
});
