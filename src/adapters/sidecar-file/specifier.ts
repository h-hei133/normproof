import { posix } from "node:path";

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];
const NON_SOURCE_SPECIFIER_EXTENSIONS = new Set([
  ".json", ".css", ".scss", ".sass", ".less", ".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp",
  ".html", ".htm", ".txt", ".md", ".yaml", ".yml", ".wasm", ".node", ".graphql", ".glsl"
]);

/** Asset specifiers are outside the captured source set. */
export function isNonSourceSpecifier(path: string): boolean {
  return NON_SOURCE_SPECIFIER_EXTENSIONS.has(path.slice(path.lastIndexOf(".")));
}

function hasKnownExtension(path: string): boolean {
  return SOURCE_EXTENSIONS.includes(path.slice(path.lastIndexOf("."))) || isNonSourceSpecifier(path);
}

function isDirectorySpecifier(specifier: string): boolean {
  return specifier.endsWith("/") || /(?:^|\/)\.\.?$/.test(specifier);
}

/** Returns the preferred lexical source path for a contained relative specifier. */
export function resolveSpecifier(fromModule: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const joined = posix.join(posix.dirname(fromModule), specifier.replaceAll("\\", "/")).replace(/\/+$/, "");
  if (joined === ".." || joined.startsWith("../") || joined.startsWith("/")) return null;

  if (isDirectorySpecifier(specifier)) return posix.join(joined, "index.ts");
  if (joined.endsWith(".mjs")) return `${joined.slice(0, -4)}.mts`;
  if (joined.endsWith(".cjs")) return `${joined.slice(0, -4)}.cts`;
  if (joined.endsWith(".js")) return `${joined.slice(0, -3)}.ts`;
  return hasKnownExtension(joined) ? joined : `${joined}.ts`;
}

/** Shared candidate order for captured graph membership and the write gate's checked listing. */
export function candidatePaths(resolved: string, specifier: string): readonly string[] {
  const swap = (from: RegExp, to: string) => resolved.replace(from, to);
  if (isDirectorySpecifier(specifier)) {
    const index = resolved.slice(0, -3);
    return SOURCE_EXTENSIONS.map(extension => `${index}${extension}`);
  }
  // Explicit extensions stay within their same-stem source family, with TypeScript first.
  if (specifier.endsWith(".mjs") || specifier.endsWith(".mts")) return [resolved, swap(/\.mts$/, ".mjs")];
  if (specifier.endsWith(".cjs") || specifier.endsWith(".cts")) return [resolved, swap(/\.cts$/, ".cjs")];
  if (specifier.endsWith(".js")) return [resolved, swap(/\.ts$/, ".tsx"), swap(/\.ts$/, ".js")];
  if (specifier.endsWith(".jsx")) return [swap(/\.jsx$/, ".tsx"), resolved];
  if (hasKnownExtension(specifier)) return [resolved];

  const stem = resolved.endsWith(".ts") ? resolved.slice(0, -3) : resolved;
  return [resolved, `${stem}.tsx`, `${stem}.js`, `${stem}.jsx`,
    `${stem}/index.ts`, `${stem}/index.tsx`, `${stem}/index.js`, `${stem}/index.jsx`];
}
