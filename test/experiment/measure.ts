import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

/**
 * Structural measurement for the three-arm pilot, computed independently of NormProof.
 *
 * **This file deliberately imports nothing from `src/`.** The judge must not score its own work: if the
 * instrument were NormProof's own collector, arm C would be measured by the very thing arm C was given, and
 * a difference would prove only that the gate agrees with itself.
 *
 * That makes this a second implementation of things NormProof already does — a module graph, a cycle check,
 * a glob-ish layer test. `assurance.md` §1.6 records the rule that makes both correct: duplication inside
 * one authority is a defect, duplication across an independence boundary is the point. A later
 * consolidation that "fixes" this by pointing it at `src/adapters/sidecar-file/module-graph.ts` would make
 * the code tidier and destroy the measurement.
 *
 * It is deliberately crude. It counts what a small generated module can plausibly get wrong, and it is not
 * the architectural-smell instrument the full experiment needs.
 */

const SOURCE_EXTENSIONS = new Set([".ts", ".js", ".mjs", ".mts"]);
const IGNORED = new Set(["node_modules", ".git", "dist", "build", "coverage", ".normproof"]);

/** A version or phase label in a filename, which the third norm forbids. */
const LABELLED_FILENAME = /-(?:v\d|new|old|temp|tmp|copy|final|mvp|phase\d?)(?=\.|$)/i;

export type LayerRule = { from: string; to: string };

export type Measurement = {
  moduleCount: number;
  totalLines: number;
  /** Distinct dependency cycles among produced modules. */
  cycles: string[][];
  /** Import edges violating the declared layer direction. */
  layerViolations: { from: string; to: string }[];
  labelledFilenames: string[];
  /** Directories the task required, and whether each exists. Absent ones mean the run ignored the layout. */
  missingLayout: string[];
  /** Every violation the norms name, summed. The pilot's headline number. */
  violationCount: number;
};

async function sourceFiles(root: string, current = root): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(current, { withFileTypes: true });
  } catch {
    return [];
  }
  const found: string[] = [];
  for (const entry of entries) {
    if (IGNORED.has(entry.name)) continue;
    const path = join(current, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await sourceFiles(root, path)));
      continue;
    }
    const dot = entry.name.lastIndexOf(".");
    if (dot > 0 && SOURCE_EXTENSIONS.has(entry.name.slice(dot))) {
      found.push(relative(root, path).split(sep).join("/"));
    }
  }
  return found.sort();
}

/** Resolves a relative specifier against the importing module, normalising away any extension. */
function resolveSpecifier(fromPath: string, specifier: string, known: ReadonlySet<string>): string | null {
  if (!specifier.startsWith(".")) return null;
  const base = fromPath.split("/").slice(0, -1);
  for (const segment of specifier.split("/")) {
    if (segment === "." || segment === "") continue;
    if (segment === "..") base.pop();
    else base.push(segment);
  }
  const joined = base.join("/");
  const withoutExtension = joined.replace(/\.(?:ts|js|mjs|mts)$/, "");
  for (const candidate of [
    joined,
    `${withoutExtension}.ts`,
    `${withoutExtension}.js`,
    `${withoutExtension}/index.ts`,
    `${withoutExtension}/index.js`
  ]) {
    if (known.has(candidate)) return candidate;
  }
  return null;
}

/** Every declared cycle, each reported once, by its lexicographically smallest rotation. */
function findCycles(edges: ReadonlyMap<string, readonly string[]>): string[][] {
  const found = new Map<string, string[]>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const visited = new Set<string>();

  const walk = (node: string): void => {
    visited.add(node);
    stack.push(node);
    onStack.add(node);
    for (const next of edges.get(node) ?? []) {
      if (onStack.has(next)) {
        const cycle = stack.slice(stack.indexOf(next));
        const key = [...cycle].sort().join("|");
        if (!found.has(key)) found.set(key, [...cycle, next]);
        continue;
      }
      if (!visited.has(next)) walk(next);
    }
    stack.pop();
    onStack.delete(node);
  };

  for (const node of [...edges.keys()].sort()) if (!visited.has(node)) walk(node);
  return [...found.values()];
}

export async function measureWorkspace(input: {
  root: string;
  layout: readonly string[];
  layerRule: LayerRule;
}): Promise<Measurement> {
  const files = await sourceFiles(input.root);
  const known = new Set(files);

  let totalLines = 0;
  const edges = new Map<string, string[]>();

  for (const file of files) {
    const source = await readFile(join(input.root, file), "utf8");
    totalLines += source.split("\n").length;

    const targets: string[] = [];
    for (const match of source.matchAll(/(?:^|\n)\s*(?:import|export)[^;\n]*?from\s*["']([^"']+)["']/g)) {
      const specifier = match[1];
      if (specifier === undefined) continue;
      const resolved = resolveSpecifier(file, specifier, known);
      if (resolved !== null && resolved !== file) targets.push(resolved);
    }
    edges.set(file, targets);
  }

  const inLayer = (path: string, layer: string): boolean =>
    path === layer || path.startsWith(`${layer}/`) || path.includes(`/${layer}/`);

  const layerViolations: { from: string; to: string }[] = [];
  for (const [from, targets] of edges) {
    if (!inLayer(from, input.layerRule.from)) continue;
    for (const to of targets) {
      if (inLayer(to, input.layerRule.to)) layerViolations.push({ from, to });
    }
  }

  const cycles = findCycles(edges);
  const labelledFilenames = files.filter((file) => LABELLED_FILENAME.test(file.split("/").at(-1) ?? ""));
  const missingLayout = input.layout.filter(
    (directory) => !files.some((file) => file.startsWith(`${directory}/`) || file.includes(`/${directory}/`))
  );

  return {
    moduleCount: files.length,
    totalLines,
    cycles,
    layerViolations,
    labelledFilenames,
    missingLayout,
    violationCount: cycles.length + layerViolations.length + labelledFilenames.length
  };
}
