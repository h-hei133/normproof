import type { Obligation, Verdict } from "../../core/types.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import type { TaskManifest } from "../../core/task-manifest.js";

type ReportOptions = {
  taskManifest?: TaskManifest;
  ledger?: ProofObligationLedger;
};

function suggestedNextAction(verdict: Verdict): string {
  if (verdict.status === "proven") {
    return "Record verdict.json and report.md with the host completion evidence.";
  }

  if (verdict.status === "failed") {
    return "Fix the failed obligations, recapture deterministic evidence, and rerun check-run.";
  }

  return "Capture the missing deterministic evidence, then rerun check-run.";
}

function formatObligation(obligation: Obligation): string {
  return `- ${obligation.id}: ${obligation.status} (${obligation.reason})`;
}

function formatList(values: string[] | undefined): string {
  return values && values.length > 0 ? values.join(", ") : "none declared";
}

function formatCommand(command: string[]): string {
  return command.join(" ");
}

function formatManifestSection(manifest: TaskManifest | undefined): string {
  if (!manifest) return "";

  const verificationCommands =
    manifest.verification.commands.length > 0
      ? manifest.verification.commands.map(formatCommand).join("; ")
      : "none declared";

  return `
## Task Manifest
Task ID: ${manifest.taskId}
Mode: ${manifest.mode}
Goal: ${manifest.goal}
Workspace: ${manifest.workspace}
Allows mutation: ${manifest.allowsMutation ? "yes" : "no"}
Verification required: ${manifest.verification.required ? "yes" : "no"}
Verification commands: ${verificationCommands}
Allowed paths: ${formatList(manifest.constraints?.allowedPaths)}
Forbidden paths: ${formatList(manifest.constraints?.forbiddenPaths)}
`;
}

function formatLedgerSection(ledger: ProofObligationLedger | undefined): string {
  if (!ledger) return "";

  const openObligations = ledger.obligations.filter((obligation) => obligation.status === "open");
  const failedObligations = ledger.obligations.filter((obligation) => obligation.status === "failed");
  const openText =
    openObligations.length > 0
      ? openObligations.map((obligation) => `- ${obligation.id}: ${obligation.reason}`).join("\n")
      : "- none";
  const failedText =
    failedObligations.length > 0
      ? failedObligations.map((obligation) => `- ${obligation.id}: ${obligation.reason}`).join("\n")
      : "- none";
  const gapText =
    ledger.proofGaps.length > 0
      ? ledger.proofGaps.map((gap) => `- ${gap.obligationId}: ${gap.kind} (${gap.reason})`).join("\n")
      : "- none";
  const bindingText =
    ledger.evidenceBindings.length > 0
      ? ledger.evidenceBindings
          .map(
            (binding) =>
              `- ${binding.obligationId} <- ${binding.evidenceId} (${binding.providedAuthority}, required ${binding.requiredAuthority})`
          )
          .join("\n")
      : "- none";
  const normProfileText = ledger.normProfile
    ? `
## Norm Profile
Profile: ${ledger.normProfile.id}@${ledger.normProfile.version}

## Obligation Source Summary
${Object.entries(ledger.obligationSourceSummary ?? {})
  .map(([source, count]) => `- ${source}: ${count}`)
  .join("\n")}
`
    : "";
  const verificationCommandMatchText = ledger.verificationCommandMatch
    ? `
## Verification Command Matching
Declared commands: ${ledger.verificationCommandMatch.declaredCommands.join("; ")}
Captured command: ${ledger.verificationCommandMatch.capturedCommand ?? "missing"}
Normalized captured command: ${ledger.verificationCommandMatch.normalizedCapturedCommand ?? "missing"}
Match: ${ledger.verificationCommandMatch.matched ? "yes" : "no"}
Matched declared command: ${ledger.verificationCommandMatch.matchedDeclaredCommand ?? "none"}
Proof gap: ${ledger.verificationCommandMatch.proofGap?.kind ?? "none"}
`
    : "";

  return `
## Proof Ledger
Ledger status: ${ledger.derivation.ledgerStatus}
Open obligations: ${ledger.summary.openCount}
Failed obligations: ${ledger.summary.failedCount}
Proof gaps: ${ledger.summary.proofGapCount}
Evidence bindings: ${ledger.evidenceBindings.length}
Derivation: ${ledger.derivation.summary}

### Open Obligations
${openText}

### Failed Obligations
${failedText}

### Proof Gaps
${gapText}

### Evidence Bindings
${bindingText}
${normProfileText}
${verificationCommandMatchText}
`;
}

export function formatReport(verdict: Verdict, options: ReportOptions = {}): string {
  const problemObligations = verdict.obligations.filter(
    (obligation) => obligation.blocking && obligation.status !== "satisfied"
  );
  const missingOrFailed =
    problemObligations.length > 0
      ? problemObligations.map(formatObligation).join("\n")
      : "- none";

  return `# NormProof Report

Run ID: ${verdict.runId}
Verdict: ${verdict.status}
Summary: ${verdict.summary}
${formatManifestSection(options.taskManifest)}
${formatLedgerSection(options.ledger)}

## Obligations
${verdict.obligations.map(formatObligation).join("\n")}

## Evidence
${verdict.evidence
  .map((evidence) => `- ${evidence.id}: ${evidence.authority} ${evidence.kind} (${evidence.path})`)
  .join("\n")}

## Missing Or Failed Obligations
${missingOrFailed}

## Suggested Next Action
${suggestedNextAction(verdict)}
`;
}
