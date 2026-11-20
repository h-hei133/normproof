import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { GRAPH_SAFETY } from "../../../src/contracts/sidecar/graph-budget.js";

const cli = resolve("dist/adapters/cli/normproof.js");
const profile = await readFile("test/fixtures/module-extraction/profile.json");
const paths = 3_500;

async function writeJson(root: string, path: string, value: unknown): Promise<void> {
  await writeFile(join(root, path), `${JSON.stringify(value)}\n`);
}

function run(root: string, args: string[], input?: string) {
  const start = performance.now();
  const child = spawnSync("/usr/bin/time", ["-f", "peakRSSKiB=%M", process.execPath, "--max-old-space-size=256", cli, ...args], {
    cwd: root, input, encoding: "utf8", timeout: 30_000
  });
  assert.equal(child.error, undefined);
  const peakRSSKiB = Number(/peakRSSKiB=(\d+)/.exec(child.stderr)?.[1]);
  assert(Number.isFinite(peakRSSKiB));
  return { status: child.status, elapsedMs: Math.round(performance.now() - start), peakRSSKiB, stdout: child.stdout };
}

async function fixture(root: string, edgeCount: number) {
  await mkdir(join(root, "src"));
  await mkdir(join(root, ".normproof/norm-packs/module-extraction"), { recursive: true });
  await writeFile(join(root, ".normproof/norm-packs/module-extraction/profile.json"), profile);
  const generatedAt = "2026-01-01T00:00:00.000Z";
  await writeJson(root, ".normproof/judge-input.json", {
    runId: "capacity", taskText: "Judge the generated workspace.", taskAllowsMutation: false, evidences: {}, generatedAt,
    taskManifest: { version: "0.5", taskId: "capacity", normProfile: "module-extraction", mode: "read_only",
      goal: "Judge the generated workspace.", workspace: ".", allowsMutation: false, verification: { required: false, commands: [] } }
  });
  let totalSourceBytes = 0;
  let remaining = edgeCount;
  const snapshot = createHash("sha256");
  const importers = paths - 128;
  for (let index = 0; index < paths; index += 1) {
    const count = index < importers ? Math.floor(edgeCount / importers) + Number(index < edgeCount % importers) : 0;
    const source = Array.from({ length: count }, (_, offset) => `import "./m${index + offset + 1}.js";`).join("\n") +
      "\nexport function entry() {}\n";
    const path = `src/m${index}.ts`;
    await writeFile(join(root, path), source);
    totalSourceBytes += Buffer.byteLength(source);
    remaining -= count;
    snapshot.update(path).update("\0").update(source).update("\0");
  }
  assert.equal(remaining, 0);
  const resources = { version: "1", sourceSnapshot: `sha256:${snapshot.digest("hex")}`,
    accepted: { ...GRAPH_SAFETY, paths, resolvedEdges: edgeCount, totalSourceBytes, unresolvedHoles: 0 }, growth: {} };
  const manifest = {
    version: "0.1.0", workspace: "..", entries: [
      { id: "source_module_graph", source: { kind: "module-graph", pattern: "src/**/*.ts", resources } },
      { id: "source_module_functions", source: { kind: "module-functions", pattern: "src/**/*.ts" } }
    ]
  };
  await writeJson(root, ".normproof/evidence-manifest.json", manifest);
  return { manifest, resources };
}

async function measure(root: string, edgeCount: number): Promise<void> {
  const { manifest, resources } = await fixture(root, edgeCount);
  const cold = run(root, ["judge"]);
  assert.equal(cold.status, 0, cold.stdout);
  const verdictPath = join(root, ".normproof/out/verdict.json");
  const ledgerPath = join(root, ".normproof/out/ledger.json");
  const verdict = await readFile(verdictPath, "utf8");
  const ledger = await readFile(ledgerPath, "utf8");
  assert.equal(JSON.parse(verdict).status, "proven");

  await mkdir(join(root, ".normproof/cache"));
  await writeFile(join(root, ".normproof/cache/module-index-corrupt.jsonl"), "corrupt index\n");
  assert.equal(run(root, ["judge"]).status, 0);
  assert.equal(await readFile(verdictPath, "utf8"), verdict);
  assert.equal(await readFile(ledgerPath, "utf8"), ledger);

  resources.accepted.resolvedEdges -= 1;
  await writeJson(root, ".normproof/evidence-manifest.json", manifest);
  assert.equal(run(root, ["judge"]).status, 2);
  assert.equal(JSON.parse(await readFile(verdictPath, "utf8")).status, "not_proven");
  const capture = JSON.parse(await readFile(ledgerPath, "utf8")).evidenceEnvelope.captures.source_module_graph;
  assert.equal(capture.status, "oversized");
  console.log(JSON.stringify({ paths, edges: edgeCount, elapsedMs: cold.elapsedMs, peakRSSKiB: cold.peakRSSKiB,
    replay: "identical", oneOver: "oversized" }));
}

assert.equal(process.platform, "linux");
await mkdir(".normproof/tmp", { recursive: true });
for (const edges of [30_000, 50_000]) {
  const root = await mkdtemp(resolve(".normproof/tmp/capacity-"));
  try { await measure(root, edges); }
  finally { await rm(root, { force: true, recursive: true }); }
}
