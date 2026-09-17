import { dirname, join, normalize } from "node:path";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

/**
 * Extracts the module dependency graph declared by a set of TypeScript sources.
 *
 * This reads what a module's import statements *say*, not what a bundler would *resolve*. A path
 * alias, a dynamic import, or a runtime require produces no edge here. That limit is deliberate and
 * is stated on the manifest source kind: a rule over this graph asserts over the direction an author
 * wrote, which is the direction an author can act on.
 *
 * Scanning rather than parsing is the other deliberate limit. A full TypeScript parse would be more
 * faithful and would cost a compiler dependency inside the evidence path, where `AGENTS.md` requires
 * every fact to be attributable and reproducible. What is scanned instead is narrow: static `import`
 * and `export ... from` forms, which are the only forms that can declare a static edge.
 *
 * A module whose imports cannot be scanned is reported as a failure by the caller rather than
 * silently contributing no edges — an unscannable module is not a module with no dependencies.
 */

/** Hard ceiling on edges in one collected graph, so traversal cost stays bounded and declared. */
export const MODULE_GRAPH_MAX_EDGES = 8192;

export type ModuleGraphEdge = {
  /** Workspace-relative path of the importing module. */
  from: string;
  /** Workspace-relative path of the imported module. */
  to: string;
};

export type MaskedSource = {
  /** The source with comment and string contents blanked, same length as the original. */
  masked: string;
  /** String contents, keyed by the offset of their opening quote. */
  literals: Map<number, string>;
};

/**
 * Blanks comment and string contents before specifier scanning, keeping the contents recoverable.
 *
 * Two things must be true at once, which is why this is not a plain blanking pass. A path written
 * inside a comment must not become an edge, and a string containing the text of an import statement
 * must not scan as one — so contents are blanked. But a module specifier *is* a string, so each
 * content is recorded against its opening quote and recovered after the pattern matches.
 *
 * Replacement preserves length, so every offset in the masked text indexes the original.
 */
export function maskSource(source: string): MaskedSource {
  const out = source.split("");
  const literals = new Map<number, string>();
  let index = 0;
  // `state` tracks what the scanner is inside of. Comments are blanked. String *contents* are also
  // blanked — otherwise a string containing the text of an import statement would scan as one — but
  // each content is recorded against its opening quote, because a module specifier is itself a
  // string and must be recoverable. Quote characters are kept so the specifier pattern can anchor.
  let state: "code" | "line-comment" | "block-comment" | "single" | "double" | "template" = "code";
  let literalStart = -1;

  const blank = (position: number): void => {
    if (out[position] !== "\n") out[position] = " ";
  };

  const openLiteral = (quoteIndex: number, next: typeof state): void => {
    state = next;
    literalStart = quoteIndex;
  };

  const closeLiteral = (quoteIndex: number): void => {
    literals.set(literalStart, source.slice(literalStart + 1, quoteIndex));
    state = "code";
    literalStart = -1;
  };

  while (index < source.length) {
    const char = source[index] as string;
    const next = source[index + 1];

    if (state === "code") {
      if (char === "/" && next === "/") { state = "line-comment"; blank(index); blank(index + 1); index += 2; continue; }
      if (char === "/" && next === "*") { state = "block-comment"; blank(index); blank(index + 1); index += 2; continue; }
      if (char === "'") { openLiteral(index, "single"); index += 1; continue; }
      if (char === '"') { openLiteral(index, "double"); index += 1; continue; }
      if (char === "`") { openLiteral(index, "template"); index += 1; continue; }
      index += 1;
      continue;
    }

    if (state === "line-comment") {
      if (char === "\n") { state = "code"; index += 1; continue; }
      blank(index);
      index += 1;
      continue;
    }

    if (state === "block-comment") {
      if (char === "*" && next === "/") { state = "code"; blank(index); blank(index + 1); index += 2; continue; }
      blank(index);
      index += 1;
      continue;
    }

    // Inside a string. An escape consumes the next character so an escaped quote does not end it.
    if (char === "\\") { blank(index); blank(index + 1); index += 2; continue; }
    const closes = (state === "single" && char === "'") || (state === "double" && char === '"') || (state === "template" && char === "`");
    if (closes) { closeLiteral(index); index += 1; continue; }
    blank(index);
    index += 1;
  }

  return { masked: out.join(""), literals };
}

/**
 * Matches the static forms that declare a module edge.
 *
 * Two shapes, deliberately not one permissive pattern: a side-effect import where the specifier
 * follows the keyword directly, and any `import`/`export` whose specifier follows `from`. Requiring
 * `from` for the second shape is what keeps `export const path = "./thing.ts"` from scanning as an
 * edge — a string assigned in an exported constant is data, not a dependency.
 *
 * Covered across line breaks: named, default, namespace, type-only, side-effect, and re-export forms.
 * Deliberately not covered: dynamic `import("x")` and `require("x")`, which are runtime forms rather
 * than declarations, and which the source kind's documentation names as an accepted blind spot.
 *
 * The `d` flag records group offsets, which is how the specifier is recovered from the masked
 * source: the pattern runs over text whose string contents are blank, so the match locates the
 * literal rather than carrying it.
 */
const STATIC_SPECIFIER = /(?:^|[\s;}])(?:import\s*(["'])|(?:import|export)\b[\s\S]{0,512}?\bfrom\s*(["']))/gd;
const DYNAMIC_SPECIFIER = /\bimport\s*\(\s*(["'])/gd;

export function staticSpecifiers(source: string): readonly string[] {
  const { masked, literals } = maskSource(source);
  const found = new Set<string>();
  const staticMatcher = new RegExp(STATIC_SPECIFIER.source, STATIC_SPECIFIER.flags);
  let match: RegExpExecArray | null;
  while ((match = staticMatcher.exec(masked)) !== null) {
    const indices = match.indices;
    const quoteAt = indices?.[1]?.[0] ?? indices?.[2]?.[0];
    if (quoteAt === undefined) continue;
    const specifier = literals.get(quoteAt);
    if (specifier !== undefined && specifier.length > 0) {
      found.add(specifier);
    }
  }
  return [...found];
}

export function dynamicSpecifiers(source: string): readonly string[] {
  const { masked, literals } = maskSource(source);
  const found = new Set<string>();
  const dynamicMatcher = new RegExp(DYNAMIC_SPECIFIER.source, DYNAMIC_SPECIFIER.flags);
  let match: RegExpExecArray | null;
  while ((match = dynamicMatcher.exec(masked)) !== null) {
    const indices = match.indices;
    const quoteAt = indices?.[1]?.[0];
    if (quoteAt === undefined) continue;
    const specifier = literals.get(quoteAt);
    if (specifier !== undefined && specifier.length > 0) {
      found.add(specifier);
    }
  }
  return [...found];
}

/** Every module specifier a source statically or dynamically declares, in source order and de-duplicated. */
export function declaredSpecifiers(source: string): readonly string[] {
  const statics = staticSpecifiers(source);
  const dynamics = dynamicSpecifiers(source);
  return [...new Set([...statics, ...dynamics])];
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
 * Specifiers that cannot be resolved to a module in the set (path aliases, dynamic imports, missing
 * relative targets, or escaping paths) are recorded as `unresolved` so obligations can assert over
 * graph completeness. A relative specifier naming a non-source asset (`.json`, `.css`, `.svg`, …) is
 * neither an edge nor a hole: it resolves to a file outside this graph's claimed scope, so recording
 * it would assert that a sound workspace has a broken graph.
 */
export function buildModuleGraph(
  sources: ReadonlyMap<string, string>
): { edges: ModuleGraphEdge[]; unresolved: UnresolvedSpecifier[] } | { failure: string } {
  const modules = new Set(sources.keys());
  const edges: ModuleGraphEdge[] = [];
  const unresolved: UnresolvedSpecifier[] = [];

  for (const [from, text] of sources) {
    for (const specifier of declaredSpecifiers(text)) {
      if (isAliasSpecifier(specifier)) {
        unresolved.push({ from, specifier });
        continue;
      }
      if (specifier.startsWith(".")) {
        // A non-source asset is not a node in this graph, and it is not a hole either: the author
        // wrote a path that exists, and the collected set never claimed to hold it. Requiring
        // membership here is what turned two theme JSON imports into a blocking verdict failure.
        if (NON_SOURCE_SPECIFIER_EXTENSIONS.some((extension) => specifier.endsWith(extension))) continue;

        const resolved = resolveSpecifier(from, specifier);
        if (resolved === null) {
          unresolved.push({ from, specifier });
          continue;
        }

        const target = modules.has(resolved)
          ? resolved
          : modules.has(resolved.replace(/\.ts$/, "/index.ts"))
            ? resolved.replace(/\.ts$/, "/index.ts")
            : null;
        if (target === null) {
          unresolved.push({ from, specifier });
          continue;
        }
        if (target === from) continue;

        if (edges.length >= MODULE_GRAPH_MAX_EDGES) {
          return {
            failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} edge ceiling; narrow the pattern`
          };
        }
        edges.push({ from, to: target });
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

/** Words that occupy the same syntactic position as a method name and are not one. */
const NOT_A_FUNCTION_NAME = new Set([
  "if", "for", "while", "switch", "catch", "return", "typeof", "new", "function", "constructor",
  "else", "do", "try", "finally", "await", "yield", "import", "export", "class", "interface",
  "type", "enum", "declare", "namespace", "with"
]);

/**
 * Function-like names a module declares, by the three textual forms the calibration instrument
 * recognises (`test/experiment/measure.ts` `declaredFunctionNames`): a `function` declaration, a
 * function or arrow bound to a name, and a name in method position. The two scanners must agree —
 * an obligation over collected functions reads the same facts the experiment counted, so the
 * instrument's numbers stay comparable with a verdict's. A form outside that set is missed, and a
 * miss lowers a count rather than raising one.
 *
 * The source must already be masked (`maskSource`), so comment and string contents cannot
 * impersonate declarations.
 */
export function declaredFunctionNames(maskedSource: string): readonly string[] {
  const names = new Set<string>();

  for (const match of maskedSource.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  for (const match of maskedSource.matchAll(
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\()/g
  )) {
    if (match[1] !== undefined) names.add(match[1]);
  }
  for (const match of maskedSource.matchAll(
    /^[ \t]*(?:(?:public|private|protected|static|readonly|async|get|set)\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{;]+)?\{/gm
  )) {
    const name = match[1];
    if (name !== undefined && !NOT_A_FUNCTION_NAME.has(name)) names.add(name);
  }

  return [...names].sort(compareUnicodeCodeUnits);
}

/** Builds the per-module function-name listing for a set of already-masked sources. */
export function buildModuleFunctions(
  sources: ReadonlyMap<string, string>
): { modules: ReadonlyMap<string, readonly string[]> } {
  const modules = new Map<string, readonly string[]>();
  for (const [module, source] of [...sources].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
    modules.set(module, declaredFunctionNames(source));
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
