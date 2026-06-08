import type { Evidence, Obligation, Verdict } from "./types.js";

export type RunInputs = {
  runId: string;
  taskText: string;
  finalAnswer: string;

  // v0.1 post-only evidence
  gitStatus: string;
  gitDiff: string;

  // v0.2 before/after evidence
  gitStatusBeforePorcelain?: string;
  gitStatusAfterPorcelain?: string;
  gitDiffBefore?: string;
  gitDiffAfter?: string;

  packageScriptsJson?: string;
};

function hasContent(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function isGitClean(gitStatus: string): boolean {
  return gitStatus.includes("nothing to commit, working tree clean");
}

function isDiffEmpty(gitDiff: string): boolean {
  return gitDiff.trim().length === 0;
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
  finalAnswer: string,
  scripts: Record<string, string>
): {
  ok: boolean;
  missingKeys: string[];
} {
  const keys = Object.keys(scripts);
  const missingKeys = keys.filter((key) => !finalAnswer.includes(key));

  return {
    ok: missingKeys.length === 0,
    missingKeys
  };
}

export function evaluateRun(inputs: RunInputs): Verdict {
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

  if (scripts) {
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
  } else {
    obligations.push({
      id: "final_answer_covers_package_scripts",
      title: "Final answer covers all package.json script keys",
      blocking: true,
      status: "missing",
      evidenceIds: ["final_answer"],
      reason: "Coverage cannot be checked without deterministic package.json scripts evidence."
    });
  }

  const blockingProblems = obligations.filter(
    (obligation) => obligation.blocking && obligation.status !== "satisfied"
  );

  const anySatisfied = obligations.some((obligation) => obligation.status === "satisfied");
  const anyFailed = obligations.some((obligation) => obligation.status === "failed");

  const status: Verdict["status"] =
    blockingProblems.length === 0
      ? "proven"
      : anyFailed
        ? "failed"
        : anySatisfied
          ? "partial"
          : "not_proven";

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
