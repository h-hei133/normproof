import type { WriteRule, WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import { parseModuleSource, type ParsedSource } from "../sidecar-file/source-parser.js";

export type ParsedCandidate = Pick<ParsedSource, "functions" | "specifiers" | "unresolved">;

type CandidateFacts = {
  parsed?: ParsedCandidate;
  wantsImports: boolean;
  wantsBaseline: boolean;
  wantsFunctionCount: boolean;
};

function matchesScope(path: string, pattern?: string, exclude?: readonly string[]): boolean {
  if (pattern !== undefined && !globPatternToRegExp(pattern).test(path)) return false;
  if (exclude !== undefined && exclude.some(item => globPatternToRegExp(item).test(path))) return false;
  return true;
}

function contentRuleApplies(rule: WriteRule, path: string): boolean {
  switch (rule.kind) {
    case "forbiddenImport":
      return globPatternToRegExp(rule.from).test(path);
    case "moduleFunctionCeiling":
      return matchesScope(path, rule.pattern, rule.exclude);
    case "moduleFunctionBaseline":
      return /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path) && matchesScope(path, rule.pattern, rule.exclude);
    default:
      return false;
  }
}

/** Path-only rules and deletions do not require source syntax. */
export function inspectCandidate(
  content: string | undefined,
  path: string,
  rules: WriteRuleSet,
  removing: boolean,
  prepared?: ParsedCandidate
): CandidateFacts | { failure: string } {
  const wantsImports = !removing && rules.rules.some(rule =>
    rule.kind === "forbiddenImport" && contentRuleApplies(rule, path));
  const wantsBaseline = !removing && rules.rules.some(rule =>
    rule.kind === "moduleFunctionBaseline" && contentRuleApplies(rule, path));
  const wantsFunctionCount = !removing && (wantsBaseline || rules.rules.some(rule =>
    rule.kind === "moduleFunctionCeiling" && contentRuleApplies(rule, path)));
  const projection = { wantsImports, wantsBaseline, wantsFunctionCount };
  if (!wantsImports && !wantsFunctionCount) return projection;
  if (content === undefined) return { failure: "unknown: proposed content was not provided" };

  const parsed = prepared ?? parseModuleSource(content, path);
  if ("failure" in parsed) return { failure: parsed.failure };
  if (wantsImports && parsed.unresolved.length > 0) {
    return { failure: "invalid: proposed dependencies cannot be fully determined" };
  }
  return { ...projection, parsed };
}
