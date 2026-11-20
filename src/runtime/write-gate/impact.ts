import type { ModuleSymbols } from "../../contracts/sidecar/module-symbols.js";
import type { ModuleDependencyKind } from "../../contracts/sidecar/module-graph.js";
import { createExportLookup, explicitSymbolReferences } from "../../contracts/sidecar/symbol-resolution.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

type View = "before" | "after";
type Symbols = ReadonlyMap<string, ModuleSymbols>;
type Resolve = (view: View, source: string, specifier: string, kind?: ModuleDependencyKind) => string | undefined;

const MAX_WITNESSES = 5;

function symbolSurface(symbols: ModuleSymbols | undefined): string | undefined {
  if (!symbols) return undefined;
  return JSON.stringify([
    symbols.exports,
    symbols.reexports.map(item => JSON.stringify(item)).sort(compareUnicodeCodeUnits),
    symbols.gaps
      .filter(item => item.kind === "commonjs-export" || item.kind === "local-export" ||
        item.kind === "ambient-module" || item.kind === "unsupported-name" ||
        (item.kind === "import-equals" && item.name !== undefined))
      .map(item => JSON.stringify(item)).sort(compareUnicodeCodeUnits)
  ]);
}

function affectedModules(
  before: Symbols, after: Symbols, touched: ReadonlySet<string>, resolve: Resolve, membershipChanged: boolean
): Set<string> {
  const affected = new Set([...touched].filter(path => symbolSurface(before.get(path)) !== symbolSurface(after.get(path))));
  if (affected.size === 0 && !membershipChanged) return affected;
  const dependents = new Map<string, string[]>();
  for (const [view, modules] of [["before", before], ["after", after]] as const) {
    for (const [path, symbols] of modules) {
      for (const reexport of symbols.reexports) {
        const modes = reexport.kind === "type-only" ? ["type-only"] as const : ["value", "type-only"] as const;
        for (const mode of modes) {
          const target = resolve(view, path, reexport.specifier, mode);
          if (membershipChanged && target !== resolve(view === "before" ? "after" : "before", path, reexport.specifier, mode)) {
            affected.add(path);
          }
          if (target === undefined) continue;
          const sources = dependents.get(target);
          if (sources) sources.push(path);
          else dependents.set(target, [path]);
        }
      }
    }
  }
  const pending = [...affected];
  for (let head = 0; head < pending.length; head += 1) {
    for (const dependent of dependents.get(pending[head]!) ?? []) {
      if (affected.has(dependent)) continue;
      affected.add(dependent);
      pending.push(dependent);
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
): { detail?: string; uncertain?: boolean } {
  const affected = affectedModules(before, after, touched, resolve, membershipChanged);
  if (affected.size === 0) return {};
  const previousTarget = (from: string, specifier: string, kind?: ModuleDependencyKind) => resolve("before", from, specifier, kind);
  const nextTarget = (from: string, specifier: string, kind?: ModuleDependencyKind) => resolve("after", from, specifier, kind);
  const beforeExport = createExportLookup(before, previousTarget, { resolvePrevious: nextTarget }).lookup;
  const afterExport = createExportLookup(after, nextTarget, { resolvePrevious: previousTarget }).lookup;
  const witnesses: string[] = [];
  let count = 0;
  let uncertain = false;

  for (const path of [...after.keys()].sort(compareUnicodeCodeUnits)) {
    const symbols = after.get(path)!;
    const confirmed = new Set<string>();
    for (const reference of explicitSymbolReferences(symbols)) {
      const previous = previousTarget(path, reference.specifier, reference.kind);
      const current = nextTarget(path, reference.specifier, reference.kind);
      if ((previous === undefined || !affected.has(previous)) && (current === undefined || !affected.has(current))) continue;
      if (previous === undefined) continue;
      if (reference.name === null) {
        uncertain = true;
        continue;
      }
      const old = beforeExport(previous, reference.name, reference.kind);
      if (old === "absent") continue;
      const next = current === undefined ? "absent" : afterExport(current, reference.name, reference.kind);
      if (next === "uncertain" || (next === "absent" && old === "uncertain")) {
        uncertain = true;
        continue;
      }
      if (next !== "absent") {
        if (reference.kind === "value" && old !== "uncertain" &&
            old.kind !== "type-only" && next.kind === "type-only") uncertain = true;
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
      const target = resolve("before", path, gap.specifier) ?? resolve("after", path, gap.specifier);
      if (target !== undefined && affected.has(target)) uncertain = true;
    }
  }

  return {
    ...(count === 0 ? {} : { detail: `Removed exports are still referenced. ${witnesses.join(". ")}${count > witnesses.length ? `. ${count - witnesses.length} more reference(s)` : ""}` }),
    ...(uncertain ? { uncertain: true } : {})
  };
}
