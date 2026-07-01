import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest, VerificationCommand } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, CompiledProofGap, EvaluatedObligation, VerificationCommandBinding, VerificationCommandMatch } from "../compiled-obligations.js";
import type { ProofGapKind } from "../../../core/proof-gaps.js";
import { readEvidenceContent, readEvidenceContentTyped } from "../../../contracts/base/interface-contracts.js";

export type ParsedVerificationRun = {
  evidenceId: string;
  index: number;
  command: string[];
  commandText: string;
  normalizedCommand: string;
  output?: string;
  exitCode?: number;
};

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

function commandText(cmd: VerificationCommand): string {
  return cmd.join(" ");
}

function normalizeCommandText(cmdText: string): string {
  return cmdText.trim().replace(/\s+/g, " ");
}

function bindingProofGap(kind: ProofGapKind, reason: string, requiredEvidenceId?: string): CompiledProofGap {
  return {
    kind,
    reason,
    ...(requiredEvidenceId ? { requiredEvidenceId } : {})
  };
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
              `Verification command "${run.commandText}" failed with exit code ${exitCode}.`,
              "verification_exit_code"
            ))
      : bindingProofGap(
          "missing_verification_exit_code",
          `Verification command "${run.commandText}" did not capture an exit code.`,
          "verification_exit_code"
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
    proofGap: bindingProofGap(kind as ProofGapKind, reason, "verification_command"),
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
      proofGap = bindingProofGap("missing_verification_output", "Verification output was not captured.", "verification_output");
    } else if (!hasExitCode) {
      proofGap = bindingProofGap("missing_verification_exit_code", "Verification exit code was not captured.", "verification_exit_code");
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
        : { kind: "verification_failed", reason: `The captured verification exit code is ${exitCodeText}.`, requiredEvidenceId: "verification_exit_code" }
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
    proofGap: { kind, reason, requiredEvidenceId: "verification_exit_code" }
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
      reason: "No verification commands matching task.json were executed.",
      proofGap: {
        kind: "missing_verification_command",
        reason: "No verification commands matching task.json were executed.",
        requiredEvidenceId: "verification_command"
      }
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
