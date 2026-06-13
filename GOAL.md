# GOAL: v0.10.1 Open Obligations Summary and Scope Control

## Stage goal

Add a compact open obligations summary artifact for low-context consumption.

v0.10 added enforcement modes and enforcement.json. This stage must add open-obligations-summary.json derived from existing proof artifacts. The summary must expose only the small set of information needed to understand open blocking proof work, next evidence needs, and enforcement status.

## Scope

Do only v0.10.1.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add advisory or blocking behavior beyond existing enforcement modes.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not make the summary affect verdict.json.
Do not make the summary affect ledger.json.
Do not make the summary affect enforcement.json.
Do not push.
.serena files may be committed if changed.

## Required artifact

Add open-obligations-summary.json.

It must be generated from existing artifacts when available:

verdict.json
ledger.json
repair-plan.json
enforcement.json

The summary must be output-only. It must not close obligations, modify repair items, or change enforcement.

## Required fields

The summary should include:

summaryVersion
runId
sourceVerdict
enforcementMode
wouldBlock
didBlock
openBlockingObligationCount
openBlockingObligations
topProofGaps
nextEvidenceNeeded
repairItemSummaries
artifactPaths
scopeHints
tokenBudgetHint
createdAt or normalized timestamp in fixtures

Open obligation entries should include:

obligationId
title
status
blocking
topGapTypes
neededEvidence
repairItemIds

Repair item summaries should include:

id
obligationId
gapType
owner
priority
nextEvidenceNeeded

artifactPaths should include paths for available proof artifacts:

verdict
ledger
repairPlan
enforcement
report

## Scope control rules

The summary must be compact and deterministic.

Do not include full ledger contents.
Do not include full verification output.
Do not include full report text.
Do not include long evidence bodies.
Do not include machine-specific absolute temp paths.

Use bounded arrays where helpful. Suggested default maximums:

openBlockingObligations: 10
topProofGaps: 10
repairItemSummaries: 10
nextEvidenceNeeded: 10

If values are omitted because of limits, include a concise truncation count or note.

## Core model

Add core summary support.

Suggested files:

src/core/open-obligations-summary.ts
src/core/scope-control.ts

Use existing local style if a better fit exists.

The implementation must be deterministic and must not duplicate proof evaluation logic.

## CLI behavior

Add a command if it fits current package style:

npm run summary:open -- <runDir>

The command should:

read existing proof artifacts
generate open-obligations-summary.json
print a concise summary
exit nonzero only for command or artifact errors

If optional artifacts such as repair-plan.json or enforcement.json are missing, generate the best summary from available verdict and ledger artifacts.

## Report behavior

report.md may include a concise Open Obligations Summary section when open-obligations-summary.json exists.

The report must remain a projection only.

## Schema and validation

Add schema support if it fits current artifact contract style:

schemas/open-obligations-summary.schema.json

Include open-obligations-summary.json in validate:artifacts if small and consistent.

Do not require this artifact for old runs that do not have it.

## Fixtures and regeneration

Update fixtures:regen if serialized fixtures should include open-obligations-summary.json.

Serialized fixtures must remain deterministic.

Do not change existing expected proof verdicts.

## Tests

Add tests for:

summary generated for proven run
summary generated for failed run with open blocking obligations
summary generated for partial or not proven run
summary generated when repair-plan.json is missing
summary generated when enforcement.json is missing
bounded summary does not include full ledger or full verification output
summary does not alter verdict
summary does not alter ledger
summary does not alter enforcement
schema validation if schema is added
command works on a run directory
report projection if added

Keep all existing v0.1 through v0.10 behavior passing.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run a manual workflow that generates open-obligations-summary.json for a failed or partial run.

If fixtures:regen is updated, run:

npm run fixtures:regen

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.10.1 is done only if:

open-obligations-summary.json can be generated
summary is derived only from existing proof artifacts
summary is compact and bounded
summary exposes open blocking obligations and next evidence needs
summary includes artifact paths instead of full artifact bodies
summary does not affect verdict, ledger, repair plan, or enforcement
tests cover missing optional artifacts
typecheck passes
tests pass
git diff --check passes
