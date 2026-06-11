# GOAL: v0.8.2 Serialized Run Artifact Fixtures

## Stage goal

Harden v0.8.1 by adding serialized real run artifact fixtures that lock the full run directory shape.

v0.8 added evidence registry, evidence bindings, proof gaps, verdict aggregation, and multi-command verification. v0.8.1 added schema contracts and artifact validation. This stage must preserve complete run outputs as fixtures so future changes cannot silently drift ledger, verdict, report, verification-runs, or schema metadata.

## Scope

Do only v0.8.2.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add advisory or blocking mode.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not push.
.serena files may be committed if changed.

## Required fixture set

Add serialized run directory fixtures under the existing test fixture area.

Include at least:

successful multi-command manifest run
failed multi-command manifest run
missing-evidence manifest run

Each serialized run fixture should include the relevant stable artifacts:

task.json
run-metadata.json when available
evidence files needed for the run
verification-runs.json when relevant
verdict.json
ledger.json
report.md

Do not include large or environment-specific files.

## Fixture generation

If the project already has helper code for run setup, reuse it.

If useful, add a small fixture materialization helper that can copy or generate run directories in a temp location for tests.

The helper must avoid shell-specific assumptions when possible.

Do not make tests depend on network access.

## Required assertions

Add tests that validate each serialized run fixture with existing artifact validation code.

For successful multi-command fixture, assert:

artifact validation passes
verdict is proven
ledger has schema contract metadata
ledger has evidence registry
ledger has evidence bindings
ledger has verdict derivation summary
report contains Artifact Contract
report contains Evidence Registry Summary
report contains Evidence Binding Summary
report contains Verdict Derivation

For failed multi-command fixture, assert:

artifact validation passes
verdict is failed
ledger contains verification_failed or equivalent current proof gap
bindings identify the failed command evidence

For missing-evidence fixture, assert:

artifact validation passes if the artifact shape is valid
verdict is partial or current compatible not proven state
ledger contains missing evidence proof gap
report includes Proof Gaps

## Drift protection

Tests must fail if required stable sections disappear from ledger or report.

Tests must fail if schema contract metadata disappears from v0.8 ledger shape.

Tests must fail if verification-runs.json no longer validates for the serialized multi-command fixture.

## Compatibility

Do not break no-manifest behavior.
Do not break single-command behavior.
Do not break multi-command behavior.
Do not require old legacy fixtures to have v0.8 schema metadata unless they emit v0.8 ledger shape.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run npm run validate:artifacts against at least one serialized successful multi-command fixture.

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.8.2 is done only if:

serialized successful multi-command run fixture exists
serialized failed multi-command run fixture exists
serialized missing-evidence run fixture exists
fixtures include ledger, verdict, report, and relevant evidence artifacts
fixtures pass artifact validation where shape is valid
tests guard stable ledger sections
tests guard stable report sections
tests guard verification-runs validation
no proof semantics are changed
typecheck passes
tests pass
git diff --check passes
