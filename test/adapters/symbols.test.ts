import { describe, expect, it } from "vitest";
import { parseModuleSource } from "../../src/adapters/sidecar-file/source-parser.js";

function extract(source: string) {
  const parsed = parseModuleSource(source, "src/main.ts", { symbols: true });
  if (parsed.status !== "parsed") throw new Error(parsed.failure);
  return parsed.symbols;
}

describe("module symbol extraction", () => {
  it("keeps declared export names, type/value distinctions and destructuring bindings", () => {
    expect(extract(`
export type Alias = string;
export interface Shape {}
export class Shape {}
export enum Mode { Idle }
export function run() {}
export default class Main {}
export const { value: count, recursive: { name } } = sample;
const hidden = 1;
type Local = string;
export type { Local as Public };
`).exports).toEqual([
      { name: "Alias", kind: "type-only" },
      { name: "Mode", kind: "both" },
      { name: "Public", kind: "type-only" },
      { name: "Shape", kind: "both" },
      { name: "count", kind: "value" },
      { name: "default", kind: "both" },
      { name: "name", kind: "value" },
      { name: "run", kind: "value" }
    ]);
  });

  it("records authored symbol names through imports and named, star and namespace reexports", () => {
    const facts = extract(`
import Default, { type Shape, name as local } from "./source.js";
import * as ns from "./namespace.js";
export { local as external, ns as names };
export type { Type as Other } from "./types.js";
export * from "./star.js";
export * as OtherNames from "./other.js";
export default Default;
type T = import("./source.js").Shape.Inner;
`);
    expect(facts.imports).toEqual([
      { specifier: "./source.js", name: "default", kind: "value" },
      { specifier: "./source.js", name: "Shape", kind: "type-only" },
      { specifier: "./source.js", name: "name", kind: "value" },
      { specifier: "./namespace.js", name: null, kind: "value" },
      { specifier: "./source.js", name: "Shape", kind: "type-only" }
    ]);
    expect(facts.reexports).toEqual([
      { specifier: "./source.js", form: "named", name: "name", exported: "external", kind: "value" },
      { specifier: "./namespace.js", form: "namespace", exported: "names", kind: "value" },
      { specifier: "./types.js", form: "named", name: "Type", exported: "Other", kind: "type-only" },
      { specifier: "./star.js", form: "star", kind: "value" },
      { specifier: "./other.js", form: "namespace", exported: "OtherNames", kind: "value" },
      { specifier: "./source.js", form: "named", name: "default", exported: "default", kind: "value" }
    ]);
    expect(facts.exports).toEqual([]);
    expect(facts.gaps).toEqual([]);
  });

  it("preserves gaps for declarations with no complete lexical symbol facts", () => {
    const facts = extract(`
export { missing as uncertain };
declare module "ambient" {}
import old = require("./legacy.cjs");
const load = import("./dynamic.js");
const computed = import(name);
module.exports.dynamic = load;
require("./unclassified.js");
`);
    expect(facts.exports).toEqual([]);
    expect(facts.gaps).toEqual([
      { kind: "local-export", name: "uncertain" },
      { kind: "ambient-module" },
      { kind: "import-equals", specifier: "./legacy.cjs" },
      { kind: "dynamic-import", specifier: "./dynamic.js" },
      { kind: "dynamic-import" },
      { kind: "commonjs-export" },
      { kind: "runtime-require", specifier: "./unclassified.js" }
    ]);
  });

  it("keeps symbol extraction opt-in and syntax failures attributable", () => {
    expect(parseModuleSource("export const item = 1;", "src/main.ts")).not.toHaveProperty("symbols");
    expect(parseModuleSource("export const item = ( ;", "src/main.ts", { symbols: true })).toMatchObject({
      status: "invalid", failure: "invalid: source has parser diagnostics"
    });
  });
});
