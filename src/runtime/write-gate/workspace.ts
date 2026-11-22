import type { WriteRule } from "../../contracts/hooks/write-rule-contracts.js";
import type { ModuleSymbols } from "../../contracts/sidecar/module-symbols.js";
import type { ModuleDependencyKind } from "../../contracts/sidecar/module-graph.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import { noNewCycle, noReachableDependency, type WriteGraph } from "./graph.js";
import { breakingExportImpact } from "./impact.js";

export type WriteGraphChange = {
  before: WriteGraph;
  after: WriteGraph;
  changed: ReadonlySet<string>;
  touched: ReadonlySet<string>;
  membershipChanged: boolean;
  beforeSymbols: ReadonlyMap<string, ModuleSymbols>;
  afterSymbols: ReadonlyMap<string, ModuleSymbols>;
  resolve: (view: "before" | "after", source: string, specifier: string, kind?: ModuleDependencyKind) => string | undefined;
};

export function assessWriteGraph(rule: WriteRule, change: WriteGraphChange): { detail?: string; uncertain?: boolean; uncertainty?: string } | undefined {
  switch (rule.kind) {
    case "noNewCycle":
      return noNewCycle(change.before, change.after, change.changed, rule.pattern);
    case "noReachableDependency":
      return noReachableDependency(
        change.before,
        change.after,
        change.changed,
        rule.from,
        rule.to,
        rule.allowed,
        rule.excludeFrom,
        rule.excludeTo
      );
    case "breakingExportImpact": {
      const scope = rule.pattern === undefined ? undefined : globPatternToRegExp(rule.pattern);
      const touched = scope ? new Set([...change.touched].filter(path => scope.test(path))) : change.touched;
      if (touched.size === 0) return undefined;
      return breakingExportImpact(change.beforeSymbols, change.afterSymbols, touched, change.resolve, change.membershipChanged);
    }
    default:
      return undefined;
  }
}
