import type { Verdict, VerdictStatus } from "../../contracts/base/types.js";
import { isModuleIdentity } from "../../contracts/proof/baseline.js";
import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { ProofGap } from "../../core/proof-gaps.js";

export type JudgementDiagnostic = {
  ruleId: string;
  title: string;
  severity: "error" | "warning";
  reason: string;
  paths: string[];
  position?: { line: number; column: number };
};

export type SourceLocation = { path: string; line: number; column: number; code: number };

export type JudgementDiagnostics = {
  verdict: VerdictStatus | null;
  findings: JudgementDiagnostic[];
};

export function diagnosticText(text: string, limit = 1024): string {
  const bounded = text.length <= limit ? text : text.slice(0, limit - 3) + "...";
  return bounded.replace(/[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]+/gu, " ").trim();
}

export function isDiagnosticPath(path: string): boolean {
  return path.length <= 1024 && isModuleIdentity(path) && !/[*?<>\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]/u.test(path)
    && /\.[\w-]+$/.test(path);
}

function diagnosticPaths(reason: string, explicit: readonly string[]): string[] {
  const candidates = [...explicit];
  // A path-like token includes its whole directory prefix. Matching a suffix of an absolute
  // path would give the annotation a location in a different file.
  for (const match of reason.slice(0, 4096).matchAll(/(?:^|[\s("'`])((?:[\w.-]+\/)+[\w.-]+\.[\w-]+)(?=$|[\s,;)"'`#:])/gu)) {
    if (match[1] !== undefined) candidates.push(match[1]);
  }
  return [...new Set(candidates.filter(isDiagnosticPath))].slice(0, 8);
}

export function projectJudgementDiagnostics(input: {
  summary?: OpenObligationsSummary;
  verdict?: Verdict;
  proofGaps?: readonly ProofGap[];
  parseDiagnostics?: readonly SourceLocation[];
}): JudgementDiagnostics {
  const { summary, verdict } = input;
  const gaps = input.proofGaps ?? summary?.topProofGaps ?? [];
  const gapsByRule = new Map<string, ProofGap[]>();
  for (const gap of gaps) {
    const group = gapsByRule.get(gap.obligationId);
    if (group) group.push(gap);
    else gapsByRule.set(gap.obligationId, [gap]);
  }

  const findings: JudgementDiagnostic[] = [];
  const seen = new Set<string>();
  const add = (id: string, title: string, blocking: boolean, reason: string, paths: string[]) => {
    findings.push({
      ruleId: diagnosticText(id, 160),
      title: diagnosticText(title, 200),
      severity: blocking ? "error" : "warning",
      reason: diagnosticText(reason) || "Obligation remains open.",
      paths: diagnosticPaths(reason, paths)
    });
  };
  const obligations = verdict !== undefined
    ? verdict.obligations.map(obligation => ({ ...obligation, neededEvidence: [] as string[] }))
    : (summary?.openBlockingObligations ?? []).map(obligation => ({
      ...obligation, id: obligation.obligationId
    }));
  for (const obligation of obligations) {
    const group = gapsByRule.get(obligation.id) ?? [];
    seen.add(obligation.id);
    if (group.length === 0 && obligation.status !== "satisfied") {
      add(obligation.id, obligation.title, obligation.blocking, obligation.reason, obligation.neededEvidence);
    }
    for (const gap of group) {
      add(obligation.id, obligation.title, obligation.blocking, gap.reason, gap.claimId ? [gap.claimId] : []);
    }
  }
  for (const [id, group] of gapsByRule) {
    if (seen.has(id)) continue;
    for (const gap of group) {
      add(id, id, false, gap.reason, gap.claimId ? [gap.claimId] : []);
    }
  }
  for (const diagnostic of input.parseDiagnostics ?? []) {
    if (!isDiagnosticPath(diagnostic.path)) continue;
    const { path, line, column, code } = diagnostic;
    findings.push({
      ruleId: "source_parse_error",
      title: "Source could not be parsed",
      severity: "warning",
      reason: `TypeScript syntactic diagnostic TS${code}.`,
      paths: [path],
      position: { line, column }
    });
  }
  return { verdict: verdict?.status ?? summary?.sourceVerdict ?? null, findings };
}
