import type { Obligation, Verdict } from "../../contracts/types.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import type { RepairPlan } from "../../policy/repair-plan.js";
import type { EnforcementResult } from "../../policy/enforcement-result.js";
import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";

type ReportOptions = {
  taskManifest?: TaskManifest;
  ledger?: ProofObligationLedger;
  repairPlan?: RepairPlan;
  repairPlanValidationErrors?: string[];
  enforcement?: EnforcementResult;
  openObligationsSummary?: OpenObligationsSummary;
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
              `- ${binding.obligationId} requires ${binding.requiredEvidenceKind}: ${binding.bindingStatus} (${binding.authority ?? "missing"}, required ${binding.requiredAuthority})${binding.evidenceId ? ` via ${binding.evidenceId}` : ""}${binding.declaredCommand ? ` for ${binding.declaredCommand}` : ""}`
          )
          .join("\n")
      : "- none";
  const registryText = `
## Evidence Registry Summary
Present evidence: ${ledger.evidenceRegistry.summary.presentCount}
Missing evidence: ${ledger.evidenceRegistry.summary.missingCount}
Authorities: ${Object.entries(ledger.evidenceRegistry.summary.byAuthority)
    .map(([authority, count]) => `${authority}=${count}`)
    .join(", ") || "none"}
`;
  const bindingSummaryText = `
## Evidence Binding Summary
Bindings: ${ledger.evidenceBindings.length}
${bindingText}
`;
  const wildcardViolations = ledger.proofGaps.filter((gap) => gap.kind === "unauthorized_mutation");
  const wildcardText =
    wildcardViolations.length > 0
      ? `\n### Wildcard Path Restriction Violations\n${wildcardViolations
          .map((gap) => `- **Violation**: ${gap.reason}`)
          .join("\n")}\n`
      : "";
  const proofGapText = `
## Proof Gaps
${gapText}
${wildcardText}`;
  const derivationText = `
## Verdict Derivation
Input verdict: ${ledger.derivation.inputVerdictStatus}
Derived verdict: ${ledger.derivation.verdictStatus}
Ledger status: ${ledger.derivation.ledgerStatus}
Blocking problems: ${ledger.derivation.blockingProblemCount}
Blocking proof gaps: ${ledger.derivation.blockingProofGapCount}
Summary: ${ledger.derivation.summary}
`;
  const contractText =
    ledger.schemaContracts.validationResults.length > 0
      ? `
## Artifact Contract
${ledger.schemaContracts.validationResults
  .map(
    (result) =>
      `- ${result.artifactPath}: ${result.status} (${result.schemaId}@${result.schemaVersion})${
        result.errors.length > 0 ? ` - ${result.errors.join("; ")}` : ""
      }`
  )
  .join("\n")}
`
      : "";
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
All declared commands passed: ${ledger.verificationCommandMatch.allDeclaredCommandsPassed ? "yes" : "no"}
Matched declared command: ${ledger.verificationCommandMatch.matchedDeclaredCommand ?? "none"}
Proof gap: ${ledger.verificationCommandMatch.proofGap?.kind ?? "none"}
Command bindings: ${ledger.verificationCommandMatch.commandBindings
        ?.map((binding) => `${binding.declaredCommand}=${binding.bindingStatus}`)
        .join(", ") ?? "none"}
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

${registryText}
${bindingSummaryText}
${proofGapText}
${derivationText}
${contractText}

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

function formatProofGapCounts(repairPlan: RepairPlan): string {
  const counts = new Map<string, number>();
  const firstSeen = new Map<string, number>();

  for (const [index, item] of repairPlan.items.entries()) {
    if (!firstSeen.has(item.gapType)) firstSeen.set(item.gapType, index);
    counts.set(item.gapType, (counts.get(item.gapType) ?? 0) + 1);
  }

  const topGaps = [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || (firstSeen.get(left[0]) ?? 0) - (firstSeen.get(right[0]) ?? 0))
    .slice(0, 5)
    .map(([gapType, count]) => `${gapType}=${count}`);

  return topGaps.length > 0 ? topGaps.join(", ") : "none";
}

function formatRepairPlanSection(
  repairPlan: RepairPlan | undefined,
  validationErrors: string[] | undefined
): string {
  if (validationErrors && validationErrors.length > 0) {
    return `
## Repair Plan
repair-plan.json is invalid; repair actions were not projected.
Validation errors: ${validationErrors.join("; ")}
`;
  }

  if (!repairPlan) return "";

  const blockingItemCount = repairPlan.items.filter((item) => item.blocking).length;
  const itemsText =
    repairPlan.items.length > 0
      ? repairPlan.items
          .map(
            (item) => `- ${item.obligationId}: ${item.gapType}, owner ${item.owner}, priority ${item.priority}
  Next evidence needed: ${item.nextEvidenceNeeded}
  Forbidden shortcuts: ${item.forbiddenShortcuts.join("; ")}`
          )
          .join("\n")
      : "- No repair actions are needed.";

  return `
## Repair Plan
Repair items: ${repairPlan.summary.itemCount}
Blocking repair items: ${blockingItemCount}
Source verdict: ${repairPlan.sourceVerdict}
Top proof gaps: ${formatProofGapCounts(repairPlan)}
${itemsText}
`;
}

function yesNo(value: boolean): string {
  return value ? "yes" : "no";
}

function formatEnforcementSection(enforcement: EnforcementResult | undefined): string {
  if (!enforcement) return "";

  return `
## Enforcement
Mode: ${enforcement.mode}
Source verdict: ${enforcement.sourceVerdict}
Would block: ${yesNo(enforcement.wouldBlock)}
Did block: ${yesNo(enforcement.didBlock)}
Reason: ${enforcement.reason}
Open blocking obligations: ${enforcement.openBlockingObligationCount}
Repair plan available: ${yesNo(enforcement.repairPlanAvailable)}
`;
}

function formatOpenObligationsSummarySection(summary: OpenObligationsSummary | undefined): string {
  if (!summary) return "";

  const obLines = summary.openBlockingObligations.map(
    (ob) => `- **${ob.obligationId}** (${ob.status}): ${ob.title} (Gaps: ${ob.topGapTypes.join(", ")}; Needed: ${ob.neededEvidence.join(", ")})`
  ).join("\n");

  const repairLines = summary.repairItemSummaries.map(
    (item) => `- [${item.priority.toUpperCase()}] ${item.obligationId}: ${item.gapType} (${item.owner}) -> Need: ${item.nextEvidenceNeeded}`
  ).join("\n");

  const gapsLines = summary.topProofGaps.map(
    (gap) => `- ${gap.obligationId}: ${gap.kind} (${gap.reason})`
  ).join("\n");

  return `
## Open Obligations Summary
Capacity status: **${summary.scopeHints.capacityStatus}**
Total open blocking: ${summary.openBlockingObligationCount}
Estimated token budget: **${summary.tokenBudgetHint.estimatedCategory}** (${summary.tokenBudgetHint.contextSizeRecommendation})

### Open Blocking Obligations
${obLines || "- none"}

### Top Proof Gaps
${gapsLines || "- none"}

### Next Evidence Needed
${summary.nextEvidenceNeeded.map((ev) => `- ${ev}`).join("\n") || "- none"}

### Repair Item Summaries
${repairLines || "- none"}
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
  const repairPlanSection = formatRepairPlanSection(
    options.repairPlan,
    options.repairPlanValidationErrors
  );
  const summarySection = formatOpenObligationsSummarySection(options.openObligationsSummary);
  const projectionSections = `${formatEnforcementSection(options.enforcement)}${summarySection}${formatLedgerSection(options.ledger)}${repairPlanSection || "\n"}`;

  return `# NormProof Report

Run ID: ${verdict.runId}
Verdict: ${verdict.status}
Summary: ${verdict.summary}
${formatManifestSection(options.taskManifest)}
${projectionSections}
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
