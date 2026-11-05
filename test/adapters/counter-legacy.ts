import { compareUnicodeCodeUnits } from "../../src/utils/canonical-json.js";

// Frozen pre-AST instrument; measurement only, never the corpus oracle.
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

/** Words that occupy the same syntactic position as a method name and are not one. */
const NOT_A_FUNCTION_NAME = new Set([
  "if", "for", "while", "switch", "catch", "return", "typeof", "new", "function", "constructor",
  "else", "do", "try", "finally", "await", "yield", "import", "export", "class", "interface",
  "type", "enum", "declare", "namespace", "with"
]);

/** Frozen original regex name counter, retained only to measure instrument disagreement. */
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

