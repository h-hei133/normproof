import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";
import { readEvidenceContent } from "../../../contracts/base/interface-contracts.js";
import { isPathAllowed } from "../../../utils/wildcard-matcher.js";
import { isEvidencePresent } from "../../../core/evidence-helpers.js";

// Git mutation helpers for no-mutation policy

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

// Exported closure checks

export async function evaluateMutationPolicy(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const includePatterns = task.constraints?.includePatterns;
  const excludePatterns = task.constraints?.excludePatterns;
  const hasWildcards = (includePatterns && includePatterns.length > 0) ||
                       (excludePatterns && excludePatterns.length > 0);

  if (hasWildcards && isEvidencePresent(inputs, "changed_files")) {
    const changedFilesText = await readEvidenceContent(inputs, "changed_files", reader, "evaluate_mutation_policy");
    const changedFiles = changedFilesText.split("\n").map(l => l.trim()).filter(l => l.length > 0);
    const violations = changedFiles.filter(f => !isPathAllowed(f, includePatterns, excludePatterns));
    if (violations.length > 0) {
      const violationList = violations.map((v) => `"${v}"`).join(", ");
      const msg = `File mutation(s) ${violationList} violate wildcard path patterns constraints.`;
      return {
        status: "failed",
        evidenceIds: ["changed_files"],
        reason: msg,
        proofGap: {
          kind: "unauthorized_mutation",
          reason: msg,
          requiredEvidenceId: "changed_files"
        }
      };
    }
  }

  if (task.allowsMutation) {
    return evaluateControlledMutationEvidence(_compiled, inputs, task, reader);
  }

  return evaluateNoNewFileMutationWhenMutationForbidden(_compiled, inputs, task, reader);
}

export async function evaluateChangedFilesAccounted(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const present = isEvidencePresent(inputs, "changed_files");
  return {
    status: present ? "satisfied" : "missing",
    evidenceIds: present ? ["changed_files"] : [],
    reason: present
      ? "changed-files.txt contains at least one changed path."
      : "No changed files evidence was captured for an allowed mutation task."
  };
}

export async function evaluateVerificationCommandCaptured(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const present = isEvidencePresent(inputs, "verification_command");
  return {
    status: present ? "satisfied" : "missing",
    evidenceIds: present ? ["verification_command"] : [],
    reason: present
      ? "A verification command was captured."
      : "No verification command was captured."
  };
}

export async function evaluateNoNewFileMutationWhenMutationForbidden(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  const hasBeforeAfter = has("git_status_before") && has("git_status_after") && has("git_diff_before") && has("git_diff_after");
  const hasClean = has("git_status") && has("git_diff");

  if (!hasBeforeAfter && !hasClean) {
    return {
      status: "missing",
      evidenceIds: [],
      reason: "No git status or git diff evidence was captured.",
      proofGap: {
        kind: "missing_evidence",
        reason: "No git status or git diff evidence was captured.",
        requiredEvidenceIds: ["git_status", "git_diff", "git_status_before", "git_status_after", "git_diff_before", "git_diff_after"]
      }
    };
  }

  const noMutation = await evaluateNoNewGitMutation(inputs, reader);
  const beforeAfter = hasBeforeAfterGitEvidence(inputs);

  return {
    status: noMutation ? "satisfied" : "failed",
    evidenceIds: gitMutationEvidenceIds(inputs),
    reason: gitMutationReason(inputs, noMutation),
    proofGap: noMutation ? undefined : {
      kind: beforeAfter ? "unexpected_mutation" : "mutation_not_accounted",
      reason: gitMutationReason(inputs, noMutation),
      requiredEvidenceIds: beforeAfter
        ? ["git_status_before", "git_status_after", "git_diff_before", "git_diff_after"]
        : ["git_status", "git_diff"]
    }
  };
}

export async function evaluateControlledMutationEvidence(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const hasChangedFiles = isEvidencePresent(inputs, "changed_files");
  const hasVerificationCommand = isEvidencePresent(inputs, "verification_command");
  const hasVerificationExitCode = isEvidencePresent(inputs, "verification_exit_code");
  const satisfied = hasChangedFiles && hasVerificationCommand && hasVerificationExitCode;

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      ...(isEvidencePresent(inputs, "changed_files") ? ["changed_files"] : []),
      ...(isEvidencePresent(inputs, "verification_command") ? ["verification_command"] : []),
      ...(isEvidencePresent(inputs, "verification_exit_code") ? ["verification_exit_code"] : [])
    ],
    reason: satisfied
      ? "Changed files, verification command, and verification exit code were captured."
      : "Controlled mutation requires changed files, verification command, and verification exit code evidence."
  };
}
