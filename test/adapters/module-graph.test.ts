import { describe, expect, it } from "vitest";
import {
  buildModuleGraph,
  declaredSpecifiers,
  formatModuleGraph,
  parseModuleGraph,
  parseUnresolvedSpecifiers,
  resolveSpecifier,
  MODULE_GRAPH_MAX_EDGES
} from "../../src/adapters/sidecar-file/module-graph.js";
import { parseModuleSource } from "../../src/adapters/sidecar-file/source-parser.js";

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
      edges: [{ from: "src/theme/index.ts", to: "src/theme/helper.ts" }],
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


});

describe("bounded require provenance", () => {
  it("keeps binding and argument classification separate for an unknown global", () => {
    const parsed = parseModuleSource('if (typeof require === "function") require(name);', "src/main.ts");
    expect(parsed).toEqual({
      status: "parsed",
      functions: [],
      specifiers: [],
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
      edges: [{ from: "src/main.ts", to: "src/dep.ts" }],
      unresolved: []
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
        edges: [{ from: "src/main.ts", to: "src/dep.ts" }],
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
  it("emits an edge only when both ends are in the collected set and records unresolved specifiers", () => {
    const result = buildModuleGraph(sources({
      "src/a.ts": `import { b } from "./b.js";\nimport { fs } from "node:fs";\nimport { gone } from "./missing.js";\nimport { aliased } from "@/utils/helper.js";\nconst dyn = await import("./dynamic.js");`,
      "src/b.ts": `export const b = 1;`
    }));

    expect(result).toEqual({
      edges: [{ from: "src/a.ts", to: "src/b.ts" }],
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
        { from: "src/main.ts", to: "src/dep.ts" },
        { from: "src/main.ts", to: "src/feature/index.ts" },
        { from: "src/main.ts", to: "src/main.ts" },
        { from: "src/main.ts", to: "src/view.tsx" }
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
      edges: [{ from: "src/main.ts", to: "src/dep.js" }],
      unresolved: []
    });
  });

  it("prefers the TypeScript source when a same-stem .ts and .js both exist", () => {
    expect(buildModuleGraph(sources({
      "src/main.ts": 'import "./dep.js";',
      "src/dep.ts": "export const fromTs = 1;",
      "src/dep.js": "export const fromJs = 1;"
    }))).toEqual({
      edges: [{ from: "src/main.ts", to: "src/dep.ts" }],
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
        edges: [{ from: "src/main.ts", to: expected }],
        unresolved: []
      });
    }
  });

  it("keeps an explicit target unresolved when only a sibling or index candidate exists", () => {
    const cases = [
      { specifier: "./dep.js", target: "src/dep/index.ts" },
      { specifier: "./dep.js", target: "src/dep/index.js" },
      { specifier: "./dep.js", target: "src/dep.js.ts" },
      { specifier: "./dep.js", target: "src/dep.jsx" },
      { specifier: "./dep.ts", target: "src/dep.tsx" },
      { specifier: "./dep.ts", target: "src/dep/index.ts" },
      { specifier: "./dep.tsx", target: "src/dep.ts" }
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
        { from: "src/main.mts", to: "src/a.mts" },
        { from: "src/main.mts", to: "src/b.mjs" }
      ],
      unresolved: []
    });
    expect(buildModuleGraph(sources({
      "src/main.cts": 'import "./a.cts";\nimport "./b.cts";',
      "src/a.cts": "export const a = 1;",
      "src/b.cjs": "export const b = 1;"
    }))).toEqual({
      edges: [
        { from: "src/main.cts", to: "src/a.cts" },
        { from: "src/main.cts", to: "src/b.cjs" }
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
        { from: "src/main.cts", to: "src/target.cts" },
        { from: "src/main.mts", to: "src/target.mts" }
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
      edges: [{ from: "src/a.ts", to: "src/feature/index.ts" }],
      unresolved: []
    });
  });

  it("reports the record ceiling instead of truncating the graph", () => {
    // A truncated graph is the dangerous outcome: it reads as a clean architecture to any
    // obligation that counts forbidden edges. The ceiling bounds serialized records — edges and
    // holes together — because that is what the reader admits, not edges alone.
    const entries: Record<string, string> = {};
    const importers = Math.ceil((MODULE_GRAPH_MAX_EDGES + 10) / 2);
    for (let index = 0; index < importers; index += 1) {
      entries[`src/m${index}.ts`] = `import "./t0.js";\nimport "./t1.js";`;
    }
    entries["src/t0.ts"] = "export const t = 0;";
    entries["src/t1.ts"] = "export const t = 1;";

    const result = buildModuleGraph(sources(entries));
    expect(result).toEqual({
      failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
    });
  });

  it("counts unresolved records toward the graph admission ceiling", () => {
    const exact = `src/main.ts`;
    const exactSource = Array.from({ length: MODULE_GRAPH_MAX_EDGES }, (_, index) =>
      `import "./missing-${index}.js";`
    ).join("\n");
    const accepted = buildModuleGraph(sources({ [exact]: exactSource }));
    expect(accepted).toMatchObject({
      edges: [],
      unresolved: expect.arrayContaining([{ from: exact, specifier: "./missing-0.js" }])
    });
    if (!("unresolved" in accepted)) throw new Error("exact graph should be accepted");
    expect(accepted.unresolved).toHaveLength(MODULE_GRAPH_MAX_EDGES);
    expect(buildModuleGraph(sources({
      [exact]: `${exactSource}\nimport "./missing-one-over.js";`
    }))).toEqual({
      failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
    });
  });

  it("round-trips through its collected representation", () => {
    const edges = [{ from: "src/a.ts", to: "src/b.ts" }, { from: "src/b.ts", to: "src/c.ts" }];
    expect(parseModuleGraph(formatModuleGraph(edges))).toEqual(edges);
    expect(formatModuleGraph([])).toBe("");
    expect(parseModuleGraph("")).toEqual([]);
  });

  it("formats and parses unresolved specifiers", () => {
    const edges = [{ from: "src/a.ts", to: "src/b.ts" }];
    const unresolved = [{ from: "src/a.ts", specifier: "@/alias.js" }];
    const formatted = formatModuleGraph(edges, unresolved);
    expect(formatted).toContain("unresolved: src/a.ts -> @/alias.js");
    expect(parseModuleGraph(formatted)).toEqual(edges);
    expect(parseUnresolvedSpecifiers(formatted)).toEqual(unresolved);
  });
});
