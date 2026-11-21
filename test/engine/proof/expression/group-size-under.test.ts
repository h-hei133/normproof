import { describe, expect, it } from "vitest";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../../../src/contracts/base/types.js";
import { validateObligationExpression } from "../../../../src/contracts/proof/obligation-expression.js";
import { evaluateObligationExpression } from "../../../../src/engine/proof/expression/evaluate.js";
import { declaredFunctionNames } from "../../../../src/adapters/sidecar-file/module-graph.js";

/**
 * The delegation-class obligation: every module's declared function-like names stay within a
 * declared per-module ceiling.
 *
 * These cases fix the properties GOAL.md requires of a countable class: the counter fires on a
 * workspace exhibiting the smell and stays silent on one that does not, the threshold is pinned
 * from both sides rather than by a constant nobody exercised, and an empty listing means what the
 * pack declared it to mean instead of passing by default.
 */

const LISTING_ID = "functions";

function contextFor(listing: string): { inputs: RunInputs; reader: EvidenceContentReader } {
  const pointer: EvidencePointer = {
    id: LISTING_ID,
    path: "src/**/*.ts",
    present: true,
    byteSize: Buffer.byteLength(listing, "utf8"),
    contentLoaded: false
  };
  return {
    inputs: {
      runId: "functions-run",
      taskText: "Judge responsibility ceilings.",
      taskAllowsMutation: false,
      evidences: { [LISTING_ID]: pointer }
    },
    reader: async () => ({ content: listing })
  };
}

function failedContext(error: string): { inputs: RunInputs; reader: EvidenceContentReader } {
  return {
    inputs: {
      runId: "functions-run",
      taskText: "Judge responsibility ceilings.",
      taskAllowsMutation: false,
      evidences: {
        [LISTING_ID]: { id: LISTING_ID, path: "src/**/*.ts", present: false, byteSize: 0, contentLoaded: false, error }
      }
    },
    reader: async () => ({ content: null, error })
  };
}

const groupSizeUnder = (ceiling: number, onEmpty: "satisfied" | "unsatisfied" = "unsatisfied") =>
  validateObligationExpression({
    kind: "groupSizeUnder",
    evidenceId: LISTING_ID,
    ceiling,
    onEmpty
  });

const lines = (entries: readonly [string, number][]) =>
  entries.flatMap(([module, count]) => Array.from({ length: count }, (_, index) => `${module} -> fn${index}`)).join("\n");

describe("group size under", () => {
  it("passes when every module is at or under the ceiling", async () => {
    const result = await evaluateObligationExpression(groupSizeUnder(3), contextFor(lines([["a.ts", 3], ["b.ts", 1]])));
    expect(result.satisfied).toBe(true);
  });

  it("fails and names the offending module", async () => {
    const result = await evaluateObligationExpression(
      groupSizeUnder(20),
      contextFor(lines([["clean.ts", 5], ["bloated.ts", 21]]))
    );
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers?.map((member) => member.id)).toEqual(["bloated.ts"]);
    expect(result.offendingMembers?.[0]?.reason).toContain("21 declared names against a ceiling of 20");
  });

  it("pins the threshold from both sides: exactly the ceiling passes, one over fails", async () => {
    const atCeiling = await evaluateObligationExpression(groupSizeUnder(20), contextFor(lines([["edge.ts", 20]])));
    expect(atCeiling.satisfied).toBe(true);

    const overCeiling = await evaluateObligationExpression(groupSizeUnder(20), contextFor(lines([["edge.ts", 21]])));
    expect(overCeiling.satisfied).toBe(false);
  });

  it("treats an empty listing as the pack declared: unsatisfied fails, satisfied passes", async () => {
    const refused = await evaluateObligationExpression(groupSizeUnder(20, "unsatisfied"), contextFor(""));
    expect(refused.satisfied).toBe(false);
    expect(refused.reason).toContain("empty");

    const accepted = await evaluateObligationExpression(groupSizeUnder(20, "satisfied"), contextFor(""));
    expect(accepted.satisfied).toBe(true);
  });

  it("rejects a non-positive or fractional ceiling at parse time", () => {
    expect(() => groupSizeUnder(0)).toThrow(/ceiling must be a positive integer/);
    expect(() => groupSizeUnder(2.5)).toThrow(/ceiling must be a positive integer/);
    expect(() => groupSizeUnder(-1)).toThrow(/ceiling must be a positive integer/);
  });

  it("rejects a missing onEmpty policy at parse time", () => {
    expect(() =>
      validateObligationExpression({ kind: "groupSizeUnder", evidenceId: LISTING_ID, ceiling: 20 })
    ).toThrow(/onEmpty must be explicitly declared/);
  });

  it("fails closed when the evidence could not be read", async () => {
    const result = await evaluateObligationExpression(groupSizeUnder(20), failedContext("unreadable: disk gone"));
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("could not be read");
  });

  it("reports a malformed line rather than silently ignoring it", async () => {
    const result = await evaluateObligationExpression(groupSizeUnder(20), contextFor("a line with no separator"));
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("no group separator");
  });
});

describe("declared function scanner", () => {
  it("counts the three declaration forms the calibration instrument counts", () => {
    const source = [
      "export function alpha(): void {}",
      "const beta = (): void => {};",
      "const gamma = async function (): Promise<void> {};",
      "class Widget {",
      "  ready(): void {}",
      "  static build(): Widget { return new Widget(); }",
      "}"
    ].join("\n");
    expect(declaredFunctionNames(source)).toEqual(["alpha", "beta", "gamma", "ready", "build"].sort());
  });

  it("does not count control-flow keywords or comments as functions", () => {
    const source = "// if (x) { while (y) {} }\nfunction real(): void {}\nif (value) { return; }";
    expect(declaredFunctionNames(source)).toEqual(["real"]);
  });
});

describe("a ceiling taken from the workspace's own baseline", () => {
  const BASELINE_ID = "structure_baseline";

  /**
   * The obligation bound stops being a number the pack states and becomes the number this workspace
   * accepted. These cases fix the three properties that makes the difference: it is read from evidence
   * rather than from the pack, an absent baseline is a typed failure rather than a zero, and a
   * baseline that does not record the required field fails rather than passing vacuously.
   */
  function baselineContext(listing: string, baselineContent: string | null, error?: string): {
    inputs: RunInputs;
    reader: EvidenceContentReader;
  } {
    const listingPointer: EvidencePointer = {
      id: LISTING_ID,
      path: "src/**/*.ts",
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    };
    const baselinePointer: EvidencePointer = baselineContent === null
      ? { id: BASELINE_ID, path: ".normproof/baseline.json", present: false, byteSize: 0, contentLoaded: false, ...(error !== undefined ? { error } : {}) }
      : { id: BASELINE_ID, path: ".normproof/baseline.json", present: true, byteSize: Buffer.byteLength(baselineContent, "utf8"), contentLoaded: false };
    return {
      inputs: {
        runId: "baseline-run",
        taskText: "Judge responsibility ceilings against the accepted baseline.",
        taskAllowsMutation: false,
        evidences: { [LISTING_ID]: listingPointer, [BASELINE_ID]: baselinePointer }
      },
      reader: async (pointer) => pointer.id === BASELINE_ID
        ? (baselineContent === null ? { content: null, error: error ?? "missing" } : { content: baselineContent })
        : { content: listing }
    };
  }

  const expression = {
    kind: "groupSizeUnder" as const,
    evidenceId: LISTING_ID,
    ceiling: { kind: "baseline" as const, evidenceId: BASELINE_ID },
    onEmpty: "unsatisfied" as const
  };

  const baseline = (ceiling: unknown, seed = 2) => JSON.stringify({
    version: 2, values: { declaredFunctionCount: 2 }, moduleFunctionSeed: seed,
    moduleFunctionCeilings: { "src/a.ts": ceiling }
  });

  it("accepts a workspace at the size it accepted and permits under-seed modules up to seed", async () => {
    const context = baselineContext("src/a.ts -> one\nsrc/a.ts -> two", baseline(2));
    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(true);

    const underSeedGrowth = await evaluateObligationExpression(
      expression,
      baselineContext("src/a.ts -> one\nsrc/a.ts -> two\nsrc/a.ts -> three", baseline(2, 20))
    );
    expect(underSeedGrowth.satisfied).toBe(true);
  });

  it("reports a module that grew past the accepted size, naming where the bound came from", async () => {
    const context = baselineContext(
      "src/a.ts -> one\nsrc/a.ts -> two\nsrc/a.ts -> three",
      baseline(2, 2)
    );
    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("accepted ceiling from baseline");
    expect(result.reason).toContain("src/a.ts");
  });

  it("treats an absent baseline as a typed failure, never as a ceiling of zero", async () => {
    // The load-bearing case. Reading absence as 0 would fail every module; reading it as a pass would
    // make the obligation decorative. Neither is what the pack asked for.
    const context = baselineContext("src/a.ts -> one", null, "missing: baseline file could not be read");
    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/could not be read|missing/);
  });

  it("requires explicit migration of flat numeric baselines", async () => {
    const context = baselineContext("src/a.ts -> one", JSON.stringify({ sourceFileCount: 12 }));
    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("baseline-migration stale");
  });

  it("refuses a baseline whose field is not a usable number", async () => {
    const malformed = await evaluateObligationExpression(
      expression,
      baselineContext("src/a.ts -> one", baseline("two"))
    );
    expect(malformed.satisfied).toBe(false);
    expect(malformed.reason).toMatch(/non-negative integer/);

    const negative = await evaluateObligationExpression(
      expression,
      baselineContext("src/a.ts -> one", baseline(-3))
    );
    expect(negative.satisfied).toBe(false);
  });

  it("enforces an explicitly accepted zero ceiling when the seed is also zero", async () => {
    const result = await evaluateObligationExpression(
      expression,
      baselineContext("src/a.ts -> one", baseline(0, 0))
    );
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers?.[0]?.reason).toContain("ceiling of 0");
  });
});
