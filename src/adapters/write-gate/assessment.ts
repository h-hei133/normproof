import { relative, resolve, sep } from "node:path";
import { WRITE_GATE_MAX_CONTENT_BYTES, type ProposedWrite, type WriteGateDecision } from "../../contracts/hooks/write-gate-contracts.js";
import { isWorkspacePackageConfig, usesWriteGraph, type WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { decideWriteBatch, type WriteGateFacts } from "../../runtime/write-gate/decision.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import { isModuleIdentity, readBaseline } from "./baseline.js";
import { applyDirectoryDelta, collectCounterparts } from "./files.js";
import { collectWriteGateFacts } from "./facts.js";
import type { ModuleFacts, WriteGateMemoryCache } from "./index/index.js";

export async function assessWrites(
  workspace: string, writes: readonly ProposedWrite[], rules: WriteRuleSet, memoryCache?: WriteGateMemoryCache
): Promise<WriteGateDecision> {
  const graphPattern = rules.graphPattern && rules.rules.some(usesWriteGraph) ? rules.graphPattern : undefined;
  const graphScope = graphPattern ? globPatternToRegExp(graphPattern) : undefined;
  const graphExclude = rules.graphExclude?.map(globPatternToRegExp);
  const hasWorkspacePackages = rules.workspacePackages !== undefined || rules.workspaceSourceCondition !== undefined;
  const targets = writes.map(write => relative(workspace, resolve(workspace, write.path)).split(sep).join("/"));
  const potentialTsconfig = (path: string) => path === rules.tsconfigPath || path.endsWith(".json");
  const beforeTsconfig = graphPattern && rules.tsconfigPath && targets.some(potentialTsconfig)
    ? await (await import("./graph.js")).captureWriteTsconfig(workspace, rules.tsconfigPath, { parseCache: memoryCache?.configs }) : undefined;
  const updatesTsconfig = beforeTsconfig !== undefined &&
    ("failure" in beforeTsconfig || targets.some(path => beforeTsconfig.files.has(path)));
  const candidates = new Map<string, ModuleFacts | null>();
  const configOverlays = new Map<string, string | null>();
  const files: WriteGateFacts[] = [];
  const diagnostics: string[] = [];
  const paths = new Set<string>();
  let incompleteGraph = false;
  for (const [index, write] of writes.entries()) {
    const path = targets[index]!;
    if (!isModuleIdentity(path) || paths.has(path)) {
      diagnostics.push("Provide distinct workspace-relative write targets.");
      incompleteGraph = true;
      continue;
    }
    paths.add(path);
    const isConfigOverlay =
      (hasWorkspacePackages && isWorkspacePackageConfig(path, rules.workspacePackages === "root-imports")) ||
      (updatesTsconfig && potentialTsconfig(path));
    const needsGraph = graphScope?.test(path) === true && !graphExclude?.some(exclude => exclude.test(path));
    const content = write.content;
    let parsed: ModuleFacts | undefined;
    if (content !== undefined && Buffer.byteLength(content) > WRITE_GATE_MAX_CONTENT_BYTES) {
      diagnostics.push("The write exceeds the complete source byte limit. Split it into smaller source files.");
      incompleteGraph ||= needsGraph || isConfigOverlay;
      continue;
    }
    if (isConfigOverlay) {
      if (write.operation === "delete") configOverlays.set(path, null);
      else if (content !== undefined) configOverlays.set(path, content);
      else incompleteGraph = true;
    }
    if (needsGraph && content !== undefined) {
      const result = (await import("./index/facts.js")).moduleFactsFromSource(content, path);
      if ("failure" in result) incompleteGraph = true;
      else parsed = result;
    }
    const collected = await collectWriteGateFacts(write, workspace, rules, parsed && {
      ...parsed, specifiers: parsed.dependencies.map(dependency => dependency.specifier)
    });
    if ("failure" in collected) {
      diagnostics.push("Supply a complete source candidate with a contained, readable target.");
      incompleteGraph ||= needsGraph || isConfigOverlay;
      continue;
    }
    files.push(collected.facts);
    if (needsGraph) {
      if (write.operation === "delete") candidates.set(path, null);
      else if (parsed) candidates.set(path, parsed);
      else incompleteGraph = true;
    }
  }

  applyDirectoryDelta(files, rules);
  await collectCounterparts(workspace, files, rules, diagnostics);
  const baseline = files.some(file => file.declaredFunctionNames !== undefined) ? await readBaseline(workspace) : undefined;
  if (incompleteGraph && graphPattern) diagnostics.push("Supply complete source content for every target in the proposed patch.");
  const result = graphPattern && !incompleteGraph && (candidates.size > 0 || configOverlays.size > 0)
    ? await (await import("./graph.js")).collectWriteGraph(
      workspace,
      graphPattern,
      candidates,
      { rules, configOverlays, memoryCache, capturedTsconfig: beforeTsconfig }
    ) : undefined;
  if (result && "failure" in result) diagnostics.push(`Workspace dependency facts are unavailable (${result.failure}).`);
  return decideWriteBatch({ files, rules, baseline, diagnostics, graph: result && !("failure" in result) ? result : undefined });
}
