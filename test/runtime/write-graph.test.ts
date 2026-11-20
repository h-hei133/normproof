import { describe, expect, it, vi } from "vitest";
import type { ModuleDependencyKind, ModuleGraphEdge } from "../../src/contracts/sidecar/module-graph.js";
import { noNewCycle, noReachableDependency, type WriteGraph } from "../../src/runtime/write-gate/graph.js";

type Edge = [from: string, to: string, kind?: ModuleDependencyKind];

function graph(edges: readonly Edge[], incomplete: readonly string[] = []): WriteGraph {
  const paths = new Set(incomplete);
  const outgoing = new Map<string, ModuleGraphEdge[]>();
  for (const [from, to, kind = "value"] of edges) {
    paths.add(from);
    paths.add(to);
    const group = outgoing.get(from) ?? [];
    group.push({ from, to, kind });
    outgoing.set(from, group);
  }
  return { paths, edges: path => ({ edges: outgoing.get(path) ?? [], incomplete: incomplete.includes(path) }) };
}

describe("new cycles", () => {
  it("reports the shortest cycle across all edited modules", () => {
    const old: Edge[] = [["b.ts", "c.ts"], ["c.ts", "a.ts"], ["e.ts", "f.ts"], ["e.ts", "d.ts"]];
    expect(noNewCycle(graph(old), graph([...old, ["a.ts", "b.ts"], ["d.ts", "e.ts"]]), new Set(["a.ts", "d.ts"]))).toEqual({
      detail: "new cycle d.ts -> e.ts -> d.ts (value edge d.ts -> e.ts)"
    });
  });

  it("reports a mixed cycle whose newly added edge is type-only", () => {
    const old: Edge[] = [["b.ts", "c.ts", "type-only"], ["c.ts", "a.ts"]];
    expect(noNewCycle(graph(old), graph([...old, ["a.ts", "b.ts", "type-only"]]), new Set(["a.ts"]))).toEqual({
      detail: "new cycle a.ts -> b.ts -> c.ts -> a.ts (value edge c.ts -> a.ts)"
    });
  });

  it("keeps old and pure type cycles from becoming new mixed-cycle denials", () => {
    const old: Edge[] = [["b.ts", "a.ts", "type-only"], ["b.ts", "c.ts"], ["c.ts", "b.ts"]];
    expect(noNewCycle(graph(old), graph([...old, ["a.ts", "b.ts", "type-only"]]), new Set(["a.ts", "b.ts"]))).toEqual({});
  });

  it("finds a simple mixed witness beyond a shorter walk that repeats a node", () => {
    const old: Edge[] = [
      ["b.ts", "d.ts"], ["d.ts", "b.ts"], ["b.ts", "a.ts", "type-only"],
      ["b.ts", "e.ts", "type-only"], ["e.ts", "f.ts", "type-only"], ["f.ts", "g.ts"], ["g.ts", "a.ts", "type-only"]
    ];
    expect(noNewCycle(graph(old), graph([...old, ["a.ts", "b.ts", "type-only"]]), new Set(["a.ts"]))).toEqual({
      detail: "new cycle a.ts -> b.ts -> e.ts -> f.ts -> g.ts -> a.ts (value edge f.ts -> g.ts)"
    });
  });

  it("admits type downgrades and applies the configured scope to new edges", () => {
    const old = graph([["src/a.ts", "b.ts", "type-only"], ["b.ts", "src/a.ts", "type-only"]]);
    const next = graph([["src/a.ts", "b.ts"], ["b.ts", "src/a.ts", "type-only"]]);
    const changed = new Set(["src/a.ts"]);
    expect(noNewCycle(old, next, changed, "tests/**")).toEqual({});
    expect(noNewCycle(old, next, changed, "src/**").detail).toBe("new cycle src/a.ts -> b.ts -> src/a.ts (value edge src/a.ts -> b.ts)");
    expect(noNewCycle(next, old, changed, "src/**")).toEqual({});
  });

  it("uses the combined after graph of an atomic patch", () => {
    const old = graph([["b.ts", "a.ts"]]);
    const next = graph([["a.ts", "b.ts"]]);
    expect(noNewCycle(old, next, new Set(["b.ts", "a.ts"]))).toEqual({});
  });

  it("keeps unresolved paths visible when there is no known witness", () => {
    const old = graph([]);
    expect(noNewCycle(old, graph([["a.ts", "b.ts"]], ["b.ts"]), new Set(["a.ts"]))).toEqual({ uncertain: true });
  });
});

describe("new forbidden reachability", () => {
  const upstream: Edge[] = [
    ["core/root.ts", "common/start.ts", "type-only"], ["common/start.ts", "common/bridge.ts"]
  ];
  const forbidden: Edge = ["common/bridge.ts", "infra/new.ts"];
  const changed = new Set(["common/bridge.ts"]);

  it("finds a newly forbidden target from an unchanged upstream source", () => {
    expect(noReachableDependency(graph(upstream), graph([...upstream, forbidden]), changed, "core/**", "infra/**", ["api/**"]))
      .toEqual({ detail: "new forbidden dependency core/root.ts -> common/start.ts -> common/bridge.ts -> infra/new.ts. Allowed dependency layers api/**" });
  });

  it("admits a replacement path to an already reachable target", () => {
    const old = graph([...upstream, ["common/start.ts", "infra/new.ts"]]);
    expect(noReachableDependency(old, graph([...upstream, forbidden]), changed, "core/**", "infra/**")).toEqual({});
  });

  it("denies a new target when another prohibited target was already reachable", () => {
    const old: Edge[] = [...upstream, ["common/start.ts", "infra/old.ts"]];
    expect(noReachableDependency(graph(old), graph([...old, forbidden]), changed, "core/**", "infra/**").detail).toContain("infra/new.ts");
  });

  it("preserves unknown when baseline reachability cannot be established", () => {
    const old = graph(upstream, ["common/start.ts"]);
    expect(noReachableDependency(old, graph([...upstream, forbidden]), changed, "core/**", "infra/**")).toEqual({ uncertain: true });
  });

  it("does not build incoming edges when the new branch cannot reach a forbidden target", () => {
    const old = graph(upstream);
    const next = graph([...upstream, ["common/bridge.ts", "api/new.ts"]]);
    const edges = vi.fn(next.edges);
    expect(noReachableDependency(old, { ...next, edges }, changed, "core/**", "infra/**")).toEqual({});
    expect(edges.mock.calls.map(([path]) => path)).toEqual(["common/bridge.ts", "api/new.ts"]);
  });
});
