import { describe, expect, it } from "vitest";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../../../src/contracts/base/types.js";
import { validateObligationExpression } from "../../../../src/contracts/proof/obligation-expression.js";
import { evaluateObligationExpression } from "../../../../src/engine/proof/expression/evaluate.js";
import { findValueCycle, reachablePaths, readModuleGraph } from "../../../../src/engine/proof/expression/graph.js";
import { renderObligationTemplateToProse } from "../../../../src/engine/norm-prose-compiler.js";
import { GRAPH_SAFETY } from "../../../../src/contracts/sidecar/graph-budget.js";

/**
 * Dependency-direction and cycle obligations over a collected module graph.
 *
 * These are the obligation classes `docs/product-direction/product-line.md` Block 4 names as the ones
 * code-level analysis does not reach. The cases below fix the two properties that make them worth
 * having: reachability must see paths a direct check cannot, and a graph that could not be fully
 * examined must fail rather than read as clean.
 */

const GRAPH_ID = "graph";

function contextFor(edgeList: string): { inputs: RunInputs; reader: EvidenceContentReader } {
  const pointer: EvidencePointer = {
    id: GRAPH_ID,
    path: "src/**/*.ts",
    present: true,
    byteSize: Buffer.byteLength(edgeList, "utf8"),
    contentLoaded: false
  };
  return {
    inputs: {
      runId: "graph-run",
      taskText: "Judge dependency direction.",
      taskAllowsMutation: false,
      evidences: { [GRAPH_ID]: pointer }
    },
    reader: async () => ({ content: edgeList })
  };
}

function failedContext(error: string): { inputs: RunInputs; reader: EvidenceContentReader } {
  return {
    inputs: {
      runId: "graph-run",
      taskText: "Judge dependency direction.",
      taskAllowsMutation: false,
      evidences: {
        [GRAPH_ID]: { id: GRAPH_ID, path: "src/**/*.ts", present: false, byteSize: 0, contentLoaded: false, error }
      }
    },
    reader: async () => ({ content: null, error })
  };
}

const noDependency = (from: string, to: string, reachable?: boolean) =>
  validateObligationExpression({
    kind: "noDependency",
    evidenceId: GRAPH_ID,
    from,
    to,
    ...(reachable === true ? { reachable: true } : {})
  });

it("reuses only a validated listing under the same graph budget", async () => {
  let content = "src/a.ts -> src/b.ts\n";
  let reads = 0;
  let observations = 0;
  const context = {
    ...contextFor(content),
    reader: async () => { reads++; return { content }; },
    observeLimit: () => { observations++; },
    graphCache: {}
  };
  const first = await readModuleGraph(GRAPH_ID, context);
  expect(await readModuleGraph(GRAPH_ID, context)).toBe(first);
  expect(await readModuleGraph(GRAPH_ID, {
    ...context, graphBudgets: { [GRAPH_ID]: { ...GRAPH_SAFETY, resolvedEdges: 0 } }
  })).toEqual({ failure: expect.stringContaining("resolvedEdges") });
  content = "src/b.ts -> src/a.ts\n";
  expect(await readModuleGraph(GRAPH_ID, context)).toMatchObject({ edges: [{ from: "src/b.ts", to: "src/a.ts" }] });
  expect([reads, observations]).toEqual([4, 4]);
});

describe("dependency direction obligations", () => {
  it("passes when no edge crosses the forbidden direction", async () => {
    const context = contextFor("src/runtime/a.ts -> src/core/b.ts\nsrc/adapters/c.ts -> src/runtime/a.ts\n");
    const result = await evaluateObligationExpression(noDependency("src/runtime/**", "src/adapters/**"), context);

    expect(result.satisfied).toBe(true);
    expect(result.consultedEvidenceIds).toEqual([GRAPH_ID]);
  });

  it("names the offending edge when the direction is violated", async () => {
    const context = contextFor("src/runtime/leak.ts -> src/adapters/thing.ts\n");
    const result = await evaluateObligationExpression(noDependency("src/runtime/**", "src/adapters/**"), context);

    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("src/runtime/leak.ts -> src/adapters/thing.ts");
  });

  it("distinguishes reachability from a direct edge", async () => {
    // The property that makes this more than the content filter Block 3 already shipped: a rule can
    // forbid reaching a layer through an intermediate module that neither pattern matches.
    const context = contextFor([
      "src/runtime/a.ts -> src/utils/relay.ts",
      "src/utils/relay.ts -> src/adapters/z.ts"
    ].join("\n"));

    const direct = await evaluateObligationExpression(noDependency("src/runtime/**", "src/adapters/**"), context);
    expect(direct.satisfied).toBe(true);

    const reachable = await evaluateObligationExpression(
      noDependency("src/runtime/**", "src/adapters/**", true),
      context
    );
    expect(reachable.satisfied).toBe(false);
    expect(reachable.reason).toContain("src/runtime/a.ts -> src/utils/relay.ts -> src/adapters/z.ts");
  });

  it("terminates on a cyclic graph while searching for reachability", async () => {
    const context = contextFor([
      "src/a.ts -> src/b.ts",
      "src/b.ts -> src/a.ts",
      "src/b.ts -> src/c.ts"
    ].join("\n"));

    const result = await evaluateObligationExpression(noDependency("src/a.ts", "src/c.ts", true), context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("src/c.ts");
  });

  it("reports the nearest different destination when the source also matches the target", async () => {
    const context = contextFor([
      "src/a.ts -> src/relay.ts",
      "src/relay.ts -> src/b.ts",
      "src/a.ts -> src/c.ts",
      "src/c.ts -> src/c.ts"
    ].join("\n"));
    const result = await evaluateObligationExpression(
      noDependency("src/*.ts", "src/?.ts", true),
      context
    );
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("2 dependencies");
    expect(result.reason).toContain("src/a.ts -> src/c.ts");
    expect(result.reason).toContain("src/relay.ts -> src/b.ts");
    expect(result.reason).not.toContain("src/c.ts -> src/c.ts");
  });

  it("checks a sparse deep graph from many sources within a linear step budget", () => {
    const edges = Array.from({ length: 12_000 }, (_, index) => ({
      from: `src/m${index}.ts`,
      to: `src/m${index + 1}.ts`,
      kind: "value" as const
    }));
    expect(reachablePaths(edges, /^src\//, /^absent\//, edges.length)).toEqual({ count: 0, witnesses: [] });
    expect(reachablePaths(edges, /^src\//, /^absent\//, edges.length - 1)).toEqual({
      failure: "oversized: module graph evalSteps exceeds its ceiling of 11999"
    });
  });

  it("reports a graph that could not be read rather than treating it as clean", async () => {
    // An unreadable graph has no edges, and a forbidden-edge rule over no edges would pass. That is
    // the coercion of a failed read into silent absence the evidence model forbids.
    const result = await evaluateObligationExpression(
      noDependency("src/runtime/**", "src/adapters/**"),
      failedContext("denied: outside the workspace")
    );

    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/could not be read/);
  });

  it("rejects content that is not an edge list", async () => {
    // Skipping a malformed line would shrink the graph an obligation asserts over.
    const result = await evaluateObligationExpression(
      noDependency("src/**", "src/**"),
      contextFor("src/a.ts\nsrc/b.ts\n")
    );

    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/is not a module graph/);
  });

  it("notes unresolved specifiers when the graph is incomplete", async () => {
    const context = contextFor("src/a.ts -> src/b.ts\nunresolved: src/a.ts -> @/alias.js\n");
    const result = await evaluateObligationExpression(
      noDependency("src/runtime/**", "src/adapters/**"),
      context
    );
    expect(result.satisfied).toBe(true);
    expect(result.reason).toContain("graph is incomplete");
    expect(result.reason).toContain("1 unresolved specifier(s)");
  });

  it("rejects a malformed unresolved record instead of treating it as an empty graph", async () => {
    const result = await evaluateObligationExpression(
      noDependency("src/**", "src/**"),
      contextFor("unresolved: malformed\n")
    );

    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/is not a module graph/);
  });

  it("reports resolved-edge and unresolved-specifier overflows independently", async () => {
    const budget = { ...GRAPH_SAFETY, resolvedEdges: 1, unresolvedHoles: 2 };
    const graphBudgets = { [GRAPH_ID]: budget };
    const exact = [
      "src/a.ts -> type-only -> src/b.ts",
      "unresolved: src/a.ts -> ./a-missing.js",
      "unresolved: src/b.ts -> ./b-missing.js"
    ].join("\n");
    const accepted = await evaluateObligationExpression(
      noDependency("src/**", "other/**"),
      { ...contextFor(`${exact}\n`), graphBudgets }
    );
    expect(accepted.satisfied).toBe(true);
    expect(accepted.reason).toContain("2 unresolved specifier(s)");

    for (const [dimension, row] of [
      ["resolvedEdges", "src/b.ts -> src/a.ts"],
      ["unresolvedHoles", "unresolved: src/b.ts -> ./c-missing.js"]
    ]) {
      const rejected = await evaluateObligationExpression(
        noDependency("src/**", "other/**"),
        { ...contextFor(`${exact}\n${row}\n`), graphBudgets }
      );
      expect(rejected.satisfied).toBe(false);
      expect(rejected.reason).toMatch(new RegExp(`^oversized:.*${dimension}`));
    }
  });
});

describe("cycle obligations", () => {
  const acyclic = validateObligationExpression({ kind: "acyclic", evidenceId: GRAPH_ID });

  it("passes on an acyclic graph", async () => {
    const context = contextFor("src/a.ts -> src/b.ts\nsrc/b.ts -> src/c.ts\n");
    expect((await evaluateObligationExpression(acyclic, context)).satisfied).toBe(true);
  });

  it("names the modules in the cycle, in order", async () => {
    const context = contextFor([
      "src/a.ts -> src/b.ts",
      "src/b.ts -> src/c.ts",
      "src/c.ts -> src/a.ts"
    ].join("\n"));

    const result = await evaluateObligationExpression(acyclic, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("src/a.ts -> src/b.ts -> src/c.ts -> src/a.ts");
  });

  it("detects a two-module cycle", async () => {
    const context = contextFor("src/a.ts -> src/b.ts\nsrc/b.ts -> src/a.ts\n");
    const result = await evaluateObligationExpression(acyclic, context);

    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/src\/a\.ts -> src\/b\.ts -> src\/a\.ts|src\/b\.ts -> src\/a\.ts -> src\/b\.ts/);
  });

  it("does not mistake a shared dependency for a cycle", async () => {
    // Two modules importing the same third module is a diamond, not a cycle.
    const context = contextFor([
      "src/a.ts -> src/shared.ts",
      "src/b.ts -> src/shared.ts",
      "src/entry.ts -> src/a.ts",
      "src/entry.ts -> src/b.ts"
    ].join("\n"));

    expect((await evaluateObligationExpression(acyclic, context)).satisfied).toBe(true);
  });

  it("ignores pure type cycles while keeping their edges for layering rules", async () => {
    const context = contextFor([
      "src/a.ts -> type-only -> src/b.ts",
      "src/b.ts -> type-only -> src/a.ts",
      "src/b.ts -> src/leaf.ts"
    ].join("\n"));

    expect((await evaluateObligationExpression(acyclic, context)).satisfied).toBe(true);
    expect((await evaluateObligationExpression(noDependency("src/a.ts", "src/b.ts"), context)).satisfied).toBe(false);
    const reachable = await evaluateObligationExpression(noDependency("src/a.ts", "src/leaf.ts", true), context);
    expect(reachable.satisfied).toBe(false);
    expect(reachable.reason).toContain("src/a.ts -> src/b.ts -> src/leaf.ts");
  });

  it("ignores mixed cycles and uses only value edges in a cycle witness", async () => {
    const mixed = [
      "src/a.ts -> type-only -> src/b.ts",
      "src/b.ts -> type-only -> src/c.ts",
      "src/c.ts -> type-only -> src/a.ts",
      "src/a.ts -> src/c.ts"
    ];
    expect((await evaluateObligationExpression(acyclic, contextFor(mixed.join("\n")))).satisfied).toBe(true);
    const result = await evaluateObligationExpression(acyclic, contextFor([
      ...mixed, "src/c.ts -> src/b.ts", "src/b.ts -> src/a.ts"
    ].join("\n")));
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("src/a.ts -> src/c.ts -> src/b.ts -> src/a.ts");
  });

  it("counts traversal work through the exact boundary without recursing", () => {
    const edges = Array.from({ length: 12_000 }, (_, index) => ({
      from: `src/m${index}.ts`,
      to: `src/m${index + 1}.ts`,
      kind: "value" as const
    }));
    expect(findValueCycle(edges, edges.length * 4)).toBeNull();
    expect(findValueCycle(edges, edges.length * 4 - 1)).toEqual({
      failure: "oversized: module graph evalSteps exceeds its ceiling of 47999"
    });
  });

  it("notes unresolved specifiers when graph is incomplete", async () => {
    const context = contextFor("src/a.ts -> src/b.ts\nunresolved: src/a.ts -> @/alias.js\n");
    const result = await evaluateObligationExpression(acyclic, context);
    expect(result.satisfied).toBe(true);
    expect(result.reason).toContain("graph is incomplete");
    expect(result.reason).toContain("1 unresolved specifier(s)");
  });
});

describe("graph term validation", () => {
  it("rejects a regular expression where a bounded glob is required", () => {
    expect(() => validateObligationExpression({
      kind: "noDependency",
      evidenceId: GRAPH_ID,
      from: "(src|test)/**",
      to: "src/adapters/**"
    })).toThrow(/bounded glob, not a regular expression/);
  });

  it("rejects unknown fields and a non-boolean reachable", () => {
    expect(() => validateObligationExpression({
      kind: "noDependency",
      evidenceId: GRAPH_ID,
      from: "a",
      to: "b",
      transitive: true
    })).toThrow(/unknown field: transitive/);

    expect(() => validateObligationExpression({
      kind: "noDependency",
      evidenceId: GRAPH_ID,
      from: "a",
      to: "b",
      reachable: "yes"
    })).toThrow(/reachable must be a boolean/);
  });

  it("supports excludeFrom and excludeTo on direct and reachable noDependency obligations", async () => {
    const context = contextFor([
      "packages/shell/src/a.ts -> packages/shell/src/b.ts",
      "packages/core/src/c.ts -> packages/shell/src/public.ts",
      "packages/core/src/d.ts -> packages/utils/src/relay.ts",
      "packages/utils/src/relay.ts -> packages/shell/src/internal.ts"
    ].join("\n"));

    const expr = validateObligationExpression({
      kind: "noDependency",
      evidenceId: GRAPH_ID,
      from: "packages/**",
      excludeFrom: ["packages/shell/**"],
      to: "packages/shell/**",
      excludeTo: ["packages/shell/src/public.ts"],
      reachable: true
    });

    const result = await evaluateObligationExpression(expr, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("packages/core/src/d.ts -> packages/utils/src/relay.ts -> packages/shell/src/internal.ts");
    expect(result.reason).not.toContain("packages/shell/src/a.ts");
    expect(result.reason).not.toContain("packages/shell/src/public.ts");

    const cleanContext = contextFor([
      "packages/shell/src/a.ts -> packages/shell/src/b.ts",
      "packages/core/src/c.ts -> packages/shell/src/public.ts"
    ].join("\n"));
    expect((await evaluateObligationExpression(expr, cleanContext)).satisfied).toBe(true);

    const prose = renderObligationTemplateToProse({
      id: "domain_not_shell",
      title: "Domain isolation",
      severity: "blocking",
      requiredWhen: { kind: "always" },
      requiredEvidence: [GRAPH_ID],
      requiredAuthority: "A0",
      expression: expr
    });
    expect(prose).toContain("excluding packages/shell/**");
    expect(prose).toContain("excluding packages/shell/src/public.ts");
  });

  it("has no term that lets a pack walk the filesystem for the graph", () => {
    // The graph is collected evidence. A term that built it during evaluation would put file reading
    // inside the rule language, which is what the closed grammar exists to prevent.
    expect(() => validateObligationExpression({ kind: "buildGraph", pattern: "src/**/*.ts" }))
      .toThrow(/not a supported expression/);
  });
});
