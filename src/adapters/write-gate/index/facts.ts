import type { ModuleSymbols } from "../../../contracts/sidecar/module-symbols.js";
import { parseModuleSource, SOURCE_BUNDLE, SOURCE_PARSER, type DeclaredDependency } from "../../sidecar-file/source-parser.js";

export type ModuleFacts = {
  dependencies: readonly DeclaredDependency[];
  functions: readonly string[];
  unresolved: readonly string[];
  symbols: ModuleSymbols;
};

export const sourceIdentity = { parser: SOURCE_PARSER, collector: SOURCE_BUNDLE } as const;

export function moduleFactsFromSource(source: string, path: string): ModuleFacts | { failure: string } {
  const parsed = parseModuleSource(source, path, { symbols: true });
  if (parsed.status !== "parsed") return { failure: parsed.failure };
  const { dependencies, functions, unresolved, symbols } = parsed;
  return { dependencies, functions, unresolved, symbols };
}
