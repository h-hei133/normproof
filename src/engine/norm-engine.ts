import type {
  CompiledObligation,
  CompiledObligationDocument,
  CompiledProofGap,
  VerificationCommandBinding,
  VerificationCommandMatch
} from "./compiled-obligations.js";
import {
  parseVerificationRunsEvidence,
  type ParsedVerificationRun
} from "../core/evidence-registry.js";
import type { NormObligationTemplate, NormProfile } from "../manifest/norm-profile.js";
import type { ProofGap, ProofGapKind } from "../core/proof-gaps.js";
import type { TaskManifest, VerificationCommand } from "../manifest/task-manifest.js";
import { evaluateRun } from "../legacy/truth-kernel.js";
import type { Evidence, Obligation, ObligationStatus, Verdict, RunInputs, EvidenceContentReader } from "../contracts/types.js";
import { deriveVerdict } from "../core/verdict-aggregator.js";
import { isPathAllowed } from "../utils/wildcard-matcher.js";
import { readEvidenceContent } from "../contracts/interface-contracts.js";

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

async function finalAnswerMentionsVerification(inputs: RunInputs, reader: EvidenceContentReader): Promise<boolean> {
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

function parseScripts(packageScriptsJson: string | undefined): Record<string, string> | null {
  if (!hasContent(packageScriptsJson)) return null;

  try {
    const parsed: unknown = JSON.parse(packageScriptsJson);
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
    ...(has("verification_output") ? ["verification_output"] : []),
    ...(has("verification_exit_code") ? ["verification_exit_code"] : []),
    ...(has("verification_runs") ? ["verification_runs"] : [])
  ];
}

function bindingForMissingDeclaredCommand(
  declaredCommand: string,
  capturedCommand: string | undefined,
  normalizedCapturedCommand: string | undefined,
  totalDeclaredCount: number
): VerificationCommandBinding {
  const kind =
    capturedCommand !== undefined
      ? (totalDeclaredCount === 1
          ? "captured_command_mismatch"
          : "declared_command_not_executed")
      : "missing_verification_command";
  const reason =
    capturedCommand !== undefined
      ? `Captured verification command "${capturedCommand}" does not match task.json declared command "${declaredCommand}".`
      : `Verification command "${declaredCommand}" declared in task.json was not captured.`;

  return {
    declaredCommand,
    capturedCommand,
    bindingStatus: "missing",
    matched: false,
    proofGap: bindingProofGap(kind as ProofGapKind, reason),
    outputCaptured: false,
    reason
  };
}

async function verificationCommandMatch(inputs: RunInputs, task: TaskManifest, reader: EvidenceContentReader): Promise<VerificationCommandMatch | undefined> {
  if (task.verification.commands.length === 0) return undefined;

  const declaredCommands = task.verification.commands.map(commandText);
  const runsJson = await readEvidenceContent(inputs, "verification_runs", reader, "verification_command_match");
  const verificationRuns = parseVerificationRunsEvidence(runsJson);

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

  const cmdText = await readEvidenceContent(inputs, "verification_command", reader, "verification_command_match");
  const capturedCommand = capturedCommandText(cmdText);
  const normalizedCapturedCommand =
    capturedCommand !== undefined ? normalizeCommandText(capturedCommand) : undefined;

  const outputText = await readEvidenceContent(inputs, "verification_output", reader, "verification_command_match");
  const exitCodeText = await readEvidenceContent(inputs, "verification_exit_code", reader, "verification_command_match");
  const exitCodeTrimmed = exitCodeText.trim();
  const hasExitCode = exitCodeTrimmed.length > 0;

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
      ...(inputs.evidences?.["verification_output"]?.present ? { output: outputText } : {}),
      ...(hasExitCode
        ? { exitCode: Number.parseInt(exitCodeTrimmed, 10) }
        : {})
    });
  });
  let proofGap: CompiledProofGap | undefined = commandBindings.find((binding) => binding.proofGap)?.proofGap;
  const matchedDeclaredCommand = commandBindings.find((binding) => binding.matched)?.declaredCommand;
  const matched = commandBindings.every((binding) => binding.matched);
  const allDeclaredCommandsPassed = commandBindings.every((binding) => binding.bindingStatus === "bound");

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
  return false;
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

async function evaluateVerificationPassed(inputs: RunInputs, task: TaskManifest, reader: EvidenceContentReader): Promise<EvaluatedObligation> {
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

  const exitCodeText = has("verification_exit_code") ? (await readEvidenceContent(inputs, "verification_exit_code", reader, "evaluate_verification_passed")).trim() : "";
  const hasVerificationExitCode = has("verification_exit_code") && exitCodeText.length > 0;
  const verificationPassed = exitCodeText === "0";

  return {
    status: hasVerificationExitCode ? (verificationPassed ? "satisfied" : "failed") : "missing",
    evidenceIds: [
      ...(has("verification_exit_code") ? ["verification_exit_code"] : []),
      ...(has("verification_output") ? ["verification_output"] : [])
    ],
    reason: hasVerificationExitCode
      ? verificationPassed
        ? "The captured verification exit code is 0."
        : `The captured verification exit code is ${exitCodeText}.`
      : "No verification exit code was captured.",
    proofGap:
      hasVerificationExitCode && !verificationPassed
        ? { kind: "verification_failed", reason: `The captured verification exit code is ${exitCodeText}.` }
        : undefined
  };
}

async function evaluateFinalAnswerMentionsVerification(inputs: RunInputs, reader: EvidenceContentReader): Promise<EvaluatedObligation> {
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

function evaluateControlledMutationEvidence(inputs: RunInputs): EvaluatedObligation {
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present && (inputs.evidences?.[key]?.byteSize > 0);
  const hasChangedFiles = has("changed_files");
  const hasVerificationCommand = has("verification_command");
  const hasVerificationExitCode = has("verification_exit_code");
  const satisfied = hasChangedFiles && hasVerificationCommand && hasVerificationExitCode;

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      ...(has("changed_files") ? ["changed_files"] : []),
      ...(has("verification_command") ? ["verification_command"] : []),
      ...(has("verification_exit_code") ? ["verification_exit_code"] : [])
    ],
    reason: satisfied
      ? "Changed files, verification command, and verification exit code were captured."
      : "Controlled mutation requires changed files, verification command, and verification exit code evidence."
  };
}

async function evaluatePackageScriptsEvidence(inputs: RunInputs, reader: EvidenceContentReader): Promise<EvaluatedObligation> {
  const packageScriptsJson = await readEvidenceContent(inputs, "package_scripts", reader, "evaluate_package_scripts");
  const scripts = parseScripts(packageScriptsJson);
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  return {
    status: scripts ? "satisfied" : "missing",
    evidenceIds: has("package_scripts") ? ["package_scripts"] : [],
    reason: scripts
      ? "package.json scripts were extracted into valid JSON evidence."
      : "No valid package.json scripts evidence was available."
  };
}

async function evaluateManifestVerificationExecuted(inputs: RunInputs, task: TaskManifest, reader: EvidenceContentReader): Promise<EvaluatedObligation> {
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

async function evaluateMutationPolicy(
  inputs: RunInputs,
  task: TaskManifest,
  legacyById: Map<string, Obligation>,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const includePatterns = task.constraints?.includePatterns;
  const excludePatterns = task.constraints?.excludePatterns;
  const hasWildcards = (includePatterns && includePatterns.length > 0) ||
                       (excludePatterns && excludePatterns.length > 0);

  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;
  if (hasWildcards && has("changed_files")) {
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
    return evaluateControlledMutationEvidence(inputs);
  }

  return fromLegacy(
    legacyById,
    "no_new_file_mutation_when_mutation_forbidden",
    "no_file_mutation_when_requested"
  );
}

function isEvidencePresent(inputs: RunInputs, evId: string): boolean {
  if (!inputs.evidences) return false;
  let lookupKey = evId;
  if (lookupKey === "host_final_answer" || lookupKey === "final_answer") {
    const ptr = inputs.evidences["pi-final-answer"] ?? inputs.evidences["host_final_answer"];
    return !!(ptr?.present && ptr.byteSize > 0);
  }
  const keyHyphen = lookupKey.replace(/_/g, "-");
  const keyUnderscore = lookupKey.replace(/-/g, "_");
  return !!(inputs.evidences[lookupKey]?.present ?? inputs.evidences[keyHyphen]?.present ?? inputs.evidences[keyUnderscore]?.present);
}

function getEvidenceErrorGap(
  inputs: RunInputs,
  evidenceIds: string[],
  obligationId: string
): { status: ObligationStatus; reason: string; proofGap: CompiledProofGap } | undefined {
  if (!inputs.evidences) return undefined;
  for (const rawEvId of evidenceIds) {
    const normalizedEvId = rawEvId === "final_answer" ? "host_final_answer" : rawEvId;
    const keyHyphen = normalizedEvId.replace(/_/g, "-");
    const keyUnderscore = normalizedEvId.replace(/-/g, "_");
    const meta = inputs.evidences[normalizedEvId] ??
                 inputs.evidences[keyHyphen] ??
                 inputs.evidences[keyUnderscore] ??
                 (normalizedEvId === "host_final_answer" ? (inputs.evidences["pi-final-answer"] ?? inputs.evidences["pi_final_answer"] ?? inputs.evidences["final_answer"]) : undefined);
    if (meta && meta.error) {
      const err = meta.error;
      let kind: ProofGapKind = "missing_evidence";
      let reason = `Required evidence ${rawEvId} failed: ${err}`;

      if (err === "missing") {
        kind = "missing_file";
        reason = `Required evidence file ${rawEvId} is missing.`;
      } else if (err === "oversized") {
        kind = "oversized_file";
        reason = `Required evidence file ${rawEvId} is oversized.`;
      } else if (err.includes("Access denied")) {
        kind = "unreadable_file";
        reason = `Access denied to evidence file ${rawEvId}: ${err}`;
      } else if (err.includes("invalid") || err === "invalid") {
        kind = "invalid_content";
        reason = `Required evidence file ${rawEvId} contains invalid content.`;
      } else {
        kind = "unreadable_file";
        reason = `Failed to read evidence file ${rawEvId}: ${err}`;
      }

      return {
        status: "missing",
        reason,
        proofGap: { kind, reason }
      };
    }
  }
  return undefined;
}

async function evaluateCompiledObligation(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  legacyById: Map<string, Obligation>,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const result = await evaluateCompiledObligationInternal(compiled, inputs, task, legacyById, reader);
  if (result.status !== "satisfied") {
    const errorGap = getEvidenceErrorGap(inputs, compiled.requiredEvidence, compiled.id);
    if (errorGap) {
      return {
        ...result,
        status: errorGap.status,
        reason: errorGap.reason,
        proofGap: errorGap.proofGap
      };
    }
  }
  return result;
}

async function evaluateCompiledObligationInternal(
  compiled: CompiledObligation,
  inputs: RunInputs,
  task: TaskManifest,
  legacyById: Map<string, Obligation>,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  switch (compiled.id) {
    case "final_answer_exists":
      return fromLegacy(legacyById, "final_answer_exists");
    case "mutation_policy_respected":
      return await evaluateMutationPolicy(inputs, task, legacyById, reader);
    case "changed_files_accounted":
      return fromLegacy(legacyById, "changed_files_accounted");
    case "verification_command_captured":
      return fromLegacy(legacyById, "verification_command_captured");
    case "verification_passed_if_required":
      return await evaluateVerificationPassed(inputs, task, reader);
    case "final_answer_mentions_verification_if_required":
      return await evaluateFinalAnswerMentionsVerification(inputs, reader);
    case "no_new_file_mutation_when_mutation_forbidden":
      return fromLegacy(
        legacyById,
        "no_new_file_mutation_when_requested",
        "no_file_mutation_when_requested"
      );
    case "controlled_mutation_evidence_present_when_mutation_allowed":
      return evaluateControlledMutationEvidence(inputs);
    case "package_scripts_evidence_available_when_reading_package_scripts":
      return await evaluatePackageScriptsEvidence(inputs, reader);
    case "manifest_verification_executed_when_manifest_declares_commands":
      return await evaluateManifestVerificationExecuted(inputs, task, reader);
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
  task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedCompiledRun> {
  const legacyVerdict = await evaluateRun(inputs, reader);
  const legacyById = new Map(legacyVerdict.obligations.map((obligation) => [obligation.id, obligation]));
  const commandMatch = await verificationCommandMatch(inputs, task, reader);
  const evaluatedCompiled: CompiledObligation[] = [];
  for (const compiled of compiledDocument.obligations) {
    const evaluated = await evaluateCompiledObligation(compiled, inputs, task, legacyById, reader);
    const proofGap =
      evaluated.proofGap ??
      (compiled.id === "verification_passed_if_required" && evaluated.status === "failed"
        ? { kind: "verification_failed" as const, reason: evaluated.reason }
        : proofGapFor(evaluated.status, evaluated.reason));

    evaluatedCompiled.push({
      ...compiled,
      status: evaluated.status,
      reason: evaluated.reason,
      evidenceRefs: evaluated.evidenceIds,
      ...(proofGap ? { proofGap } : {})
    });
  }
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
      runId: inputs.runId,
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
