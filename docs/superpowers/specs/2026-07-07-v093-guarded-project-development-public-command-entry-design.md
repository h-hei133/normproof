# v0.93 Guarded Project-development Public Command Entry Design

## Purpose

Expose the narrowest public command entry for the v0.92 guarded project-development loop entry. The command reads compact JSON input, runs the guarded metadata chain, and returns deterministic JSON output. The output is command output only and is not proof evidence.

v0.93 also closes the v0.92 repeated observation risk. The command path must use one consistent observed metadata set for inventory, selected evidence read, binding candidate, feedback, dry run, approval gate, shadow binding, shadow ledger binding, and sidecar shadow artifact output.

## Architecture

Add a command contract at `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts`. It defines policy, input, output, output summary, audit, validators, parsers, and a pure audit. It locks these flags on all command output:

- `publicCommandEntry: true`
- `guardedEntryOnly: true`
- `commandOutputOnly: true`
- `proofEvidence: false`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `finalizationAllowed: false`
- `rawContentIncluded: false`
- `rawContentAllowed: false`
- `selectedReadHashIsProof: false`
- `shadowBindingIsProofEvidence: false`

Add the command entry at `src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts`. It parses compact input JSON, validates the command contract, calls v0.92 guarded loop entry, builds the command output contract, and returns deterministic JSON text. It may print that text when invoked as a script, but it must not write proof artifacts, execute shell commands, invoke Continuous Integration, validate real diffs, bind proof evidence, write ledger entries, or close obligations.

## Single Observation Flow

Refactor the v0.86/v0.92 boundary minimally:

- v0.86 exposes a helper that builds feedback from already observed inventory, selected-read, candidate, and candidate-audit metadata.
- v0.92 observes inventory and selected reads once, builds candidate and audit once, then reuses the v0.86 helper for feedback.
- v0.93 calls v0.92 and projects its output into the command contract.

The command summary records compact stage result ids and `singleObservationFlow: true`.

## Output Rules

For `guarded_continue`, include `shadowArtifactName` and `shadowArtifactText`; repair and blocked packets are empty.

For `guarded_repair`, include a repair packet with compact reason ids and include shadow artifact text only when safely available.

For `guarded_blocked`, include a blocked packet with compact reason ids and include shadow artifact text only when safely available.

For `guarded_failed`, include audit failure ids, do not claim proof success, and do not include raw content.

## Documentation

Update the current implementation system map and project-development capability map to mark guarded project-development public command entry implemented. Keep proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop not implemented. Change the next direction to guarded project-development runtime integration design. Update README and STRUCTURE only where the current technical solution snapshot or next direction would otherwise be stale.
