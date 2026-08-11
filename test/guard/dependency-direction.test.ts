import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import { parseEvidenceManifestText } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";
import { parseModuleGraph } from "../../src/adapters/sidecar-file/module-graph.js";

/**
 * The repository's own dependency direction, checked against the graph the judge actually collects.
 *
 * `STRUCTURE.md` declares these rules in prose and `norm-packs/repository-engineering-v0` now asserts
 * them, so this guard exists for one reason the norm pack cannot cover: it fails inside the test
 * suite rather than only in the CI step that runs the judge. A layering regression should not have to
 * wait for a separate command to be noticed.
 *
 * It reads the same manifest the judge reads, so the graph under test is the graph under judgement —
 * not a second traversal that could drift from it.
 */

const MANIFEST_PATH = resolve(".normproof/evidence-manifest.json");

async function collectedModuleGraph(): Promise<ReturnType<typeof parseModuleGraph>> {
  const manifest = parseEvidenceManifestText(await readFile(MANIFEST_PATH, "utf8"));
  const collected = await collectEvidence(manifest, resolve(".normproof"));

  const pointer = collected.evidences.source_module_graph;
  expect(pointer, "the manifest must declare a source_module_graph entry").toBeDefined();
  expect(pointer?.error, "the module graph must collect without failure").toBeUndefined();

  const listing = collected.fileSetListings.source_module_graph;
  expect(listing, "the collected graph must carry an edge listing").toBeDefined();
  return parseModuleGraph(listing as string);
}

describe("declared dependency direction", () => {
  it("collects a graph covering the source tree", async () => {
    // A graph that collapsed to nothing would satisfy every forbidden-edge rule below, so the
    // rules are only meaningful once the graph is known to be populated.
    const edges = await collectedModuleGraph();
    const nodes = new Set(edges.flatMap((edge) => [edge.from, edge.to]));

    expect(edges.length).toBeGreaterThan(500);
    expect(nodes.size).toBeGreaterThan(200);
    for (const edge of edges) {
      expect(edge.from, `edge source must be a source module: ${edge.from}`).toMatch(/^src\/.+\.ts$/);
      expect(edge.to, `edge target must be a source module: ${edge.to}`).toMatch(/^src\/.+\.ts$/);
    }
  });

  it("keeps every layer rule STRUCTURE.md declares", async () => {
    const edges = await collectedModuleGraph();
    const forbidden: readonly [string, string, string][] = [
      ["contracts", "src/contracts/", "src/runtime/"],
      ["contracts", "src/contracts/", "src/adapters/"],
      ["core", "src/core/", "src/runtime/"],
      ["core", "src/core/", "src/adapters/"],
      ["engine", "src/engine/", "src/runtime/"],
      ["engine", "src/engine/", "src/adapters/"],
      ["policy", "src/policy/", "src/adapters/"],
      ["runtime", "src/runtime/", "src/adapters/"]
    ];

    for (const [layer, from, to] of forbidden) {
      const violations = edges
        .filter((edge) => edge.from.startsWith(from) && edge.to.startsWith(to))
        .map((edge) => `${edge.from} -> ${edge.to}`);
      expect(violations, `${layer} must not depend on ${to}`).toEqual([]);
    }
  });
});
