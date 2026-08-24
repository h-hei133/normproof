import { describe, expect, it } from "vitest";
import { designCurve, mannWhitneyOneSidedP, sprtBoundaries, sprtIncrement } from "./power-analysis.js";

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
  it("needs eight repetitions per arm when the gate prevents everything", () => {
    const row = designCurve({ lambdaA: 1.0, ratios: [0] });
    // Poisson(1) vs certain zero: eight runs give power 0.80 at alpha 0.05 under the *exact* test. This
    // assertion read `6` while the statistic was a normal approximation, and the preregistration froze
    // that six. The number rose when the approximation was replaced by exact conditional permutation —
    // the approximation was anti-conservative, so the frozen sizing was optimistic by two runs per arm.
    expect(row[0]?.repetitions).toBe(8);
    expect(row[0]?.power).toBeGreaterThanOrEqual(0.8);
  });

  it("holds the type-I error at or below alpha when there is no effect", () => {
    // The property that fails first when a small-sample approximation is used in place of an exact test.
    // With the normal approximation this simulation rejected 8.0% of null experiments at a nominal 5%;
    // an instrument that exceeds its own alpha cannot size an experiment, because every power figure it
    // reports is borrowed from an error rate the analysis never agreed to.
    const nullRow = designCurve({ lambdaA: 1.0, ratios: [1], alpha: 0.05 })[0];
    expect(nullRow?.power).toBeLessThanOrEqual(0.05);
  });

  it("agrees with a brute-force index enumeration, ties included", () => {
    // The exact path walks multiset splits and weighs them binomially rather than enumerating index
    // subsets. Ties are where that shortcut could go wrong, so it is checked against the slow version.
    const brute = (a: readonly number[], c: readonly number[]): number => {
      const pooled = [...a, ...c];
      const u = (x: readonly number[], y: readonly number[]): number => {
        let wins = 0;
        for (const cy of y) for (const ax of x) wins += cy > ax ? 1 : cy === ax ? 0.5 : 0;
        return wins / (x.length * y.length);
      };
      const observed = u(a, c);
      let atOrBelow = 0;
      let total = 0;
      const walk = (start: number, chosen: number[]): void => {
        if (chosen.length === a.length) {
          const left = chosen.map((i) => pooled[i]);
          const right = pooled.filter((_, i) => !chosen.includes(i));
          total += 1;
          if (u(left, right) <= observed + 1e-12) atOrBelow += 1;
          return;
        }
        for (let i = start; i < pooled.length; i++) walk(i + 1, [...chosen, i]);
      };
      walk(0, []);
      return atOrBelow / total;
    };

    for (const [a, c] of [
      [[1, 1, 1, 1], [0, 0, 0, 0, 0]],
      [[1, 1, 1, 1], [0, 1, 1, 1, 1]],
      [[2, 1, 0, 3], [0, 0, 1, 2, 1]]
    ] as const) {
      const exact = mannWhitneyOneSidedP(a, c);
      expect(exact.method).toBe("exact");
      expect(exact.p).toBeCloseTo(brute(a, c), 12);
    }
  });

  it("scores the three-arm data as the results report must read it", () => {
    // The observed terminal God Module counts, complete runs only. These are the numbers
    // `12-three-arm-results.md` reports, pinned here so a change to the statistic cannot silently
    // restate a published result.
    const a = [1, 1, 1, 1];
    const b = [0, 0, 0, 0, 0];
    const c = [0, 1, 1, 1, 1];
    expect(mannWhitneyOneSidedP(a, b).p).toBeCloseTo(0.0079, 4);
    expect(mannWhitneyOneSidedP(a, c).p).toBeCloseTo(0.5556, 4);
    expect(mannWhitneyOneSidedP(b, c).p).toBeCloseTo(1, 10);
  });

  it("falls back to the normal approximation only above the enumeration cap, and says which it used", () => {
    const small = mannWhitneyOneSidedP([1, 0], [0, 1]);
    expect(small.method).toBe("exact");
    const capped = mannWhitneyOneSidedP([1, 0, 2, 3], [0, 1, 2, 3], { maxSplits: 1 });
    expect(capped.method).toBe("normal");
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
