import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";
import type { ProofGapKind } from "../../../core/proof-gaps.js";
import { readEvidenceContentTyped } from "../../../contracts/base/interface-contracts.js";

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseScripts(packageScriptsJson: string | undefined): Record<string, string> | null {
  if (!hasContent(packageScriptsJson)) return null;
  try {
    const parsed = JSON.parse(packageScriptsJson);
    if (!parsed || typeof parsed !== "object" || !isObject(parsed.scripts)) {
      return null;
    }

    const scripts = parsed.scripts;
    const result: Record<string, string> = {};

    for (const [key, val] of Object.entries(scripts)) {
      if (typeof val === "string") {
        result[key] = val;
      }
    }

    return result;
  } catch {
    return null;
  }
}

export async function evaluatePackageScriptsEvidence(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readEvidenceContentTyped(inputs, "package_scripts", reader, "evaluate_package_scripts");
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  if (readResult.status === "loaded" && readResult.content) {
    const scripts = parseScripts(readResult.content);
    return {
      status: scripts ? "satisfied" : "missing",
      evidenceIds: has("package_scripts") ? ["package_scripts"] : [],
      reason: scripts
        ? "package.json scripts were extracted into valid JSON evidence."
        : "No valid package.json scripts evidence was available."
    };
  }

  // Handle errors
  const err = readResult.error ?? "missing";
  let reason = "No valid package.json scripts evidence was available.";
  let kind: ProofGapKind = "missing_evidence";
  if (readResult.status === "oversized") {
    reason = "Package scripts evidence is oversized.";
    kind = "oversized_file";
  } else if (readResult.status === "unreadable") {
    reason = `Failed to read package scripts evidence: ${err}`;
    kind = "unreadable_file";
  }

  return {
    status: "missing",
    evidenceIds: [],
    reason,
    proofGap: { kind, reason, requiredEvidenceId: "package_scripts" }
  };
}
