import { describe, expect, it } from "vitest";
import { designCurve, sprtBoundaries, sprtIncrement } from "./power-analysis.js";

/**
 * The three-arm experiment's sample-size instrument.
 *
 * GOAL.md's gated comparison was conditional on a class with a non-zero base rate; the calibration
 * produced one. What it did not produce is a repetition count — the two previous experiments ran two
 * repetitions per arm and could not distinguish any arms from any others. This module derives the
 * count from the calibrated trigger pattern instead of picking it: for each candidate effect size,
 * a simulation over Poisson-distributed per-run counts finds the smallest per-arm repetition count
 * whose power clears 0.80 at alpha 0.05 under Mann-Whitney U on the simulated samples.
 *
 * The assumptions are declared next to the code and are re-derivable from `assurance.md` §1.10:
 * arm A's trigger count per run follows roughly Poisson(lambda_A) with lambda_A in [0.7, 1.5] on a
 * catalogue-shaped task (two triggers observed across ~1,800 grown lines), and arm C reduces that by
 * an unknown factor. The curve reports what each reduction would cost in repetitions so the operator
 * picks a budget with the trade-off visible rather than hidden inside a fixed number.
 */

describe("simulation-based power analysis", () => {
  it("needs six repetitions per arm when the gate prevents everything", () => {
    const row = designCurve({ lambdaA: 1.0, ratios: [0] });
    // Poisson(1) vs certain zero: six runs give Mann-Whitney power 0.80 at alpha 0.05. This is the
    // best case, and it is already double the two repetitions the earlier experiments ran.
    expect(row[0]?.repetitions).toBe(6);
    expect(row[0]?.power).toBeGreaterThanOrEqual(0.8);
  });

  it("cannot certify a merely-halved effect within any sane budget — and says so", () => {
    const full = designCurve({ lambdaA: 1.0, ratios: [1] })[0];
    const half = designCurve({ lambdaA: 1.0, ratios: [0.5] })[0];
    // A null effect must never reach power 0.80 — if it does the test is broken.
    expect(full?.repetitions).toBeGreaterThan(16);
    // Halving the rate is not certifiable at sixteen repetitions per arm. That is a finding, not a
    // failure of the instrument: the experiment is only decisive if the gate suppresses most of the
    // rate, and a weak-effect outcome reads as "undecidable at this budget" rather than as "no effect".
    expect(half?.repetitions).toBe(Number.POSITIVE_INFINITY);
  });

  it("is monotone: weaker suppression never costs fewer repetitions", () => {
    const rows = designCurve({ lambdaA: 1.2, ratios: [0, 0.25, 0.5, 0.75, 1] });
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]?.repetitions).toBeGreaterThanOrEqual(rows[i - 1]?.repetitions ?? 0);
    }
  });

  it("is deterministic across calls with the same seed", () => {
    const first = designCurve({ lambdaA: 1.0, ratios: [0.5], seed: 20260823 });
    const second = designCurve({ lambdaA: 1.0, ratios: [0.5], seed: 20260823 });
    expect(first).toEqual(second);
  });
});

describe("SPRT boundaries and increment", () => {
  it("derives boundaries from the declared error rates alone", () => {
    const { logUpper, logLower } = sprtBoundaries({ alpha: 0.05, beta: 0.2 });
    expect(logUpper).toBeCloseTo(Math.log(0.8 / 0.05), 10);
    expect(logLower).toBeCloseTo(Math.log(0.2 / 0.95), 10);
    expect(logUpper).toBeGreaterThan(0);
    expect(logLower).toBeLessThan(0);
  });

  it("moves toward rejecting H0 when pairs are prevented, and toward accepting it when they are not", () => {
    // H1 is that the gate *raises* the prevention rate, so p1 > p0. The earlier test asserted the reverse
    // — it accumulated log(0.3/0.9) per prevented pair, driving six preventions into the *acceptance*
    // boundary while calling it the rejection boundary. A preregistered stopping rule read that way would
    // have concluded "the gate shows nothing" from six consecutive successes.
    const { logUpper, logLower } = sprtBoundaries({ alpha: 0.05, beta: 0.2 });
    const prevented = sprtIncrement({ prevented: true, p0: 0.3, p1: 0.9 });
    const notPrevented = sprtIncrement({ prevented: false, p0: 0.3, p1: 0.9 });

    expect(prevented).toBeGreaterThan(0);
    expect(notPrevented).toBeLessThan(0);

    let llr = 0;
    let pairs = 0;
    while (llr < logUpper && pairs < 20) {
      llr += prevented;
      pairs += 1;
    }
    expect(pairs).toBe(3);
    expect(llr).toBeGreaterThanOrEqual(logUpper);

    let against = 0;
    let againstPairs = 0;
    while (against > logLower && againstPairs < 20) {
      against += notPrevented;
      againstPairs += 1;
    }
    expect(against).toBeLessThanOrEqual(logLower);
  });

  it("refuses a hypothesis pair that would invert every stopping decision", () => {
    expect(() => sprtIncrement({ prevented: true, p0: 0.9, p1: 0.3 })).toThrow(/p1 > p0/);
    expect(() => sprtIncrement({ prevented: true, p0: 0, p1: 0.5 })).toThrow(/strictly between/);
  });
});
