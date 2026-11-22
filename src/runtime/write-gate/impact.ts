import type { ModuleSymbols, SymbolKind, SymbolReexport } from "../../contracts/sidecar/module-symbols.js";
import type { ModuleDependencyKind } from "../../contracts/sidecar/module-graph.js";
import { createExportLookup, explicitSymbolReferences } from "../../contracts/sidecar/symbol-resolution.js";
import { canonicalJsonText, compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

type View = "before" | "after";
type Symbols = ReadonlyMap<string, ModuleSymbols>;
type Resolve = (view: View, source: string, specifier: string, kind?: ModuleDependencyKind) => string | undefined;
type ExportLookup = ReturnType<typeof createExportLookup>;

const MAX_WITNESSES = 5;

function exportGaps(symbols: ModuleSymbols) {
  return symbols.gaps
    .filter(item => item.kind === "commonjs-export" || item.kind === "local-export" ||
      item.kind === "ambient-module" || item.kind === "unsupported-name" ||
      (item.kind === "import-equals" && item.name !== undefined))
    .map(canonicalJsonText).sort(compareUnicodeCodeUnits);
}

function preservesKind(before: SymbolKind, after: SymbolKind | undefined): boolean {
  return before === after || after === "both";
}

/** Undefined represents a removal, replacement or a change whose names cannot be enumerated. */
function addedNames(before: ModuleSymbols | undefined, after: ModuleSymbols | undefined): Set<string> | undefined {
  if (!after) return before ? undefined : new Set();
  const previous = new Map(before?.exports.map(symbol => [symbol.name, symbol.kind]));
  const exports = new Map(after.exports.map(symbol => [symbol.name, symbol.kind]));
  for (const [name, kind] of previous) {
    if (!preservesKind(kind, exports.get(name))) return undefined;
  }
  const currentReexports = new Set(after.reexports.map(canonicalJsonText));
  const previousReexports = new Set(before?.reexports.map(canonicalJsonText));
  for (const entry of previousReexports) if (!currentReexports.has(entry)) return undefined;
  if (canonicalJsonText(before ? exportGaps(before) : []) !== canonicalJsonText(exportGaps(after))) return undefined;

  const additions = new Set(after.exports.filter(symbol => previous.get(symbol.name) !== symbol.kind).map(symbol => symbol.name));
  for (const entry of after.reexports) {
    if (previousReexports.has(canonicalJsonText(entry))) continue;
    if (entry.form === "star") return undefined;
    additions.add(entry.exported);
  }
  return additions;
}

function affectedModules(
  before: Symbols, after: Symbols, touched: ReadonlySet<string>, resolve: Resolve, membershipChanged: boolean,
  previousExport: ExportLookup, currentExport: ExportLookup
): Map<string, Set<string> | null> {
  // A null entry means an existing namespace member may be invalidated.
  const affected = new Map<string, Set<string> | null>();
  const pending: { path: string; name?: string }[] = [];
  const mark = (path: string, name?: string) => {
    const names = affected.get(path);
    if (names === null || (name !== undefined && names?.has(name))) return;
    if (name !== undefined) {
      const preservesBinding = (kind: ModuleDependencyKind) => {
        if (!previousExport.spend() || !currentExport.spend()) return false;
        if (!before.has(path)) return true;
        const previous = previousExport.lookup(path, name, kind);
        if (previous === "absent") return true;
        const next = currentExport.lookup(path, name, kind);
        return typeof previous === "object" && typeof next === "object" && previous.origin === next.origin &&
          preservesKind(previous.kind, next.kind);
      };
      if (preservesBinding("value") && preservesBinding("type-only")) {
        if (names) names.add(name);
        else affected.set(path, new Set([name]));
        pending.push({ path, name });
        return;
      }
    }
    affected.set(path, null);
    pending.push({ path });
  };
  for (const path of touched) {
    const previous = before.get(path);
    const next = after.get(path);
    if (!previous && next) affected.set(path, new Set());
    const names = addedNames(previous, next);
    if (names === undefined) mark(path);
    else for (const name of names) mark(path, name);
  }
  if (affected.size === 0 && !membershipChanged) return affected;
  const dependents = new Map<string, { path: string; reexport: SymbolReexport }[]>();
  for (const [view, modules] of [["before", before], ["after", after]] as const) {
    for (const [path, symbols] of modules) {
      for (const reexport of symbols.reexports) {
        const modes = reexport.kind === "type-only" ? ["type-only"] as const : ["value", "type-only"] as const;
        for (const mode of modes) {
          const target = resolve(view, path, reexport.specifier, mode);
          if (view === "before" && membershipChanged && after.has(path) &&
              target !== resolve("after", path, reexport.specifier, mode)) {
            mark(path);
          }
          if (target === undefined) continue;
          const sources = dependents.get(target);
          if (sources) sources.push({ path, reexport });
          else dependents.set(target, [{ path, reexport }]);
        }
      }
    }
  }
  for (let head = 0; head < pending.length; head += 1) {
    const { path, name } = pending[head]!;
    if (name !== undefined && affected.get(path) === null) continue;
    for (const { path: dependent, reexport } of dependents.get(path) ?? []) {
      if (name === undefined) mark(dependent);
      else if (reexport.form === "star" && name !== "default") mark(dependent, name);
      else if (reexport.form === "named" && reexport.name === name) mark(dependent, reexport.exported);
    }
  }
  return affected;
}

function bounded(value: string): string {
  return value.length > 128 ? `${value.slice(0, 125)}...` : value;
}

function witness(source: string, target: string, name: string): string {
  return `${bounded(source)} references ${JSON.stringify(bounded(name))} from ${bounded(target)}`;
}

/**
 * Compare surviving authored references across the complete proposed write. Export lookup is
 * conservative for opaque declarations, multiple re-export origins, and compiler-only type use.
 */
export function breakingExportImpact(
  before: Symbols,
  after: Symbols,
  touched: ReadonlySet<string>,
  resolve: Resolve,
  membershipChanged = true
): { detail?: string; uncertain?: boolean; uncertainty?: string } {
  const previousTarget = (from: string, specifier: string, kind?: ModuleDependencyKind) => resolve("before", from, specifier, kind);
  const nextTarget = (from: string, specifier: string, kind?: ModuleDependencyKind) => resolve("after", from, specifier, kind);
  const beforeExport = createExportLookup(before, previousTarget, { resolvePrevious: nextTarget });
  const afterExport = createExportLookup(after, nextTarget, { resolvePrevious: previousTarget });
  const affected = affectedModules(before, after, touched, resolve, membershipChanged, beforeExport, afterExport);
  if (affected.size === 0 && !membershipChanged) return {};
  const affectsOpaqueReference = (previous: string, current: string | undefined) =>
    affected.get(previous) === null || current !== previous;
  const witnesses: string[] = [];
  let count = 0;
  const uncertainty = new Set<string>();
  const flag = (path: string, specifier: string, target: string, reason: string) => {
    if (uncertainty.size < MAX_WITNESSES) {
      uncertainty.add(`${bounded(path)}: ${reason} from ${JSON.stringify(bounded(specifier))} (${bounded(target)})`);
    }
  };

  for (const path of [...after.keys()].sort(compareUnicodeCodeUnits)) {
    const symbols = after.get(path)!;
    const confirmed = new Set<string>();
    for (const reference of explicitSymbolReferences(symbols)) {
      const previous = previousTarget(path, reference.specifier, reference.kind);
      const current = nextTarget(path, reference.specifier, reference.kind);
      if (previous === undefined) continue;
      const names = affected.get(previous);
      if (reference.name === null) {
        if (affectsOpaqueReference(previous, current)) flag(path, reference.specifier, previous, "namespace import");
        continue;
      }
      if (current === previous && names !== null && !names?.has(reference.name)) continue;
      const old = beforeExport.lookup(previous, reference.name, reference.kind);
      if (old === "absent") continue;
      const next = current === undefined ? "absent" : afterExport.lookup(current, reference.name, reference.kind);
      if (next === "uncertain" || (next === "absent" && old === "uncertain")) {
        if (old !== next || affectsOpaqueReference(previous, current) || beforeExport.exceeded() || afterExport.exceeded()) {
          flag(path, reference.specifier, previous, `unresolved export ${JSON.stringify(bounded(reference.name))}`);
        }
        continue;
      }
      if (next !== "absent") {
        if (reference.kind === "value" && old !== "uncertain" &&
            old.kind !== "type-only" && next.kind === "type-only") {
          flag(path, reference.specifier, previous, `value reference to type-only export ${JSON.stringify(bounded(reference.name))}`);
        }
        continue;
      }
      const key = JSON.stringify([previous, reference.name]);
      if (confirmed.has(key)) continue;
      confirmed.add(key);
      count += 1;
      if (witnesses.length < MAX_WITNESSES) witnesses.push(witness(path, previous, reference.name));
    }
    for (const gap of symbols.gaps) {
      if (gap.specifier === undefined) continue;
      const previous = previousTarget(path, gap.specifier);
      if (previous !== undefined && affectsOpaqueReference(previous, nextTarget(path, gap.specifier))) {
        flag(path, gap.specifier, previous, gap.kind);
      }
    }
  }

  return {
    ...(count === 0 ? {} : { detail: `Removed exports are still referenced. ${witnesses.join(". ")}${count > witnesses.length ? `. ${count - witnesses.length} more reference(s)` : ""}` }),
    ...(uncertainty.size ? { uncertain: true, uncertainty: [...uncertainty].join("\n") } : {})
  };
}
