import type { TaskManifest } from "../manifest/task-manifest.js";
import type { RunInputs } from "../legacy/truth-kernel.js";
import type { EvidenceAuthority } from "../contracts/types.js";

export type EvidenceKind =
  | "task"
  | "task_manifest"
  | "host_final_answer"
  | "git_status"
  | "git_diff"
  | "git_status_before"
  | "git_status_after"
  | "git_diff_before"
  | "git_diff_after"
  | "changed_files"
  | "verification_command"
  | "verification_output"
  | "verification_exit_code"
  | "verification_runs"
  | "verification_run"
  | "package_scripts"
  | "run_metadata"
  | "data_analysis_assertions"
  | "claim_map";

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

function hasContent(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeEvidenceCommandText(command: string): string {
  return command.trim().replace(/\s+/g, " ");
}

function nonEmptyLines(value: string | undefined): string[] {
  if (!hasContent(value)) return [];

  return (value as string)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function parseJson(value: string | undefined): unknown {
  if (!hasContent(value)) return undefined;

  try {
    return JSON.parse(value as string);
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseExitCode(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value !== "string") return undefined;

  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function commandParts(value: unknown, commandText: string | undefined): string[] {
  if (Array.isArray(value) && value.every((part) => typeof part === "string")) {
    return value;
  }

  return commandText ? commandText.split(/\s+/).filter(Boolean) : [];
}

export function parseVerificationRunsEvidence(value: string | undefined): ParsedVerificationRun[] {
  const parsed = parseJson(value);
  const runsValue = Array.isArray(parsed)
    ? parsed
    : isObject(parsed) && Array.isArray(parsed.runs)
      ? parsed.runs
      : [];

  return runsValue.flatMap((run, index): ParsedVerificationRun[] => {
    if (!isObject(run)) return [];

    const rawCommandText = typeof run.commandText === "string" ? run.commandText : undefined;
    const command = commandParts(run.command, rawCommandText);
    const commandText = normalizeEvidenceCommandText(rawCommandText ?? command.join(" "));

    if (commandText.length === 0) return [];

    const output = typeof run.output === "string" ? run.output : undefined;
    const exitCode = parseExitCode(run.exitCode);

    return [
      {
        evidenceId: `verification_run_${index}`,
        index,
        command,
        commandText,
        normalizedCommand: commandText,
        ...(output !== undefined ? { output } : {}),
        ...(exitCode !== undefined ? { exitCode } : {})
      }
    ];
  });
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
    ...(value !== undefined ? { value } : {}),
    ...(notes !== undefined ? { notes } : {})
  };
}

function parsedPackageScripts(value: string | undefined): Record<string, string> | undefined {
  const parsed = parseJson(value);
  if (!isObject(parsed)) return undefined;

  const scripts: Record<string, string> = {};

  for (const [key, script] of Object.entries(parsed)) {
    if (typeof script !== "string") return undefined;
    scripts[key] = script;
  }

  return scripts;
}

export async function buildEvidenceRegistry(
  inputs: RunInputs,
  options: BuildEvidenceRegistryOptions = {}
): Promise<EvidenceRegistry> {
  const verificationRuns = parseVerificationRunsEvidence(inputs.verificationRunsJson);
  const taskManifestValue = options.taskManifest ?? parseJson(inputs.taskManifestText);
  const runMetadataValue = parseJson(inputs.runMetadataJson);
  const items: EvidenceRegistryItem[] = [
    item("task", "task", "task.md", "A1", hasContent(inputs.taskText), "run-directory", "Original user task."),
    item(
      "task_manifest",
      "task_manifest",
      "task.json",
      "A1",
      inputs.taskManifestText !== undefined || options.taskManifest !== undefined,
      "run-directory",
      "task.json manifest for the run.",
      taskManifestValue
    ),
    item(
      "final_answer",
      "host_final_answer",
      "evidence/pi-final-answer.md",
      "A4",
      hasContent(inputs.finalAnswer),
      "run-directory",
      "Final answer produced by the host agent."
    ),
    item("git_status", "git_status", "evidence/git-status.txt", "A0", true, "git-capture", "Repository status after the host run."),
    item("git_diff", "git_diff", "evidence/git-diff.patch", "A0", true, "git-capture", "Repository diff after the host run."),
    item(
      "git_status_before",
      "git_status_before",
      "evidence/git-status-before.porcelain",
      "A0",
      inputs.gitStatusBeforePorcelain !== undefined,
      "git-capture",
      "Repository status before the host run."
    ),
    item(
      "git_status_after",
      "git_status_after",
      "evidence/git-status-after.porcelain",
      "A0",
      inputs.gitStatusAfterPorcelain !== undefined,
      "git-capture",
      "Repository status after the host run."
    ),
    item(
      "git_diff_before",
      "git_diff_before",
      "evidence/git-diff-before.patch",
      "A0",
      inputs.gitDiffBefore !== undefined,
      "git-capture",
      "Repository diff before the host run."
    ),
    item(
      "git_diff_after",
      "git_diff_after",
      "evidence/git-diff-after.patch",
      "A0",
      inputs.gitDiffAfter !== undefined,
      "git-capture",
      "Repository diff after the host run."
    ),
    item(
      "changed_files",
      "changed_files",
      "evidence/changed-files.txt",
      "A0",
      inputs.changedFilesText !== undefined,
      "git-capture",
      "Files changed by the host run.",
      nonEmptyLines(inputs.changedFilesText)
    ),
    item(
      "verification_command",
      "verification_command",
      "evidence/verification-command.txt",
      "A0",
      inputs.verificationCommand !== undefined,
      "verification-capture",
      "Verification command captured by the harness.",
      hasContent(inputs.verificationCommand)
        ? normalizeEvidenceCommandText(inputs.verificationCommand as string)
        : undefined
    ),
    item(
      "verification_output",
      "verification_output",
      "evidence/verification-output.txt",
      "A0",
      inputs.verificationOutput !== undefined,
      "verification-capture",
      "Verification stdout and stderr captured by the harness."
    ),
    item(
      "verification_exit_code",
      "verification_exit_code",
      "evidence/verification-exit-code.txt",
      "A0",
      inputs.verificationExitCode !== undefined,
      "verification-capture",
      "Verification command exit code captured by the harness.",
      hasContent(inputs.verificationExitCode) ? parseExitCode(inputs.verificationExitCode) : undefined
    ),
    item(
      "verification_runs",
      "verification_runs",
      "evidence/verification-runs.json",
      "A0",
      inputs.verificationRunsJson !== undefined,
      "verification-capture",
      "Structured verification command runs captured by the harness.",
      verificationRuns
    ),
    item(
      "package_scripts",
      "package_scripts",
      "evidence/package-scripts.json",
      "A0",
      inputs.packageScriptsJson !== undefined,
      "package-scripts-capture",
      "package.json scripts extracted by a deterministic command.",
      parsedPackageScripts(inputs.packageScriptsJson)
    ),
    item(
      "data_analysis_assertions",
      "data_analysis_assertions",
      "evidence/data-analysis-assertions.json",
      "A0",
      inputs.dataAnalysisAssertionsJson !== undefined,
      "data-analysis-capture",
      "Data analysis assertions map/graph captured by the harness.",
      inputs.dataAnalysisAssertionsJson
    ),

    item(
      "claim_map",
      "claim_map",
      "evidence/claim-map.json",
      "A0",
      inputs.claimMapJson !== undefined,
      "claim-map-capture",
      "Structured claim map mapping academic claims to citations.",
      inputs.claimMapJson
    ),

    item(
      "run_metadata",
      "run_metadata",
      "run-metadata.json",
      "A1",
      inputs.runMetadataJson !== undefined,
      "run-directory",
      "Metadata recorded when the run directory was initialized.",
      runMetadataValue
    )
  ];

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
