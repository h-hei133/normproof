import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  evaluateObligationExpression,
  type ObligationExpressionContext
} from "../../src/engine/proof/expression/evaluate.js";
import type { ObligationExpression } from "../../src/contracts/proof/obligation-expression.js";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../src/contracts/base/types.js";

/**
 * Two suites over the closed obligation expression evaluator: an operator boundary matrix, and a mutation
 * baseline that actually mutates something.
 *
 * **The first version of this file scored itself.** Each case carried a `mutatedCheck` predicate defined as
 * "the result matches what we expect", `killed` was incremented when that predicate held, and nothing was ever
 * mutated — so `score === 100` and `survivingMutants === []` were guaranteed by construction, with zero
 * coupling to the evaluator's internals. It was a boundary suite wearing a mutation harness's name, and this
 * repository has now shipped three assertions of that shape: `toContain("function")` matching prose that
 * stated no ceiling, a prose-agreement test comparing the compiler against itself, and this.
 *
 * The split below is what each part honestly is. The matrix is a boundary suite over the operator set and is
 * kept for that. The mutation baseline writes a modified copy of the evaluator to a temporary directory with
 * its relative imports rewritten to absolute ones, imports it, replays the matrix against it, and calls a
 * mutant killed only when some case's result actually changes. A mutant that no case distinguishes is listed
 * as surviving, which is the number `GOAL.md` asked for.
 */

function createMockContext(files: Record<string, string>): ObligationExpressionContext {
  const evidences: RunInputs["evidences"] = {};
  for (const [id, content] of Object.entries(files)) {
    evidences[id] = {
      id,
      path: `evidence/${id}.txt`,
      present: true,
      byteSize: content.length,
      contentLoaded: false
    };
  }

  const reader: EvidenceContentReader = async (pointer: EvidencePointer) => {
    const evidenceId = pointer.id;
    if (evidenceId in files) return { content: files[evidenceId]! };
    return { content: null, error: `Evidence not found: ${evidenceId}` };
  };
  return {
    inputs: {
      runId: "mutation-test-run",
      taskText: "Mutation testing run",
      evidences
    },
    reader,
    authorities: {
      source_files: "A0",
      graph: "A0"
    }
  };
}

type MutationCase = {
  id: string;
  description: string;
  expression: ObligationExpression;
  context: ObligationExpressionContext;
  expectedSatisfied: boolean;
};

const mutationMatrix: MutationCase[] = [
  // 1. Comparison operators: ==
  {
    id: "MUT_COMPARE_EQ",
    description: "compare == operator: mutated to !=",
    expression: {
      kind: "compare",
      left: { kind: "literal", value: 10 },
      operator: "==",
      right: { kind: "literal", value: 10 }
    },
    context: createMockContext({}),
    expectedSatisfied: true,
  },
  // 2. Comparison operators: < boundary
  {
    id: "MUT_COMPARE_LT",
    description: "compare < operator at boundary: 10 < 10 should be false",
    expression: {
      kind: "compare",
      left: { kind: "literal", value: 10 },
      operator: "<",
      right: { kind: "literal", value: 10 }
    },
    context: createMockContext({}),
    expectedSatisfied: false,
  },
  // 3. Comparison operators: <= boundary
  {
    id: "MUT_COMPARE_LTE",
    description: "compare <= operator at boundary: 10 <= 10 should be true",
    expression: {
      kind: "compare",
      left: { kind: "literal", value: 10 },
      operator: "<=",
      right: { kind: "literal", value: 10 }
    },
    context: createMockContext({}),
    expectedSatisfied: true,
  },
  // 4. Comparison operators: > boundary
  {
    id: "MUT_COMPARE_GT",
    description: "compare > operator at boundary: 10 > 10 should be false",
    expression: {
      kind: "compare",
      left: { kind: "literal", value: 10 },
      operator: ">",
      right: { kind: "literal", value: 10 }
    },
    context: createMockContext({}),
    expectedSatisfied: false,
  },
  // 5. Comparison operators: >= boundary
  {
    id: "MUT_COMPARE_GTE",
    description: "compare >= operator at boundary: 10 >= 10 should be true",
    expression: {
      kind: "compare",
      left: { kind: "literal", value: 10 },
      operator: ">=",
      right: { kind: "literal", value: 10 }
    },
    context: createMockContext({}),
    expectedSatisfied: true,
  },
  // 6. Quantifier: every (all match)
  {
    id: "MUT_EVERY_PASS",
    description: "every matching all paths",
    expression: {
      kind: "every",
      evidenceId: "files",
      matches: "src/**"
    },
    context: createMockContext({ files: "src/a.ts\nsrc/b.ts" }),
    expectedSatisfied: true,
  },
  // 7. Quantifier: every (one non-matching fails)
  {
    id: "MUT_EVERY_FAIL",
    description: "every with one offending member fails",
    expression: {
      kind: "every",
      evidenceId: "files",
      matches: "src/**"
    },
    context: createMockContext({ files: "src/a.ts\noutside/b.ts" }),
    expectedSatisfied: false,
  },
  // 8. Quantifier: none
  {
    id: "MUT_NONE_PASS",
    description: "none with zero matches passes",
    expression: {
      kind: "none",
      evidenceId: "files",
      matches: "forbidden/**"
    },
    context: createMockContext({ files: "src/a.ts\nlib/b.ts" }),
    expectedSatisfied: true,
  },
  // 9. Quantifier: none (one match fails)
  {
    id: "MUT_NONE_FAIL",
    description: "none with one forbidden match fails",
    expression: {
      kind: "none",
      evidenceId: "files",
      matches: "forbidden/**"
    },
    context: createMockContext({ files: "src/a.ts\nforbidden/b.ts" }),
    expectedSatisfied: false,
  },
  // 10. Combinator: all (conjunction)
  {
    id: "MUT_ALL_CONJUNCTION",
    description: "all requires both operands to hold",
    expression: {
      kind: "all",
      operands: [
        { kind: "always" },
        {
          kind: "compare",
          left: { kind: "literal", value: 1 },
          operator: "==",
          right: { kind: "literal", value: 2 }
        }
      ]
    },
    context: createMockContext({}),
    expectedSatisfied: false,
  },
  // 11. Combinator: any (disjunction)
  {
    id: "MUT_ANY_DISJUNCTION",
    description: "any succeeds if at least one operand holds",
    expression: {
      kind: "any",
      operands: [
        {
          kind: "compare",
          left: { kind: "literal", value: 1 },
          operator: "==",
          right: { kind: "literal", value: 2 }
        },
        { kind: "always" }
      ]
    },
    context: createMockContext({}),
    expectedSatisfied: true,
  },
  // 12. Combinator: not (negation)
  {
    id: "MUT_NOT_INVERSION",
    description: "not inverts satisfied expression",
    expression: {
      kind: "not",
      operand: { kind: "always" }
    },
    context: createMockContext({}),
    expectedSatisfied: false,
  },
  // 13. groupSizeUnder ceiling
  {
    id: "MUT_GROUP_SIZE_CEILING",
    description: "groupSizeUnder fails when group exceeds ceiling",
    expression: {
      kind: "groupSizeUnder",
      evidenceId: "functions",
      ceiling: 2,
      onEmpty: "satisfied"
    },
    context: createMockContext({
      functions: "src/a.ts -> fn1\nsrc/a.ts -> fn2\nsrc/a.ts -> fn3"
    }),
    expectedSatisfied: false,
  },
  // 14. groupSizeUnder within ceiling
  {
    id: "MUT_GROUP_SIZE_PASS",
    description: "groupSizeUnder passes when group is within ceiling",
    expression: {
      kind: "groupSizeUnder",
      evidenceId: "functions",
      ceiling: 3,
      onEmpty: "satisfied"
    },
    context: createMockContext({
      functions: "src/a.ts -> fn1\nsrc/a.ts -> fn2\nsrc/a.ts -> fn3"
    }),
    expectedSatisfied: true,
  },
  // 15. acyclic
  {
    id: "MUT_ACYCLIC_FAIL",
    description: "acyclic detects cycle",
    expression: {
      kind: "acyclic",
      evidenceId: "graph"
    },
    context: createMockContext({
      graph: "src/a.ts -> src/b.ts\nsrc/b.ts -> src/a.ts"
    }),
    expectedSatisfied: false,
  },
  // 16. noDependency
  {
    id: "MUT_NO_DEPENDENCY_FAIL",
    description: "noDependency detects forbidden layer import",
    expression: {
      kind: "noDependency",
      evidenceId: "graph",
      from: "core/**",
      to: "adapters/**"
    },
    context: createMockContext({
      graph: "core/a.ts -> adapters/b.ts"
    }),
    expectedSatisfied: false,
  }
];

describe("operator boundary matrix", () => {
  it("decides every case in the operator boundary matrix as declared", async () => {
    for (const testCase of mutationMatrix) {
      const result = await evaluateObligationExpression(testCase.expression, testCase.context);
      expect(result.satisfied, `${testCase.id}: ${testCase.description}`).toBe(testCase.expectedSatisfied);
    }
    // The matrix's own size is pinned so a case cannot be dropped while the suite still passes.
    expect(mutationMatrix).toHaveLength(16);
  });
});

/**
 * The evaluator's source, and the single-token edits injected into copies of it.
 *
 * Each entry is a literal that occurs exactly once in the file — asserted before the copy is written, so a
 * refactor that moves the code fails loudly here instead of silently producing an unmutated "mutant" that
 * every case agrees with and that would then be reported as surviving.
 */
const EVALUATOR = resolve(import.meta.dirname, "../../src/engine/proof/expression/evaluate.ts");

const MUTATIONS: ReadonlyArray<{ id: string; from: string; to: string; what: string }> = [
  { id: "EQ_TO_NEQ", what: "equality becomes inequality", from: 'case "==": return l === r;', to: 'case "==": return l !== r;' },
  { id: "LT_TO_LTE", what: "strict less-than loses strictness", from: 'case "<": return l < r;', to: 'case "<": return l <= r;' },
  { id: "LTE_TO_LT", what: "less-or-equal gains strictness", from: 'case "<=": return l <= r;', to: 'case "<=": return l < r;' },
  { id: "GT_TO_GTE", what: "strict greater-than loses strictness", from: 'case ">": return l > r;', to: 'case ">": return l >= r;' },
  { id: "GTE_TO_GT", what: "greater-or-equal gains strictness", from: 'case ">=": return l >= r;', to: 'case ">=": return l > r;' },
  {
    id: "EVERY_BECOMES_NONE",
    what: "the universal quantifier stops negating its matcher, collapsing every into none",
    from: "? set.members.filter((member) => !matcher.test(member))",
    to: "? set.members.filter((member) => matcher.test(member))"
  },
  {
    id: "CEILING_OFF_BY_ONE",
    what: "the group ceiling admits one member too many",
    from: "if (members.length > expression.ceiling) {",
    to: "if (members.length > expression.ceiling + 1) {"
  }
];

/**
 * Writes one mutant to a temporary directory and returns its module.
 *
 * The copy lives outside the repository, so a crashed run cannot leave a mutated source behind for the type
 * checker or the self-judgement to find. Relative import specifiers are rewritten to absolute paths, which is
 * what lets the copy resolve from anywhere; `.js` specifiers are pointed back at the `.ts` sources the runner
 * already loads.
 */
async function importMutant(source: string, mutation: { from: string; to: string }): Promise<{
  evaluate: typeof evaluateObligationExpression;
  dispose: () => Promise<void>;
}> {
  const absolute = source.replace(/from\s*"(\.\.?\/[^"]+)"/g, (_match, specifier: string) =>
    `from "${resolve(dirname(EVALUATOR), specifier).replace(/\.js$/, ".ts")}"`);
  const mutated = absolute.replace(mutation.from, mutation.to);
  const directory = await mkdtemp(join(tmpdir(), "evaluator-mutant-"));
  const file = join(directory, "mutant.ts");
  await writeFile(file, mutated, "utf8");
  const module = (await import(file)) as { evaluateObligationExpression: typeof evaluateObligationExpression };
  return {
    evaluate: module.evaluateObligationExpression,
    dispose: () => rm(directory, { recursive: true, force: true })
  };
}

describe("expression evaluator mutation baseline", () => {
  it("declares mutations that each match the evaluator exactly once", async () => {
    const source = await readFile(EVALUATOR, "utf8");
    for (const mutation of MUTATIONS) {
      const occurrences = source.split(mutation.from).length - 1;
      expect(occurrences, `${mutation.id} anchor is not unique in the evaluator`).toBe(1);
    }
  });

  it("kills every declared mutant with the boundary matrix, and lists any that survive", async () => {
    const source = await readFile(EVALUATOR, "utf8");
    const survivors: string[] = [];
    const killedBy: Record<string, string[]> = {};

    for (const mutation of MUTATIONS) {
      const mutant = await importMutant(source, mutation);
      try {
        const distinguishing: string[] = [];
        for (const testCase of mutationMatrix) {
          let satisfied: boolean | "threw";
          try {
            satisfied = (await mutant.evaluate(testCase.expression, testCase.context)).satisfied;
          } catch {
            // A mutant that cannot evaluate at all is distinguished by that fact.
            satisfied = "threw";
          }
          if (satisfied !== testCase.expectedSatisfied) distinguishing.push(testCase.id);
        }
        if (distinguishing.length === 0) survivors.push(`${mutation.id} (${mutation.what})`);
        else killedBy[mutation.id] = distinguishing;
      } finally {
        await mutant.dispose();
      }
    }

    // The baseline, reported rather than asserted at a target: every mutant this file declares is currently
    // distinguished by the matrix. A survivor here is a real gap in the matrix and is named, not summarised.
    expect(survivors, `mutants no matrix case distinguishes: ${survivors.join(", ")}`).toEqual([]);
    expect(Object.keys(killedBy)).toHaveLength(MUTATIONS.length);
  }, 60_000);

  it("classifies an indistinguishable mutation as surviving rather than as killed", async () => {
    // The property the previous version of this file could not have had: the harness reaches its verdict from
    // the mutant's behaviour, so a mutation nothing distinguishes comes out as surviving. An identity edit is
    // the degenerate case, and if the harness reported it killed then every number it produces is decoration.
    const source = await readFile(EVALUATOR, "utf8");
    const identity = { from: 'case "==": return l === r;', to: 'case "==": return l === r;' };
    const mutant = await importMutant(source, identity);
    try {
      let distinguished = false;
      for (const testCase of mutationMatrix) {
        const satisfied = (await mutant.evaluate(testCase.expression, testCase.context)).satisfied;
        if (satisfied !== testCase.expectedSatisfied) distinguished = true;
      }
      expect(distinguished, "an identity mutation must not be distinguishable").toBe(false);
    } finally {
      await mutant.dispose();
    }
  }, 60_000);
});
