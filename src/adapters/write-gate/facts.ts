import type { ProposedWrite, WriteGateFacts } from "../../contracts/hooks/write-gate-contracts.js";
import type { WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { inspectCandidate, type ParsedCandidate } from "./candidate.js";
import { inspectWriteTarget, WriteDirectories } from "./filesystem.js";

export { WRITE_GATE_MAX_DIRECTORY_ENTRIES } from "./filesystem.js";

export type WriteGateFactsResult = { facts: WriteGateFacts } | { failure: string };

/** Projects only the facts required by the applicable rules for a contained write. */
export async function collectWriteGateFacts(
  write: ProposedWrite,
  workspace: string,
  rules: WriteRuleSet,
  parsedSource?: ParsedCandidate
): Promise<WriteGateFactsResult> {
  const target = await inspectWriteTarget(workspace, write.path);
  if ("failure" in target) return { failure: target.failure };
  const { relativePath, isNewFile } = target;
  const removing = write.operation === "delete";
  const candidate = inspectCandidate(write.content, relativePath, rules, removing, parsedSource);
  if ("failure" in candidate) return { failure: candidate.failure };

  const directories = new WriteDirectories(workspace);
  const { parsed, wantsImports, wantsBaseline, wantsFunctionCount } = candidate;
  const imports = wantsImports && parsed
    ? await directories.imports(relativePath, parsed.specifiers) : { declaredImports: [] };
  if ("failure" in imports) return { failure: imports.failure };
  const counts = isNewFile
    ? await directories.counts(relativePath, rules) : { directoryCounts: {} };
  if ("failure" in counts) return { failure: counts.failure };

  const declaredFunctionCount = wantsFunctionCount ? parsed?.functions.length : undefined;
  return {
    facts: {
      relativePath,
      ...imports,
      ...counts,
      isNewFile,
      ...(removing ? { removing: true } : {}),
      ...(wantsBaseline && parsed ? { declaredFunctionNames: parsed.functions } : {}),
      ...(declaredFunctionCount !== undefined ? { declaredFunctionCount } : {})
    }
  };
}
