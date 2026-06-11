# GOAL: v0.8.3 Deterministic Fixture Regeneration

## Stage goal

Harden v0.8.2 by adding a deterministic fixture regeneration flow for serialized run artifacts.

v0.8.2 added serialized run directory fixtures that lock ledger, verdict, report, schema metadata, evidence registry, evidence bindings, proof gaps, and verification runs. This stage must make those fixtures easy and safe to regenerate without manual editing.

## Scope

Do only v0.8.3.

Do not add host adapters.
Do not add new norm packs.
Do not add automatic repair.
Do not add advisory or blocking mode.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change proof semantics.
Do not push.
.serena files may be committed if changed.

## Required command

Add a deterministic regeneration command.

Preferred script name:

npm run fixtures:regen

The command must regenerate the existing v0.8.2 serialized fixtures:

test/fixtures/v0.8.2/successful-multi-command
test/fixtures/v0.8.2/failed-multi-command
test/fixtures/v0.8.2/missing-evidence-manifest

Use a different script name only if the project already has a stronger naming pattern.

## Required behavior

The regeneration command must:

write all stable files needed by each fixture
normalize timestamps
normalize temp paths
normalize run ids where needed
avoid machine-specific absolute paths
avoid network access
preserve fixture intent
preserve artifact validation pass status where expected
preserve verdict outcomes

Expected verdicts:

successful multi-command is proven
failed multi-command is failed
missing-evidence manifest is partial or the current compatible not proven state

## Implementation guidance

Reuse existing run setup, artifact validation, and fixture helper code where possible.

If helper code is needed, keep it small and local to tests or adapter tooling.

Do not duplicate large proof logic inside fixture generation.

Proof semantics must remain in core.

The regeneration flow may call existing run:init, capture, verify, verify:manifest, check-run, or validation commands if that is the safest project fit.

## Determinism checks

Add tests or a scripted check that ensures regenerated fixtures are stable.

At minimum, tests must assert:

serialized fixtures still validate
ledger required sections remain present
report required sections remain present
verification-runs.json remains valid for the multi-command fixtures
regenerated artifact values do not contain temp directory paths
regenerated artifact values do not contain volatile timestamps

If practical, add a test helper that regenerates into a temp directory and compares normalized output to committed fixtures.

## Fixture contents

Each regenerated fixture must keep the relevant stable files:

task.json
run-metadata.json when available
evidence files needed for the run
verification-runs.json when relevant
verdict.json
ledger.json
report.md

Do not include large or machine-specific files.

## Compatibility

Do not break no-manifest behavior.
Do not break single-command behavior.
Do not break multi-command behavior.
Do not require old legacy fixtures to use this regeneration flow.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run fixtures:regen
npm run validate:artifacts -- test/fixtures/v0.8.2/successful-multi-command
npm run typecheck
npm test
git diff --check

After regeneration, inspect git diff and confirm only intended serialized fixture or tooling changes exist.

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.8.3 is done only if:

fixtures:regen or equivalent command exists
all three v0.8.2 serialized fixtures can be regenerated
regenerated fixtures are normalized and deterministic
artifact validation passes for the successful multi-command fixture
serialized fixture tests still pass
no proof semantics are changed
typecheck passes
tests pass
git diff --check passes
