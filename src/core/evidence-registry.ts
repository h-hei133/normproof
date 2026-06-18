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

export type BuildEvidenceRegistryOptions = {
  taskManifest?: TaskManifest;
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
  notes?: string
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
    notes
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

const KNOWN_EVIDENCE_KINDS = [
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
  "verification_exit_code",
  "verification_runs",
  "package_scripts",
  "data_analysis_assertions",
  "claim_map"
];

export async function buildEvidenceRegistry(
  inputs: RunInputs,
  reader: EvidenceContentReader,
  options: BuildEvidenceRegistryOptions = {}
): Promise<EvidenceRegistry> {
  const items: EvidenceRegistryItem[] = [];

  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  // Register task (A1)
  const hasTask = has("task");
  items.push(
    item("task", "task", "task.md", "A1", hasTask, "run-directory", "Original user task.")
  );

  // Register task manifest (A1)
  const hasTaskJson = has("task_manifest") || options.taskManifest !== undefined;
  const taskJsonText = has("task_manifest") ? await readEvidenceContent(inputs, "task_manifest", reader, "build_registry") : undefined;
  const taskManifestValue = options.taskManifest ?? parseJson(taskJsonText);
  items.push(
    item(
      "task_manifest",
      "task_manifest",
      "task.json",
      "A1",
      hasTaskJson,
      "run-directory",
      "task.json manifest for the run.",
      taskManifestValue
    )
  );

  // Register run metadata (A1)
  const hasMeta = has("run_metadata");
  const metaJsonText = hasMeta ? await readEvidenceContent(inputs, "run_metadata", reader, "build_registry") : undefined;
  const runMetadataValue = parseJson(metaJsonText);
  items.push(
    item(
      "run_metadata",
      "run_metadata",
      "run-metadata.json",
      "A1",
      hasMeta,
      "run-directory",
      "Metadata recorded when the run directory was initialized.",
      runMetadataValue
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
      } else if (itemKind === "run_metadata" || itemKind === "task_manifest" || itemKind === "task") {
        authority = "A1";
      }

      let value: unknown = undefined;
      if (meta.present) {
        if (itemKind === "changed_files") {
          const text = await readEvidenceContent(inputs, "changed_files", reader, "build_registry");
          value = nonEmptyLines(text);
        } else if (itemKind === "verification_command") {
          const text = await readEvidenceContent(inputs, "verification_command", reader, "build_registry");
          value = normalizeEvidenceCommandText(text);
        } else if (itemKind === "verification_exit_code") {
          const text = await readEvidenceContent(inputs, "verification_exit_code", reader, "build_registry");
          value = parseExitCode(text);
        } else if (itemKind === "verification_runs") {
          const text = await readEvidenceContent(inputs, "verification_runs", reader, "build_registry");
          value = parseVerificationRunsEvidence(text);
        } else if (itemKind === "package_scripts") {
          const text = await readEvidenceContent(inputs, "package_scripts", reader, "build_registry");
          value = parsedPackageScripts(text);
        }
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
          value
        )
      );
    }
  }

  // Gracefully append placeholders for missing known files
  for (const known of KNOWN_EVIDENCE_KINDS) {
    const keyHyphen = known.replace(/_/g, "-");
    const keyUnderscore = known.replace(/-/g, "_");

    const alreadyRegistered = items.some(
      (item) => item.id === known || item.id === keyHyphen || item.id === keyUnderscore
    );

    if (!alreadyRegistered) {
      items.push(
        item(
          known,
          known,
          `evidence/${keyHyphen}.txt`,
          known === "final_answer" ? "A4" : "A0",
          false,
          "harness",
          `Missing ${known} evidence.`
        )
      );
    }
  }

  // Push individual runs
  const runsJson = has("verification_runs") ? await readEvidenceContent(inputs, "verification_runs", reader, "build_registry") : undefined;
  const verificationRuns = parseVerificationRunsEvidence(runsJson);
  for (const run of verificationRuns) {
    items.push(
      item(
        run.evidenceId,
        "verification_run",
        `evidence/verification-runs.json#/${run.index}`,
        "A0",
        true,
        "verification-capture",
        `Structured verification run for ${run.normalizedCommand}.`,
        run
      )
    );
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
