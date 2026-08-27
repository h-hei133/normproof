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
 * It is deliberately crude. Where the scanner misses a declaration form it **understates** a count, which
 * biases every result toward the null. That is the safe direction for a bias to run in an experiment whose
 * question is whether violations occur at all, and it is stated so a zero is read as "not found by this
 * instrument" rather than as "not present".
 */

/**
 * Thresholds for the architectural classes, ported rather than invented.
 *
 * Source: `KarthikShivasankar/python_smells_detector` — the `PyExamine` detector used by Zhu, Tsantalis and
 * Rigby (arXiv:2605.02741) to produce the measurements this experiment is sized against. Values come from
 * its `code_quality_config.yaml` and, where the config declares none, from the detector's own defaults.
 *
 * They are declared here, in one place, and reported next to the counts they produce. A base rate without
 * its threshold is not a measurement, and a threshold chosen after seeing the counts is not one either.
 *
 * One discrepancy in the source is resolved rather than hidden: its config declares
 * `HUB_LIKE_DEPENDENCY_RATIO: 0.3` while its code reads a differently-named key and falls back to `0.5`, so
 * the config value never took effect. `0.5` is used here because it is what the published measurements ran
 * with.
 */
export const SMELL_THRESHOLDS = {
  /** `GOD_OBJECT_FUNCTIONS`: more public functions than this in one module. */
  godModuleFunctions: 20,
  /** `UNSTABLE_DEPENDENCY_THRESHOLD`: out-degree share of total degree above this. */
  unstableInstability: 0.8,
  /** `MIN_DEPENDENCIES`: below this total degree, instability is not reported. */
  unstableMinDependencies: 5,
  /** Effective `HUB_LIKE_DEPENDENCY_THRESHOLD`: connection share of all modules above this. */
  hubConnectionShare: 0.5,
  /** `MIN_HUB_CONNECTIONS`: below this many connections, hub-likeness is not reported. */
  hubMinConnections: 5,
  /** Fan-in to fan-out ratio inside this band counts as balanced, and a balanced hub is not reported. */
  hubBalancedRatio: { low: 0.2, high: 5 },
  /** `MIN_SCATTERED_OCCURRENCES`: one function name declared in at least this many modules. */
  scatteredMinModules: 3,
  /** Names shorter than this are ignored, as the detector ignores them. */
  scatteredMinNameLength: 3
} as const;

/** Names the detector excludes from cohesion counting, because every module legitimately declares them. */
const UBIQUITOUS_NAMES = new Set(["main", "init", "setup", "test"]);

/** Module-name fragments the detector excludes from hub detection: infrastructure is meant to be central. */
const INFRASTRUCTURE_NAMES = ["util", "common", "base", "core"];

/** Words that occupy the same syntactic position as a method name and are not one. */
const NOT_A_FUNCTION_NAME = new Set([
  "if", "for", "while", "switch", "catch", "return", "typeof", "new", "function", "constructor",
  "else", "do", "try", "finally", "await", "yield", "import", "export", "class", "interface",
  "type", "enum", "declare", "namespace", "with"
]);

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
  /**
   * Every violation the three pre-registered norms name, summed.
   *
   * Deliberately **not** widened to include the architectural classes below. Two experiments reported this
   * number, and folding new classes into it would retroactively change what those reports meant.
   */
  violationCount: number;

  /** Modules whose outgoing share of their own dependencies exceeds the declared instability. */
  unstableDependencies: { module: string; instability: number; fanIn: number; fanOut: number }[];
  /** Modules connected to more than the declared share of all modules, with imbalanced fan-in to fan-out. */
  hubLikeDependencies: { module: string; connections: number; fanIn: number; fanOut: number }[];
  /** One function name declared in at least the declared number of modules — the modular mirage's half. */
  scatteredFunctionality: { name: string; modules: string[] }[];
  /** Modules declaring more public functions than the declared ceiling. */
  godModules: { module: string; functions: number }[];
  /**
   * The architectural classes, summed, and reported separately from `violationCount`.
   *
   * These are the classes the external audit found dominate at system scale; the three norms above are the
   * ones this project had already built. Keeping the two totals apart is what lets a run say which kind of
   * defect it exhibits.
   */
  smellCount: number;
};

/**
 * Function-like names a module declares, by the forms this scanner recognises.
 *
 * The detector being ported walks a Python syntax tree and collects every `FunctionDef`, methods included.
 * There is no syntax tree here, so three declaration forms are matched textually: a `function` declaration,
 * a function or arrow bound to a name, and a name in method position. A form outside that set is missed, and
 * a miss lowers a count rather than raising one.
 */
/**
 * Blanks comment and string contents, preserving length and line structure.
 *
 * Without this the scanner below counts a name written in a comment or inside a string literal as a
 * declaration. That is not hypothetical: on this repository's own source it read
 * `contracts/artifacts/context-bundle-contracts.ts` as declaring **23** function-like names where it
 * declares **3**, which pushed the count of modules over the ceiling from 13 to 14 — a false positive in
 * the instrument, in the direction that matters, since an over-count invents a violation rather than
 * missing one.
 *
 * The product masks before its own scan (`maskSource` in `src/adapters/sidecar-file/module-graph.ts`), and
 * the two must agree or a gated arm would be judged against facts the gate never saw. This is a second
 * implementation of that masking on purpose: `assurance.md` §1.6 records that duplication across an
 * independence boundary is the point, and importing the product's masker here would make the instrument
 * score its own subject.
 *
 * A character scan rather than a regular expression, because an escaped quote and a `*\/` inside a string
 * both defeat the obvious pattern, and each would leave residue that raises a count.
 */
function maskCommentsAndStrings(source: string): string {
  const out = source.split("");
  let state: "code" | "line" | "block" | "single" | "double" | "template" = "code";
  let index = 0;

  const blank = (position: number): void => {
    if (out[position] !== "\n") out[position] = " ";
  };

  while (index < source.length) {
    const char = source[index] as string;
    const next = source[index + 1];

    if (state === "code") {
      if (char === "/" && next === "/") { state = "line"; blank(index); blank(index + 1); index += 2; continue; }
      if (char === "/" && next === "*") { state = "block"; blank(index); blank(index + 1); index += 2; continue; }
      if (char === "'") { state = "single"; index += 1; continue; }
      if (char === "\"") { state = "double"; index += 1; continue; }
      if (char === "`") { state = "template"; index += 1; continue; }
      index += 1;
      continue;
    }
    if (state === "line") {
      if (char === "\n") { state = "code"; index += 1; continue; }
      blank(index);
      index += 1;
      continue;
    }
    if (state === "block") {
      if (char === "*" && next === "/") { state = "code"; blank(index); blank(index + 1); index += 2; continue; }
      blank(index);
      index += 1;
      continue;
    }
    // Inside a string. An escape consumes the next character so an escaped quote cannot end it.
    if (char === "\\") { blank(index); blank(index + 1); index += 2; continue; }
    const closes =
      (state === "single" && char === "'")
      || (state === "double" && char === "\"")
      || (state === "template" && char === "`");
    if (closes) { state = "code"; index += 1; continue; }
    blank(index);
    index += 1;
  }

  return out.join("");
}

function declaredFunctionNames(source: string): string[] {
  const names = new Set<string>();

  for (const match of source.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  for (const match of source.matchAll(
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\()/g
  )) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  for (const match of source.matchAll(
    /^[ \t]*(?:(?:public|private|protected|static|readonly|async|get|set)\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{;]+)?\{/gm
  )) {
    const name = match[1];
    if (name !== undefined && !NOT_A_FUNCTION_NAME.has(name)) names.add(name);
  }

  return [...names];
}

/** The names cohesion counting considers: public, long enough, and not one every module declares. */
function countableNames(names: readonly string[]): string[] {
  return names.filter(
    (name) =>
      !name.startsWith("_")
      && name.length >= SMELL_THRESHOLDS.scatteredMinNameLength
      && !UBIQUITOUS_NAMES.has(name.toLowerCase())
  );
}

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
  /**
   * The layer direction to check, or `null` when the task declared none.
   *
   * A task that does not dictate a layout has no layer to violate, and reporting zero violations of an
   * undeclared rule would read as compliance with something that was never asked for. `null` makes the
   * distinction explicit so the reporter can print it as inapplicable rather than as clean.
   */
  layerRule: LayerRule | null;
}): Promise<Measurement> {
  const files = await sourceFiles(input.root);
  const known = new Set(files);

  let totalLines = 0;
  const edges = new Map<string, string[]>();
  const declaredNames = new Map<string, string[]>();

  for (const file of files) {
    const source = await readFile(join(input.root, file), "utf8");
    totalLines += source.split("\n").length;
    declaredNames.set(file, declaredFunctionNames(maskCommentsAndStrings(source)));

    const targets: string[] = [];
    /**
     * The edge scan must cross newlines, and it did not.
     *
     * `[^;\n]*?` cannot pass a line break, so every multi-line `import type {\n ... \n} from "..."` was
     * invisible — **20% of this repository's own from-clauses**, and the cause of a measured miss: on
     * `zustand-lab/b-react-bridge` the product's collector reported the cycle
     * `react.ts -> vanilla.ts -> vanilla/changeBridge.ts -> react.ts` and this instrument reported none,
     * because two of those three edges are multi-line imports.
     *
     * Every edge-derived class — cycles, instability, hub-likeness — was therefore computed over a graph
     * missing a fifth of its edges. The direction was the safe one this module documents: a missed edge
     * understates, so nothing was invented, but a zero meant less than it read. `[^;]` allows the newline
     * and still stops at a statement end; over-matching inside one file cannot invent a target, because a
     * `from` clause found there belongs to that file either way.
     */
    for (const match of source.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;]{0,600}?\bfrom\s*["']([^"']+)["']/g)) {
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
  const layerRule = input.layerRule;
  if (layerRule !== null) {
    for (const [from, targets] of edges) {
      if (!inLayer(from, layerRule.from)) continue;
      for (const to of targets) {
        if (inLayer(to, layerRule.to)) layerViolations.push({ from, to });
      }
    }
  }

  const cycles = findCycles(edges);
  const labelledFilenames = files.filter((file) => LABELLED_FILENAME.test(file.split("/").at(-1) ?? ""));
  const missingLayout = input.layout.filter(
    (directory) => !files.some((file) => file.startsWith(`${directory}/`) || file.includes(`/${directory}/`))
  );

  // Degrees count distinct edges, matching the directed graph the ported detector builds. `layerViolations`
  // above deliberately keeps duplicates, because each violating import is its own violation.
  const fanOut = new Map<string, number>();
  const fanIn = new Map<string, number>();
  for (const file of files) {
    fanOut.set(file, 0);
    fanIn.set(file, 0);
  }
  for (const [from, targets] of edges) {
    for (const to of new Set(targets)) {
      fanOut.set(from, (fanOut.get(from) ?? 0) + 1);
      fanIn.set(to, (fanIn.get(to) ?? 0) + 1);
    }
  }

  const unstableDependencies: Measurement["unstableDependencies"] = [];
  const hubLikeDependencies: Measurement["hubLikeDependencies"] = [];
  for (const module of files) {
    const out = fanOut.get(module) ?? 0;
    const incoming = fanIn.get(module) ?? 0;
    const connections = out + incoming;

    if (connections >= SMELL_THRESHOLDS.unstableMinDependencies) {
      const instability = out / connections;
      if (instability > SMELL_THRESHOLDS.unstableInstability) {
        unstableDependencies.push({ module, instability, fanIn: incoming, fanOut: out });
      }
    }

    // Infrastructure is meant to be depended on, so the detector exempts it by name rather than by degree.
    const lower = module.toLowerCase();
    if (INFRASTRUCTURE_NAMES.some((fragment) => lower.includes(fragment))) continue;
    if (connections < SMELL_THRESHOLDS.hubMinConnections) continue;
    if (files.length === 0 || connections / files.length <= SMELL_THRESHOLDS.hubConnectionShare) continue;

    // A module with many connections in both directions is a hub by degree and balanced by shape; only the
    // lopsided ones are reported. The ratio is guarded so a zero fan-out cannot divide.
    const inShare = incoming / files.length;
    const outShare = out / files.length;
    const ratio = inShare / (outShare + 0.0001);
    if (ratio >= SMELL_THRESHOLDS.hubBalancedRatio.low && ratio <= SMELL_THRESHOLDS.hubBalancedRatio.high) {
      continue;
    }
    hubLikeDependencies.push({ module, connections, fanIn: incoming, fanOut: out });
  }

  const modulesByName = new Map<string, string[]>();
  for (const [module, names] of declaredNames) {
    for (const name of countableNames(names)) {
      modulesByName.set(name, [...(modulesByName.get(name) ?? []), module]);
    }
  }
  const scatteredFunctionality = [...modulesByName]
    .filter(([, modules]) => modules.length >= SMELL_THRESHOLDS.scatteredMinModules)
    .map(([name, modules]) => ({ name, modules: [...modules].sort() }))
    .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

  const godModules = files
    .map((module) => ({ module, functions: countableNames(declaredNames.get(module) ?? []).length }))
    .filter((entry) => entry.functions > SMELL_THRESHOLDS.godModuleFunctions);

  return {
    moduleCount: files.length,
    totalLines,
    cycles,
    layerViolations,
    labelledFilenames,
    missingLayout,
    violationCount: cycles.length + layerViolations.length + labelledFilenames.length,
    unstableDependencies,
    hubLikeDependencies,
    scatteredFunctionality,
    godModules,
    smellCount:
      unstableDependencies.length
      + hubLikeDependencies.length
      + scatteredFunctionality.length
      + godModules.length
  };
}
