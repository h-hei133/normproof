# CEL Applicability Evaluation

## Purpose

A norm requirement should apply only when its declared context is true.

Early implementations often encode applicability as hard-coded string unions, TypeScript condition branches, or natural-language `appliesTo` fields. These forms become difficult to extend across domains.

Common Expression Language provides a controlled expression model that can be embedded behind a NormProof-owned evaluator. CEL-ES is an ECMAScript implementation suitable for TypeScript integration.

## Correct Responsibility

CEL answers:

> Does this obligation apply to this normalized task and workspace context?

CEL does not answer whether the obligation is satisfied, whether evidence is trustworthy, whether a waiver is valid, whether the final verdict is proven, or whether proof artifacts may be written.

## Normalized Context

CEL expressions should receive a bounded context, not arbitrary runtime objects.

```json
{
  "task": {
    "allowsMutation": true,
    "domain": "software-development",
    "claimsCompletion": true
  },
  "workspace": {
    "languageFamilies": ["typescript"],
    "changedFiles": [
      "src/runtime/example.ts"
    ],
    "hasReleaseArtifacts": false
  },
  "project": {
    "maturity": 2,
    "usesGit": true,
    "usesPackageManager": true
  },
  "verification": {
    "declaredCommandIds": ["typecheck", "test"]
  }
}
```

Do not expose filesystem APIs, command execution, environment variables, or secret-bearing objects.

## Expression Examples

### Typed code change

```text
"typescript" in workspace.languageFamilies
&& workspace.changedFiles.exists(p, p.endsWith(".ts"))
```

### Mutation task

```text
task.allowsMutation
&& workspace.changedFiles.size() > 0
```

### Release-related requirement

```text
project.maturity >= 3
&& workspace.hasReleaseArtifacts
```

## Compilation and Validation

Applicability expressions should be:

1. parsed and type-checked during Norm Pack compilation;
2. stored in normalized compiled form;
3. evaluated against a versioned context schema;
4. bounded by execution limits;
5. tested with positive and negative fixtures.

A malformed expression should prevent pack activation, not fail unpredictably during proof evaluation.

## Evaluator Interface

```ts
interface ApplicabilityEvaluator {
  language: "cel";
  validate(expression: string, contextSchemaId: string): ValidationResult;
  evaluate(expression: string, context: ApplicabilityContext): ApplicabilityResult;
}
```

`ApplicabilityResult` should include:

- applicable boolean;
- evaluator version;
- expression digest;
- context schema version;
- context projection digest;
- diagnostics.

## Fail-Closed Semantics

If applicability cannot be evaluated safely:

- do not silently mark the obligation inapplicable;
- return a compilation or evaluation error;
- preserve the affected obligation identity;
- prevent a false proven verdict.

## Context Evolution

Version the context schema.

When a new field is added:

- old packs remain evaluable under their declared schema;
- new expressions declare the required schema;
- adapters and task normalization produce an explicit context version;
- compatibility tests cover old and new forms.

## Relationship to Catalog Applicability

Catalog labels such as `maturity-2`, `production`, or `ci_cd` can be mapped into context and expressions.

```text
"maturity-2"
→ project.maturity >= 2
```

The mapping should be visible in compiler output and source provenance.

## Learning Outcome

CEL provides a reusable, controlled applicability language. It replaces proliferating hard-coded conditions without taking ownership of evidence, closure, or proof.
