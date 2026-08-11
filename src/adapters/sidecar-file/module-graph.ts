import { dirname, join, normalize } from "node:path";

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

/** Every module specifier a source statically declares, in source order and de-duplicated. */
export function declaredSpecifiers(source: string): readonly string[] {
  const { masked, literals } = maskSource(source);
  const found = new Set<string>();
  // A fresh matcher per call: a module-level regex with /g carries lastIndex between calls.
  const matcher = new RegExp(STATIC_SPECIFIER.source, STATIC_SPECIFIER.flags);
  let match: RegExpExecArray | null;

  while ((match = matcher.exec(masked)) !== null) {
    // Whichever alternative matched, its group is the opening quote. Its offset is the key the mask
    // recorded the string contents under — the masked text itself holds no contents to read.
    const indices = match.indices;
    const quoteAt = indices?.[1]?.[0] ?? indices?.[2]?.[0];
    if (quoteAt === undefined) continue;
    const specifier = literals.get(quoteAt);
    if (specifier !== undefined && specifier.length > 0) found.add(specifier);
  }
  return [...found];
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
  // An extensionless specifier names either the module or its directory index; both are candidates,
  // and the caller keeps whichever exists in the collected set.
  return `${joined}.ts`;
}

/**
 * Builds the edge list for a set of modules.
 *
 * `sources` maps workspace-relative module paths to their text. Only edges whose target is also in
 * the set become edges — an import of an external package, or of a file the pattern did not match,
 * is not a node.
 *
 * Exceeding the edge ceiling is returned as a failure rather than a truncated graph. A truncated
 * graph is the dangerous outcome: it reads as a clean architecture to any obligation that counts
 * forbidden edges.
 */
export function buildModuleGraph(
  sources: ReadonlyMap<string, string>
): { edges: ModuleGraphEdge[] } | { failure: string } {
  const modules = new Set(sources.keys());
  const edges: ModuleGraphEdge[] = [];

  for (const [from, text] of sources) {
    for (const specifier of declaredSpecifiers(text)) {
      const resolved = resolveSpecifier(from, specifier);
      if (resolved === null) continue;

      // An extensionless specifier may name a directory index instead of a sibling module.
      const target = modules.has(resolved)
        ? resolved
        : modules.has(resolved.replace(/\.ts$/, "/index.ts"))
          ? resolved.replace(/\.ts$/, "/index.ts")
          : null;
      if (target === null || target === from) continue;

      if (edges.length >= MODULE_GRAPH_MAX_EDGES) {
        return {
          failure: `oversized: module graph exceeds the ${MODULE_GRAPH_MAX_EDGES} edge ceiling; narrow the pattern`
        };
      }
      edges.push({ from, to: target });
    }
  }

  edges.sort((left, right) => left.from.localeCompare(right.from) || left.to.localeCompare(right.to));
  return { edges };
}

/** The edge list as collected content: one `from -> to` per line, sorted, newline-terminated. */
export function formatModuleGraph(edges: readonly ModuleGraphEdge[]): string {
  return edges.length === 0 ? "" : `${edges.map((edge) => `${edge.from} -> ${edge.to}`).join("\n")}\n`;
}

/** Parses collected content back into edges. The inverse of `formatModuleGraph`. */
export function parseModuleGraph(content: string): ModuleGraphEdge[] {
  const edges: ModuleGraphEdge[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const separator = trimmed.indexOf(" -> ");
    if (separator < 0) continue;
    edges.push({ from: trimmed.slice(0, separator), to: trimmed.slice(separator + 4) });
  }
  return edges;
}
