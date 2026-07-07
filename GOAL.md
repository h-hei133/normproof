# v0.100 Goal: v1 Hardening and Dogfood Release

NormProof v0.100 should harden the v1 project-development self-development workflow and prepare it for v1 release.

This is a release-hardening step, not a new feature layer.

Do not add new proof logic.

Do not add new command modes.

Do not add new public artifact names.

Do not add dependencies.

## Purpose

v0.99 added the public self-development command surface.

v0.100 should make the current workflow clear, tested, documented, and safe to dogfood.

The final v1 workflow should be:

prepare_agent_work
then external agent works outside NormProof
then intake_agent_result
then admit_evidence
then reevaluate_proof with explicit proof runtime helpers

The command-line path can read compact JSON and emit deterministic JSON.

The command-line path must not execute an agent.

The command-line path must not execute host commands.

The command-line path must not write proof artifacts.

The reevaluate_proof command-line path should remain blocked unless explicit proof runtime helpers are supplied by a caller.

## Required Work

Add v1 hardening coverage around the existing v0.93 through v0.99 chain.

Do not create a new contract unless a very small release marker is clearly needed.

Prefer tests and docs over new code.

Keep file placement clean and near existing project-development feedback tests and docs.

## Required Dogfood Fixture

Add:

test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts

The fixture should cover the self-development workflow with compact deterministic metadata.

It should exercise:

- prepare_agent_work using the v0.99 command adapter
- intake_agent_result using the v0.99 command adapter
- admit_evidence using the v0.99 command adapter
- reevaluate_proof blocked without explicit proof runtime helpers
- reevaluate_proof completed with injected proof runtime helpers

The fixture must verify:

- deterministic JSON output
- command result status sequence
- no proof artifact write
- no ledger patch
- no command execution
- no agent execution
- no baseline RunInputs mutation
- proof boundary flags remain locked
- integrated preview delta comes from proof result comparison
- command-line text output remains stable for prepare_agent_work

Use existing helper shapes from v0.94 through v0.99 tests where practical.

Do not duplicate large fixture builders if existing test helpers can be moved safely.

If moving helpers would create churn, keep this dogfood test local and compact.

## Required Documentation

Update:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/project-development-feedback-capability-map.md
- docs/architecture/project-development-feedback-module-map.md

Add a clear v1 workflow section to README.

The README must explain:

- what project-development:self-dev does
- the four explicit modes
- the expected input and output style
- that external agent work happens outside NormProof
- that command-line reevaluate_proof blocks without explicit proof runtime helpers
- that v0.98 preview can run only through a caller that supplies proof runtime helpers
- that verdict.json and ledger.json remain the proof truth surfaces
- that v0.99 command output is not proof evidence
- that v0.98 preview metadata does not replace proof artifacts

## Required Limits Section

Add a concise v1 limitations section.

State clearly:

- no automatic agent execution
- no shell command execution
- no command output validation
- no real diff validation
- no Continuous Integration invocation
- no proof artifact writing from the self-development command
- no ledger patching
- no obligation closure by command logic
- no long-running background process
- no production active runtime loop

## Required Regression Tests

Add or update tests so the suite locks:

- package script project-development:self-dev exists
- no extra project-development public scripts are added
- v0.99 command adapter imports no agent execution APIs
- v0.99 command adapter imports no command execution APIs
- v0.99 command adapter imports no proof artifact writers
- v0.99 command adapter imports no ledger patch writer
- v0.99 command adapter imports no Continuous Integration APIs
- README documents the four explicit modes
- README documents the command-line reevaluate_proof blocked behavior
- system map marks v0.100 as v1 hardening and dogfood release
- capability map marks v1 self-development workflow as available with stated limits

Use existing doc-lock test style.

## Optional Release Marker

If helpful, add a very small release marker in docs only.

Do not add a new runtime contract for the marker.

Do not add a new artifact.

Do not change public proof output shape.

## Boundaries

Do not change v0.99 behavior unless a test reveals a bug.

Do not change v0.98 behavior.

Do not change v0.97 behavior.

Do not change v0.96 behavior.

Do not change v0.95 behavior.

Do not change v0.94 behavior.

Do not change proof truth semantics.

Do not change verdict.json or ledger.json artifact semantics.

Do not add dependencies.

Do not add new command modes.

Do not add new package scripts unless a test proves the existing script is wrong.

Do not execute agent.

Do not execute host commands.

Do not validate command output.

Do not validate real diffs.

Do not invoke Continuous Integration.

Do not patch ledger.

Do not write proof artifacts.

Do not close obligations by command logic.

Do not mutate baseline RunInputs.

Do not start production active runtime loop.

Do not add large dependency.

Do not use user specified reserved words in file names or file contents.

## Verification

Run:

- npm run typecheck
- npm test -- test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts test/adapters/project-development-feedback-self-development-workflow-command.test.ts
- npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts
- npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit after all checks pass.
