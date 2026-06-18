import type { TaskManifest } from "../manifest/task-manifest.js";
import type { RunInputs, EvidenceContentReader, EvidenceAuthority } from "../contracts/types.js";
import { readEvidenceContent } from "../contracts/interface-contracts.js";

export type EvidenceKind = string;

export type ParsedVerificationRun = {
  evidenceId: string;
  index: number;
  command: string[];
  commandText: string;
  normalizedCommand: string;
  output?: string;
  exitCode?: number;
};

export type EvidenceRegistryItem = {
  id: string;
  kind: EvidenceKind;
  path: string;
  authority: EvidenceAuthority;
  present: boolean;
  createdBy: string;
  summary: string;
  value?: unknown;
  notes?: string;
  error?: string;
};

export type EvidenceRegistry = {
  version: "0.8";
  items: EvidenceRegistryItem[];
  summary: {
    presentCount: number;
    missingCount: number;
    byAuthority: Partial<Record<EvidenceAuthority, number>>;
  };
};

import type { CompiledObligationDocument } from "../engine/compiled-obligations.js";

export type BuildEvidenceRegistryOptions = {
  taskManifest?: TaskManifest;
  compiledObligations?: CompiledObligationDocument;
  knownKinds?: string[];
  runMetadata?: unknown;
  enableLegacyFallback?: boolean;
};

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeEvidenceCommandText(command: string): string {
  return command.trim().replace(/\s+/g, " ");
}

function nonEmptyLines(value: string | undefined): string[] {
  if (!hasContent(value)) return [];
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function parseJson(value: string | undefined): unknown {
  if (!hasContent(value)) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseExitCode(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

function commandParts(value: unknown, commandText: string | undefined): string[] {
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return value;
  }
  if (hasContent(commandText)) {
    return commandText.trim().split(/\s+/).filter(Boolean);
  }
  return [];
}

export function parseVerificationRunsEvidence(value: string | undefined): ParsedVerificationRun[] {
  if (!hasContent(value)) return [];
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.runs)) {
      return [];
    }

    const runs: unknown[] = parsed.runs;
    const result: ParsedVerificationRun[] = [];

    runs.forEach((run, index) => {
      if (!isObject(run)) return;

      const commandVal = run.command;
      const commandTextVal = typeof run.commandText === "string" ? run.commandText : undefined;
      const cmdParts = commandParts(commandVal, commandTextVal);
      const cmdText = commandTextVal ?? cmdParts.join(" ");

      result.push({
        evidenceId: `verification_run_${index}`,
        index,
        command: cmdParts,
        commandText: cmdText,
        normalizedCommand: normalizeEvidenceCommandText(cmdText),
        output: typeof run.output === "string" ? run.output : undefined,
        exitCode: parseExitCode(run.exitCode)
      });
    });

    return result;
  } catch {
    return [];
  }
}

function item(
  id: string,
  kind: EvidenceKind,
  path: string,
  authority: EvidenceAuthority,
  present: boolean,
  createdBy: string,
  summary: string,
  value?: unknown,
  notes?: string,
  error?: string
): EvidenceRegistryItem {
  return {
    id,
    kind,
    path,
    authority,
    present,
    createdBy,
    summary,
    value,
    notes,
    error
  };
}

function parsedPackageScripts(value: string | undefined): Record<string, string> | undefined {
  if (!hasContent(value)) return undefined;
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || !isObject(parsed.scripts)) {
      return undefined;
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
    return undefined;
  }
}


export async function buildEvidenceRegistry(
  inputs: RunInputs,
  reader: EvidenceContentReader,
  options: BuildEvidenceRegistryOptions = {}
): Promise<EvidenceRegistry> {
  const items: EvidenceRegistryItem[] = [];

  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  // Register task (A1)
  const taskMeta = inputs.evidences?.["task"];
  const hasTask = has("task");
  items.push(
    item("task", "task", "task.md", "A1", hasTask, "run-directory", "Original user task.", undefined, undefined, taskMeta?.error)
  );

  // Register task manifest (A1)
  const taskManifestMeta = inputs.evidences?.["task_manifest"] ?? inputs.evidences?.["task-manifest"];
  const hasTaskJson = has("task_manifest") || options.taskManifest !== undefined;
  items.push(
    item(
      "task_manifest",
      "task_manifest",
      "task.json",
      "A1",
      hasTaskJson,
      "run-directory",
      "task.json manifest for the run.",
      options.taskManifest,
      undefined,
      taskManifestMeta?.error
    )
  );

  // Register run metadata (A1)
  const runMetadataMeta = inputs.evidences?.["run_metadata"] ?? inputs.evidences?.["run-metadata"];
  const hasMeta = has("run_metadata");
  items.push(
    item(
      "run_metadata",
      "run_metadata",
      "run-metadata.json",
      "A1",
      hasMeta,
      "run-directory",
      "Metadata recorded when the run directory was initialized.",
      hasMeta ? options.runMetadata : undefined,
      undefined,
      runMetadataMeta?.error
    )
  );

  // Dynamically register all items from inputs.evidences
  if (inputs.evidences) {
    for (const [key, meta] of Object.entries(inputs.evidences)) {
      const itemId = key.replace(/-/g, "_");
      const itemKind =
        itemId === "pi_final_answer" || itemId === "final_answer"
          ? "host_final_answer"
          : itemId;

      if (itemKind === "task" || itemKind === "task_manifest" || itemKind === "run_metadata") {
        continue;
      }

      let authority: EvidenceAuthority = "A0";
      if (itemKind === "host_final_answer" || itemKind === "final_answer") {
        authority = "A4";
      }

      items.push(
        item(
          itemId,
          itemKind,
          meta.path,
          authority,
          meta.present,
          authority === "A4" ? "host" : "verification-capture",
          `Dynamically registered ${itemId} evidence.`,
          undefined,
          undefined,
          meta.error
        )
      );
    }
  }

  // Gracefully append placeholders for missing known files dynamically
  const knownKinds = new Set<string>();
  if (options.compiledObligations) {
    for (const ob of options.compiledObligations.obligations) {
      for (const req of ob.requiredEvidence) {
        knownKinds.add(req);
      }
    }
  }
  if (options.knownKinds) {
    for (const k of options.knownKinds) {
      knownKinds.add(k);
    }
  }
  if (knownKinds.size === 0 && options.enableLegacyFallback) {
    const legacyFallback = [
      "final_answer",
      "git_status",
      "git_diff",
      "git_status_before",
      "git_status_after",
      "git_diff_before",
      "git_diff_after",
      "changed_files",
      "verification_command",
      "verification_output",
      "verification_exit_code"
    ];
    for (const k of legacyFallback) {
      knownKinds.add(k);
    }
  }

  for (const known of knownKinds) {
    const keyHyphen = known.replace(/_/g, "-");
    const keyUnderscore = known.replace(/-/g, "_");

    const alreadyRegistered = items.some(
      (item) => item.id === known || item.id === keyHyphen || item.id === keyUnderscore
    );

    if (!alreadyRegistered) {
      const meta = inputs.evidences?.[known] ??
                   inputs.evidences?.[keyHyphen] ??
                   inputs.evidences?.[keyUnderscore];
      items.push(
        item(
          known,
          known,
          `evidence/${keyHyphen}.txt`,
          known === "final_answer" || known === "host_final_answer" ? "A4" : "A0",
          false,
          "harness",
          `Missing ${known} evidence.`,
          undefined,
          undefined,
          meta?.error ?? "missing"
        )
      );
    }
  }

  const byAuthority: Partial<Record<EvidenceAuthority, number>> = {};
  for (const registryItem of items) {
    if (!registryItem.present) continue;
    byAuthority[registryItem.authority] = (byAuthority[registryItem.authority] ?? 0) + 1;
  }

  const presentCount = items.filter((registryItem) => registryItem.present).length;

  return {
    version: "0.8",
    items,
    summary: {
      presentCount,
      missingCount: items.length - presentCount,
      byAuthority
    }
  };
}
