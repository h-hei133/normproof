import { describe, expect, it } from "vitest";
import ts from "typescript";
import {
  buildModuleGraph,
  declaredSpecifiers,
  formatModuleGraph,
  parseModuleGraph,
  parseUnresolvedSpecifiers,
  resolveSpecifier,
} from "../../src/adapters/sidecar-file/module-graph.js";
import { parseModuleSource } from "../../src/adapters/sidecar-file/source-parser.js";
import { mightUseRequire } from "../../src/adapters/sidecar-file/require.js";
import {
  parseModuleGraphRecord,
  type ModuleGraphEdge
} from "../../src/contracts/sidecar/module-graph.js";

/**
 * The module graph collector.
 *
 * This is the parser Block 4 rests on: every dependency-direction obligation is only as trustworthy
 * as the edge list underneath it. A missed import is a rule that silently passes, which is the
 * failure mode `AGENTS.md` forbids and the one this repository has already hit once, in Block 1's
 * file-set walk.
 */

function sources(entries: Record<string, string>): Map<string, string> {
  return new Map(Object.entries(entries));
}

describe("non-source asset specifiers", () => {
  // A real workspace imports theme JSON and other assets. Requiring those paths to be members of a
  // source-only module set reported a sound graph as broken, which turned a blocking obligation into
  // a permanent verdict failure on a foreign project for twelve days. The fix must hold for the
  // import-attribute form the language now uses, not only for a bare `.json` path.
  it("resolves a .json specifier to its own path instead of rewriting it to .ts", () => {
    expect(resolveSpecifier("src/theme/index.ts", "./dark.json")).toBe("src/theme/dark.json");
  });

  it("keeps an asset specifier out of edges and out of unresolved", () => {
    const result = buildModuleGraph(sources({
      "src/theme/index.ts": [
        'import dark from "./dark.json" with { type: "json" };',
        'import light from "./light.json" with { type: "json" };',
        'import { helper } from "./helper.js";'
      ].join("\n"),
      "src/theme/helper.ts": "export const helper = 1;",
      "src/theme/dark.json": '{ "bg": "#000" }',
      "src/theme/light.json": '{ "bg": "#fff" }'
    }));

    expect(result).toEqual({
      edges: [{ from: "src/theme/index.ts", to: "src/theme/helper.ts", kind: "value" }],
      unresolved: []
    });
  });

  it("still reports a source module that is genuinely missing", () => {
    // The exemption is scoped to assets: a relative source import with no target stays a hole, which
    // is the finding the blocking obligation exists for.
    const result = buildModuleGraph(sources({
      "src/a.ts": 'import { gone } from "./missing.js";'
    }));

    expect(result).toEqual({
      edges: [],
      unresolved: [{ from: "src/a.ts", specifier: "./missing.js" }]
    });
  });
});

describe("declared specifier scanning", () => {
  it("finds every static import and export form", () => {
    const found = declaredSpecifiers(`
import { a } from "./named.js";
import type { B } from "./type-only.js";
import Default from "./default.js";
import * as ns from "./namespace.js";
import "./side-effect.js";
import {
  multi,
  line
} from "./multiline.js";
export { c } from "./re-export.js";
export * from "./star.js";
export type { D } from "./type-re-export.js";
`);

    expect([...found].sort()).toEqual([
      "./default.js",
      "./multiline.js",
      "./named.js",
      "./namespace.js",
      "./re-export.js",
      "./side-effect.js",
      "./star.js",
      "./type-only.js",
      "./type-re-export.js"
    ]);
  });

  it("ignores paths in comments and unrelated strings", () => {
    // A comment that mentions a forbidden import must not become a forbidden edge, or a layering
    // obligation reports a violation the author never wrote.
    const found = declaredSpecifiers(`
// import { x } from "./commented-out.js";
/* import { y } from "./block-commented.js"; */
/**
 * Documentation referring to import { z } from "./doc-mention.js".
 */
export const somePath = "./data-not-a-dependency.js";
const message = 'import { q } from "./inside-a-string.js"';
import { real } from "./real.js";
`);

    expect(found).toEqual(["./real.js"]);
  });

  it("scans dynamic imports as declared specifiers", () => {
    const found = declaredSpecifiers(`const m = await import("./dynamic.js");`);
    expect(found).toEqual(["./dynamic.js"]);
  });

  it("classifies explicit type positions without erasing mixed and value imports", () => {
    const parsed = parseModuleSource(`
import type { A } from "./a.js";
import { type B as Alias } from "./b.js";
import { type C, value } from "./c.js";
import d, { type D } from "./d.js";
import {} from "./empty.js";
import "./side-effect.js";
export type { E } from "./e.js";
export { type F } from "./f.js";
export { type G, value as renamed } from "./g.js";
export * from "./star.js";
type H = typeof import("./h.js");
import type I = require("./i.cjs");
import J = require("./j.cjs");
const k = import("./k.js");
`);
    expect(parsed).toMatchObject({
      status: "parsed",
      dependencies: [
        { specifier: "./a.js", kind: "type-only" },
        { specifier: "./b.js", kind: "type-only" },
        { specifier: "./c.js", kind: "value" },
        { specifier: "./d.js", kind: "value" },
        { specifier: "./empty.js", kind: "value" },
        { specifier: "./side-effect.js", kind: "value" },
        { specifier: "./e.js", kind: "type-only" },
        { specifier: "./f.js", kind: "type-only" },
        { specifier: "./g.js", kind: "value" },
        { specifier: "./star.js", kind: "value" },
        { specifier: "./h.js", kind: "type-only" },
        { specifier: "./i.cjs", kind: "type-only" },
        { specifier: "./j.cjs", kind: "value" },
        { specifier: "./k.js", kind: "value" }
      ]
    });
  });

});

describe("bounded require provenance", () => {
  it("keeps escaped loader names and foreign loader declarations in scope", () => {
    const escaped = parseModuleSource(String.raw`requ\u0069re("./dep.js");`, "src/main.ts");
    expect(escaped).toMatchObject({ unresolved: ["<runtime-require>"] });

    const foreign = parseModuleSource('const load = make(import.meta.url); load("./dep.js");', "src/main.ts");
    expect(foreign).toMatchObject({ unresolved: ["<runtime-require:unknown-loader/literal>"] });
  });

  it("recognizes generic, optional and aliased loader calls by their decoded AST names", () => {
    const source = String.raw`
      import { createRequ\u0069re as make } from "node:\u006dodule";
      const load = make(import.meta.\u0075rl);
      load?.<unknown>("./dep.js");
      requ\u0069re<unknown>("./other.js");
    `;
    expect(parseModuleSource(source, "src/main.ts")).toMatchObject({
      specifiers: ["node:module", "./dep.js"],
      unresolved: ["<runtime-require>"],
      requireFacts: [
        { binding: "create-require", argument: "literal", specifier: "./dep.js", supported: true },
        { binding: "global-unknown", argument: "literal", specifier: "./other.js", supported: false }
      ]
    });
  });

  it("skips parent and binding setup for comments, strings and unrelated calls", () => {
    const source = String.raw`
      // require("./fake.js");
      const sample = "createRequire(import.meta.url)\n";
      const result = processSample(sample);
      api.require(result);
    `;
    const file = ts.createSourceFile("src/main.ts", source, ts.ScriptTarget.Latest, false);
    expect(mightUseRequire(file)).toBe(false);
    expect(parseModuleSource(source, "src/main.ts")).toMatchObject({ specifiers: [], requireFacts: [], unresolved: [] });
  });

  it("reports a bounded diagnostic without changing the parser failure", () => {
    const diagnostics: unknown[] = [];
    const source = "export const value = ;\n";
    const result = parseModuleSource(source, "src/main.ts", { onDiagnostic: detail => { diagnostics.push(detail); } });
    expect(result).toEqual(parseModuleSource(source, "src/main.ts"));
    expect(diagnostics).toEqual([{ path: "src/main.ts", line: 1, column: 22, code: expect.any(Number) }]);
  });

  it("keeps binding and argument classification separate for an unknown global", () => {
    const parsed = parseModuleSource('if (typeof require === "function") require(name);', "src/main.ts");
    expect(parsed).toEqual({
      status: "parsed",
      functions: [],
      specifiers: [],
      dependencies: [],
      unresolved: ["<runtime-require:global-unknown/computed>"],
      requireFacts: [{ binding: "global-unknown", argument: "computed", supported: false }]
    });
  });

  it("recognizes only a direct node:module createRequire chain", () => {
    const result = buildModuleGraph(sources({
      "src/main.ts": [
        'import { createRequire as make } from "node:module";',
        "const load = make(import.meta.url);",
        'load("./dep.js");'
      ].join("\n"),
      "src/dep.ts": "export const value = 1;"
    }));
    expect(result).toEqual({
      edges: [{ from: "src/main.ts", to: "src/dep.ts", kind: "value" }],
      unresolved: []
    });
  });

  it("records one dependency when guarded alternatives name the same literal", () => {
    const source = [
      'import { createRequire as make } from "node:module";',
      'const load = make(import.meta.url);',
      'export const result = typeof require === "function" ? require("./dep.js") : load("./dep.js");'
    ].join("\n");
    expect(parseModuleSource(source, "src/main.ts")).toMatchObject({
      dependencies: [
        { specifier: "node:module", kind: "value" },
        { specifier: "./dep.js", kind: "value" }
      ],
      unresolved: [],
      requireFacts: [
        { binding: "guarded-fallback", argument: "literal", specifier: "./dep.js", supported: true },
        { binding: "create-require", argument: "literal", specifier: "./dep.js", supported: true }
      ]
    });
    expect(buildModuleGraph(sources({
      "src/main.ts": source,
      "src/dep.ts": "export const value = 1;"
    }))).toEqual({
      edges: [{ from: "src/main.ts", to: "src/dep.ts", kind: "value" }],
      unresolved: []
    });
  });

  it.each([
    'typeof require === "function" ? require("./dep.js") : load("./other.js")',
    'typeof require === "function" ? require(path) : load(path)',
    'typeof require === "function" ? require("./dep.js") : load("./dep.js", option)',
    'typeof require !== "function" ? require("./dep.js") : load("./dep.js")',
    'typeof alternative === "function" ? require("./dep.js") : load("./dep.js")',
    'typeof require === "function" ? require("./dep.js") : foreign("./dep.js")',
    'typeof require === "function" ? require("./dep.js") : load?.("./dep.js")',
    '(({ require }) => typeof require === "function" ? require("./dep.js") : load("./dep.js"))(local)',
    '(({ load }) => typeof require === "function" ? require("./dep.js") : load("./dep.js"))(local)'
  ])("preserves an unresolved global call for %s", expression => {
    const parsed = parseModuleSource([
      'import { createRequire as make } from "node:module";',
      'const load = make(import.meta.url);',
      `export const result = ${expression};`
    ].join("\n"), "src/main.ts");
    expect(parsed.status).toBe("parsed");
    if (parsed.status !== "parsed") return;
    expect(parsed.unresolved).toContainEqual(expect.stringMatching(/^<runtime-require/));
    expect(parsed.requireFacts).not.toContainEqual(expect.objectContaining({ binding: "guarded-fallback" }));
  });

  it("keeps an independently unguarded call as a gap in the same file", () => {
    const source = [
      'import { createRequire } from "node:module";',
      'const load = createRequire(import.meta.url);',
      'const guarded = typeof require === "function" ? require("./dep.js") : load("./dep.js");',
      'const unguarded = require("./dep.js");'
    ].join("\n");
    expect(parseModuleSource(source, "src/main.ts")).toMatchObject({
      unresolved: ["<runtime-require>"],
      requireFacts: [
        { binding: "guarded-fallback", argument: "literal", specifier: "./dep.js", supported: true },
        { binding: "create-require", argument: "literal", specifier: "./dep.js", supported: true },
        { binding: "global-unknown", argument: "literal", specifier: "./dep.js", supported: false }
      ]
    });
  });

  it("retains typed gaps for shadowed and foreign createRequire-like bindings", () => {
    const shadow = parseModuleSource(
      'function f(require: (path: string) => unknown) { require("./dep.js"); }',
      "src/main.ts"
    );
    const foreign = parseModuleSource([
      'import { createRequire as make } from "./fake.js";',
      "const load = make(import.meta.url);",
      'load("./dep.js");'
    ].join("\n"), "src/main.ts");
    expect(shadow).toMatchObject({
      unresolved: ["<runtime-require:local-shadow/literal>"],
      requireFacts: [{ binding: "local-shadow", argument: "literal", specifier: "./dep.js", supported: false }]
    });
    expect(foreign).toMatchObject({
      unresolved: ["<runtime-require:unknown-loader/literal>"],
      requireFacts: [{ binding: "unknown-loader", argument: "literal", specifier: "./dep.js", supported: false }]
    });
  });

  it("does not turn pre-initialization or wrong-arity loader calls into clean output", () => {
    const parsed = parseModuleSource([
      'import { createRequire } from "node:module";',
      'load("./before.js");',
      "const load = createRequire(import.meta.url);",
      'load(name);',
      'load("./too-many.js", 1);'
    ].join("\n"), "src/main.ts");
    expect(parsed).toMatchObject({
      unresolved: [
        "<runtime-require:unknown-loader/literal>",
        "<runtime-require:create-require/computed>",
        "<runtime-require:create-require/multiple>"
      ],
      requireFacts: [
        { binding: "unknown-loader", argument: "literal", specifier: "./before.js", supported: false },
        { binding: "create-require", argument: "computed", supported: false },
        { binding: "create-require", argument: "multiple", supported: false }
      ]
    });
  });

  it("keeps namespace and computed createRequire factories unsupported", () => {
    const parsed = parseModuleSource([
      'import * as module from "node:module";',
      "const load = module.createRequire(factoryPath);",
      'load("./dep.js");'
    ].join("\n"), "src/main.ts");
    expect(parsed).toMatchObject({
      unresolved: ["<runtime-require:unknown-loader/literal>"],
      requireFacts: [{ binding: "unknown-loader", argument: "literal", specifier: "./dep.js", supported: false }]
    });
  });

  it("keeps createRequire assets and packages outside the source graph scope", () => {
    const parsed = parseModuleSource([
      'import { createRequire } from "node:module";',
      "const load = createRequire(import.meta.url);",
      'load("./settings.json");',
      'load("pkg/subpath");'
    ].join("\n"), "src/main.ts");
    expect(parsed).toMatchObject({
      specifiers: ["node:module", "./settings.json", "pkg/subpath"],
      unresolved: [],
      requireFacts: [
        { binding: "create-require", argument: "literal", specifier: "./settings.json", supported: true },
        { binding: "create-require", argument: "literal", specifier: "pkg/subpath", supported: true }
      ]
    });
  });

  it("replays require facts and graph output byte-for-byte", () => {
    const source = [
      'import { createRequire as make } from "node:module";',
      "const load = make(import.meta.url);",
      'load("./dep.js");',
      'require("./unknown.js");'
    ].join("\n");
    const first = parseModuleSource(source, "src/main.ts");
    const second = parseModuleSource(source, "src/main.ts");
    expect(second).toEqual(first);
    expect(buildModuleGraph(sources({ "src/main.ts": source, "src/dep.ts": "export {};" })))
      .toEqual({
        edges: [{ from: "src/main.ts", to: "src/dep.ts", kind: "value" }],
        unresolved: [{ from: "src/main.ts", specifier: "<runtime-require>" }]
      });
  });
});

describe("specifier resolution", () => {
  it("resolves relative specifiers against the importing module", () => {
    expect(resolveSpecifier("src/engine/proof/norm-engine.ts", "./registry.js"))
      .toBe("src/engine/proof/registry.ts");
    expect(resolveSpecifier("src/engine/proof/norm-engine.ts", "../../core/verdict.js"))
      .toBe("src/core/verdict.ts");
    expect(resolveSpecifier("src/a/b.ts", "./c.ts")).toBe("src/a/c.ts");
  });

  it("excludes package specifiers from the internal graph", () => {
    // The graph describes the collected set, not the world: an external package is not a node.
    expect(resolveSpecifier("src/a.ts", "node:fs")).toBeNull();
    expect(resolveSpecifier("src/a.ts", "vitest")).toBeNull();
    expect(resolveSpecifier("src/a.ts", "@scope/pkg")).toBeNull();
  });

  it("refuses a specifier that escapes the workspace", () => {
    expect(resolveSpecifier("src/a.ts", "../../outside.js")).toBeNull();
  });
});

describe("graph construction", () => {
  it("retains distinct type-only edges and reports missing type imports", () => {
    expect(buildModuleGraph(sources({
      "src/a.ts": 'import type { B } from "./b.js"; import type { Missing } from "./missing.js";',
      "src/b.ts": 'export type { A } from "./a.js";'
    }))).toEqual({
      edges: [
        { from: "src/a.ts", to: "src/b.ts", kind: "type-only" },
        { from: "src/b.ts", to: "src/a.ts", kind: "type-only" }
      ],
      unresolved: [{ from: "src/a.ts", specifier: "./missing.js" }]
    });
  });

  it.each([
    'import type { T } from "./b.js"; import "./b.js";',
    'import "./b.js"; import type { T } from "./b.js";'
  ])("keeps a value declaration when its specifier also has a type declaration", (source) => {
    expect(buildModuleGraph(sources({ "src/a.ts": source, "src/b.ts": "export {};" }))).toEqual({
      edges: [{ from: "src/a.ts", to: "src/b.ts", kind: "value" }],
      unresolved: []
    });
  });

  it.each(["unresolved: src/a.ts", "src/a -> type-only -> src/b.ts", "src/dir\n/a.ts"])(
    "refuses a path that could alter the listing record shape: %s",
    path => {
      expect(buildModuleGraph(sources({ [path]: "export {};" }))).toEqual({
        failure: "invalid: module path cannot be represented in module evidence"
      });
    }
  );

  it("emits an edge only when both ends are in the collected set and records unresolved specifiers", () => {
    const result = buildModuleGraph(sources({
      "src/a.ts": `import { b } from "./b.js";\nimport { fs } from "node:fs";\nimport { gone } from "./missing.js";\nimport { aliased } from "@/utils/helper.js";\nconst dyn = await import("./dynamic.js");`,
      "src/b.ts": `export const b = 1;`
    }));

    expect(result).toEqual({
      edges: [{ from: "src/a.ts", to: "src/b.ts", kind: "value" }],
      unresolved: [
        { from: "src/a.ts", specifier: "./dynamic.js" },
        { from: "src/a.ts", specifier: "./missing.js" },
        { from: "src/a.ts", specifier: "@/utils/helper.js" }
      ]
    });
  });

  it("maps an explicit .js specifier to its own same-stem family", () => {
    const result = buildModuleGraph(sources({
      "src/main.ts": [
        'import "./dep.js";',
        'import "./view.js";',
        'import "./feature";',
        'import "./main.js";'
      ].join("\n"),
      "src/dep.ts": "export const dep = 1;",
      "src/view.tsx": "export const View = () => null;",
      "src/feature/index.ts": "export const feature = 1;"
    }));

    expect(result).toEqual({
      edges: [
        { from: "src/main.ts", to: "src/dep.ts", kind: "value" },
        { from: "src/main.ts", to: "src/feature/index.ts", kind: "value" },
        { from: "src/main.ts", to: "src/main.ts", kind: "value" },
        { from: "src/main.ts", to: "src/view.tsx", kind: "value" }
      ],
      unresolved: []
    });
  });

  it("resolves an explicit .js specifier to a real .js module of the same stem", () => {
    // A collected set may hold plain JavaScript. The resolver rewrites .js to .ts for the
    // ESM-source convention, so the candidate list has to put the written extension back;
    // otherwise a correct import becomes a hole and a JavaScript workspace fails its
    // blocking unresolved-specifier obligation. `.jsx` stays out: it is a different file,
    // not the one the author named.
    expect(buildModuleGraph(sources({
      "src/main.ts": 'import "./dep.js";',
      "src/dep.js": "export const value = 1;"
    }))).toEqual({
      edges: [{ from: "src/main.ts", to: "src/dep.js", kind: "value" }],
      unresolved: []
    });
  });

  it("prefers the TypeScript source when a same-stem .ts and .js both exist", () => {
    expect(buildModuleGraph(sources({
      "src/main.ts": 'import "./dep.js";',
      "src/dep.ts": "export const fromTs = 1;",
      "src/dep.js": "export const fromJs = 1;"
    }))).toEqual({
      edges: [{ from: "src/main.ts", to: "src/dep.ts", kind: "value" }],
      unresolved: []
    });
  });

  it("resolves extensionless specifiers to JS and JSX modules, not only TS", () => {
    for (const [target, expected] of [
      ["src/dep.js", "src/dep.js"],
      ["src/dep.jsx", "src/dep.jsx"],
      ["src/dep/index.js", "src/dep/index.js"]
    ]) {
      expect(buildModuleGraph(sources({
        "src/main.ts": 'import "./dep";',
        [target]: "export const value = 1;"
      })), target).toEqual({
        edges: [{ from: "src/main.ts", to: expected, kind: "value" }],
        unresolved: []
      });
    }
  });

  it.each([
    ["src/main.ts", "./", "src/index.ts"],
    ["main.ts", "./", "index.ts"],
    ["main.ts", ".", "index.ts"],
    ["src/view/main.ts", "..", "src/index.ts"],
    ["src/views/nested/main.ts", "../../", "src/index.mts"],
    ["src/main.ts", "./view/", "src/view/index.tsx"],
    ["src/main.ts", "./view/", "src/view/index.cjs"],
    ["src/main.ts", "./common.case.test", "src/common.case.test.ts"],
    ["src/main.ts", "./layout.client", "src/layout.client/index.tsx"]
  ])("resolves %s importing %s to %s", (from, specifier, target) => {
    expect(buildModuleGraph(sources({ [from]: `import ${JSON.stringify(specifier)};`, [target]: "export {};" }))).toEqual({
      edges: [{ from, to: target, kind: "value" }], unresolved: []
    });
  });

  it("keeps an explicit target unresolved when only a sibling or index candidate exists", () => {
    const cases = [
      { specifier: "./dep.js", target: "src/dep/index.ts" },
      { specifier: "./dep.js", target: "src/dep/index.js" },
      { specifier: "./dep.js", target: "src/dep.js.ts" },
      { specifier: "./dep.js", target: "src/dep.jsx" },
      { specifier: "./dep.ts", target: "src/dep.tsx" },
      { specifier: "./dep.ts", target: "src/dep/index.ts" },
      { specifier: "./dep.tsx", target: "src/dep.ts" },
      { specifier: "./dep.mjs", target: "src/dep/index.mts" },
      { specifier: "./dep.cjs", target: "src/dep.cjs.ts" },
      { specifier: "./dep/", target: "src/dep.ts" },
      { specifier: "./dep/", target: "src/dep/.ts" },
      { specifier: "./dep/.", target: "src/dep.ts" }
    ];

    for (const { specifier, target } of cases) {
      const result = buildModuleGraph(sources({
        "src/main.ts": `import "${specifier}";`,
        [target]: "export const value = 1;"
      }));
      expect(result, `${specifier} -> ${target}`).toEqual({
        edges: [],
        unresolved: [{ from: "src/main.ts", specifier }]
      });
    }
  });

  it("maps .mts and .cts to their counterparts as well as to themselves", () => {
    // Each direction of the pair has to work; testing only .mjs -> .mts would let the
    // reverse mapping disappear unnoticed.
    expect(buildModuleGraph(sources({
      "src/main.mts": 'import "./a.mts";\nimport "./b.mts";',
      "src/a.mts": "export const a = 1;",
      "src/b.mjs": "export const b = 1;"
    }))).toEqual({
      edges: [
        { from: "src/main.mts", to: "src/a.mts", kind: "value" },
        { from: "src/main.mts", to: "src/b.mjs", kind: "value" }
      ],
      unresolved: []
    });
    expect(buildModuleGraph(sources({
      "src/main.cts": 'import "./a.cts";\nimport "./b.cts";',
      "src/a.cts": "export const a = 1;",
      "src/b.cjs": "export const b = 1;"
    }))).toEqual({
      edges: [
        { from: "src/main.cts", to: "src/a.cts", kind: "value" },
        { from: "src/main.cts", to: "src/b.cjs", kind: "value" }
      ],
      unresolved: []
    });
  });

  it("retains the existing mjs/mts and cjs/cts mappings", () => {
    expect(buildModuleGraph(sources({
      "src/main.mts": 'import "./target.mjs";',
      "src/target.mts": "export const mts = 1;",
      "src/main.cts": 'import target = require("./target.cjs");',
      "src/target.cts": "export const cts = 1;"
    }))).toEqual({
      edges: [
        { from: "src/main.cts", to: "src/target.cts", kind: "value" },
        { from: "src/main.mts", to: "src/target.mts", kind: "value" }
      ],
      unresolved: []
    });
  });

  it("refuses the whole graph when one source has syntax diagnostics", () => {
    expect(buildModuleGraph(sources({
      "src/a.ts": "import \"./b.js\";",
      "src/b.ts": "export const broken = ( ;"
    }))).toEqual({ failure: "invalid: source has parser diagnostics" });
  });

  it("resolves a directory specifier to its index module", () => {
    const result = buildModuleGraph(sources({
      "src/a.ts": `import { thing } from "./feature/index.js";`,
      "src/feature/index.ts": `export const thing = 1;`
    }));

    expect(result).toEqual({
      edges: [{ from: "src/a.ts", to: "src/feature/index.ts", kind: "value" }],
      unresolved: []
    });
  });

  it("round-trips through its collected representation", () => {
    const edges: ModuleGraphEdge[] = [
      { from: "src/a.ts", to: "src/b.ts", kind: "value" },
      { from: "src/b.ts", to: "src/c.ts", kind: "type-only" }
    ];
    expect(formatModuleGraph(edges)).toBe("src/a.ts -> src/b.ts\nsrc/b.ts -> type-only -> src/c.ts\n");
    expect(parseModuleGraph(formatModuleGraph(edges))).toEqual(edges);
    expect(formatModuleGraph([])).toBe("");
    expect(parseModuleGraph("")).toEqual([]);
  });

  it("formats and parses unresolved specifiers", () => {
    const edges: ModuleGraphEdge[] = [{ from: "src/a.ts", to: "src/b.ts", kind: "value" }];
    const unresolved = [{ from: "src/a.ts", specifier: "@/alias.js" }];
    const formatted = formatModuleGraph(edges, unresolved);
    expect(formatted).toContain("unresolved: src/a.ts -> @/alias.js");
    expect(parseModuleGraph(formatted)).toEqual(edges);
    expect(parseUnresolvedSpecifiers(formatted)).toEqual(unresolved);
  });

  it.each([
    "src/a.ts -> unknown -> src/b.ts",
    "src/a.ts -> type-only -> src/b.ts -> src/c.ts",
    "src/a.ts -> type-only -> ",
    "unresolved: src/a.ts -> ./missing.js -> src/b.ts",
    "src/a.ts -> \nsrc/b.ts"
  ])("refuses a malformed listing row: %s", row => {
    expect(parseModuleGraphRecord(row)).toBeNull();
  });
});
