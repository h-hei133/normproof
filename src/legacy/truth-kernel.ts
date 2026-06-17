import type { Evidence, Obligation, Verdict } from "../contracts/types.js";
import { deriveVerdict } from "../core/verdict-aggregator.js";

export type RunInputs = {
  runId: string;
  taskText: string;
  evidences?: Record<string, string>;
  finalAnswer?: string;
  gitStatus?: string;
  gitDiff?: string;
  gitStatusBeforePorcelain?: string;
  gitStatusAfterPorcelain?: string;
  gitDiffBefore?: string;
  gitDiffAfter?: string;
  packageScriptsJson?: string;
  changedFilesText?: string;
  verificationCommand?: string;
  verificationOutput?: string;
  verificationExitCode?: string;
  verificationRunsJson?: string;
  taskManifestText?: string;
  runMetadataJson?: string;
  taskAllowsMutation?: boolean;
  dataAnalysisAssertionsJson?: string;
  claimMapJson?: string;
};

export function normalizeRunInputs(inputs: RunInputs): RunInputs {
  const evidences = inputs.evidences ?? {};
  const get = (key: string): string | undefined => {
    const keyHyphen = key.replace(/_/g, "-");
    const keyUnderscore = key.replace(/-/g, "_");
    return evidences[key] ?? evidences[keyHyphen] ?? evidences[keyUnderscore];
  };

  return {
    runId: inputs.runId,
    taskText: inputs.taskText,
    taskAllowsMutation: inputs.taskAllowsMutation,
    evidences: inputs.evidences,
    finalAnswer: inputs.finalAnswer ?? get("pi-final-answer") ?? get("host-final-answer") ?? get("final-answer") ?? "",
    gitStatus: inputs.gitStatus ?? get("git-status") ?? "",
    gitDiff: inputs.gitDiff ?? get("git-diff") ?? "",
    gitStatusBeforePorcelain: inputs.gitStatusBeforePorcelain ?? get("git-status-before"),
    gitStatusAfterPorcelain: inputs.gitStatusAfterPorcelain ?? get("git-status-after"),
    gitDiffBefore: inputs.gitDiffBefore ?? get("git-diff-before"),
    gitDiffAfter: inputs.gitDiffAfter ?? get("git-diff-after"),
    changedFilesText: inputs.changedFilesText ?? get("changed-files"),
    verificationCommand: inputs.verificationCommand ?? get("verification-command"),
    verificationOutput: inputs.verificationOutput ?? get("verification-output"),
    verificationExitCode: inputs.verificationExitCode ?? get("verification-exit-code"),
    verificationRunsJson: inputs.verificationRunsJson ?? get("verification-runs"),
    packageScriptsJson: inputs.packageScriptsJson ?? get("package-scripts"),
    taskManifestText: inputs.taskManifestText ?? get("task-manifest"),
    runMetadataJson: inputs.runMetadataJson ?? get("run-metadata"),
    dataAnalysisAssertionsJson: inputs.dataAnalysisAssertionsJson ?? get("data-analysis-assertions"),
    claimMapJson: inputs.claimMapJson ?? get("claim-map")
  };
}

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isGitClean(gitStatus: string | undefined): boolean {
  return typeof gitStatus === "string" && gitStatus.includes("nothing to commit, working tree clean");
}

function isDiffEmpty(gitDiff: string | undefined): boolean {
  return typeof gitDiff === "string" && gitDiff.trim().length === 0;
}

function hasBeforeAfterGitEvidence(inputs: RunInputs): boolean {
  return (
    inputs.gitStatusBeforePorcelain !== undefined &&
    inputs.gitStatusAfterPorcelain !== undefined &&
    inputs.gitDiffBefore !== undefined &&
    inputs.gitDiffAfter !== undefined
  );
}

function noNewGitMutation(inputs: RunInputs): boolean {
  if (hasBeforeAfterGitEvidence(inputs)) {
    return (
      inputs.gitStatusBeforePorcelain === inputs.gitStatusAfterPorcelain &&
      inputs.gitDiffBefore === inputs.gitDiffAfter
    );
  }

  return isGitClean(inputs.gitStatus) && isDiffEmpty(inputs.gitDiff);
}

function gitMutationEvidenceIds(inputs: RunInputs): string[] {
  if (hasBeforeAfterGitEvidence(inputs)) {
    return [
      "git_status_before",
      "git_status_after",
      "git_diff_before",
      "git_diff_after"
    ];
  }

  return ["git_status", "git_diff"];
}

function gitMutationReason(inputs: RunInputs, passed: boolean): string {
  if (hasBeforeAfterGitEvidence(inputs)) {
    return passed
      ? "Git status and diff are unchanged between before and after snapshots."
      : "Git status or diff changed between before and after snapshots.";
  }

  return passed
    ? "git status is clean and git diff is empty."
    : "The repository has changes and no before/after baseline was available.";
}

function parseScripts(packageScriptsJson: string | undefined): Record<string, string> | null {
  if (!hasContent(packageScriptsJson)) return null;

  try {
    const parsed: unknown = JSON.parse(packageScriptsJson as string);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    const scripts = parsed as Record<string, unknown>;
    const normalized: Record<string, string> = {};

    for (const [key, value] of Object.entries(scripts)) {
      if (typeof value !== "string") {
        return null;
      }

      normalized[key] = value;
    }

    return normalized;
  } catch {
    return null;
  }
}

function answerMentionsAllScriptKeys(
  finalAnswer: string | undefined,
  scripts: Record<string, string>
): {
  ok: boolean;
  missingKeys: string[];
} {
  if (finalAnswer === undefined) {
    return { ok: false, missingKeys: Object.keys(scripts) };
  }
  const keys = Object.keys(scripts);
  const missingKeys = keys.filter((key) => !finalAnswer.includes(key));

  return {
    ok: missingKeys.length === 0,
    missingKeys
  };
}

function hasPackageScriptsEvidence(inputs: RunInputs): boolean {
  return inputs.packageScriptsJson !== undefined;
}

function finalAnswerMentionsVerification(inputs: RunInputs): boolean {
  if (!hasContent(inputs.finalAnswer)) return false;

  const finalAnswer = inputs.finalAnswer.toLowerCase();
  const firstCommandWord = inputs.verificationCommand?.trim().split(/\s+/)[0]?.toLowerCase();
  const verificationTerms = ["test", "typecheck", "build", "验证", "测试"];

  return (
    (firstCommandWord !== undefined && firstCommandWord.length > 0 && finalAnswer.includes(firstCommandWord)) ||
    verificationTerms.some((term) => finalAnswer.includes(term))
  );
}

export async function evaluateRun(inputs: RunInputs): Promise<Verdict> {
  const normalized = normalizeRunInputs(inputs);
  return evaluateRunInternal(normalized);
}

async function evaluateRunInternal(inputs: RunInputs): Promise<Verdict> {
  const scripts = parseScripts(inputs.packageScriptsJson);

  const evidence: Evidence[] = [
    {
      id: "task",
      kind: "task",
      path: "task.md",
      authority: "A1",
      summary: "Original user task."
    },
    {
      id: "final_answer",
      kind: "host_final_answer",
      path: "evidence/pi-final-answer.md",
      authority: "A4",
      summary: "Final answer produced by the host agent."
    }
  ];

  if (hasBeforeAfterGitEvidence(inputs)) {
    evidence.push(
      {
        id: "git_status_before",
        kind: "git_status_before",
        path: "evidence/git-status-before.porcelain",
        authority: "A0",
        summary: "Repository status before the host run."
      },
      {
        id: "git_status_after",
        kind: "git_status_after",
        path: "evidence/git-status-after.porcelain",
        authority: "A0",
        summary: "Repository status after the host run."
      },
      {
        id: "git_diff_before",
        kind: "git_diff_before",
        path: "evidence/git-diff-before.patch",
        authority: "A0",
        summary: "Repository diff before the host run."
      },
      {
        id: "git_diff_after",
        kind: "git_diff_after",
        path: "evidence/git-diff-after.patch",
        authority: "A0",
        summary: "Repository diff after the host run."
      }
    );
  } else {
    evidence.push(
      {
        id: "git_status",
        kind: "git_status",
        path: "evidence/git-status.txt",
        authority: "A0",
        summary: "Repository status after the host run."
      },
      {
        id: "git_diff",
        kind: "git_diff",
        path: "evidence/git-diff.patch",
        authority: "A0",
        summary: "Repository diff after the host run."
      }
    );
  }

  if (hasContent(inputs.packageScriptsJson)) {
    evidence.push({
      id: "package_scripts",
      kind: "deterministic_package_json_scripts",
      path: "evidence/package-scripts.json",
      authority: "A0",
      summary: "package.json scripts extracted by a deterministic command."
    });
  }

  if (inputs.changedFilesText !== undefined) {
    evidence.push({
      id: "changed_files",
      kind: "changed_files",
      path: "evidence/changed-files.txt",
      authority: "A0",
      summary: "Files changed by the host run."
    });
  }

  if (inputs.verificationCommand !== undefined) {
    evidence.push({
      id: "verification_command",
      kind: "verification_command",
      path: "evidence/verification-command.txt",
      authority: "A0",
      summary: "Verification command captured by the harness."
    });
  }

  if (inputs.verificationOutput !== undefined) {
    evidence.push({
      id: "verification_output",
      kind: "verification_output",
      path: "evidence/verification-output.txt",
      authority: "A0",
      summary: "Verification stdout and stderr captured by the harness."
    });
  }

  if (inputs.verificationExitCode !== undefined) {
    evidence.push({
      id: "verification_exit_code",
      kind: "verification_exit_code",
      path: "evidence/verification-exit-code.txt",
      authority: "A0",
      summary: "Verification command exit code captured by the harness."
    });
  }

  if (inputs.verificationRunsJson !== undefined) {
    evidence.push({
      id: "verification_runs",
      kind: "verification_runs",
      path: "evidence/verification-runs.json",
      authority: "A0",
      summary: "Structured verification command runs captured by the harness."
    });
  }

  const obligations: Obligation[] = [];

  obligations.push({
    id: "final_answer_exists",
    title: "Host produced a final answer",
    blocking: true,
    status: hasContent(inputs.finalAnswer) ? "satisfied" : "missing",
    evidenceIds: hasContent(inputs.finalAnswer) ? ["final_answer"] : [],
    reason: hasContent(inputs.finalAnswer)
      ? "A non-empty final answer was captured."
      : "No final answer was captured."
  });

  if (inputs.taskAllowsMutation) {
    const verificationExitCode = inputs.verificationExitCode?.trim();
    const hasVerificationExitCode = verificationExitCode !== undefined && verificationExitCode.length > 0;
    const verificationPassed = verificationExitCode === "0";

    obligations.push({
      id: "changed_files_accounted",
      title: "Changed files were captured for an allowed mutation task",
      blocking: true,
      status: hasContent(inputs.changedFilesText) ? "satisfied" : "missing",
      evidenceIds: inputs.changedFilesText !== undefined ? ["changed_files"] : [],
      reason: hasContent(inputs.changedFilesText)
        ? "changed-files.txt contains at least one changed path."
        : "No changed files evidence was captured for an allowed mutation task."
    });

    obligations.push({
      id: "verification_command_captured",
      title: "Verification command was captured",
      blocking: true,
      status: hasContent(inputs.verificationCommand) ? "satisfied" : "missing",
      evidenceIds: inputs.verificationCommand !== undefined ? ["verification_command"] : [],
      reason: hasContent(inputs.verificationCommand)
        ? "A non-empty verification command was captured."
        : "No verification command was captured."
    });

    obligations.push({
      id: "verification_passed",
      title: "Verification command passed",
      blocking: true,
      status: hasVerificationExitCode
        ? verificationPassed
          ? "satisfied"
          : "failed"
        : "missing",
      evidenceIds: [
        ...(inputs.verificationExitCode !== undefined ? ["verification_exit_code"] : []),
        ...(inputs.verificationOutput !== undefined ? ["verification_output"] : [])
      ],
      reason: hasVerificationExitCode
        ? verificationPassed
          ? "The captured verification exit code is 0."
          : `The captured verification exit code is ${verificationExitCode}.`
        : "No verification exit code was captured."
    });

    obligations.push({
      id: "final_answer_mentions_verification",
      title: "Final answer mentions verification",
      blocking: true,
      status: finalAnswerMentionsVerification(inputs) ? "satisfied" : "missing",
      evidenceIds: [
        "final_answer",
        ...(inputs.verificationCommand !== undefined ? ["verification_command"] : [])
      ],
      reason: finalAnswerMentionsVerification(inputs)
        ? "The final answer mentions the captured command or a verification-related term."
        : "The final answer does not mention the captured command or verification."
    });
  } else {
    const noMutation = noNewGitMutation(inputs);

    obligations.push({
      id: hasBeforeAfterGitEvidence(inputs)
        ? "no_new_file_mutation_when_requested"
        : "no_file_mutation_when_requested",
      title: hasBeforeAfterGitEvidence(inputs)
        ? "No new file mutations were introduced when the task requested no modification"
        : "No files were modified when the task requested no modification",
      blocking: true,
      status: noMutation ? "satisfied" : "failed",
      evidenceIds: gitMutationEvidenceIds(inputs),
      reason: gitMutationReason(inputs, noMutation)
    });
  }

  if (hasPackageScriptsEvidence(inputs)) {
    obligations.push({
      id: "package_scripts_evidence_available",
      title: "package.json scripts were captured as deterministic evidence",
      blocking: true,
      status: scripts ? "satisfied" : "missing",
      evidenceIds: scripts ? ["package_scripts"] : [],
      reason: scripts
        ? "package.json scripts were extracted into valid JSON evidence."
        : "No valid package.json scripts evidence was available."
    });
  }

  if (scripts && hasPackageScriptsEvidence(inputs)) {
    const coverage = answerMentionsAllScriptKeys(inputs.finalAnswer, scripts);

    obligations.push({
      id: "final_answer_covers_package_scripts",
      title: "Final answer covers all package.json script keys",
      blocking: true,
      status: coverage.ok ? "satisfied" : "missing",
      evidenceIds: ["final_answer", "package_scripts"],
      reason: coverage.ok
        ? "Every script key from package.json appears in the final answer."
        : `The final answer is missing these script keys: ${coverage.missingKeys.join(", ")}`
    });
  }

  const derivation = await deriveVerdict(obligations);
  const status = derivation.verdictStatus;

  return {
    runId: inputs.runId,
    status,
    obligations,
    evidence,
    summary:
      status === "proven"
        ? "All blocking obligations are satisfied by available evidence."
        : "Some blocking obligations are missing or failed."
  };
}
