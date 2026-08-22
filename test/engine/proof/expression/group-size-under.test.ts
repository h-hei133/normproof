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
