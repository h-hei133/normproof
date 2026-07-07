# v0.93 Goal: Guarded Project-development Public Command Entry

NormProof v0.93 should add a guarded project-development public command entry.

This milestone consumes v0.92 guarded loop entry metadata and exposes the narrowest safe public command for project-development feedback.

It must first reduce the v0.92 repeated observation risk by making the command flow use one consistent observed metadata set.

It does not bind proof evidence.

It does not write ledger.

It does not close obligations.

It does not finalize completion.

## Purpose

v0.92 provides an adapter-level guarded loop entry.

v0.93 should make that entry usable from a public command while preserving proof boundaries.

The command should return:

- guarded loop result
- guarded loop audit
- feedback result
- sidecar shadow artifact output when available
- repair packet or blocked packet when needed

The command output is still not proof evidence.

## Required Implementation

Add one public command entry and a small command input contract.

Suggested contract path:

src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts

Suggested command path:

src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts

Suggested contract test path:

test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts

Suggested command test path:

test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts

Export the contract public surface from src/contracts/index.ts.

Add one package script for the public command.

Suggested script name:

project-development:guarded-loop

Do not add more than one script.

## Single Observation Requirement

Do not keep the v0.92 repeated observation pattern as the command behavior.

Refactor minimally so the public command uses one consistent observed metadata set for:

- inventory
- selected evidence read
- binding candidate
- feedback
- dry run
- approval gate
- shadow binding
- shadow ledger binding
- sidecar shadow artifact

Prefer adding a shared internal helper in the v0.92 adapter if needed.

Do not duplicate v0.83 through v0.92 logic.

## Expected Contract Surface

Implement:

- guardedCommandEntryPolicy
- guardedCommandEntryInput
- guardedCommandEntryOutput
- guardedCommandEntryOutputSummary
- guardedCommandEntryAudit
- validators
- parsers
- pure audit

Required input fields:

- commandRunId
- loopInput
- outputMode
- createdAt

Allowed outputMode values:

- stdout_only
- object_only

Required output fields:

- commandRunId
- guardedLoopEntryResult
- guardedLoopEntryAudit
- feedbackResult
- shadowArtifactName
- shadowArtifactText
- repairPacket
- blockedPacket
- summary
- safety

Required safety flags:

- publicCommandEntry true
- guardedEntryOnly true
- commandOutputOnly true
- proofEvidence false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- finalProofBinding false
- finalizationAllowed false
- rawContentIncluded false
- rawContentAllowed false
- selectedReadHashIsProof false
- shadowBindingIsProofEvidence false

## Command Behavior

The command should read compact JSON input.

It should emit deterministic JSON output.

It may print to stdout.

It must not write proof truth artifacts.

It must not write verdict.json.

It must not write ledger.json.

It must not write context-bundle.json.

It must not execute shell commands.

It must not invoke Continuous Integration.

It must not validate real diff content.

It must not close obligations.

It must not bind proof evidence.

## Output Rules

When guarded status is guarded_continue:

- include shadowArtifactName
- include shadowArtifactText
- include empty repair packet
- include empty blocked packet

When guarded status is guarded_repair:

- include repair packet
- include repair reason ids
- include shadow artifact only if safely available

When guarded status is guarded_blocked:

- include blocked packet
- include blocked reason ids
- include shadow artifact only if safely available

When guarded status is guarded_failed:

- include audit failure ids
- do not claim proof success
- do not include unsafe raw content

## Tests

Add focused tests for:

- central exports
- validators and parsers
- command output audit passed and failed
- public command returns deterministic JSON output for safe fixture input
- command output contains guarded loop result and audit
- command output contains sidecar shadow artifact text when available
- repair packet is returned for missing selected evidence
- blocked packet is returned for finalization attempt
- failed output is returned for unsafe metadata
- single observation behavior is enforced or documented by test-visible stage ids
- no proof artifact writes
- no shell command execution hooks
- no Continuous Integration invocation
- no real diff validation
- no ledger writing
- no obligation closure
- package script added exactly once
- existing package scripts preserved
- selected-read hash is never proof evidence
- shadow binding metadata is never proof evidence
- capability map and system map are aligned
- next direction is guarded project-development runtime integration design
- benchmark totals remain stable
- new files and content avoid user specified reserved terms

## Documentation Updates

Update current implementation system map.

Add v0.93 to the project-development chain.

Update capability map.

Mark guarded project-development public command entry implemented.

State clearly that v0.93 exposes a narrow public command entry.

Keep proof-owned evidence binding not implemented.

Keep ledger writing not implemented.

Keep obligation closure not implemented.

Keep production active runtime loop not implemented.

Update the next direction to guarded project-development runtime integration design.

Update README.md and STRUCTURE.md only if needed.

## Boundaries

Do not add real proof binding.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not execute shell commands.

Do not invoke Continuous Integration.

Do not validate real diff content.

Do not read extra files beyond compact command input and existing selected evidence reader behavior.

Do not add more than one package script.

Do not change v0.83 through v0.92 semantics except the single observation refactor needed by this command.

Do not add large dependency.

## Verification

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit only after all checks pass.
