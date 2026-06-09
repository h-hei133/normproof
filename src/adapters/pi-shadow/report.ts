import type { Obligation, Verdict } from "../../core/types.js";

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

export function formatReport(verdict: Verdict): string {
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
