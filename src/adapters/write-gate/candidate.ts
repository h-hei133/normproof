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

function contentRuleApplies(rule: WriteRule, path: string): boolean {
  switch (rule.kind) {
    case "forbiddenImport":
      return globPatternToRegExp(rule.from).test(path);
    case "moduleFunctionCeiling":
      return rule.pattern === undefined || globPatternToRegExp(rule.pattern).test(path);
    case "moduleFunctionBaseline":
      return /\.(?:[cm]?[jt]s|[jt]sx)$/.test(path) &&
        (rule.pattern === undefined || globPatternToRegExp(rule.pattern).test(path));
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
