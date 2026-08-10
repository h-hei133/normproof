import { describe, expect, it } from "vitest";
import { parseNormProfile } from "../../../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../../../src/manifest/task-manifest.js";
import { compileNormProfile } from "../../../../src/engine/proof/norm-engine.js";
import {
  validateApplicabilityExpression,
  validateObligationExpression
} from "../../../../src/contracts/proof/obligation-expression.js";
import { obligationApplies } from "../../../../src/engine/proof/expression/applicability.js";

/**
 * Obligation applicability.
 *
 * Applicability was a seven-literal enumeration with a branch per literal in the engine, which is
 * half of why decision D6 held domain breadth back: a domain whose rules applied under a new
 * condition could not be added without editing `norm-engine.ts`. These cases cover what replaced it
 * and, more importantly, what it is still not allowed to do.
 */

function taskManifest(overrides: Record<string, unknown> = {}): ReturnType<typeof parseTaskManifest> {
  return parseTaskManifest(
    JSON.stringify({
      version: "0.5",
      taskId: "applicability-task",
      mode: "read_only",
      goal: "Judge a workspace.",
      workspace: ".",
      allowsMutation: false,
      verification: { required: false, commands: [] },
      ...overrides
    }),
    "task.json"
  );
}

function profileWith(requiredWhen: unknown): string {
  return JSON.stringify({
    id: "applicability-v0",
    version: "0",
    name: "Applicability",
    description: "A pack used to exercise applicability expressions.",
    obligationTemplates: [
      {
        id: "conditional_rule",
        title: "A rule that applies conditionally",
        severity: "blocking",
        requiredWhen,
        requiredEvidence: ["artifact"],
        closureId: "evidence_presence_only",
        requiredAuthority: "A0"
      }
    ]
  });
}

describe("applicability expressions", () => {
  it("may not read evidence, so a run cannot switch a rule off by withholding it", () => {
    // Applicability is decided before collection. An evidence-reading condition would let a run
    // narrow the norm by failing to produce the very fact the rule asserts over.
    expect(() => validateApplicabilityExpression({ kind: "present", evidenceId: "artifact" }))
      .toThrow(/may not read evidence, but reads: artifact/);

    expect(() => validateApplicabilityExpression({
      kind: "compare",
      left: { kind: "count", evidenceId: "changed_files" },
      operator: ">",
      right: { kind: "literal", value: 0 }
    })).toThrow(/may not read evidence/);
  });

  it("keeps task facts out of an obligation, which asserts over evidence", () => {
    // The mirror restriction. An obligation that reads the task would be judging the request rather
    // than the work, and its verdict would not be recomputable from evidence alone.
    expect(() => validateObligationExpression({
      kind: "compare",
      left: { kind: "task", fact: "allowsMutation" },
      operator: "==",
      right: { kind: "literal", value: true }
    })).toThrow(/may not read a task fact/);
  });

  it("has no term for the goal text", () => {
    // The retired seventh literal matched prose in the goal, so wording a task differently changed
    // which norms applied. There is no term to express that now.
    expect(() => validateApplicabilityExpression({ kind: "compare", left: { kind: "task", fact: "goal" }, operator: "==", right: { kind: "literal", value: "x" } }))
      .toThrow(/fact must be one of/);
    expect(() => parseNormProfile(profileWith("task.goal includes package.json scripts"), "profile.json"))
      .toThrow(/not a supported built-in condition/);
  });

  it("accepts a named built-in condition and compiles it to the same decision as its expression", () => {
    const named = parseNormProfile(profileWith("task.allowsMutation == true"), "profile.json");
    const written = parseNormProfile(
      profileWith({
        kind: "compare",
        left: { kind: "task", fact: "allowsMutation" },
        operator: "==",
        right: { kind: "literal", value: true }
      }),
      "profile.json"
    );

    expect(named.obligationTemplates[0]?.requiredWhen).toEqual(written.obligationTemplates[0]?.requiredWhen);

    const mutating = taskManifest({ allowsMutation: true, mode: "controlled_mutation" });
    expect(compileNormProfile(named, mutating).obligations).toHaveLength(1);
    expect(compileNormProfile(named, taskManifest()).obligations).toHaveLength(0);
  });

  it("expresses a condition no built-in literal covered", () => {
    // The point of the block: this rule needed no engine change. Under the enumeration it was not
    // expressible at all — there was no literal for "read-only and verified".
    const profile = parseNormProfile(
      profileWith({
        kind: "all",
        operands: [
          {
            kind: "compare",
            left: { kind: "task", fact: "mode" },
            operator: "==",
            right: { kind: "literal", value: "read_only" }
          },
          {
            kind: "compare",
            left: { kind: "task", fact: "verificationCommandCount" },
            operator: ">",
            right: { kind: "literal", value: 0 }
          }
        ]
      }),
      "profile.json"
    );

    const readOnlyVerified = taskManifest({
      mode: "read_only",
      verification: { required: true, commands: [["npm", "test"]] }
    });
    const readOnlyUnverified = taskManifest({ mode: "read_only" });
    const mutatingVerified = taskManifest({
      mode: "controlled_mutation",
      allowsMutation: true,
      verification: { required: true, commands: [["npm", "test"]] }
    });

    expect(compileNormProfile(profile, readOnlyVerified).obligations).toHaveLength(1);
    expect(compileNormProfile(profile, readOnlyUnverified).obligations).toHaveLength(0);
    expect(compileNormProfile(profile, mutatingVerified).obligations).toHaveLength(0);
  });

  it("combines and negates conditions", () => {
    const task = taskManifest({ allowsMutation: true, mode: "controlled_mutation" });
    const mutates = validateApplicabilityExpression({
      kind: "compare",
      left: { kind: "task", fact: "allowsMutation" },
      operator: "==",
      right: { kind: "literal", value: true }
    });

    expect(obligationApplies(validateApplicabilityExpression({ kind: "always" }), task)).toBe(true);
    expect(obligationApplies(mutates, task)).toBe(true);
    expect(obligationApplies(validateApplicabilityExpression({ kind: "not", operand: mutates }), task)).toBe(false);
    expect(obligationApplies(
      validateApplicabilityExpression({ kind: "any", operands: [{ kind: "not", operand: mutates }, { kind: "always" }] }),
      task
    )).toBe(true);
  });
});
