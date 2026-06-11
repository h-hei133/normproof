import type { CompiledObligation, CompiledObligationDocument } from "./compiled-obligations.js";
import type { NormObligationTemplate, NormProfile } from "./norm-profile.js";
import type { TaskManifest, VerificationCommand } from "./task-manifest.js";
import { evaluateRun, type RunInputs } from "./truth-kernel.js";
import type { Evidence, Obligation, ObligationStatus, Verdict } from "./types.js";

type EvaluatedObligation = {
  status: ObligationStatus;
  evidenceIds: string[];
  reason: string;
};

export type EvaluatedCompiledRun = {
  verdict: Verdict;
  compiledObligations: CompiledObligationDocument;
};

function hasContent(value: string | undefined): boolean {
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
  return command.join(" ").trim();
}

function declaredCommandMatches(manifest: TaskManifest, capturedCommand: string): boolean {
  const normalizedCaptured = capturedCommand.trim();

  return manifest.verification.commands.some((command) => commandText(command) === normalizedCaptured);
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

function evaluateVerificationPassed(inputs: RunInputs): EvaluatedObligation {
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
      : "No verification exit code was captured."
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
  const hasVerificationCommand = hasContent(inputs.verificationCommand);
  const hasVerificationExitCode = hasContent(inputs.verificationExitCode);
  const evidenceIds = [
    ...(inputs.verificationCommand !== undefined ? ["verification_command"] : []),
    ...(inputs.verificationExitCode !== undefined ? ["verification_exit_code"] : [])
  ];

  if (!hasVerificationCommand || !hasVerificationExitCode) {
    return {
      status: "missing",
      evidenceIds,
      reason: "The manifest declares verification commands, but verification command or exit code evidence is missing."
    };
  }

  if (inputs.verificationExitCode?.trim() !== "0") {
    return {
      status: "failed",
      evidenceIds,
      reason: `The manifest-declared verification exit code is ${inputs.verificationExitCode?.trim()}.`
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
  if (task.allowsMutation) {
    return evaluateControlledMutationEvidence(inputs);
  }

  return fromLegacy(
    legacyById,
    "no_new_file_mutation_when_requested",
    "no_file_mutation_when_requested"
  );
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
      return evaluateVerificationPassed(inputs);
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
    default:
      return {
        status: "missing",
        evidenceIds: [],
        reason: `No evaluator is registered for compiled obligation ${compiled.id}.`
      };
  }
}

function verdictStatusFor(obligations: Obligation[]): Verdict["status"] {
  const blockingProblems = obligations.filter(
    (obligation) => obligation.blocking && obligation.status !== "satisfied"
  );
  const anySatisfied = obligations.some((obligation) => obligation.status === "satisfied");
  const anyFailed = obligations.some((obligation) => obligation.status === "failed");

  return blockingProblems.length === 0
    ? "proven"
    : anyFailed
      ? "failed"
      : anySatisfied
        ? "partial"
        : "not_proven";
}

export function evaluateCompiledRun(
  inputs: RunInputs,
  compiledDocument: CompiledObligationDocument,
  task: TaskManifest
): EvaluatedCompiledRun {
  const legacyVerdict = evaluateRun(inputs);
  const legacyById = new Map(legacyVerdict.obligations.map((obligation) => [obligation.id, obligation]));
  const evaluatedCompiled = compiledDocument.obligations.map((compiled): CompiledObligation => {
    const evaluated = evaluateCompiledObligation(compiled, inputs, task, legacyById);
    const proofGap =
      compiled.id === "verification_passed_if_required" && evaluated.status === "failed"
        ? { kind: "verification_failed" as const, reason: evaluated.reason }
        : proofGapFor(evaluated.status, evaluated.reason);

    return {
      ...compiled,
      status: evaluated.status,
      reason: evaluated.reason,
      evidenceRefs: evaluated.evidenceIds,
      ...(proofGap ? { proofGap } : {})
    };
  });
  const obligations: Obligation[] = evaluatedCompiled.map((compiled) => ({
    id: compiled.id === "verification_passed_if_required" ? "verification_passed" : compiled.id,
    title: compiled.title,
    blocking: compiled.severity === "blocking",
    status: compiled.status,
    evidenceIds: compiled.evidenceRefs,
    reason: compiled.reason
  }));
  const status = verdictStatusFor(obligations);
  const evidence: Evidence[] = legacyVerdict.evidence;

  return {
    verdict: {
      runId: inputs.runId,
      status,
      obligations,
      evidence,
      summary:
        status === "proven"
          ? "All blocking obligations are satisfied by compiled norm obligations."
          : "Some compiled norm obligations are missing or failed."
    },
    compiledObligations: {
      ...compiledDocument,
      obligations: evaluatedCompiled,
      sourceSummary: {
        "norm-profile": evaluatedCompiled.length
      }
    }
  };
}
