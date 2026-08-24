import { createHash } from "node:crypto";

/**
 * The three-arm experiment's sample-size instrument: a simulation-based power curve and the SPRT
 * boundaries the sequential stopping rule needs.
 *
 * Why simulation rather than a formula. The measured outcome per run is a small count of architectural
 * violations, distributions over 3–12 runs are nothing like normal, and the comparison is between two
 * noisy rates — exactly the setting where textbook formulas mislead and a Monte Carlo over the actual
 * test statistic does not. The design assumption this encodes comes from `assurance.md` §1.10: on a
 * catalogue-shaped task an ungated arm produces roughly one God Module trigger per run at full growth
 * (observed 39→61 functions across two states), so lambda_A near 1.0 is the calibrated centre and the
 * curve brackets it.
 *
 * Independence from `src/` is preserved: this file imports nothing from the product.
 */

/** Deterministic uniform [0,1) stream — mulberry32, seeded from a string for reproducibility. */
function rng(seed: string): () => number {
  let state = parseInt(createHash("sha256").update(seed).digest("hex").slice(0, 8), 16);
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Knuth-Algorithms Poisson sampler for small lambdas. */
function poisson(lambda: number, next: () => number): number {
  const limit = Math.exp(-lambda);
  let product = next();
  let count = 0;
  while (product > limit) {
    count += 1;
    product *= next();
  }
  return count;
}

/** Binomial coefficient, exact over the small counts this module enumerates. */
function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/**
 * The test statistic: the probability that a random C observation exceeds a random A one, ties counted
 * half. Low values mean C sits below A, which is the alternative this experiment tests.
 */
function uStatistic(a: readonly number[], c: readonly number[]): number {
  let wins = 0;
  for (const ca of c) {
    for (const aa of a) {
      if (ca > aa) wins += 1;
      else if (ca === aa) wins += 0.5;
    }
  }
  return wins / (a.length * c.length);
}

/** The same statistic computed from a split of the pooled multiset, in O(distinct values squared). */
function uFromAllocation(values: readonly number[], inA: readonly number[], inC: readonly number[]): number {
  let wins = 0;
  let pairs = 0;
  for (let i = 0; i < values.length; i++) {
    for (let j = 0; j < values.length; j++) {
      const weight = inA[i] * inC[j];
      if (weight === 0) continue;
      pairs += weight;
      if (values[j] > values[i]) wins += weight;
      else if (values[j] === values[i]) wins += weight * 0.5;
    }
  }
  return pairs === 0 ? 0.5 : wins / pairs;
}

export type MannWhitneyResult = { p: number; method: "exact" | "normal" };

/**
 * One-sided Mann-Whitney p-value: P(U <= observed) under H0 that both arms share one distribution.
 *
 * **Exact by conditional permutation, not by normal approximation, and the difference is not cosmetic at
 * this experiment's sample sizes.** An earlier version of this function computed only the normal
 * approximation while its own comment claimed exact rank enumeration and claimed the omitted continuity
 * and tie corrections made it *conservative*. Both claims were false, and in the direction that matters:
 * on the three-arm data (A = [1,1,1,1], C = [0,1,1,1,1]) the approximation returned 0.00027 for A versus B
 * where the exact value is 0.0079, and 0.244 for A versus C where the exact value is 0.556. The
 * approximation was anti-conservative by a factor of 29 and 2.3 — so a repetition count derived from it was
 * optimistic, which is exactly what a sizing instrument must never be.
 *
 * Identical observations are not distinguishable, so the enumeration walks *multiset splits* rather than
 * index subsets: for each distinct value it chooses how many copies land in the A sample and weighs the
 * split by the binomial count of index assignments that realise it. With this experiment's counts (0, 1, 2)
 * that is a handful of leaves rather than C(9,4).
 *
 * Above `maxSplits` leaves the normal approximation is used and `method` says so, so a caller can never
 * mistake one for the other.
 */
export function mannWhitneyOneSidedP(
  a: readonly number[],
  c: readonly number[],
  options?: { maxSplits?: number }
): MannWhitneyResult {
  if (a.length === 0 || c.length === 0) return { p: 1, method: "exact" };
  const maxSplits = options?.maxSplits ?? 200_000;
  const observed = uStatistic(a, c);

  const counts = new Map<number, number>();
  for (const value of [...a, ...c]) counts.set(value, (counts.get(value) ?? 0) + 1);
  const values = [...counts.keys()].sort((x, y) => x - y);
  const multiplicity = values.map((value) => counts.get(value) ?? 0);
  const suffix = multiplicity.reduceRight<number[]>((acc, m) => [m + (acc[0] ?? 0), ...acc], []);

  // Count the leaves before enumerating them, so an oversized problem falls back instead of hanging.
  let leaves = 0;
  const countLeaves = (index: number, remaining: number): void => {
    if (leaves > maxSplits) return;
    if (index === values.length) {
      if (remaining === 0) leaves += 1;
      return;
    }
    const low = Math.max(0, remaining - (suffix[index + 1] ?? 0));
    const high = Math.min(multiplicity[index], remaining);
    for (let k = low; k <= high; k++) countLeaves(index + 1, remaining - k);
  };
  countLeaves(0, a.length);

  if (leaves <= maxSplits) {
    let atOrBelow = 0;
    let total = 0;
    const inA = new Array<number>(values.length).fill(0);
    const walk = (index: number, remaining: number): void => {
      if (index === values.length) {
        if (remaining !== 0) return;
        let weight = 1;
        for (let k = 0; k < values.length; k++) weight *= binomial(multiplicity[k], inA[k]);
        const inC = multiplicity.map((m, k) => m - inA[k]);
        total += weight;
        // A strict comparison would drop the observed split itself and understate the p-value; the
        // tolerance absorbs the division in uStatistic rather than widening the tail.
        if (uFromAllocation(values, inA, inC) <= observed + 1e-12) atOrBelow += weight;
        return;
      }
      const low = Math.max(0, remaining - (suffix[index + 1] ?? 0));
      const high = Math.min(multiplicity[index], remaining);
      for (let k = low; k <= high; k++) {
        inA[index] = k;
        walk(index + 1, remaining - k);
      }
      inA[index] = 0;
    };
    walk(0, a.length);
    return { p: total === 0 ? 1 : atOrBelow / total, method: "exact" };
  }

  const variance = (a.length + c.length + 1) / (12 * a.length * c.length);
  const z = (observed - 0.5) / Math.sqrt(variance);
  return { p: 0.5 * erfc(-z), method: "normal" };
}

/** Complementary error function via Abramowitz-Stegun 7.1.26. */
function erfc(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.5 * ax);
  const y =
    t *
    Math.exp(
      -ax * ax -
        1.26551223 +
        t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    );
  return sign === 1 ? y : 2 - y;
}

export type PowerRow = {
  /** C's trigger rate as a fraction of A's. 0 = the gate prevents everything; 1 = no effect. */
  ratio: number;
  /** Smallest per-arm repetition count whose power clears `targetPower`. */
  repetitions: number;
  /** Achieved power at that repetition count. */
  power: number;
};

/**
 * For each suppression ratio, finds the minimum per-arm repetition count where a one-sided
 * Mann-Whitney test at `alpha` rejects H0 in at least `targetPower` of simulated experiments.
 * Each simulated experiment draws fresh A and C samples; p-values come from the same statistic the
 * analysis will use on real data.
 */
export function designCurve(options: {
  lambdaA: number;
  ratios: readonly number[];
  alpha?: number;
  targetPower?: number;
  maxRepetitions?: number;
  simulations?: number;
  seed?: string | number;
}): readonly PowerRow[] {
  const { lambdaA } = options;
  const alpha = options.alpha ?? 0.05;
  const targetPower = options.targetPower ?? 0.8;
  const maxRepetitions = options.maxRepetitions ?? 16;
  const simulations = options.simulations ?? 400;

  return options.ratios.map((ratio) => {
    const lambdaC = lambdaA * ratio;
    for (let n = 2; n <= maxRepetitions; n++) {
      let rejections = 0;
      for (let sim = 0; sim < simulations; sim++) {
        const next = rng(`curve-${lambdaA}-${ratio}-${n}-${sim}-${options.seed ?? "default"}`);
        const a = Array.from({ length: n }, () => poisson(lambdaA, next));
        const c = Array.from({ length: n }, () => poisson(lambdaC, next));
        if (mannWhitneyOneSidedP(a, c).p < alpha) rejections += 1;
      }
      const power = rejections / simulations;
      if (power >= targetPower) {
        return { ratio, repetitions: n, power };
      }
      if (n === maxRepetitions) {
        return { ratio, repetitions: Number.POSITIVE_INFINITY, power };
      }
    }
    return { ratio, repetitions: Number.POSITIVE_INFINITY, power: 0 };
  });
}

/**
 * Wald SPRT boundaries, and the per-observation increment that moves between them.
 *
 * The experiment observes, per completed A-versus-C pair, whether C triggered strictly fewer violations.
 * Under H0 that happens with probability `p0`; under H1 — the gate suppresses — with the higher `p1`. The
 * accumulated log-likelihood ratio starts at zero, moves by `sprtIncrement` per pair, and stops when it
 * crosses `logUpper` (reject H0: the claim holds) or `logLower` (accept H0: the gate shows nothing).
 *
 * **The boundaries depend only on the declared error rates, and that is not a simplification.** Wald's
 * result is `A = log((1-beta)/alpha)` and `B = log(beta/(1-alpha))`; the hypothesised rates enter through
 * the increment, not the boundary. An earlier version took `p0` and `p1`, divided the boundaries by
 * `log(p1/p0)`, then discarded the quotient and returned the undivided values — so the two parameters
 * changed nothing while appearing to matter, which is a trap for whoever later wires the accumulator. They
 * now live on the function that actually uses them.
 */
export function sprtBoundaries(options: {
  alpha: number;
  beta: number;
}): { logUpper: number; logLower: number } {
  const { alpha, beta } = options;
  return {
    logUpper: Math.log((1 - beta) / alpha),
    logLower: Math.log(beta / (1 - alpha))
  };
}

/**
 * How far one observed pair moves the log-likelihood ratio.
 *
 * `prevented` is true when arm C triggered strictly fewer violations than its paired arm A run. A
 * prevented pair is evidence for H1 and moves the ratio up; a pair that was not prevented moves it down.
 * `p1 > p0` is required, because H1 is the hypothesis that the gate *raises* the prevention rate — passing
 * them the other way round would silently invert every stopping decision.
 */
export function sprtIncrement(options: { prevented: boolean; p0: number; p1: number }): number {
  const { prevented, p0, p1 } = options;
  for (const [name, value] of [["p0", p0], ["p1", p1]] as const) {
    if (!(value > 0 && value < 1)) throw new Error(`sprtIncrement.${name} must lie strictly between 0 and 1`);
  }
  if (!(p1 > p0)) throw new Error("sprtIncrement requires p1 > p0: H1 is that the gate raises prevention");
  return prevented ? Math.log(p1 / p0) : Math.log((1 - p1) / (1 - p0));
}
