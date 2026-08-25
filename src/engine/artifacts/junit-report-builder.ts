import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { Verdict } from "../../contracts/base/types.js";

/**
 * JUnit XML report builder for CI platforms (e.g. Jenkins, GitHub Actions, GitLab CI, Azure Pipelines).
 *
 * Converts NormProof judgement and open obligations into standard JUnit XML testsuite format,
 * so standard test-result viewers can display architectural obligations as test cases natively.
 */

export const JUNIT_SUITE_NAME = "NormProof.ArchitectureObligations";

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function formatJunitReport(inputs: {
  summary: OpenObligationsSummary;
  verdict?: Verdict;
}): string {
  const { summary, verdict } = inputs;
  const obligations = verdict?.obligations ?? [];
  const openObligations = summary.openBlockingObligations;

  const totalTests = obligations.length > 0 ? obligations.length : openObligations.length;
  const totalFailures = openObligations.length;

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<testsuites name="${escapeXml(JUNIT_SUITE_NAME)}" tests="${totalTests}" failures="${totalFailures}" errors="0" time="0">`
  );
  lines.push(
    `  <testsuite name="${escapeXml(JUNIT_SUITE_NAME)}" tests="${totalTests}" failures="${totalFailures}" errors="0" time="0">`
  );

  if (obligations.length > 0) {
    for (const ob of obligations) {
      const openMatch = openObligations.find((o) => o.obligationId === ob.id);
      lines.push(
        `    <testcase name="${escapeXml(ob.title || ob.id)}" classname="normproof.obligations.${escapeXml(ob.id)}" time="0">`
      );
      if (openMatch) {
        const failureType = openMatch.blocking ? "BlockingObligationFailure" : "AdvisoryObligationOpen";
        lines.push(
          `      <failure message="${escapeXml(openMatch.reason)}" type="${failureType}">`
        );
        lines.push(`<![CDATA[${openMatch.reason}]]>`);
        lines.push("      </failure>");
      }
      lines.push("    </testcase>");
    }
  } else {
    for (const open of openObligations) {
      lines.push(
        `    <testcase name="${escapeXml(open.title || open.obligationId)}" classname="normproof.obligations.${escapeXml(open.obligationId)}" time="0">`
      );
      const failureType = open.blocking ? "BlockingObligationFailure" : "AdvisoryObligationOpen";
      lines.push(
        `      <failure message="${escapeXml(open.reason)}" type="${failureType}">`
      );
      lines.push(`<![CDATA[${open.reason}]]>`);
      lines.push("      </failure>");
      lines.push("    </testcase>");
    }
  }

  lines.push("  </testsuite>");
  lines.push("</testsuites>");
  lines.push("");

  return lines.join("\n");
}
