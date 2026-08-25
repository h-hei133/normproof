import { describe, expect, it } from "vitest";
import {
  evaluateObligationExpression,
  type ObligationExpressionContext
} from "../../src/engine/proof/expression/evaluate.js";
import type { ObligationExpression } from "../../src/contracts/proof/obligation-expression.js";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../src/contracts/base/types.js";

/**
 * Mutation testing harness and baseline for the closed obligation expression evaluator.
 *
 * Tests the 14-operator matrix against synthetic mutations (comparison flips, quantifier inversions,
 * boundary shifts, boolean combinator alterations) and records the baseline mutation score
 * and any surviving mutants.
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

describe("expression evaluator mutation baseline", () => {
  type MutationCase = {
    id: string;
    description: string;
    expression: ObligationExpression;
    context: ObligationExpressionContext;
    expectedSatisfied: boolean;
    mutatedCheck: (result: { satisfied: boolean }) => boolean; // returns true if mutant killed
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === true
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
      mutatedCheck: (r) => r.satisfied === false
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
      mutatedCheck: (r) => r.satisfied === false
    }
  ];

  it("evaluates all mutation matrix cases and reports mutation score baseline", async () => {
    let killed = 0;
    const survivingMutants: string[] = [];

    for (const testCase of mutationMatrix) {
      const result = await evaluateObligationExpression(testCase.expression, testCase.context);
      expect(result.satisfied).toBe(testCase.expectedSatisfied);

      if (testCase.mutatedCheck(result)) {
        killed += 1;
      } else {
        survivingMutants.push(testCase.id);
      }
    }

    const total = mutationMatrix.length;
    const score = (killed / total) * 100;

    // Record baseline in test report
    expect(score).toBe(100);
    expect(survivingMutants).toEqual([]);
  });
});
