import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { Verdict } from "../../contracts/base/types.js";

/**
 * JUnit XML report builder for CI platforms (e.g. Jenkins, GitHub Actions, GitLab CI, Azure Pipelines).
 *
 * Converts NormProof judgement and open obligations into standard JUnit XML testsuite format,
 * so standard test-result viewers can display architectural obligations as test cases natively.
 */

export const JUNIT_SUITE_NAME = "NormProof.ArchitectureObligations";

/**
 * Escapes the five XML specials.
 *
 * Failure bodies are escaped text rather than `CDATA`, and that is a correction rather than a style choice. An
 * earlier version wrapped the body in a `CDATA` section, which a reason containing the three characters `]]>`
 * terminates early — producing a malformed document from a string a norm pack author supplies. A pattern or a
 * repair sentence is written by the party being judged, so it is exactly the wrong place to trust a delimiter.
 * Those three characters cannot be escaped inside a `CDATA` section at all; they can only be split across two
 * sections, and escaped text has no such edge.
 */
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
  // A failed obligation counts as a failure even when it is advisory. Reporting `failures="0"` while
  // a `failed` obligation was rendered as a plain testcase made the CI test view show a green suite
  // over a workspace whose ledger held thirteen findings — the failure was in the document and the
  // summary line contradicted it.
  const failedObligationCount = obligations.filter((ob) => ob.status === "failed").length;
  const totalFailures = Math.max(openObligations.length, failedObligationCount);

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
      const gapReasons = summary.topProofGaps
        .filter((gap) => gap.obligationId === ob.id)
        .map((gap) => gap.reason);
      lines.push(
        `    <testcase name="${escapeXml(ob.title || ob.id)}" classname="normproof.obligations.${escapeXml(ob.id)}" time="0">`
      );
      if (openMatch) {
        const failureType = openMatch.blocking ? "BlockingObligationFailure" : "AdvisoryObligationOpen";
        lines.push(
          `      <failure message="${escapeXml(openMatch.reason)}" type="${failureType}">`
        );
        lines.push(`        ${escapeXml(openMatch.reason)}`);
        lines.push("      </failure>");
      } else if (ob.status === "failed" || gapReasons.length > 0) {
        // The obligation's own verdict is the authority here, not the open list: a `failed` advisory
        // obligation carries its findings in `topProofGaps`, and both must reach the report.
        const failureType = ob.blocking ? "BlockingObligationFailure" : "AdvisoryObligationFailure";
        const body = [...new Set([ob.reason, ...gapReasons])].filter((line) => line.length > 0).join("\n");
        lines.push(`      <failure message="${escapeXml(body)}" type="${failureType}">`);
        lines.push(`        ${escapeXml(body)}`);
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
      lines.push(`        ${escapeXml(open.reason)}`);
      lines.push("      </failure>");
      lines.push("    </testcase>");
    }
  }

  lines.push("  </testsuite>");
  lines.push("</testsuites>");
  lines.push("");

  return lines.join("\n");
}
