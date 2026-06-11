# GOAL: v0.8.1 Schema Contracts for Evidence and Ledger

## Stage goal

Harden v0.8 by adding formal JSON schema contracts and validation for the new proof artifacts.

v0.8 introduced evidence registry, evidence bindings, proof gaps, verdict derivation summary, and multi-command verification evidence. This stage must make those structures stable and machine-checkable before v0.9 repair planning depends on them.

## Scope

Do only v0.8.1.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change existing artifact names unless unavoidable.
Do not push.
.serena files may be committed if changed.

## Required schemas

Add schema files for:

schemas/verification-runs.schema.json
schemas/ledger-v0.8.schema.json

Add more schema files only if needed to keep the structure clean.

The schemas must cover:

verification-runs.json
ledger.json v0.8 output
evidence registry entries
evidence binding entries
proof gap entries
verdict derivation summary
compiled obligation metadata
norm profile metadata

## Required validation code

Add core validation support.

Suggested files:

src/core/schema-validation.ts
src/core/artifact-contracts.ts

Use existing project conventions. Prefer lightweight local validation. Add a dependency only if the project already uses one or if it keeps the implementation clearly smaller.

Validation must support:

validate verification-runs.json
validate ledger.json
return structured validation results
include artifact path
include schema id
include pass or fail
include concise error messages

## CLI or script behavior

Add a validation command if the project has a natural command pattern.

Suggested command:

npm run validate:artifacts -- <runDir>

If adding a script is awkward, expose validation through an existing testable function and use tests to validate fixtures.

Do not make normal check-run fail on schema validation unless the current project flow already supports that safely.

## Ledger and report metadata

ledger.json must include schema contract metadata, including:

ledger schema id
ledger schema version
verification runs schema id when verification-runs.json exists

report.md must show a concise Artifact Contract section with schema ids and validation status when available.

The report must remain an output projection, not an input to proof.

## Fixture validation

Update or add fixtures so that v0.8 ledger and verification-runs artifacts are validated in tests.

Add tests for:

valid verification-runs.json
invalid verification-runs.json missing command
invalid verification-runs.json missing exit code
valid ledger v0.8 output
invalid ledger missing evidence registry
invalid ledger missing verdict derivation summary
manual run artifact validation

Keep all existing v0.1 through v0.8 behavior passing.

## Compatibility

Do not break single-command verification evidence.
Do not break no-manifest behavior.
Do not break v0.8 multi-command behavior.
Do not require old legacy runs to have v0.8 schema metadata unless they produce v0.8 ledger shape.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run one manual artifact validation workflow against a successful multi-command run.

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.8.1 is done only if:

verification-runs schema exists
ledger v0.8 schema exists
artifact validation code exists
valid fixtures pass schema validation
invalid fixtures fail with clear errors
ledger records schema contract metadata
report shows artifact contract summary
single-command compatibility remains intact
multi-command compatibility remains intact
no-manifest compatibility remains intact
typecheck passes
tests pass
git diff --check passes
