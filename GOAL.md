# GOAL v0.4: Repeatable Shadow Run Harness

## Mission

Implement NormProof v0.4 as a repeatable shadow-run harness.

NormProof is a detachable completion-proof harness. It does not execute the user task itself. It evaluates whether a host agent completion claim is supported by explicit evidence.

This GOAL covers only v0.4. Do not implement v0.5 or later features.

## Current state

The project already has:

- v0.1 post-only git evidence support
- v0.2 before and after git evidence support
- v0.3 controlled mutation proof
- capture before and after
- verification command capture
- allow mutation mode
- core and adapter separation

Expected existing files include:

- src/core/types.ts
- src/core/truth-kernel.ts
- src/adapters/pi-shadow/check-run.ts
- src/adapters/pi-shadow/capture.ts
- src/adapters/pi-shadow/verify.ts
- test/truth-kernel.test.ts
- test/pi-shadow-adapter.test.ts

## Target milestone

v0.4 should make the current manual workflow repeatable.

The intended workflow should be clear, documented, tested, and usable with a tiny fixture project.

A user should be able to:

1. initialize a run directory
2. capture before state
3. let a host agent or human modify the workspace
4. save final answer evidence
5. capture after state
6. capture verification command output
7. check the run
8. read verdict.json and report.md

## Allowed changes

You may add or modify files in this normproof repository.

You may add:

- src/adapters/pi-shadow/init-run.ts
- src/adapters/pi-shadow/report.ts
- test fixtures under test or fixtures
- e2e tests for shadow runs
- README updates
- package.json scripts

You may refactor small internal helpers if tests stay compatible.

## Forbidden changes

Do not move NormProof into the pi repository.

Do not import pi internal modules.

Do not implement a pi extension.

Do not implement blocking mode.

Do not implement norm pack schema extraction.

Do not implement context router or token budget logic.

Do not add a database, web server, UI, or external service dependency.

Do not delete v0.1, v0.2, or v0.3 behavior.

Do not delete regression tests.

Do not treat a host final answer as A0 or A1 evidence.

Do not close a blocking obligation using only a final answer when deterministic or tool evidence is required.

## Required implementation

### 1. Run initialization

Add a CLI entry that initializes a run directory.

Suggested script:

npm run run:init -- <runDir> --workspace <workspace> --task <task text>

It should create:

- task.md
- evidence directory
- run.json or run-metadata.json

The metadata should include:

- run id
- workspace path
- created timestamp
- task text if provided
- NormProof version or milestone string

If task text is not provided, create a placeholder task.md and do not fail.

### 2. Report generation

After check-run writes verdict.json, also generate report.md.

report.md should be human readable and include:

- run id
- verdict status
- summary
- obligations with status and reasons
- evidence list with authority level
- missing or failed obligations
- suggested next action

The JSON verdict remains the machine-readable source of truth.

### 3. Preserve check behavior

check-run must still support:

- v0.1 post-only evidence
- v0.2 before and after evidence
- v0.3 allow mutation mode

Existing commands must keep working.

### 4. Fixture e2e

Add a tiny JavaScript fixture or generated temp fixture for e2e tests.

The fixture should cover:

- a buggy add function
- a test command that initially fails
- a fixed implementation that passes

Test the success path:

- capture before
- modify fixture
- capture after
- verify with passing command
- check with allow mutation
- expect proven

Test the failure path:

- verification command exits nonzero
- expect not proven, preferably failed

### 5. Documentation

Update README with:

- concept summary
- v0.4 workflow
- no mutation example
- controlled mutation example
- explanation of evidence authority
- statement that NormProof is host agnostic

## Required tests

Run and keep passing:

- npm run typecheck
- npm test
- git diff --check

Add tests for:

- run initialization creates required files
- report.md is generated from verdict
- v0.4 controlled mutation e2e success
- v0.4 controlled mutation e2e verification failure
- v0.1 and v0.2 regressions still pass

## Completion criteria

The task is complete only if:

- typecheck passes
- tests pass
- git diff --check passes
- v0.1, v0.2, and v0.3 behavior remains compatible
- v0.4 can produce both verdict.json and report.md
- no forbidden changes were made

## Stop conditions

Stop and report partial status if:

- typecheck cannot pass
- tests cannot pass
- requirements conflict with existing code
- implementing the goal requires pi internals
- implementing the goal requires v0.5 or later features

Do not silently weaken obligations to make tests pass.

## Final response format

Return:

Status: Done, Partial, or Blocked

Modified files:
- list files

Commands run:
- list commands and result

Implemented:
- concise summary

Manual scenarios:
- list covered scenarios

Remaining risks:
- list risks

Next recommended GOAL:
- one short recommendation
