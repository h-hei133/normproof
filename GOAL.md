# GOAL: v0.10 Norm Modes and Enforcement Result

## Stage goal

Add mode-aware enforcement without changing proof semantics.

NormProof already produces verdict.json, ledger.json, repair-plan.json, and report.md. This stage must add an enforcement layer that decides what the current run mode does with the existing verdict.

The proof verdict must remain separate from enforcement behavior.

## Scope

Do only v0.10.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not make enforcement change verdict.json.
Do not make enforcement change ledger.json.
Do not push.
.serena files may be committed if changed.

## Required modes

Support these enforcement modes:

shadow
advisory
blocking

Do not add strict mode in this stage.

Mode meaning:

shadow:
write normal proof artifacts
never block because of proof verdict
record what would have happened

advisory:
write normal proof artifacts
never block because of proof verdict
highlight open blocking proof gaps and repair plan availability

blocking:
write normal proof artifacts
block when the proof verdict is failed, partial, or not_proven
do not block when the proof verdict is proven

Command or artifact errors may still fail regardless of mode.

## Required artifact

Add enforcement.json.

It should include:

enforcementVersion
runId
mode
sourceVerdict
wouldBlock
didBlock
exitCode
reason
openBlockingObligationCount
openBlockingObligations
proofGapSummary
repairPlanAvailable
createdAt or normalized timestamp in fixtures

enforcement.json must be derived from existing proof artifacts and mode selection.

## Core model

Add core enforcement support.

Suggested files:

src/core/enforcement-mode.ts
src/core/enforcement-result.ts
src/core/enforcement-policy.ts

Use existing local style if a better fit exists.

The enforcement policy must be deterministic.

## Mode selection

Support explicit mode selection through the existing CLI style if possible.

Preferred flag:

--enforcement shadow
--enforcement advisory
--enforcement blocking

Also support manifest mode selection if the task manifest structure has a safe place for it.

Suggested manifest field if needed:

enforcementMode

Precedence must be:

explicit CLI flag
task manifest enforcementMode
default shadow

Do not overload task mode values such as read_only or controlled_mutation.

Invalid mode must produce a clear command error.

## CLI behavior

check-run must still write proof artifacts before applying blocking enforcement when possible.

In shadow and advisory mode, proof failed or partial should not cause nonzero exit.

In blocking mode, proof failed, partial, or not_proven should cause nonzero exit after artifacts are written.

The enforcement result must record the intended exit code.

## Report behavior

report.md must include an Enforcement section when enforcement.json exists.

The section should show:

mode
source verdict
would block
did block
reason
open blocking obligation count
repair plan availability

The report must remain a projection only.

## Schema and validation

Add schema support if it fits current artifact contract style:

schemas/enforcement.schema.json

Include enforcement.json in validate:artifacts if this is small and consistent.

Do not require enforcement.json for old runs that do not have it.

## Fixtures and regeneration

Update fixtures:regen if serialized fixtures now include enforcement.json.

Serialized fixtures must remain deterministic.

Do not change existing expected proof verdicts.

## Tests

Add tests for:

shadow mode with proven verdict
shadow mode with failed verdict
advisory mode with partial or failed verdict
blocking mode with proven verdict
blocking mode with failed verdict
blocking mode with partial or not_proven verdict
invalid mode error
mode precedence
enforcement result does not alter verdict
report projects enforcement result
artifact validation if schema is added

Keep all existing v0.1 through v0.9.1 behavior passing.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run manual workflows for:

shadow failed or partial run
advisory failed or partial run
blocking failed or partial run
blocking proven run

If fixtures:regen is updated, run:

npm run fixtures:regen

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.10 is done only if:

shadow, advisory, and blocking modes exist
enforcement.json is generated
enforcement is derived from verdict and open blocking obligations
enforcement does not change proof verdict
blocking mode exits nonzero for failed, partial, or not_proven proof verdict
shadow and advisory modes do not block on proof verdict
report shows enforcement summary
tests cover mode behavior and precedence
typecheck passes
tests pass
git diff --check passes
