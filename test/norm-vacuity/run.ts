import { measureVacuity } from "./harness.js";

/**
 * `npm run measure:vacuity` — the measurement, printed.
 *
 * A command rather than a suite test, for the reason the benchmarks are: it copies the source tree and
 * rebuilds the module graph once per obligation, so it costs seconds rather than milliseconds. The cheap
 * half — that every obligation has a declared counter-example at all — is asserted in the suite, where a
 * pack gaining an unmeasured rule should fail fast.
 *
 * The report is a measurement, not proof truth. It says whether a rule can fail, never whether the rule is
 * the right one.
 */

const report = await measureVacuity({ repositoryRoot: process.cwd() });

const lines = [
  `baseline verdict: ${report.baselineVerdictStatus}`,
  `obligations: ${report.obligationCount}  has_teeth: ${report.hasTeeth}  vacuous: ${report.vacuous}  already_failing: ${report.alreadyFailing}`,
  ""
];

for (const outcome of [...report.outcomes].sort((left, right) =>
  left.verdict === right.verdict
    ? (left.obligationId < right.obligationId ? -1 : left.obligationId > right.obligationId ? 1 : 0)
    : (left.verdict < right.verdict ? -1 : 1)
)) {
  lines.push(
    `${outcome.verdict.padEnd(15)} ${outcome.obligationId}`,
    `                ${outcome.baseline} -> ${outcome.mutated}; ${outcome.because}`
  );
  if (outcome.unreachableOperand !== undefined) {
    lines.push(`                unreachable operand: ${outcome.unreachableOperand}`);
  }
}

process.stdout.write(`${lines.join("\n")}\n`);

// A vacuous obligation is a finding about the pack, not a failure of the measurement, so this exits zero.
// Promoting vacuity to a non-zero exit would create pressure to delete the counter-example rather than fix
// the norm, and the measurement is the point. What does fail is a declared expectation that cannot be
// reproduced at all — handled by the suite test, which asserts the declarations stay complete and contained.
process.exitCode = 0;
