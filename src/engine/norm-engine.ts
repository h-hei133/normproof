import type {
  CompiledObligation,
  CompiledObligationDocument,
  CompiledProofGap,
  VerificationCommandBinding,
  VerificationCommandMatch
} from "./compiled-obligations.js";
import { parseVerificationRunsEvidence } from "../core/evidence-registry.js";
import type { NormObligationTemplate, NormProfile } from "../manifest/norm-profile.js";
import type { ProofGap } from "../core/proof-gaps.js";
import type { TaskManifest, VerificationCommand } from "../manifest/task-manifest.js";
import { evaluateRun, normalizeRunInputs, type RunInputs } from "../legacy/truth-kernel.js";
import type { Evidence, Obligation, ObligationStatus, Verdict } from "../contracts/types.js";
import { deriveVerdict } from "../core/verdict-aggregator.js";
import { isPathAllowed } from "../utils/wildcard-matcher.js";
type EvaluatedObligation = {
  status: ObligationStatus;
  evidenceIds: string[];
  reason: string;
  proofGap?: CompiledProofGap;
};

export type EvaluatedCompiledRun = {
  verdict: Verdict;
  compiledObligations: CompiledObligationDocument;
};

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function firstCommandWord(command: string | undefined): string | undefined {
  return command?.trim().split(/\s+/)[0]?.toLowerCase();
}

function finalAnswerMentionsVerification(inputs: RunInputs): boolean {
  if (!hasContent(inputs.finalAnswer)) return false;

  const finalAnswer = inputs.finalAnswer.toLowerCase();
  const commandWord = firstCommandWord(inputs.verificationCommand);
  const verificationTerms = ["test", "typecheck", "build", "验证", "测试"];

  return (
    (commandWord !== undefined && commandWord.length > 0 && finalAnswer.includes(commandWord)) ||
    verificationTerms.some((term) => finalAnswer.includes(term))
  );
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

function commandText(command: VerificationCommand): string {
  return normalizeCommandText(command.join(" "));
}

function normalizeCommandText(command: string): string {
  return command.trim().replace(/\s+/g, " ");
}

function capturedCommandText(command: string | undefined): string | undefined {
  if (!hasContent(command)) return undefined;

  return (command as string).trim();
}

function declaredCommandMatches(manifest: TaskManifest, capturedCommand: string): boolean {
  const normalizedCaptured = normalizeCommandText(capturedCommand);

  return manifest.verification.commands.some((command) => commandText(command) === normalizedCaptured);
}

function verificationEvidenceIds(inputs: RunInputs): string[] {
  return [
    ...(inputs.verificationCommand !== undefined ? ["verification_command"] : []),
    ...(inputs.verificationOutput !== undefined ? ["verification_output"] : []),
    ...(inputs.verificationExitCode !== undefined ? ["verification_exit_code"] : []),
    ...(inputs.verificationRunsJson !== undefined ? ["verification_runs"] : [])
  ];
}

function bindingProofGap(kind: CompiledProofGap["kind"], reason: string): CompiledProofGap {
  return { kind, reason };
}

function bindingFromMatchedRun(
  declaredCommand: string,
  run: ReturnType<typeof parseVerificationRunsEvidence>[number]
): VerificationCommandBinding {
  const outputCaptured = hasContent(run.output);
  const exitCode =
    run.exitCode !== undefined ? String(run.exitCode) : undefined;

  if (!outputCaptured) {
    return {
      declaredCommand,
      evidenceId: run.evidenceId,
      capturedCommand: run.commandText,
      normalizedCapturedCommand: run.normalizedCommand,
      matched: true,
      bindingStatus: "missing",
      outputCaptured,
      ...(exitCode !== undefined ? { exitCode } : {}),
      reason: `The declared verification command "${declaredCommand}" executed, but verification output was not captured.`,
      proofGap: bindingProofGap(
        "missing_verification_output",
        `The declared verification command "${declaredCommand}" executed, but verification output was not captured.`
      )
    };
  }

  if (exitCode === undefined || exitCode.length === 0) {
    return {
      declaredCommand,
      evidenceId: run.evidenceId,
      capturedCommand: run.commandText,
      normalizedCapturedCommand: run.normalizedCommand,
      matched: true,
      bindingStatus: "missing",
      outputCaptured,
      reason: `The declared verification command "${declaredCommand}" executed, but verification exit code was not captured.`,
      proofGap: bindingProofGap(
        "missing_verification_exit_code",
        `The declared verification command "${declaredCommand}" executed, but verification exit code was not captured.`
      )
    };
  }

  if (exitCode !== "0") {
    return {
      declaredCommand,
      evidenceId: run.evidenceId,
      capturedCommand: run.commandText,
      normalizedCapturedCommand: run.normalizedCommand,
      matched: true,
      bindingStatus: "failed",
      exitCode,
      outputCaptured,
      reason: `The declared verification command "${declaredCommand}" exited with code ${exitCode}.`,
      proofGap: bindingProofGap(
        "verification_failed",
        `The declared verification command "${declaredCommand}" exited with code ${exitCode}.`
      )
    };
  }

  return {
    declaredCommand,
    evidenceId: run.evidenceId,
    capturedCommand: run.commandText,
    normalizedCapturedCommand: run.normalizedCommand,
    matched: true,
    bindingStatus: "bound",
    exitCode,
    outputCaptured,
    reason: `The declared verification command "${declaredCommand}" executed and exited with code 0.`
  };
}

function bindingForMissingDeclaredCommand(
  declaredCommand: string,
  capturedCommand: string | undefined,
  normalizedCapturedCommand: string | undefined,
  declaredCommandCount: number
): VerificationCommandBinding {
  const hasCapturedCommand = normalizedCapturedCommand !== undefined;
  const kind: CompiledProofGap["kind"] = hasCapturedCommand
    ? declaredCommandCount === 1
      ? "captured_command_mismatch"
      : "declared_command_not_executed"
    : "missing_verification_command";
  const reason = hasCapturedCommand
    ? declaredCommandCount === 1
      ? `Captured verification command "${normalizedCapturedCommand}" does not match task.json declared command "${declaredCommand}".`
      : `task.json declares verification command "${declaredCommand}", but no matching captured verification run executed.`
    : "task.json declares verification commands, but no verification command was captured.";

  return {
    declaredCommand,
    ...(capturedCommand !== undefined ? { capturedCommand } : {}),
    ...(normalizedCapturedCommand !== undefined ? { normalizedCapturedCommand } : {}),
    matched: false,
    bindingStatus: kind === "captured_command_mismatch" ? "mismatched" : "missing",
    outputCaptured: false,
    reason,
    proofGap: bindingProofGap(kind, reason)
  };
}

function verificationCommandMatch(inputs: RunInputs, task: TaskManifest): VerificationCommandMatch | undefined {
  if (task.verification.commands.length === 0) return undefined;

  const declaredCommands = task.verification.commands.map(commandText);
  const verificationRuns = parseVerificationRunsEvidence(inputs.verificationRunsJson);

  if (verificationRuns.length > 0) {
    const capturedCommand = verificationRuns.map((run) => run.commandText).join("; ");
    const commandBindings = declaredCommands.map((declaredCommand) => {
      const run = verificationRuns.find((candidate) => candidate.normalizedCommand === declaredCommand);

      return run
        ? bindingFromMatchedRun(declaredCommand, run)
        : bindingForMissingDeclaredCommand(declaredCommand, capturedCommand, capturedCommand, declaredCommands.length);
    });
    const proofGap = commandBindings.find((binding) => binding.proofGap)?.proofGap;
    const matched = commandBindings.every((binding) => binding.matched);
    const allDeclaredCommandsPassed = commandBindings.every((binding) => binding.bindingStatus === "bound");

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

  const capturedCommand = capturedCommandText(inputs.verificationCommand);
  const normalizedCapturedCommand =
    capturedCommand !== undefined ? normalizeCommandText(capturedCommand) : undefined;
  const commandBindings = declaredCommands.map((declaredCommand) => {
    if (normalizedCapturedCommand !== declaredCommand) {
      return bindingForMissingDeclaredCommand(
        declaredCommand,
        capturedCommand,
        normalizedCapturedCommand,
        declaredCommands.length
      );
    }

    return bindingFromMatchedRun(declaredCommand, {
      evidenceId: "verification_command",
      index: 0,
      command: capturedCommand?.split(/\s+/).filter(Boolean) ?? [],
      commandText: capturedCommand ?? declaredCommand,
      normalizedCommand: normalizedCapturedCommand,
      ...(inputs.verificationOutput !== undefined ? { output: inputs.verificationOutput } : {}),
      ...(hasContent(inputs.verificationExitCode)
        ? { exitCode: Number.parseInt((inputs.verificationExitCode as string).trim(), 10) }
        : {})
    });
  });
  const proofGap = commandBindings.find((binding) => binding.proofGap)?.proofGap;
  const matchedDeclaredCommand = commandBindings.find((binding) => binding.matched)?.declaredCommand;
  const matched = commandBindings.every((binding) => binding.matched);
  const allDeclaredCommandsPassed = commandBindings.every((binding) => binding.bindingStatus === "bound");

  return {
    declaredCommands,
    ...(capturedCommand !== undefined ? { capturedCommand } : {}),
    ...(normalizedCapturedCommand !== undefined ? { normalizedCapturedCommand } : {}),
    matched,
    ...(matchedDeclaredCommand !== undefined ? { matchedDeclaredCommand } : {}),
    allDeclaredCommandsPassed,
    commandBindings,
    ...(proofGap ? { proofGap } : {})
  };
}

function requiredWhenApplies(template: NormObligationTemplate, task: TaskManifest): boolean {
  switch (template.requiredWhen) {
    case "always":
      return true;
    case "task.allowsMutation == true":
      return task.allowsMutation;
    case "task.allowsMutation == false":
      return !task.allowsMutation;
    case "task.verification.commands.length > 0":
      return task.verification.commands.length > 0;
    case "task.mode == read_only":
      return task.mode === "read_only";
    case "task.mode == controlled_mutation":
      return task.mode === "controlled_mutation";
    case "task.goal includes package.json scripts":
      return task.goal.toLowerCase().includes("package.json scripts");
  }
}

function proofGapFor(status: ObligationStatus, reason: string): CompiledObligation["proofGap"] {
  if (status === "satisfied") return undefined;

  return {
    kind: status === "failed" ? "contradictory_evidence" : "missing_evidence",
    reason
  };
}

export function compileNormProfile(profile: NormProfile, task: TaskManifest): CompiledObligationDocument {
  const obligations = profile.obligationTemplates
    .filter((template) => requiredWhenApplies(template, task))
    .map(
      (template): CompiledObligation => ({
        id: template.id,
        templateId: template.id,
        title: template.title,
        source: "norm-profile",
        type: template.type,
        severity: template.severity,
        status: "missing",
        reason: "Compiled obligation has not been evaluated yet.",
        requiredWhen: template.requiredWhen,
        requiredEvidence: template.requiredEvidence,
        evidenceRefs: [],
        requiredAuthority: template.id === "final_answer_exists" ? "A4" : "A0",
        profile: {
          id: profile.id,
          version: profile.version
        }
      })
    );

  return {
    profile: {
      id: profile.id,
      version: profile.version
    },
    obligations,
    sourceSummary: {
      "norm-profile": obligations.length
    }
  };
}

function fromLegacy(legacyById: Map<string, Obligation>, ...ids: string[]): EvaluatedObligation {
  for (const id of ids) {
    const obligation = legacyById.get(id);

    if (obligation) {
      return {
        status: obligation.status,
        evidenceIds: obligation.evidenceIds,
        reason: obligation.reason
      };
    }
  }

  return {
    status: "missing",
    evidenceIds: [],
    reason: "No compatible legacy obligation was available for this compiled obligation."
  };
}

function evaluateVerificationPassed(inputs: RunInputs, task: TaskManifest): EvaluatedObligation {
  const match = verificationCommandMatch(inputs, task);

  if (match?.proofGap) {
    return {
      status: match.proofGap.kind === "verification_failed" ? "failed" : "missing",
      evidenceIds: verificationEvidenceIds(inputs),
      reason: match.proofGap.reason,
      proofGap: match.proofGap
    };
  }

  const verificationExitCode = inputs.verificationExitCode?.trim();
  const hasVerificationExitCode = verificationExitCode !== undefined && verificationExitCode.length > 0;
  const verificationPassed = verificationExitCode === "0";

  return {
    status: hasVerificationExitCode ? (verificationPassed ? "satisfied" : "failed") : "missing",
    evidenceIds: [
      ...(inputs.verificationExitCode !== undefined ? ["verification_exit_code"] : []),
      ...(inputs.verificationOutput !== undefined ? ["verification_output"] : [])
    ],
    reason: hasVerificationExitCode
      ? verificationPassed
        ? "The captured verification exit code is 0."
        : `The captured verification exit code is ${verificationExitCode}.`
      : "No verification exit code was captured.",
    proofGap:
      hasVerificationExitCode && !verificationPassed
        ? { kind: "verification_failed", reason: `The captured verification exit code is ${verificationExitCode}.` }
        : undefined
  };
}

function evaluateFinalAnswerMentionsVerification(inputs: RunInputs): EvaluatedObligation {
  const satisfied = finalAnswerMentionsVerification(inputs);

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      "final_answer",
      ...(inputs.verificationCommand !== undefined ? ["verification_command"] : [])
    ],
    reason: satisfied
      ? "The final answer mentions the captured command or a verification-related term."
      : "The final answer does not mention the captured command or verification."
  };
}

function evaluateControlledMutationEvidence(inputs: RunInputs): EvaluatedObligation {
  const hasChangedFiles = hasContent(inputs.changedFilesText);
  const hasVerificationCommand = hasContent(inputs.verificationCommand);
  const hasVerificationExitCode = hasContent(inputs.verificationExitCode);
  const satisfied = hasChangedFiles && hasVerificationCommand && hasVerificationExitCode;

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      ...(inputs.changedFilesText !== undefined ? ["changed_files"] : []),
      ...(inputs.verificationCommand !== undefined ? ["verification_command"] : []),
      ...(inputs.verificationExitCode !== undefined ? ["verification_exit_code"] : [])
    ],
    reason: satisfied
      ? "Changed files, verification command, and verification exit code were captured."
      : "Controlled mutation requires changed files, verification command, and verification exit code evidence."
  };
}

function evaluatePackageScriptsEvidence(inputs: RunInputs): EvaluatedObligation {
  const scripts = parseScripts(inputs.packageScriptsJson);

  return {
    status: scripts ? "satisfied" : "missing",
    evidenceIds: inputs.packageScriptsJson !== undefined ? ["package_scripts"] : [],
    reason: scripts
      ? "package.json scripts were extracted into valid JSON evidence."
      : "No valid package.json scripts evidence was available."
  };
}

function evaluateManifestVerificationExecuted(inputs: RunInputs, task: TaskManifest): EvaluatedObligation {
  const match = verificationCommandMatch(inputs, task);
  const evidenceIds = verificationEvidenceIds(inputs);

  if (!match) {
    return {
      status: "missing",
      evidenceIds,
      reason: "task.json does not declare verification commands for this obligation.",
      proofGap: {
        kind: "declared_command_not_executed",
        reason: "task.json does not declare verification commands for this obligation."
      }
    };
  }

  if (match.proofGap) {
    return {
      status: match.proofGap.kind === "verification_failed" ? "failed" : "missing",
      evidenceIds,
      reason: match.proofGap.reason,
      proofGap: match.proofGap
    };
  }

  return {
    status: "satisfied",
    evidenceIds,
    reason: declaredCommandMatches(task, inputs.verificationCommand ?? "")
      ? "The captured verification command matches task.json and exited with code 0."
      : "Verification evidence was captured and exited with code 0."
  };
}

function evaluateMutationPolicy(
  inputs: RunInputs,
  task: TaskManifest,
  legacyById: Map<string, Obligation>
): EvaluatedObligation {
  const includePatterns = task.constraints?.includePatterns;
  const excludePatterns = task.constraints?.excludePatterns;
  const hasWildcards = (includePatterns && includePatterns.length > 0) ||
                       (excludePatterns && excludePatterns.length > 0);

  if (hasWildcards && inputs.changedFilesText !== undefined) {
    const changedFiles = inputs.changedFilesText.split("\n").map(l => l.trim()).filter(l => l.length > 0);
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
    return evaluateControlledMutationEvidence(inputs);
  }

  return fromLegacy(
    legacyById,
    "no_new_file_mutation_when_requested",
    "no_file_mutation_when_requested"
  );
}

function isEvidencePresent(inputs: RunInputs, evId: string): boolean {
  switch (evId) {
    case "final_answer":
    case "host_final_answer":
      return hasContent(inputs.finalAnswer);
    case "git_status":
    case "git_status_before":
    case "git_status_after":
      return inputs.gitStatus !== undefined && inputs.gitStatus.trim().length > 0;
    case "git_diff":
    case "git_diff_before":
    case "git_diff_after":
      return inputs.gitDiff !== undefined;
    case "changed_files":
      return inputs.changedFilesText !== undefined && inputs.changedFilesText.trim().length > 0;
    case "verification_command":
      return hasContent(inputs.verificationCommand);
    case "verification_output":
      return hasContent(inputs.verificationOutput);
    case "verification_exit_code":
      return inputs.verificationExitCode !== undefined && inputs.verificationExitCode.trim().length > 0;
    case "package_scripts":
      return hasContent(inputs.packageScriptsJson);
    case "run_metadata":
      return hasContent(inputs.runMetadataJson);
    case "data_analysis_assertions":
      return hasContent(inputs.dataAnalysisAssertionsJson);
    case "claim_map":
      return hasContent(inputs.claimMapJson);
    default:
      return false;
  }
}

function evaluateCompiledObligation(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  legacyById: Map<string, Obligation>
): EvaluatedObligation {
  switch (compiled.id) {
    case "final_answer_exists":
      return fromLegacy(legacyById, "final_answer_exists");
    case "mutation_policy_respected":
      return evaluateMutationPolicy(inputs, task, legacyById);
    case "changed_files_accounted":
      return fromLegacy(legacyById, "changed_files_accounted");
    case "verification_command_captured":
      return fromLegacy(legacyById, "verification_command_captured");
    case "verification_passed_if_required":
      return evaluateVerificationPassed(inputs, task);
    case "final_answer_mentions_verification_if_required":
      return evaluateFinalAnswerMentionsVerification(inputs);
    case "no_new_file_mutation_when_mutation_forbidden":
      return fromLegacy(
        legacyById,
        "no_new_file_mutation_when_requested",
        "no_file_mutation_when_requested"
      );
    case "controlled_mutation_evidence_present_when_mutation_allowed":
      return evaluateControlledMutationEvidence(inputs);
    case "package_scripts_evidence_available_when_reading_package_scripts":
      return evaluatePackageScriptsEvidence(inputs);
    case "manifest_verification_executed_when_manifest_declares_commands":
      return evaluateManifestVerificationExecuted(inputs, task);
    default: {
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
          reason: `Required evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`
        };
      }

      if (evidenceIds.includes("verification_exit_code") && inputs.verificationExitCode?.trim() !== "0") {
        const exitCode = inputs.verificationExitCode ?? "unknown";
        return {
          status: "failed",
          evidenceIds: presentEvidence,
          reason: `Verification failed with exit code ${exitCode}.`,
          proofGap: {
            kind: "verification_failed",
            reason: `Verification failed with exit code ${exitCode}.`
          }
        };
      }

      return {
        status: "satisfied",
        evidenceIds: presentEvidence,
        reason: `All required evidence [${evidenceIds.join(", ")}] for ${compiled.id} are present and valid.`
      };
    }
  }
}

function obligationIdForVerdict(compiledObligationId: string): string {
  return compiledObligationId === "verification_passed_if_required"
    ? "verification_passed"
    : compiledObligationId;
}

function proofGapsForCompiledObligations(compiledObligations: CompiledObligation[]): ProofGap[] {
  return compiledObligations.flatMap((compiled): ProofGap[] =>
    compiled.proofGap
      ? [
          {
            obligationId: obligationIdForVerdict(compiled.id),
            kind: compiled.proofGap.kind,
            reason: compiled.proofGap.reason
          }
        ]
      : []
  );
}

export async function evaluateCompiledRun(
  inputs: RunInputs,
  compiledDocument: CompiledObligationDocument,
  task: TaskManifest
): Promise<EvaluatedCompiledRun> {
  const normalizedInputs = normalizeRunInputs(inputs);
  const legacyVerdict = await evaluateRun(normalizedInputs);
  const legacyById = new Map(legacyVerdict.obligations.map((obligation) => [obligation.id, obligation]));
  const commandMatch = verificationCommandMatch(normalizedInputs, task);
  const evaluatedCompiled = compiledDocument.obligations.map((compiled): CompiledObligation => {
    const evaluated = evaluateCompiledObligation(compiled, normalizedInputs, task, legacyById);
    const proofGap =
      evaluated.proofGap ??
      (compiled.id === "verification_passed_if_required" && evaluated.status === "failed"
        ? { kind: "verification_failed" as const, reason: evaluated.reason }
        : proofGapFor(evaluated.status, evaluated.reason));

    return {
      ...compiled,
      status: evaluated.status,
      reason: evaluated.reason,
      evidenceRefs: evaluated.evidenceIds,
      ...(proofGap ? { proofGap } : {})
    };
  });
  const obligations: Obligation[] = evaluatedCompiled.map((compiled) => ({
    id: obligationIdForVerdict(compiled.id),
    title: compiled.title,
    blocking: compiled.severity === "blocking",
    status: compiled.status,
    evidenceIds: compiled.evidenceRefs,
    reason: compiled.reason
  }));
  const derivation = await deriveVerdict(obligations, proofGapsForCompiledObligations(evaluatedCompiled));
  const status = derivation.verdictStatus;
  const evidence: Evidence[] = legacyVerdict.evidence;

  return {
    verdict: {
      runId: normalizedInputs.runId,
      status,
      obligations,
      evidence,
      summary:
        status === "proven"
          ? "All blocking obligations are satisfied by compiled norm obligations."
          : derivation.summary
    },
    compiledObligations: {
      ...compiledDocument,
      obligations: evaluatedCompiled,
      sourceSummary: {
        "norm-profile": evaluatedCompiled.length
      },
      ...(commandMatch ? { verificationCommandMatch: commandMatch } : {})
    }
  };
}
