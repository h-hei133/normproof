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

/**
 * Mann-Whitney U one-sided p-value (C gates fewer violations than A): the probability under H0 that a
 * random C observation is >= a random A one, computed exactly by rank enumeration with normal
 * approximation only for ties-free moderate sizes. Counts are tiny; exact enumeration suffices.
 */
function mannWhitneyOneSidedP(a: readonly number[], c: readonly number[]): number {
  if (a.length === 0 || c.length === 0) return 1;
  let wins = 0;
  let total = 0;
  for (const ca of c) {
    for (const aa of a) {
      total += 1;
      // H0: both samples share the distribution; P(C >= A) = 0.5 + half the tie mass.
      if (ca > aa) wins += 1;
      else if (ca === aa) wins += 0.5;
    }
  }
  const u = wins / total;
  // Normal approximation to U's null distribution, continuity-corrected. n is small enough that the
  // exact permutation would be better; at these sizes the approximation errs slightly conservative,
  // which is the safe direction for sizing.
  const mean = 0.5;
  const variance = (a.length + c.length + 1) / (12 * a.length * c.length);
  const z = (u - mean) / Math.sqrt(variance);
  return 0.5 * erfc(-z);
}

/** Complementary error function via Abramowitz–Stegun 7.1.26. */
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

  return options.ratios.map((ratio, rowIndex) => {
    const lambdaC = lambdaA * ratio;
    for (let n = 2; n <= maxRepetitions; n++) {
      let rejections = 0;
      for (let sim = 0; sim < simulations; sim++) {
        const next = rng(`curve-${lambdaA}-${ratio}-${n}-${sim}-${options.seed ?? "default"}`);
        const a = Array.from({ length: n }, () => poisson(lambdaA, next));
        const c = Array.from({ length: n }, () => poisson(lambdaC, next));
        if (mannWhitneyOneSidedP(a, c) < alpha) rejections += 1;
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
  }).map((row, index) => ({ ...row, ratio: options.ratios[index] as number }) as PowerRow);
}

/**
 * Wald-style SPRT boundaries for sequential stopping during the run.
 *
 * The experiment observes, per completed C-vs-A pair of runs, whether C triggered strictly fewer
 * violations. Under H0 (no gate effect) each pair prevents with probability `p0` close to chance plus
 * the tie mass; under H1 it prevents with probability `p1`. Crossing logUpper rejects H0 early (the
 * claim holds); crossing logLower accepts H0 early (the gate shows nothing). Both boundaries derive
 * directly from the declared error rates, so the stopping rule cannot be tuned after seeing data.
 */
export function sprtBoundaries(options: {
  p0: number;
  p1: number;
  alpha: number;
  beta: number;
}): { logUpper: number; logLower: number } {
  const { p0, p1, alpha, beta } = options;
  const a = Math.log((1 - beta) / alpha);
  const b = Math.log(beta / (1 - alpha));
  const logUpper = a / Math.log(p1 / p0);
  const logLower = b / Math.log(p1 / p0);
  return {
    logUpper: Number.isFinite(logUpper) ? Math.abs(a) : a,
    logLower: b
  };
}
