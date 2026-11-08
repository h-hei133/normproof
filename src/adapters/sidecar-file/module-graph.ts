import { dirname, join, normalize } from "node:path";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

import { parseModuleSource, requireParsedSource } from "./source-parser.js";
export { SOURCE_BUNDLE, SOURCE_PARSER } from "./source-parser.js";

/** Declared dependencies over captured sources; no ambient compiler or bundler resolution. */
/** Hard ceiling on serialized graph records in one collected graph, so traversal cost stays bounded and declared. */
export const MODULE_GRAPH_MAX_EDGES = 8192;

export type ModuleGraphEdge = {
  /** Workspace-relative path of the importing module. */
  from: string;
  /** Workspace-relative path of the imported module. */
  to: string;
};

/** Every literal dependency in source order, deduplicated. Invalid syntax throws a typed error. */
export function declaredSpecifiers(source: string, path?: string): readonly string[] {
  return requireParsedSource(source, path).specifiers;
}

/**
 * Resolves a relative specifier against the importing module's own path.
 *
 * The repository compiles to ESM and writes `.js` specifiers for `.ts` sources, so the extension is
 * rewritten back. A specifier that is not relative names a package rather than a module in the set,
 * and resolves to null: the graph describes the collected set, not the world outside it.
 */
export function resolveSpecifier(fromModule: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;

  const joined = normalize(join(dirname(fromModule), specifier)).replaceAll("\\", "/");
  if (joined.startsWith("..")) return null;

  if (joined.endsWith(".mjs")) return `${joined.slice(0, -4)}.mts`;
  if (joined.endsWith(".cjs")) return `${joined.slice(0, -4)}.cts`;
  if (joined.endsWith(".js")) return `${joined.slice(0, -3)}.ts`;
  if (joined.endsWith(".ts")) return joined;
  // A specifier that already carries a different extension names that exact file: `.json` with an
  // import attribute, and the asset kinds a bundler resolves the same way. Rewriting it to `.ts`
  // would resolve to a path that is not the file the author wrote, and the miss is recorded as a
  // hole in the graph — which is how a two-line theme import made a sound graph read as broken.
  if (/\.[A-Za-z][\w]*$/.test(joined)) return joined;
  // An extensionless specifier names either the module or its directory index; both are candidates,
  // and the caller keeps whichever exists in the collected set.
  return `${joined}.ts`;
}

/**
 * Candidate policy for the captured source graph. The shared resolver supplies the lexical target;
 * this function is the single owner of "which files may a specifier name". The write gate reuses it
 * with a directory listing in place of the captured module set, so the two consumers cannot drift.
 *
 * Two different questions are kept apart. "May an explicit path fall through to a *different*
 * file?" — no: `./dep.js` must not reach `dep/index.ts` or `dep.js.ts`, and `./dep.ts` must not
 * reach `dep.tsx` or `dep/index.ts`. "May an explicit path name *itself*?" — yes: the resolver
 * rewrites `.js` to `.ts` for the ESM-source convention, so the candidate list has to put the
 * extension the author actually wrote back into the family it came from. Without that, a real
 * `dep.js` in a collected set becomes a hole, and a JavaScript workspace fails its blocking
 * unresolved-specifier obligation while every import in it is correct.
 *
 * Order is fixed and does not depend on set membership: the TypeScript source wins over the
 * sibling a build step would emit, so a checked-in `.ts` next to a generated `.js` resolves to the
 * `.ts`. Extensionless paths keep their full candidate list, which is the behaviour the collector's
 * supported extensions (`[cm]?[jt]s` and `[jt]sx`) require.
 *
 * `.mts`/`.cts` mirror `.mjs`/`.cjs`: each pair maps to itself and to its counterpart, so neither
 * direction of the pair is reachable only by accident of which one the resolver rewrote.
 */
export function candidatePaths(resolved: string, specifier: string): readonly string[] {
  const swap = (from: RegExp, to: string) => resolved.replace(from, to);
  if (specifier.endsWith(".mjs")) return [resolved, swap(/\.mts$/, ".mjs")];
  if (specifier.endsWith(".cjs")) return [resolved, swap(/\.cts$/, ".cjs")];
  if (specifier.endsWith(".mts")) return [resolved, swap(/\.mts$/, ".mjs")];
  if (specifier.endsWith(".cts")) return [resolved, swap(/\.cts$/, ".cjs")];
  if (specifier.endsWith(".js")) {
    return [resolved, swap(/\.ts$/, ".tsx"), swap(/\.ts$/, ".js")];
  }
  // `.jsx` mirrors `.js`: a TSX project writes `./view.jsx` for `view.tsx`, and a plain JSX project
  // means the `.jsx` it wrote. The resolver does not rewrite it, so the family is built here, with
  // the TypeScript source first for the same reason `.ts` precedes `.js`.
  if (specifier.endsWith(".jsx")) {
    return [swap(/\.jsx$/, ".tsx"), resolved];
  }
  if (/\.[A-Za-z][\w]*$/.test(specifier)) return [resolved];

  const stem = resolved.endsWith(".ts") ? resolved.slice(0, -3) : resolved;
  return [resolved, `${stem}.tsx`, `${stem}.js`, `${stem}.jsx`,
    `${stem}/index.ts`, `${stem}/index.tsx`, `${stem}/index.js`, `${stem}/index.jsx`];
}

/**
 * Specifier targets that are real files but not source modules: `.json` with an import attribute,
 * and the asset kinds a bundler resolves the same way. The collected set holds source modules only,
 * so membership can never answer for these — and recording them as holes made a sound graph read as
 * broken. A `.js` or extensionless specifier is a source module and still has to be in the set.
 */
const NON_SOURCE_SPECIFIER_EXTENSIONS: readonly string[] = [
  ".json", ".css", ".scss", ".sass", ".less", ".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp",
  ".html", ".htm", ".txt", ".md", ".yaml", ".yml", ".wasm", ".node", ".graphql", ".glsl"
];

export type UnresolvedSpecifier = {
  from: string;
  specifier: string;
};

export function isAliasSpecifier(specifier: string): boolean {
  return (
    specifier.startsWith("@/") ||
    specifier.startsWith("~/") ||
    specifier.startsWith("#") ||
    specifier.startsWith("@app/") ||
    specifier.startsWith("@src/")
  );
}

/**
 * Builds the edge list for a set of modules and records unresolvable specifiers.
 *
 * `sources` maps workspace-relative module paths to their text. Only edges whose target is also in
 * the set become edges — an import of an external package is not a node.
 *
 * Specifiers that cannot be resolved to a module in the set (path aliases, computed imports,
 * unknown or shadowed runtime requires, missing relative targets, or escaping paths) are recorded
 * as `unresolved` so obligations can assert over graph completeness. A direct `createRequire` chain
 * proven by the source parser contributes its literal specifier to the same captured-set resolver;
 * it never loads the target or grants authority outside this graph. Literal dynamic imports use the
 * same candidate policy as other literal specifiers. A relative specifier naming a non-source asset
 * (`.json`, `.css`, `.svg`, …) is neither an edge nor a hole: it resolves to a file outside this
 * graph's claimed scope, so recording it would assert that a sound workspace has a broken graph.
 */
export function buildModuleGraph(
  sources: ReadonlyMap<string, string>
): { edges: ModuleGraphEdge[]; unresolved: UnresolvedSpecifier[] } | { failure: string } {
  const modules = new Set(sources.keys());
  const edges: ModuleGraphEdge[] = [];
  const unresolved: UnresolvedSpecifier[] = [];
  let records = 0;

  const appendUnresolved = (from: string, specifier: string): boolean => {
    if (records >= MODULE_GRAPH_MAX_EDGES) return false;
    unresolved.push({ from, specifier });
    records += 1;
    return true;
  };

  for (const [from, text] of [...sources].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
    if (NON_SOURCE_SPECIFIER_EXTENSIONS.some(extension => from.endsWith(extension))) continue;
    const parsed = parseModuleSource(text, from);
    if (parsed.status !== "parsed") return { failure: parsed.failure };
    for (const specifier of parsed.unresolved) {
      if (!appendUnresolved(from, specifier)) {
        return {
          failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
        };
      }
    }
    for (const specifier of parsed.specifiers) {
      if (isAliasSpecifier(specifier)) {
        if (!appendUnresolved(from, specifier)) {
          return {
            failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
          };
        }
        continue;
      }
      if (specifier.startsWith(".")) {
        // A non-source asset is not a node in this graph, and it is not a hole either: the author
        // wrote a path that exists, and the collected set never claimed to hold it. Requiring
        // membership here is what turned two theme JSON imports into a blocking verdict failure.
        if (NON_SOURCE_SPECIFIER_EXTENSIONS.some((extension) => specifier.endsWith(extension))) continue;

        const resolved = resolveSpecifier(from, specifier);
        if (resolved === null) {
          if (!appendUnresolved(from, specifier)) {
            return {
              failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
            };
          }
          continue;
        }

        const candidates = candidatePaths(resolved, specifier);
        const target = candidates.find(candidate => modules.has(candidate)) ?? null;
        if (target === null) {
          if (!appendUnresolved(from, specifier)) {
            return {
              failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
            };
          }
          continue;
        }

        if (records >= MODULE_GRAPH_MAX_EDGES) {
          return {
            failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} serialized-record ceiling; collection is incomplete`
          };
        }
        edges.push({ from, to: target });
        records += 1;
      }
    }
  }

  edges.sort(
    (left, right) =>
      compareUnicodeCodeUnits(left.from, right.from) || compareUnicodeCodeUnits(left.to, right.to)
  );
  unresolved.sort(
    (left, right) =>
      compareUnicodeCodeUnits(left.from, right.from)
      || compareUnicodeCodeUnits(left.specifier, right.specifier)
  );
  return { edges, unresolved };
}

/** The edge list as collected content: one `from -> to` or `unresolved: from -> specifier` per line. */
export function formatModuleGraph(
  edges: readonly ModuleGraphEdge[],
  unresolved: readonly UnresolvedSpecifier[] = []
): string {
  const lines: string[] = [];
  for (const edge of edges) {
    lines.push(`${edge.from} -> ${edge.to}`);
  }
  for (const item of unresolved) {
    lines.push(`unresolved: ${item.from} -> ${item.specifier}`);
  }
  lines.sort(compareUnicodeCodeUnits);
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}

/** Parses collected content back into edges. The inverse of `formatModuleGraph`. */
export function parseModuleGraph(content: string): ModuleGraphEdge[] {
  const edges: ModuleGraphEdge[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("unresolved: ")) continue;
    const separator = trimmed.indexOf(" -> ");
    if (separator < 0) continue;
    edges.push({ from: trimmed.slice(0, separator), to: trimmed.slice(separator + 4) });
  }
  return edges;
}

export function parseUnresolvedSpecifiers(content: string): UnresolvedSpecifier[] {
  const unresolved: UnresolvedSpecifier[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("unresolved: ")) continue;
    const payload = trimmed.slice("unresolved: ".length);
    const separator = payload.indexOf(" -> ");
    if (separator < 0) continue;
    unresolved.push({ from: payload.slice(0, separator), specifier: payload.slice(separator + 4) });
  }
  return unresolved;
}

/** Unique declared function-like names, excluding anonymous callbacks and constructors. */
export function declaredFunctionNames(source: string, path?: string): readonly string[] {
  return requireParsedSource(source, path).functions;
}

/** Failed parsing never produces a partial function inventory. */
export function buildModuleFunctions(
  sources: ReadonlyMap<string, string>
): { modules: ReadonlyMap<string, readonly string[]> } | { failure: string } {
  const modules = new Map<string, readonly string[]>();
  for (const [module, source] of [...sources].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
    const parsed = parseModuleSource(source, module);
    if (parsed.status !== "parsed") return { failure: parsed.failure };
    modules.set(module, parsed.functions);
  }
  return { modules };
}

/** The function listing as collected content: one `module -> name` line, canonical order throughout. */
export function formatModuleFunctions(modules: ReadonlyMap<string, readonly string[]>): string {
  const lines: string[] = [];
  for (const [module, names] of [...modules].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
    for (const name of names) lines.push(`${module} -> ${name}`);
  }
  return lines.join("\n");
}
