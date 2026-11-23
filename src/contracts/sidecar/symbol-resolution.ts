import type { ModuleSymbols, SymbolKind, SymbolReexport, SymbolReference } from "./module-symbols.js";
import type { ModuleDependencyKind } from "./module-graph.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

type Modules = ReadonlyMap<string, ModuleSymbols>;
type Resolver = (source: string, specifier: string, kind?: ModuleDependencyKind) => string | undefined;
type Availability = "absent" | "uncertain" | { kind: SymbolKind; origin: string };
type Limits = {
  maxSteps?: number;
  maxMissing?: number;
  isWorkspaceReference?: (source: string, specifier: string) => boolean;
};

const MAX_LOOKUP_DEPTH = 48;
const MAX_LOOKUP_STEPS = 160_000;
const MAX_MISSING = 16_000;

/** Length prefixes preserve tuple identity even for delimiters and unpaired surrogate code units. */
function pairKey(first: string, second: string): string {
  return `${first.length}:${first}${second}`;
}

function combine(left: Availability, right: Availability): Availability {
  if (left === "uncertain" || right === "uncertain") return "uncertain";
  if (left === "absent") return right;
  if (right === "absent") return left;
  if (left.origin !== right.origin) return "uncertain";
  return left.kind === right.kind ? left : { kind: "both", origin: left.origin };
}

function mayDeclare(symbols: ModuleSymbols, name: string): boolean {
  return symbols.gaps.some(gap => gap.kind === "commonjs-export" || gap.kind === "ambient-module" ||
    ((gap.kind === "local-export" || gap.kind === "unsupported-name" || gap.kind === "import-equals") &&
      (gap.kind === "unsupported-name" || gap.name === name)));
}

function stepBudget(limit: number) {
  let steps = 0;
  return {
    spend: (count = 1) => (steps += count) <= limit,
    exceeded: () => steps > limit
  };
}

type SymbolIndex = {
  exports: ReadonlyMap<string, SymbolKind>;
  aliases: ReadonlyMap<string, SymbolReexport[]>;
  stars: readonly SymbolReexport[];
};

function indexSymbols(symbols: ModuleSymbols): SymbolIndex {
  const aliases = new Map<string, SymbolReexport[]>();
  const stars: SymbolReexport[] = [];
  for (const reexport of symbols.reexports) {
    if (reexport.form === "star") {
      stars.push(reexport);
      continue;
    }
    const existing = aliases.get(reexport.exported);
    if (existing) existing.push(reexport);
    else aliases.set(reexport.exported, [reexport]);
  }
  return { exports: new Map(symbols.exports.map(symbol => [symbol.name, symbol.kind])), aliases, stars };
}

function followReexport(
  module: string,
  name: string,
  reexport: SymbolReexport,
  kind: ModuleDependencyKind,
  graph: {
    modules: Modules;
    resolve: Resolver;
    resolvePrevious?: Resolver;
    lookup: (path: string, name: string, kind: ModuleDependencyKind) => Availability;
  }
): Availability {
  const mode = kind === "type-only" || reexport.kind === "type-only" ? "type-only" : "value";
  const target = graph.resolve(module, reexport.specifier, mode);
  if (target === undefined) {
    // A workspace dependency resolved in the comparison view can disappear under an atomic edit.
    return graph.resolvePrevious?.(module, reexport.specifier, mode) === undefined ? "uncertain" : "absent";
  }
  if (reexport.form === "namespace") {
    return graph.modules.has(target) ? { kind: reexport.kind, origin: pairKey(target, "") } : "uncertain";
  }
  const binding = graph.lookup(target, reexport.form === "named" ? reexport.name : name, mode);
  return typeof binding === "object" && reexport.kind === "type-only" ? { ...binding, kind: "type-only" } : binding;
}

export function createExportLookup(
  modules: Modules,
  resolve: Resolver,
  options: { resolvePrevious?: Resolver; maxSteps?: number } = {}
) {
  const memo = new Map<string, Availability>();
  const active = new Set<string>();
  const indexes = new Map<string, SymbolIndex>();
  const budget = stepBudget(options.maxSteps ?? MAX_LOOKUP_STEPS);

  function lookup(path: string, name: string, kind: ModuleDependencyKind = "value", depth = 0): Availability {
    if (!budget.spend()) return "uncertain";
    const key = pairKey(path, pairKey(name, kind));
    const previous = memo.get(key);
    if (previous !== undefined) return previous;
    if (depth >= MAX_LOOKUP_DEPTH || active.has(key)) return "uncertain";

    const symbols = modules.get(path);
    if (!symbols) return "uncertain";
    let facts = indexes.get(path);
    if (!facts) {
      if (!budget.spend(symbols.exports.length + symbols.reexports.length)) return "uncertain";
      facts = indexSymbols(symbols);
      indexes.set(path, facts);
    }

    active.add(key);
    const local = facts.exports.get(name);
    const aliases = facts.aliases.get(name) ?? [];
    let result: Availability = local === undefined ? "absent" : { kind: local, origin: pairKey(path, pairKey(name, "")) };
    const candidates = local !== undefined || aliases.length > 0 || name === "default" ? aliases : facts.stars;
    for (const reexport of candidates) {
      if (!budget.spend()) {
        result = "uncertain";
        break;
      }
      result = combine(result, followReexport(path, name, reexport, kind, {
        modules, resolve, resolvePrevious: options.resolvePrevious,
        lookup: (target, key, mode) => lookup(target, key, mode, depth + 1)
      }));
      if (result === "uncertain") break;
    }
    if (result === "absent" && (!budget.spend(symbols.gaps.length) || mayDeclare(symbols, name))) result = "uncertain";
    active.delete(key);
    // An unresolved cycle or depth cut may resolve if reached from another search root.
    if (result !== "uncertain") memo.set(key, result);
    return result;
  }
  return { lookup, ...budget };
}

export function* explicitSymbolReferences(symbols: ModuleSymbols): Iterable<SymbolReference> {
  yield* symbols.imports;
  for (const reexport of symbols.reexports) {
    if (reexport.form === "named") yield reexport;
  }
}

export type MissingModuleSymbol = { from: string; specifier: string; symbol: string };

/** Checks explicit symbol references whose module targets are known in the captured set. */
export function findUnresolvedModuleReferences(
  symbols: Modules,
  resolve: Resolver,
  limits: Limits = {}
): { missing: readonly MissingModuleSymbol[]; uncertain: boolean; uncertainModule?: string } | { failure: string } {
  const maxSteps = limits.maxSteps ?? MAX_LOOKUP_STEPS;
  const maxMissing = limits.maxMissing ?? MAX_MISSING;
  const lookup = createExportLookup(symbols, resolve, { maxSteps });
  const missing: MissingModuleSymbol[] = [];
  let uncertainModule: string | undefined;
  const overflow = (): { failure: string } => ({
    failure: `oversized: module symbol resolution exceeds its evalSteps ceiling of ${maxSteps}`
  });

  for (const from of [...symbols.keys()].sort(compareUnicodeCodeUnits)) {
    const facts = symbols.get(from)!;
    const seen = new Set<string>();
    const reported = new Set<string>();
    if (!lookup.spend(1 + facts.reexports.length)) return overflow();
    for (const reference of explicitSymbolReferences(facts)) {
      if (!lookup.spend()) return overflow();
      if (reference.name === null) continue;
      const target = resolve(from, reference.specifier, reference.kind);
      if (target === undefined && !limits.isWorkspaceReference?.(from, reference.specifier)) continue;
      const identity = pairKey(reference.specifier, reference.name);
      const key = pairKey(identity, target === undefined ? reference.kind : pairKey(target, reference.kind));
      if (seen.has(key)) continue;
      seen.add(key);
      const result = target === undefined ? "absent" : lookup.lookup(target, reference.name, reference.kind);
      if (lookup.exceeded()) return overflow();
      if (result === "uncertain") uncertainModule ??= target;
      if (result !== "absent" || reported.has(identity)) continue;
      if (missing.length >= maxMissing) {
        return { failure: `oversized: module symbol resolution exceeds its unresolvedHoles ceiling of ${maxMissing}` };
      }
      reported.add(identity);
      missing.push({ from, specifier: reference.specifier, symbol: reference.name });
    }
  }
  return { missing, uncertain: uncertainModule !== undefined, ...(uncertainModule === undefined ? {} : { uncertainModule }) };
}
