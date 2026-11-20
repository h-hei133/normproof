import type { ModuleDependencyKind } from "./module-graph.js";

export type SymbolKind = ModuleDependencyKind | "both";

export type ExportedSymbol = { name: string; kind: SymbolKind };

/** A null name is a reference to the module namespace. */
export type SymbolReference = { specifier: string; name: string | null; kind: ModuleDependencyKind };

export type SymbolReexport =
  | { specifier: string; form: "named"; name: string; exported: string; kind: ModuleDependencyKind }
  | { specifier: string; form: "namespace"; exported: string; kind: ModuleDependencyKind }
  | { specifier: string; form: "star"; kind: ModuleDependencyKind };

export type SymbolGap = {
  kind: "dynamic-import" | "runtime-require" | "import-equals" | "local-export" |
    "commonjs-export" | "ambient-module" | "unsupported-name";
  specifier?: string;
  name?: string;
};

export type ModuleSymbols = {
  exports: readonly ExportedSymbol[];
  imports: readonly SymbolReference[];
  reexports: readonly SymbolReexport[];
  gaps: readonly SymbolGap[];
};
