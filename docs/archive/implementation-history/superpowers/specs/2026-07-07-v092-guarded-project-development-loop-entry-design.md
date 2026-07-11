# v0.92 Guarded Project-development Loop Entry Design

## Purpose

Add an adapter-level guarded loop entry that consumes the existing v0.83 through v0.91 project-development metadata chain and returns one compact host-facing guarded result. The entry is metadata-only, adapter-level only, and cannot bind proof evidence, write ledger entries, close obligations, finalize completion, execute commands, validate real diffs, invoke Continuous Integration, or expose a public command.

Also close the v0.91 timestamp gap by adding `artifactCreatedAt` to the sidecar shadow binding artifact surface and adapter output while keeping `project-development-binding-shadow.json` stable.

## Architecture

The new contract lives at `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts`. It defines policy, stage summary, repair item, blocked reason, result, audit, validators, parsers, and a pure audit. It validates compact stage metadata and locks the non-proof boundary flags:

- `guardedEntryOnly: true`
- `adapterLevelOnly: true`
- `publicCommandEntry: false`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `finalizationAllowed: false`
- `rawContentIncluded: false`
- `rawContentAllowed: false`
- `selectedReadHashIsProof: false`
- `shadowBindingIsProofEvidence: false`

The new adapter lives at `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`. It accepts one input object with loop identifiers, workspace path, host step kind, requested paths, selected evidence requests, stage policies, obligation projections, upstream metadata, `artifactCreatedAt`, and `loopCreatedAt`. It orchestrates the existing inventory adapter, selected evidence reader adapter, candidate builder and audit, feedback loop, dry-run builder and audit, approval-gate builder and audit, shadow binding builder, shadow ledger binding builder, and sidecar artifact output builder.

## Status Rules

`guarded_continue` is allowed only when the host step is `work_step` or `repair_step`, feedback allows continue, the candidate is ready, dry run is accepted, approval is approved, shadow binding is ready, shadow ledger binding is ready or partial, the sidecar artifact validates, and no unsafe metadata appears.

`guarded_repair` is returned for missing selected evidence, oversized selected evidence, missing selected-read hash metadata, repair feedback, human review, or stronger evidence requirements.

`guarded_blocked` is returned for finalization attempts, blocked candidates, rejected dry runs, rejected approvals, blocked shadow binding, blocked shadow ledger binding, unavailable proof binding, or unavailable ledger writing.

`guarded_failed` is returned for validator failures, unsafe metadata, raw content, proof binding claims, ledger writing claims, obligation closure claims, or sidecar artifact summary mismatch.

## Data Flow

The adapter returns:

- `guardedLoopEntryResult`
- `guardedLoopEntryAudit`
- `feedbackResult`
- `shadowArtifactOutput` when the chain reaches a valid sidecar artifact

The result includes compact stage ids and statuses for inventory, selected evidence read, binding candidate, feedback, dry run, approval gate, shadow binding, shadow ledger binding, and sidecar shadow artifact.

## Testing

Contract tests cover valid continue, repair, blocked, failed, parser validation, boundary flag locking, unsafe metadata detection, raw content rejection, forbidden proof/ledger/closure claims, and sidecar artifact summary mismatch.

Adapter tests cover the full continue path, repair paths for selected evidence and approval review, blocked paths for finalization and proof/ledger unavailability, failed paths for unsafe metadata or artifact mismatch, v0.91 `artifactCreatedAt` propagation, and absence of verdict, ledger, context bundle, command, diff, Continuous Integration, and public command behavior.

## Documentation

Update the current implementation system map and project-development feedback capability map to mark guarded project-development loop entry as implemented. Keep public command entry, proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop explicitly outside the implementation. Update README and STRUCTURE only where the current chain or next direction would otherwise be stale. The next direction becomes guarded project-development public command entry.
