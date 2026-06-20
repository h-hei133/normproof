import type { RunInputs, EvidenceContentReader } from "../contracts/types.js";
import type { TaskManifest, VerificationCommand } from "../manifest/task-manifest.js";
import { isPathAllowed } from "../utils/wildcard-matcher.js";
import { readEvidenceContent, readEvidenceContentTyped } from "../contracts/interface-contracts.js";
import type { CompiledObligation, CompiledProofGap, EvaluatedObligation, VerificationCommandBinding, VerificationCommandMatch } from "./compiled-obligations.js";
import type { ProofGapKind } from "../core/proof-gaps.js";
import { isEvidencePresent } from "../core/evidence-helpers.js";

export type ParsedVerificationRun = {
  evidenceId: string;
  index: number;
  command: string[];
  commandText: string;
  normalizedCommand: string;
  output?: string;
  exitCode?: number;
};

export type ClosureEvaluator = (
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
) => Promise<EvaluatedObligation>;

// Parsing Helpers

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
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
    return value as string[];
  }
  if (hasContent(commandText)) {
    return commandText.trim().split(/\s+/).filter(Boolean);
  }
  return [];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeEvidenceCommandText(command: string): string {
  return command.trim().replace(/\s+/g, " ");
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

// Verification Command Matching Helpers

function commandText(cmd: VerificationCommand): string {
  return cmd.join(" ");
}

function normalizeCommandText(cmdText: string): string {
  return cmdText.trim().replace(/\s+/g, " ");
}

function bindingProofGap(kind: ProofGapKind, reason: string): CompiledProofGap {
  return { kind, reason };
}

function bindingFromMatchedRun(declaredCommand: string, run: ParsedVerificationRun): VerificationCommandBinding {
  const hasExitCode = run.exitCode !== undefined;
  const exitCode = run.exitCode ?? -1;
  const passed = hasExitCode && exitCode === 0;

  return {
    declaredCommand,
    evidenceId: run.evidenceId,
    capturedCommand: run.commandText,
    bindingStatus: hasExitCode ? (passed ? "bound" : "failed") : "missing",
    matched: true,
    ...(hasExitCode ? { exitCode: String(exitCode) } : {}),
    proofGap: hasExitCode
      ? (passed
          ? undefined
          : bindingProofGap(
              "verification_failed",
              `Verification command "${run.commandText}" failed with exit code ${exitCode}.`
            ))
      : bindingProofGap(
          "missing_verification_exit_code",
          `Verification command "${run.commandText}" did not capture an exit code.`
        ),
    outputCaptured: run.output !== undefined,
    reason: hasExitCode
      ? (passed
          ? `Verification command "${run.commandText}" passed successfully.`
          : `Verification command "${run.commandText}" failed with exit code ${exitCode}.`)
      : `Verification command "${run.commandText}" did not capture an exit code.`
  };
}

function capturedCommandText(capturedCommandText: string | undefined): string | undefined {
  if (!hasContent(capturedCommandText)) return undefined;
  return capturedCommandText.trim();
}

function verificationEvidenceIds(inputs: RunInputs): string[] {
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  return [
    ...(has("verification_command") ? ["verification_command"] : []),
    ...(has("verification_exit_code") ? ["verification_exit_code"] : []),
    ...(has("verification_output") ? ["verification_output"] : [])
  ];
}

function bindingForMissingDeclaredCommand(
  declaredCommand: string,
  capturedCommand: string | undefined,
  normalizedCapturedCommand: string | undefined,
  totalDeclaredCount: number
): VerificationCommandBinding {
  const reason =
    capturedCommand !== undefined
      ? `Captured verification command "${capturedCommand}" does not match task.json declared command "${declaredCommand}".`
      : `No verification evidence was captured to bind to declared command "${declaredCommand}".`;

  const kind =
    capturedCommand !== undefined
      ? (totalDeclaredCount === 1
          ? "captured_command_mismatch"
          : "declared_command_not_executed")
      : "missing_verification_command";

  return {
    declaredCommand,
    capturedCommand,
    normalizedCapturedCommand,
    matched: false,
    bindingStatus: "missing",
    proofGap: bindingProofGap(kind as ProofGapKind, reason),
    outputCaptured: false,
    reason
  };
}

export async function verificationCommandMatch(
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<VerificationCommandMatch | undefined> {
  if (!task.verification.required) return undefined;

  const declaredCommands = task.verification.commands.map(commandText);
  const runsJson = await readEvidenceContent(inputs, "verification_runs", reader, "verification_command_match");
  const verificationRuns = parseVerificationRunsEvidence(runsJson);

  if (verificationRuns.length > 0) {
    const capturedCommand = verificationRuns.map((run) => run.commandText).join("; ");
    const commandBindings: VerificationCommandBinding[] = declaredCommands.map((declaredCommand) => {
      const run = verificationRuns.find((candidate) => candidate.normalizedCommand === declaredCommand);
      return run
        ? bindingFromMatchedRun(declaredCommand, run)
        : bindingForMissingDeclaredCommand(declaredCommand, capturedCommand, capturedCommand, declaredCommands.length);
    });

    const matched = commandBindings.every((binding) => binding.matched);
    const allDeclaredCommandsPassed = commandBindings.every((binding) => binding.bindingStatus === "bound");
    const firstFailed = commandBindings.find((binding) => binding.bindingStatus === "failed");
    const firstMissing = commandBindings.find((binding) => binding.bindingStatus === "missing");
    const firstMismatched = commandBindings.find((binding) => binding.bindingStatus === "mismatched");

    const proofGap = allDeclaredCommandsPassed
      ? undefined
      : firstFailed?.proofGap ?? firstMissing?.proofGap ?? firstMismatched?.proofGap;

    return {
      declaredCommands,
      capturedCommand,
      normalizedCapturedCommand: capturedCommand,
      matched,
      allDeclaredCommandsPassed,
      commandBindings,
      ...(declaredCommands.length === 1 && commandBindings[0]?.matched
        ? { matchedDeclaredCommand: declaredCommands[0] }
        : {}),
      ...(proofGap ? { proofGap } : {})
    };
  }

  // Fallback to legacy single command check
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  const cmdText = await readEvidenceContent(inputs, "verification_command", reader, "verification_command_match");
  const capturedCommand = capturedCommandText(cmdText);
  const normalizedCapturedCommand =
    capturedCommand !== undefined ? normalizeCommandText(capturedCommand) : undefined;

  const outputText = await readEvidenceContent(inputs, "verification_output", reader, "verification_command_match");
  const exitCodeText = await readEvidenceContent(inputs, "verification_exit_code", reader, "verification_command_match");
  const exitCodeTrimmed = exitCodeText.trim();
  const hasExitCode = exitCodeTrimmed.length > 0;

  const matched =
    normalizedCapturedCommand !== undefined &&
    declaredCommands.includes(normalizedCapturedCommand);

  const commandBindings: VerificationCommandBinding[] = declaredCommands.map((declaredCommand) => {
    if (matched && normalizedCapturedCommand === declaredCommand) {
      return bindingFromMatchedRun(declaredCommand, {
        evidenceId: "verification_command",
        index: 0,
        command: capturedCommand?.split(/\s+/).filter(Boolean) ?? [],
        commandText: capturedCommand ?? declaredCommand,
        normalizedCommand: normalizedCapturedCommand,
        ...(has("verification_output") ? { output: outputText } : {}),
        ...(hasExitCode ? { exitCode: Number.parseInt(exitCodeTrimmed, 10) } : {})
      });
    }
    return bindingForMissingDeclaredCommand(
      declaredCommand,
      capturedCommand,
      normalizedCapturedCommand,
      declaredCommands.length
    );
  });

  const allDeclaredCommandsPassed = commandBindings.every((binding) => binding.bindingStatus === "bound");
  const firstFailed = commandBindings.find((binding) => binding.bindingStatus === "failed");
  const firstMissing = commandBindings.find((binding) => binding.bindingStatus === "missing");
  const firstMismatched = commandBindings.find((binding) => binding.bindingStatus === "mismatched");

  let proofGap = allDeclaredCommandsPassed
    ? undefined
    : firstFailed?.proofGap ?? firstMissing?.proofGap ?? firstMismatched?.proofGap;

  if (!proofGap && matched) {
    const hasVerificationOutput = !!inputs.evidences?.["verification_output"]?.present;
    if (!hasVerificationOutput) {
      proofGap = bindingProofGap("missing_verification_output", "Verification output was not captured.");
    } else if (!hasExitCode) {
      proofGap = bindingProofGap("missing_verification_exit_code", "Verification exit code was not captured.");
    }
  }

  return {
    declaredCommands,
    capturedCommand,
    normalizedCapturedCommand,
    matched,
    matchedDeclaredCommand: matched ? normalizedCapturedCommand : undefined,
    allDeclaredCommandsPassed,
    commandBindings,
    ...(proofGap ? { proofGap } : {})
  };
}

async function finalAnswerMentionsVerification(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<boolean> {
  const finalAnswerText = await readEvidenceContent(inputs, "host_final_answer", reader, "final_answer_mentions_verification");
  if (!hasContent(finalAnswerText)) return false;

  const finalAnswer = finalAnswerText.toLowerCase();
  const verificationCommandText = await readEvidenceContent(inputs, "verification_command", reader, "final_answer_mentions_verification");
  const firstCommandWord = verificationCommandText.trim().split(/\s+/)[0]?.toLowerCase();
  const verificationTerms = ["test", "typecheck", "build", "验证", "测试"];

  return (
    (firstCommandWord !== undefined && firstCommandWord.length > 0 && finalAnswer.includes(firstCommandWord)) ||
    verificationTerms.some((term) => finalAnswer.includes(term))
  );
}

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

// Specific Closure Evaluators

export async function evaluateFinalAnswerExists(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readEvidenceContentTyped(inputs, "host_final_answer", reader, "final_answer_exists");

  if (readResult.status === "loaded" && readResult.content) {
    const satisfied = readResult.content.trim().length > 0;
    return {
      status: satisfied ? "satisfied" : "missing",
      evidenceIds: ["final_answer"],
      reason: satisfied ? "A non-empty final answer was captured." : "No final answer was captured."
    };
  }

  // Handle errors
  const err = readResult.error ?? "missing";
  let reason = "No final answer was captured.";
  if (readResult.status === "oversized") {
    reason = "Final answer evidence is oversized.";
  } else if (readResult.status === "unreadable") {
    reason = `Failed to read final answer evidence: ${err}`;
  }

  return {
    status: "missing",
    evidenceIds: [],
    reason
  };
}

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
          reason: msg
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

export async function evaluateVerificationPassed(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const match = await verificationCommandMatch(inputs, task, reader);
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  if (match?.proofGap) {
    return {
      status: match.proofGap.kind === "verification_failed" ? "failed" : "missing",
      evidenceIds: verificationEvidenceIds(inputs),
      reason: match.proofGap.reason,
      proofGap: match.proofGap
    };
  }

  const readResult = await readEvidenceContentTyped(inputs, "verification_exit_code", reader, "evaluate_verification_passed");

  if (readResult.status === "loaded" && readResult.content) {
    const exitCodeText = readResult.content.trim();
    const verificationPassed = exitCodeText === "0";
    return {
      status: verificationPassed ? "satisfied" : "failed",
      evidenceIds: [
        "verification_exit_code",
        ...(has("verification_output") ? ["verification_output"] : [])
      ],
      reason: verificationPassed
        ? "The captured verification exit code is 0."
        : `The captured verification exit code is ${exitCodeText}.`,
      proofGap: verificationPassed
        ? undefined
        : { kind: "verification_failed", reason: `The captured verification exit code is ${exitCodeText}.` }
    };
  }

  // Handle errors
  const err = readResult.error ?? "missing";
  let reason = "No verification exit code was captured.";
  let kind: ProofGapKind = "missing_verification_exit_code";
  if (readResult.status === "oversized") {
    reason = "Verification exit code evidence is oversized.";
    kind = "oversized_file";
  } else if (readResult.status === "unreadable") {
    reason = `Failed to read verification exit code evidence: ${err}`;
    kind = "unreadable_file";
  }

  return {
    status: "missing",
    evidenceIds: [],
    reason,
    proofGap: { kind, reason }
  };
}

export async function evaluateFinalAnswerMentionsVerification(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const satisfied = await finalAnswerMentionsVerification(inputs, reader);
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      "final_answer",
      ...(has("verification_command") ? ["verification_command"] : [])
    ],
    reason: satisfied
      ? "The final answer mentions the captured command or a verification-related term."
      : "The final answer does not mention the captured command or verification."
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
        reason: "No git status or git diff evidence was captured."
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
      reason: gitMutationReason(inputs, noMutation)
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
    proofGap: { kind, reason }
  };
}

export async function evaluateManifestVerificationExecuted(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const match = await verificationCommandMatch(inputs, task, reader);
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  const evidenceIds = [
    ...(has("verification_command") ? ["verification_command"] : []),
    ...(has("verification_exit_code") ? ["verification_exit_code"] : []),
    ...(has("verification_output") ? ["verification_output"] : [])
  ];

  if (!match) {
    return {
      status: "missing",
      evidenceIds,
      reason: "No verification commands matching task.json were executed."
    };
  }

  const isFailedCase = match.proofGap?.kind === "verification_failed";
  return {
    status: match.allDeclaredCommandsPassed ? "satisfied" : (isFailedCase ? "failed" : "missing"),
    evidenceIds,
    reason: match.allDeclaredCommandsPassed
      ? "The captured verification command matches task.json and exited with code 0."
      : isFailedCase
        ? `Verification command failed with proof gap: ${match.proofGap?.reason}.`
        : match.proofGap
          ? `Verification evidence was captured but did not pass all checks: ${match.proofGap.reason}.`
          : "Verification evidence was captured but did not pass all checks.",
    proofGap: match.proofGap
  };
}

export async function evaluateEvidencePresenceOnly(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const evidenceIds = compiled.requiredEvidence;
  const missingEvidence: string[] = [];
  const presentEvidence: string[] = [];

  for (const evId of evidenceIds) {
    const isPresent = isEvidencePresent(inputs, evId);
    if (isPresent) {
      presentEvidence.push(evId);
    } else {
      missingEvidence.push(evId);
    }
  }

  if (missingEvidence.length > 0) {
    return {
      status: "missing",
      evidenceIds: presentEvidence,
      reason: `Required evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`,
      proofGap: {
        kind: "missing_evidence",
        reason: `Required evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`
      }
    };
  }

  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  if (evidenceIds.includes("verification_exit_code") && has("verification_exit_code")) {
    const exitCodeText = (await readEvidenceContent(inputs, "verification_exit_code", reader, "evaluate_compiled_obligation")).trim();
    if (exitCodeText !== "0") {
      return {
        status: "failed",
        evidenceIds: presentEvidence,
        reason: `Verification failed with exit code ${exitCodeText}.`,
        proofGap: {
          kind: "verification_failed",
          reason: `Verification failed with exit code ${exitCodeText}.`
        }
      };
    }
  }

  return {
    status: "satisfied",
    evidenceIds: presentEvidence,
    reason: `Required evidence [${evidenceIds.join(", ")}] for ${compiled.id} is present.`
  };
}

export async function evaluateGenericEvidenceRules(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  return evaluateEvidencePresenceOnly(compiled, inputs, task, reader);
}

export const CLOSURE_EVALUATORS: Record<string, ClosureEvaluator> = {
  final_answer_exists: evaluateFinalAnswerExists,
  mutation_policy_respected: evaluateMutationPolicy,
  changed_files_accounted: evaluateChangedFilesAccounted,
  verification_command_captured: evaluateVerificationCommandCaptured,
  verification_passed: evaluateVerificationPassed,
  final_answer_mentions_verification: evaluateFinalAnswerMentionsVerification,
  no_new_file_mutation_when_mutation_forbidden: evaluateNoNewFileMutationWhenMutationForbidden,
  controlled_mutation_evidence_present: evaluateControlledMutationEvidence,
  package_scripts_evidence_available: evaluatePackageScriptsEvidence,
  manifest_verification_executed: evaluateManifestVerificationExecuted,
  generic_evidence_rules: evaluateGenericEvidenceRules,
  evidence_presence_only: evaluateEvidencePresenceOnly
};
