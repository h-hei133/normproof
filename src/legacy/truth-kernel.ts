import type { Evidence, Obligation, Verdict, RunInputs, EvidencePointer, EvidenceContentReader } from "../contracts/base/types.js";
import { deriveVerdict } from "../core/verdict-aggregator.js";
import { readEvidenceContent } from "../contracts/base/interface-contracts.js";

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
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  return (
    has("git_status_before") &&
    has("git_status_after") &&
    has("git_diff_before") &&
    has("git_diff_after")
  );
}

async function evaluateNoNewGitMutation(inputs: RunInputs, reader: EvidenceContentReader): Promise<boolean> {
  if (hasBeforeAfterGitEvidence(inputs)) {
    const statusBefore = await readEvidenceContent(inputs, "git_status_before", reader, "evaluate_no_new_git_mutation");
    const statusAfter = await readEvidenceContent(inputs, "git_status_after", reader, "evaluate_no_new_git_mutation");
    const diffBefore = await readEvidenceContent(inputs, "git_diff_before", reader, "evaluate_no_new_git_mutation");
    const diffAfter = await readEvidenceContent(inputs, "git_diff_after", reader, "evaluate_no_new_git_mutation");
    return statusBefore === statusAfter && diffBefore === diffAfter;
  }
  const statusClean = await readEvidenceContent(inputs, "git_status", reader, "evaluate_no_new_git_mutation");
  const diffClean = await readEvidenceContent(inputs, "git_diff", reader, "evaluate_no_new_git_mutation");
  return isGitClean(statusClean) && isDiffEmpty(diffClean);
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

function gitMutationReason(inputs: RunInputs, noMutation: boolean): string {
  if (noMutation) {
    return hasBeforeAfterGitEvidence(inputs)
      ? "Git status before matches git status after."
      : "Git status and git diff show no modifications.";
  }
  return hasBeforeAfterGitEvidence(inputs)
    ? "File mutations were introduced under a no-modification task."
    : "The repository has changes and no before/after baseline was available.";
}

function parseScripts(packageScriptsJson: string | undefined): Record<string, string> | null {
  if (!hasContent(packageScriptsJson)) return null;

  try {
    const parsed = JSON.parse(packageScriptsJson);
    if (!parsed || typeof parsed !== "object") return null;

    const scripts = parsed as Record<string, unknown>;
    const normalized: Record<string, string> = {};

    for (const [key, value] of Object.entries(scripts)) {
      if (typeof value !== "string") return null;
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

export async function evaluateRun(inputs: RunInputs, reader: EvidenceContentReader): Promise<Verdict> {
  return evaluateRunInternal(inputs, reader);
}

async function evaluateRunInternal(inputs: RunInputs, reader: EvidenceContentReader): Promise<Verdict> {
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  const size = (key: string): number => inputs.evidences?.[key]?.byteSize ?? 0;

  const packageScriptsText = await readEvidenceContent(inputs, "package_scripts", reader, "evaluate_run_internal");
  const scripts = parseScripts(packageScriptsText);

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

  if (has("package_scripts")) {
    evidence.push({
      id: "package_scripts",
      kind: "deterministic_package_json_scripts",
      path: "evidence/package-scripts.json",
      authority: "A0",
      summary: "package.json scripts extracted by a deterministic command."
    });
  }

  if (has("changed_files")) {
    evidence.push({
      id: "changed_files",
      kind: "changed_files",
      path: "evidence/changed-files.txt",
      authority: "A0",
      summary: "Files changed by the host run."
    });
  }

  if (has("verification_command")) {
    evidence.push({
      id: "verification_command",
      kind: "verification_command",
      path: "evidence/verification-command.txt",
      authority: "A0",
      summary: "Verification command captured by the harness."
    });
  }

  if (has("verification_output")) {
    evidence.push({
      id: "verification_output",
      kind: "verification_output",
      path: "evidence/verification-output.txt",
      authority: "A0",
      summary: "Verification stdout and stderr captured by the harness."
    });
  }

  if (has("verification_exit_code")) {
    evidence.push({
      id: "verification_exit_code",
      kind: "verification_exit_code",
      path: "evidence/verification-exit-code.txt",
      authority: "A0",
      summary: "Verification command exit code captured by the harness."
    });
  }

  if (has("verification_runs")) {
    evidence.push({
      id: "verification_runs",
      kind: "verification_runs",
      path: "evidence/verification-runs.json",
      authority: "A0",
      summary: "Structured verification command runs captured by the harness."
    });
  }

  const obligations: Obligation[] = [];

  let finalAnswerPresent = has("host_final_answer") && size("host_final_answer") > 0;
  if (finalAnswerPresent) {
    const text = await readEvidenceContent(inputs, "host_final_answer", reader, "evaluate_run_internal");
    if (text.trim().length === 0) {
      finalAnswerPresent = false;
    }
  }

  obligations.push({
    id: "final_answer_exists",
    title: "Host produced a final answer",
    blocking: true,
    status: finalAnswerPresent ? "satisfied" : "missing",
    evidenceIds: finalAnswerPresent ? ["final_answer"] : [],
    reason: finalAnswerPresent
      ? "A non-empty final answer was captured."
      : "No final answer was captured."
  });

  if (inputs.taskAllowsMutation) {
    const exitCodeText = has("verification_exit_code") ? (await readEvidenceContent(inputs, "verification_exit_code", reader, "evaluate_run_internal")).trim() : "";
    const hasVerificationExitCode = has("verification_exit_code") && exitCodeText.length > 0;
    const verificationPassed = exitCodeText === "0";

    const changedFilesPresent = has("changed_files") && size("changed_files") > 0;
    obligations.push({
      id: "changed_files_accounted",
      title: "Changed files were captured for an allowed mutation task",
      blocking: true,
      status: changedFilesPresent ? "satisfied" : "missing",
      evidenceIds: has("changed_files") ? ["changed_files"] : [],
      reason: changedFilesPresent
        ? "changed-files.txt contains at least one changed path."
        : "No changed files evidence was captured for an allowed mutation task."
    });

    const commandPresent = has("verification_command") && size("verification_command") > 0;
    obligations.push({
      id: "verification_command_captured",
      title: "Verification command was captured",
      blocking: true,
      status: commandPresent ? "satisfied" : "missing",
      evidenceIds: has("verification_command") ? ["verification_command"] : [],
      reason: commandPresent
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
        ...(has("verification_exit_code") ? ["verification_exit_code"] : []),
        ...(has("verification_output") ? ["verification_output"] : [])
      ],
      reason: hasVerificationExitCode
        ? verificationPassed
          ? "The captured verification exit code is 0."
          : `The captured verification exit code is ${exitCodeText}.`
        : "No verification exit code was captured."
    });

    const finalAnswerText = await readEvidenceContent(inputs, "host_final_answer", reader, "evaluate_run_internal");
    const verificationCommandText = await readEvidenceContent(inputs, "verification_command", reader, "evaluate_run_internal");
    const firstWord = verificationCommandText.trim().split(/\s+/)[0]?.toLowerCase();
    const verificationTerms = ["test", "typecheck", "build", "验证", "测试"];
    const answerLower = finalAnswerText.toLowerCase();
    const finalAnswerMentionsVerification =
      (firstWord !== undefined && firstWord.length > 0 && answerLower.includes(firstWord)) ||
      verificationTerms.some((term) => answerLower.includes(term));

    obligations.push({
      id: "final_answer_mentions_verification",
      title: "Final answer mentions verification",
      blocking: true,
      status: finalAnswerMentionsVerification ? "satisfied" : "missing",
      evidenceIds: [
        "final_answer",
        ...(has("verification_command") ? ["verification_command"] : [])
      ],
      reason: finalAnswerMentionsVerification
        ? "The final answer mentions the captured command or a verification-related term."
        : "The final answer does not mention the captured command or verification."
    });
  } else {
    const noMutation = await evaluateNoNewGitMutation(inputs, reader);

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

  if (has("package_scripts")) {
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

  const finalAnswerText = await readEvidenceContent(inputs, "host_final_answer", reader, "evaluate_run_internal");
  if (scripts && has("package_scripts")) {
    const coverage = answerMentionsAllScriptKeys(finalAnswerText, scripts);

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
