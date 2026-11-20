import { lstat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import type { WriteGateFacts } from "../../runtime/write-gate/decision.js";
import { globPatternToRegExp, transformMember } from "../../utils/glob-pattern.js";

async function counterpartPresent(workspace: string, path: string): Promise<boolean | null> {
  const absolute = resolve(workspace, path);
  if (absolute === workspace || !isWithinRoot(workspace, absolute)) return null;
  try {
    await assertPhysicalPathContained(workspace, absolute);
    return (await lstat(absolute)).isFile();
  } catch (error) {
    return error !== null && typeof error === "object" && "code" in error && error.code === "ENOENT" ? false : null;
  }
}

export async function collectCounterparts(
  workspace: string, files: WriteGateFacts[], rules: WriteRuleSet, diagnostics: string[]
) {
  const writes = new Map(files.map(file => [file.relativePath, !file.removing]));
  for (const rule of rules.rules) {
    if (rule.kind !== "counterpartAdvisory") continue;
    const pattern = globPatternToRegExp(rule.pattern);
    for (const file of files) {
      if (!file.isNewFile || file.removing || !pattern.test(file.relativePath)) continue;
      const expected = transformMember(file.relativePath, rule.transform.from, rule.transform.to);
      if (expected === null || expected === file.relativePath) continue;
      const present = writes.get(expected) ?? await counterpartPresent(workspace, expected);
      if (present === false) file.missingCounterparts = new Map([...file.missingCounterparts ?? [], [rule.id, expected]]);
      if (present === null) diagnostics.push(`The counterpart for ${file.relativePath} could not be inspected.`);
    }
  }
}

export function applyDirectoryDelta(files: WriteGateFacts[], rules: WriteRuleSet): void {
  if (files.length < 2) return;
  for (const rule of rules.rules) {
    if (rule.kind !== "directoryCeiling") continue;
    const pattern = globPatternToRegExp(rule.pattern);
    for (const file of files) {
      const count = file.directoryCounts[rule.id];
      if (count === undefined) continue;
      const directory = dirname(file.relativePath);
      let delta = 0;
      for (const peer of files) {
        if (peer === file || dirname(peer.relativePath) !== directory || !pattern.test(peer.relativePath)) continue;
        if (peer.removing && !peer.isNewFile) delta -= 1;
        if (!peer.removing && peer.isNewFile) delta += 1;
      }
      file.directoryCounts = { ...file.directoryCounts, [rule.id]: count + delta };
    }
  }
}
