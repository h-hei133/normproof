# GOAL: v0.9.1 Repair Plan Report Projection

## Stage goal

Improve human-readable reporting by projecting an existing repair-plan.json into report.md.

v0.9 added repair-plan.json as an output-only artifact generated from ledger.json. This stage must make repair actions visible in Markdown reports without changing proof semantics or verdict derivation.

## Scope

Do only v0.9.1.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add advisory or blocking mode.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not let report.md affect verdict derivation.
Do not let repair-plan.json affect verdict derivation.
Do not push.
.serena files may be committed if changed.

## Required behavior

When repair-plan.json exists in a run directory, report.md must include a concise Repair Plan section.

The section should include:

repair item count
blocking item count
source verdict
top proof gaps
per-item obligation id
per-item gap type
per-item owner
per-item priority
per-item next evidence needed
per-item forbidden shortcuts summary

If repair-plan.json exists and has no action items, report.md should show that no repair actions are needed.

If repair-plan.json is missing, existing report behavior must remain compatible.

If repair-plan.json is invalid, report generation should not crash. Show a concise warning section if current project style supports it.

## Boundaries

report.md is only a projection of existing proof artifacts.

report.md must not close obligations.
report.md must not change verdict.json.
report.md must not change ledger.json.
report.md must not create repair-plan.json by itself.

Repair plan generation remains the job of the existing repair plan command.

## Implementation guidance

Reuse existing repair plan types and validation code where possible.

Avoid duplicating repair action mapping logic in report code.

Keep report rendering simple and deterministic.

If report rendering already has section helpers, use them.

If fixture regeneration is affected by report output, update fixtures:regen so serialized fixtures stay deterministic.

## Tests

Add tests for:

report includes Repair Plan section when repair-plan.json exists with action items
report shows no action needed when repair-plan.json has no items
report remains compatible when repair-plan.json is missing
report handles invalid repair-plan.json without crashing if supported by current report style
report Repair Plan section does not affect verdict
serialized fixtures remain deterministic if updated

Keep all existing v0.1 through v0.9 behavior passing.

## Artifact validation

Do not weaken repair-plan schema validation.

If validate:artifacts already includes repair-plan.json, keep that behavior.

Do not require repair-plan.json for runs that do not have one.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run:

npm run repair:plan -- <failed-or-partial-runDir>

Then regenerate or rebuild report for that run if the current workflow requires a separate command.

If fixtures:regen is updated, run:

npm run fixtures:regen

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.9.1 is done only if:

report.md can show repair plan summary when repair-plan.json exists
report.md shows no action needed for empty repair plans
missing repair-plan.json keeps compatible report behavior
repair plan projection does not affect verdict
repair plan projection does not affect ledger
tests cover report projection behavior
typecheck passes
tests pass
git diff --check passes
