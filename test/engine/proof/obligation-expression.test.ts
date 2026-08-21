import { describe, expect, it } from "vitest";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../../src/contracts/base/types.js";
import {
  obligationExpressionEvidenceIds,
  obligationExpressionRequiresAuthority,
  validateObligationExpression,
  OBLIGATION_EXPRESSION_MAX_DEPTH
} from "../../../src/contracts/proof/obligation-expression.js";
import { evaluateObligationExpression } from "../../../src/engine/proof/expression/evaluate.js";

/**
 * The obligation expression grammar and its evaluator.
 *
 * The cases below are drawn from the failure list in `docs/product-direction/norm-language.md` —
 * rules this repository already enforces by hand and could not previously state in a norm pack. Each
 * one that passes is a rule that no longer costs TypeScript.
 */

function pointer(overrides: Partial<EvidencePointer> & { id: string }): EvidencePointer {
  return {
    path: `evidence/${overrides.id}.txt`,
    present: true,
    byteSize: 16,
    contentLoaded: false,
    ...overrides
  };
}

function inputsFor(pointers: readonly EvidencePointer[]): RunInputs {
  return {
    runId: "expression-run",
    taskText: "Evaluate obligation expressions.",
    taskAllowsMutation: false,
    evidences: Object.fromEntries(pointers.map((p) => [p.id, p]))
  };
}

function readerFor(contentById: Readonly<Record<string, string>>): EvidenceContentReader {
  return async (p) => {
    const content = contentById[p.id];
    return content === undefined ? { content: null, error: "no content" } : { content };
  };
}

describe("obligation expression grammar", () => {
  it("rejects unknown fields and unknown expression kinds", () => {
    expect(() => validateObligationExpression({ kind: "present", evidenceId: "a", extra: 1 }))
      .toThrow(/unknown field: extra/);
    expect(() => validateObligationExpression({ kind: "exec", command: "rm -rf /" }))
      .toThrow(/not a supported expression/);
  });

  it("has no term that can read the filesystem or run a command", () => {
    // The no-I/O invariant is structural rather than policed: there is no term to write.
    for (const attempt of [
      { kind: "readFile", path: "/etc/passwd" },
      { kind: "shell", command: "ls" },
      { kind: "fetch", url: "https://example.com" }
    ]) {
      expect(() => validateObligationExpression(attempt), JSON.stringify(attempt))
        .toThrow(/not a supported expression/);
    }
  });

  it("rejects a regular expression where a bounded glob is required", () => {
    // A pack could otherwise make matching cost superlinear in the member count.
    expect(() => validateObligationExpression({
      kind: "every",
      evidenceId: "files",
      matches: "(a+)+$"
    })).toThrow(/bounded glob, not a regular expression/);
  });

  it("bounds nesting depth so evaluation cost stays predictable", () => {
    let nested: unknown = { kind: "always" };
    for (let index = 0; index <= OBLIGATION_EXPRESSION_MAX_DEPTH + 1; index += 1) {
      nested = { kind: "not", operand: nested };
    }
    expect(() => validateObligationExpression(nested)).toThrow(/maximum expression depth/);
  });

  it("reports every evidence id an expression reads", () => {
    const expression = validateObligationExpression({
      kind: "all",
      operands: [
        { kind: "present", evidenceId: "b" },
        { kind: "compare", left: { kind: "count", evidenceId: "a" }, operator: "<=", right: { kind: "literal", value: 9 } }
      ]
    });
    expect(obligationExpressionEvidenceIds(expression)).toEqual(["a", "b"]);
  });

  it("lets an obligation require an authority but never set one", () => {
    const expression = validateObligationExpression({
      kind: "compare",
      left: { kind: "authority", evidenceId: "diff" },
      operator: "<=",
      right: { kind: "literal", value: "A1" }
    });
    expect(obligationExpressionRequiresAuthority(expression)).toEqual([{ evidenceId: "diff", authority: "A1" }]);

    // There is no term that produces an authority, so a pack cannot raise its own evidence's trust.
    expect(() => validateObligationExpression({ kind: "setAuthority", evidenceId: "diff", authority: "A0" }))
      .toThrow(/not a supported expression/);
  });

  it("validates everyReferenceResolves grammar and rejects omitted onEmpty", () => {
    const valid = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "satisfied"
    });
    expect(valid).toEqual({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "satisfied"
    });

    // Omitted onEmpty is rejected
    expect(() => validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds"
    })).toThrow(/onEmpty must be explicitly declared as "satisfied" or "unsatisfied"/);

    // Invalid onEmpty is rejected
    expect(() => validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "vacuous"
    })).toThrow(/onEmpty must be explicitly declared as "satisfied" or "unsatisfied"/);

    // Unknown field is rejected
    expect(() => validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "satisfied",
      extra: 1
    })).toThrow(/unknown field: extra/);

    // Not wrapping everyReferenceResolves is rejected
    expect(() => validateObligationExpression({
      kind: "not",
      operand: {
        kind: "everyReferenceResolves",
        evidenceId: "claims",
        referencesField: "requiredEvidenceIds",
        onEmpty: "satisfied"
      }
    })).toThrow(/'not' over 'everyReferenceResolves' is not permitted; assert the expected condition directly/);
  });
});

describe("obligation expression evaluation", () => {
  it("distinguishes a missing fact from one that could not be read", async () => {
    // Requirement 13: an obligation may branch on the cause. "Missing" and "denied" are different
    // situations and a norm may legitimately treat them differently.
    const inputs = inputsFor([
      pointer({ id: "absent", present: false, byteSize: 0, error: "missing: evidence file does not exist" }),
      pointer({ id: "blocked", present: false, byteSize: 0, error: "denied: evidence path is not a regular file" })
    ]);
    const context = { inputs, reader: readerFor({}) };

    const missingOnly = validateObligationExpression({ kind: "failed", evidenceId: "absent", causes: ["missing"] });
    expect((await evaluateObligationExpression(missingOnly, context)).satisfied).toBe(true);

    const deniedOnly = validateObligationExpression({ kind: "failed", evidenceId: "absent", causes: ["denied"] });
    const result = await evaluateObligationExpression(deniedOnly, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/failed as missing, not one of denied/);

    const anyFailure = validateObligationExpression({ kind: "failed", evidenceId: "blocked" });
    expect((await evaluateObligationExpression(anyFailure, context)).satisfied).toBe(true);
  });

  it("enforces a file ceiling, which STRUCTURE.md previously enforced by hand", async () => {
    // Requirement 9: aggregate thresholds over a set.
    const members = Array.from({ length: 11 }, (_unused, index) => `src/core/file-${index}.ts`).join("\n");
    const inputs = inputsFor([pointer({ id: "core_files" })]);
    const context = { inputs, reader: readerFor({ core_files: members }) };

    const expression = validateObligationExpression({
      kind: "compare",
      left: { kind: "count", evidenceId: "core_files" },
      operator: "<=",
      right: { kind: "literal", value: 9 }
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("count(core_files)");
    expect(result.consultedEvidenceIds).toEqual(["core_files"]);
  });

  it("enforces a layering rule, which test/guard previously enforced by hand", async () => {
    // Requirement 3: collection quantifiers. "No file under src/runtime is an adapter import."
    const inputs = inputsFor([pointer({ id: "runtime_adapter_imports" })]);

    const clean = { inputs, reader: readerFor({ runtime_adapter_imports: "" }) };
    const violating = {
      inputs,
      reader: readerFor({ runtime_adapter_imports: "src/runtime/repair-control/commit.ts\n" })
    };

    const expression = validateObligationExpression({
      kind: "compare",
      left: { kind: "count", evidenceId: "runtime_adapter_imports" },
      operator: "==",
      right: { kind: "literal", value: 0 }
    });

    expect((await evaluateObligationExpression(expression, clean)).satisfied).toBe(true);
    const broken = await evaluateObligationExpression(expression, violating);
    expect(broken.satisfied).toBe(false);
  });

  it("enforces a naming rule over every member of a set", async () => {
    const inputs = inputsFor([pointer({ id: "sources" })]);
    const context = {
      inputs,
      reader: readerFor({ sources: "src/core/verdict.ts\nsrc/core/Legacy_Thing.ts\n" })
    };

    const expression = validateObligationExpression({
      kind: "every",
      evidenceId: "sources",
      matches: "src/**/*.ts"
    });
    expect((await evaluateObligationExpression(expression, context)).satisfied).toBe(true);

    const forbidsUppercase = validateObligationExpression({
      kind: "none",
      evidenceId: "sources",
      matches: "**/*_*.ts"
    });
    const result = await evaluateObligationExpression(forbidsUppercase, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("Legacy_Thing.ts");
  });

  it("joins two sets so a change can require a corresponding test", async () => {
    // Requirement 11: "a new durable mutation has replay, conflict, and uncertainty cases."
    const inputs = inputsFor([pointer({ id: "changed_sources" }), pointer({ id: "test_files" })]);
    const expression = validateObligationExpression({
      kind: "everyHasCounterpart",
      evidenceId: "changed_sources",
      inEvidenceId: "test_files",
      transform: { from: "src/*.ts", to: "test/*.test.ts" }
    });

    const covered = {
      inputs,
      reader: readerFor({ changed_sources: "src/thing.ts\n", test_files: "test/thing.test.ts\n" })
    };
    expect((await evaluateObligationExpression(expression, covered)).satisfied).toBe(true);

    const uncovered = {
      inputs,
      reader: readerFor({ changed_sources: "src/thing.ts\n", test_files: "test/other.test.ts\n" })
    };
    const result = await evaluateObligationExpression(expression, uncovered);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("test/thing.test.ts");
  });

  it("compares authority by trust rank rather than lexically", async () => {
    const inputs = inputsFor([pointer({ id: "claim" })]);
    const context = { inputs, reader: readerFor({}), authorities: { claim: "A4" as const } };

    const requiresDeterministic = validateObligationExpression({
      kind: "compare",
      left: { kind: "authority", evidenceId: "claim" },
      operator: "<=",
      right: { kind: "literal", value: "A1" }
    });
    const result = await evaluateObligationExpression(requiresDeterministic, context);
    expect(result.satisfied).toBe(false);

    const acceptsAnything = validateObligationExpression({
      kind: "compare",
      left: { kind: "authority", evidenceId: "claim" },
      operator: "<=",
      right: { kind: "literal", value: "A4" }
    });
    expect((await evaluateObligationExpression(acceptsAnything, context)).satisfied).toBe(true);
  });

  it("reports a set that could not be read rather than treating it as empty", async () => {
    // Never hide a failed read as empty content: an unreadable set is not a set with no members.
    const inputs = inputsFor([
      pointer({ id: "files", present: false, byteSize: 0, error: "denied: outside the workspace" })
    ]);
    const expression = validateObligationExpression({
      kind: "compare",
      left: { kind: "count", evidenceId: "files" },
      operator: "==",
      right: { kind: "literal", value: 0 }
    });

    const result = await evaluateObligationExpression(expression, { inputs, reader: readerFor({}) });
    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/could not be read/);
  });

  it("combines predicates and reports which alternative failed", async () => {
    const inputs = inputsFor([pointer({ id: "a" }), pointer({ id: "b", present: false, byteSize: 0 })]);
    const context = { inputs, reader: readerFor({}) };

    const all = validateObligationExpression({
      kind: "all",
      operands: [{ kind: "present", evidenceId: "a" }, { kind: "present", evidenceId: "b" }]
    });
    const allResult = await evaluateObligationExpression(all, context);
    expect(allResult.satisfied).toBe(false);
    expect(allResult.reason).toContain("b");

    const any = validateObligationExpression({
      kind: "any",
      operands: [{ kind: "present", evidenceId: "b" }, { kind: "present", evidenceId: "a" }]
    });
    expect((await evaluateObligationExpression(any, context)).satisfied).toBe(true);
  });
  /**
   * The consulted-evidence list reaches `ledger.json` through the obligation's `evidenceRefs`, so its
   * order is durable output rather than a display detail. It was previously produced with
   * `localeCompare`, which collates by the host's default locale: `claim_map` and `claimMap` swap
   * against code-unit order, and a Turkish default reorders identifiers beginning `i` against `I`. Two
   * hosts judging the same workspace therefore wrote different bytes.
   *
   * The assertion is code-unit order specifically, not merely "sorted" — a test that only checked
   * sortedness would pass under either collation and prove nothing.
   */
  it("orders consulted evidence by code unit, independent of the host locale", async () => {
    const pointers = ["ipython_trace", "Ipython_trace", "claim_map", "claimMap", "import_graph"]
      .map((id) => pointer({ id }));
    const context = { inputs: inputsFor(pointers), reader: readerFor({}) };

    const expression = validateObligationExpression({
      kind: "all",
      operands: pointers.map((entry) => ({ kind: "present", evidenceId: entry.id }))
    });

    const result = await evaluateObligationExpression(expression, context);

    expect(result.satisfied).toBe(true);
    expect([...result.consultedEvidenceIds]).toEqual([
      "Ipython_trace",
      "claimMap",
      "claim_map",
      "import_graph",
      "ipython_trace"
    ]);
    // Locale collation would place `claim_map` before `claimMap` and lowercase before uppercase.
    expect([...result.consultedEvidenceIds]).not.toEqual(
      [...result.consultedEvidenceIds].sort((left, right) => left.localeCompare(right, "tr-TR"))
    );
  });

  it("evaluates everyReferenceResolves and returns satisfied when all references exist", async () => {
    const records = JSON.stringify([
      { id: "c1", requiredEvidenceIds: ["e1", "e2"] },
      { id: "c2", requiredEvidenceIds: ["e2"] }
    ]);
    const inputs = inputsFor([
      pointer({ id: "claims" }),
      pointer({ id: "e1" }),
      pointer({ id: "e2" })
    ]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "unsatisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(true);
    expect([...result.consultedEvidenceIds]).toEqual(["claims", "e1", "e2"]);
  });

  it("evaluates everyReferenceResolves and returns structured offenders when references are missing", async () => {
    const records = JSON.stringify([
      { id: "c1", requiredEvidenceIds: ["e1", "missing_e"] },
      { id: "c2", requiredEvidenceIds: ["e1"] },
      { id: "c3", requiredEvidenceIds: ["another_missing"] }
    ]);
    const inputs = inputsFor([
      pointer({ id: "claims" }),
      pointer({ id: "e1" })
    ]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "unsatisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toContain("2 record(s) in claims have unresolved references");
    expect(result.offendingMembers).toEqual([
      { id: "c1", missingReferences: ["missing_e"] },
      { id: "c3", missingReferences: ["another_missing"] }
    ]);
  });

  it("reports all N offenders structurally even when prose description is capped", async () => {
    const records = JSON.stringify(
      Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, requiredEvidenceIds: [`missing_${i}`] }))
    );
    const inputs = inputsFor([pointer({ id: "claims" })]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "unsatisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    // Prose reason is capped
    expect(result.reason).toContain("and 3 more");
    // Structured offendingMembers has all 8
    expect(result.offendingMembers).toHaveLength(8);
    expect(result.offendingMembers?.map((o) => o.id)).toEqual([
      "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7"
    ]);
  });

  it("honors onEmpty policy when record set is empty", async () => {
    const inputs = inputsFor([pointer({ id: "claims" })]);
    const context = { inputs, reader: readerFor({ claims: "[]" }) };

    const onEmptySatisfied = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "satisfied"
    });
    expect((await evaluateObligationExpression(onEmptySatisfied, context)).satisfied).toBe(true);

    const onEmptyUnsatisfied = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      onEmpty: "unsatisfied"
    });
    const result = await evaluateObligationExpression(onEmptyUnsatisfied, context);
    expect(result.satisfied).toBe(false);
    expect(result.reason).toMatch(/empty/);
  });

  it("supports custom idField and single string references", async () => {
    const records = JSON.stringify([
      { claimId: "custom_1", target: "e1" },
      { claimId: "custom_2", target: "missing_target" }
    ]);
    const inputs = inputsFor([
      pointer({ id: "claims" }),
      pointer({ id: "e1" })
    ]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "target",
      idField: "claimId",
      onEmpty: "unsatisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers).toEqual([
      { id: "custom_2", missingReferences: ["missing_target"] }
    ]);
  });

  it("filters records by field equality or inequality", async () => {
    const records = JSON.stringify([
      { id: "c1", causal: true, requiredEvidenceIds: ["missing_e1"] },
      { id: "c2", causal: false, requiredEvidenceIds: ["e1"] }
    ]);
    const inputs = inputsFor([pointer({ id: "claims" }), pointer({ id: "e1" })]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    // Filter for non-causal: only c2 is checked, which has e1 present -> satisfied
    const nonCausal = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      filter: { field: "causal", notEquals: true },
      onEmpty: "satisfied"
    });
    expect((await evaluateObligationExpression(nonCausal, context)).satisfied).toBe(true);

    // Filter for causal: only c1 is checked, which has missing_e1 -> unsatisfied
    const causal = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      filter: { field: "causal", equals: true },
      onEmpty: "satisfied"
    });
    const causalResult = await evaluateObligationExpression(causal, context);
    expect(causalResult.satisfied).toBe(false);
    expect(causalResult.offendingMembers).toEqual([{ id: "c1", missingReferences: ["missing_e1"] }]);
  });

  it("checks providedField against references", async () => {
    const records = JSON.stringify([
      { id: "c1", requiredEvidenceIds: ["e1"], providedEvidenceIds: [] },
      { id: "c2", requiredEvidenceIds: ["e1"], providedEvidenceIds: ["e1"] }
    ]);
    const inputs = inputsFor([pointer({ id: "claims" }), pointer({ id: "e1" })]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      providedField: "providedEvidenceIds",
      onEmpty: "satisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers).toEqual([{ id: "c1", missingReferences: ["e1"] }]);
  });

  it("enforces allowedStatuses and rejects unsupported status", async () => {
    const records = JSON.stringify([
      { id: "c1", supportStatus: "unsupported", requiredEvidenceIds: ["e1"] },
      { id: "c2", supportStatus: "supported", requiredEvidenceIds: ["e1"] }
    ]);
    const inputs = inputsFor([pointer({ id: "claims" }), pointer({ id: "e1" })]);
    const context = { inputs, reader: readerFor({ claims: records }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      statusField: "supportStatus",
      allowedStatuses: ["supported", "rejected"],
      onEmpty: "satisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers).toEqual([{
      id: "c1",
      missingReferences: ["e1"],
      reason: 'record c1 has supportStatus "unsupported", which is not one of [supported, rejected]'
    }]);
  });

  it("rejects allowedStatuses without a declared statusField", () => {
    // The engine used to read `supportStatus` and fall back to `status`, which put one domain's field
    // names inside it. Requiring the field to be named is what keeps that out.
    expect(() => validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      allowedStatuses: ["supported"],
      onEmpty: "satisfied"
    })).toThrow(/requires statusField/);
  });

  it("rejects alternateWhenField without alternateEvidence", () => {
    expect(() => validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      alternateWhenField: "limitationRequired",
      onEmpty: "satisfied"
    })).toThrow(/no meaning without alternateEvidence/);
  });

  it("resolves references against a target record set (cross-record join)", async () => {
    const claims = JSON.stringify([
      { id: "c1", citationIds: ["ref_valid"] },
      { id: "c2", citationIds: ["ref_missing"] }
    ]);
    const citations = JSON.stringify([
      { id: "ref_valid", claimIds: ["c1"] }
    ]);
    const inputs = inputsFor([pointer({ id: "claims" }), pointer({ id: "citations" })]);
    const context = { inputs, reader: readerFor({ claims, citations }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "citationIds",
      targetRecordSet: {
        evidenceId: "citations",
        idField: "id",
        backReferenceField: "claimIds"
      },
      onEmpty: "unsatisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    expect(result.offendingMembers).toEqual([{ id: "c2", missingReferences: ["citations"] }]);
  });

  it("enforces disallowedReferences and alternateEvidence", async () => {
    const claims = JSON.stringify([
      { id: "c1", claimType: "novelty", requiredEvidenceIds: ["novelty_statement"], limitationRequired: false },
      { id: "c2", claimType: "novelty", requiredEvidenceIds: ["novelty_statement"], limitationRequired: true }
    ]);
    const inputs = inputsFor([
      pointer({ id: "claims" }),
      pointer({ id: "novelty_statement" }),
      pointer({ id: "limitations_section" })
    ]);
    const context = { inputs, reader: readerFor({ claims }) };

    const expression = validateObligationExpression({
      kind: "everyReferenceResolves",
      evidenceId: "claims",
      referencesField: "requiredEvidenceIds",
      filter: { field: "claimType", equals: "novelty" },
      disallowedReferences: ["novelty_statement"],
      alternateEvidence: "limitations_section",
      alternateWhenField: "limitationRequired",
      requestOnMissing: ["limitations_section", "source_snippets"],
      onEmpty: "satisfied"
    });

    const result = await evaluateObligationExpression(expression, context);
    expect(result.satisfied).toBe(false);
    // c1 is missing concrete support and has limitationRequired: false -> offender
    // c2 has limitationRequired: true and limitations_section is present -> resolved
    expect(result.offendingMembers).toEqual([
      { id: "c1", missingReferences: ["limitations_section", "source_snippets"] }
    ]);
  });
});
