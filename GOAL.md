# GOAL: v0.9 Obligation-driven Repair Plan

## Stage goal

Upgrade NormProof from evidence-bound verdict explanation into structured proof-gap repair planning.

v0.8 introduced evidence registry, evidence bindings, proof gaps, and verdict aggregation. v0.8.1 added schema contracts. v0.8.2 added serialized run fixtures. v0.8.3 added deterministic fixture regeneration. This stage must consume ledger.json and generate repair-plan.json that explains how open proof gaps can be resolved.

## Scope

Do only v0.9.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add advisory or blocking mode.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not let repair-plan.json affect verdict derivation.
Do not push.
.serena files may be committed if changed.

## Required artifact

Add repair-plan.json.

It must be generated from ledger.json and must not replace ledger.json, verdict.json, or report.md.

The repair plan must be an output artifact only. It must not close obligations and must not make a failed or partial verdict become proven.

## Required core model

Add core repair planning support.

Suggested files:

src/core/repair-plan.ts
src/core/repair-actions.ts

Use existing project style if there is a better local fit.

The repair plan should include:

repairPlanVersion
runId
createdAt or normalized timestamp in fixtures
sourceLedger path or id
sourceVerdict
summary
items

Each item should include:

id
obligationId
obligationTitle
gapType
bindingId when available
blocking
priority
owner
nextEvidenceNeeded
recommendedActions
forbiddenShortcuts
reason

Allowed owners should include:

host
human
verifier

Allowed priority values should include:

high
medium
low

## Gap to action mapping

Implement deterministic built-in mappings for current proof gaps.

At minimum handle:

missing_evidence
missing_verification_command
missing_verification_output
missing_verification_exit_code
captured_command_mismatch
declared_command_not_executed
verification_failed
untrusted_evidence
mutation_not_accounted
unexpected_mutation
insufficient_final_answer_claim

Each mapping must produce concrete nextEvidenceNeeded and forbiddenShortcuts.

Examples of forbidden shortcuts:

do not use final answer text as deterministic evidence
do not mark verification passed without exit code zero
do not satisfy a declared command with a different captured command
do not ignore unexpected file changes

## CLI behavior

Add a command if it fits current package style:

npm run repair:plan -- <runDir>

The command should:

read ledger.json
generate repair-plan.json
print a concise summary
exit nonzero only for command or artifact errors, not because the task verdict is failed or partial

If ledger.json is missing or invalid, return a clear error.

## Ledger and report

Do not make ledger depend on repair-plan.json.

report.md may include a concise Repair Plan section after repair-plan.json exists.

The report must remain a projection of proof artifacts, not an input to proof.

## Schema and validation

Add schema support if it fits current artifact contract pattern:

schemas/repair-plan.schema.json

Add validation for repair-plan.json to artifact validation if this is small and consistent with v0.8.1.

Do not overbuild a full validation engine.

## Fixtures and regeneration

Update serialized fixtures only if needed.

Update fixtures:regen so it can generate repair-plan.json for v0.8.2 fixture scenarios if that fits cleanly.

At minimum add v0.9 fixtures or tests for:

failed multi-command run produces repair plan
missing-evidence run produces repair plan
proven run produces empty or no-op repair plan

Do not change existing expected verdicts.

## Tests

Add tests for:

repair plan generated from missing evidence proof gap
repair plan generated from verification failed proof gap
repair plan generated from captured command mismatch proof gap
repair plan generated from unexpected mutation proof gap
proven ledger yields empty or no-op repair plan
repair plan does not alter verdict
repair-plan schema validation if schema is added
repair command works on a run directory

Keep all existing v0.1 through v0.8.3 behavior passing.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run a manual workflow that generates repair-plan.json for a failed or partial run.

If fixtures:regen is updated, run:

npm run fixtures:regen

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.9 is done only if:

repair-plan.json can be generated from ledger.json
repair items are tied to obligations and proof gaps
repair plan includes next evidence and forbidden shortcuts
proven run yields empty or no-op repair plan
failed or partial run yields actionable repair items
repair plan does not affect verdict
tests cover core gap mappings
typecheck passes
tests pass
git diff --check passes
