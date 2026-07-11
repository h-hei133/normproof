# v0.87 Proof-Owned Binding Dry Run Design

## Goal

Add a contract-level proof-owned binding dry run for project-development feedback. It consumes v0.85 candidate metadata and v0.86 feedback loop metadata, then explains whether each candidate would be accepted or rejected by a future proof-owned binding gate.

## Scope

This milestone adds only compact contract metadata:

- `ProofOwnedBindingDryRunPolicy`
- `ProofOwnedBindingDryRunItem`
- `ProofOwnedBindingDryRunResult`
- `ProofOwnedBindingDryRunAuditResult`
- validators, JSON parsers, a pure result builder, and a pure audit

The contract does not bind evidence, write ledger entries, close obligations, finalize completion, execute commands, read files, validate diffs, or invoke Continuous Integration.

## Inputs

The builder accepts:

- a v0.87 dry-run policy
- a v0.85 `ProofOwnedEvidenceBindingCandidateResult`
- a v0.86-shaped feedback loop result
- `createdAt`

The contract imports and reuses the v0.85 candidate result validator. Because v0.86 currently lives in the adapter layer, the v0.87 contract owns a narrow local shape validator for the feedback result fields it consumes, preserving contract-layer direction.

## Decision Rules

An item is `accepted_for_dry_run` only when all of these are true:

- candidate status is `ready_for_binding_review`
- feedback status is `continue_allowed`
- selected-read hash strategy is not `none`
- selected-read hash value is present
- expected authority is `A0` or `A1`
- candidate source and target link metadata is clean
- no raw content is allowed

All waiting, blocked, and failed candidates are rejected. Feedback statuses `repair_required`, `blocked`, and `failed` reject every item. Authorities `A2`, `A3`, and `A4` are rejected.

## Proof Boundary

Every policy, item, result, and audit keeps:

- `dryRunOnly: true`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `rawContentAllowed: false`

Dry-run metadata, selected-read hashes, candidate metadata, and feedback metadata remain outside proof evidence. `verdict.json` and `ledger.json` remain the proof truth surfaces.

## Testing

The contract test covers:

- central exports
- policy, item, result, audit validators and parsers
- accepted item behavior
- rejection for candidate waiting, blocked, failed states
- rejection for feedback repair, blocked, failed states
- rejection for A2, A3, and A4 authorities
- rejection for missing hash metadata and source or target link issues
- audit detection for bucket mismatches, unsafe flags, raw content, and accepted items that violate policy
- documentation sync and benchmark total locks

## Documentation

Update the current implementation system map, project-development capability map, README, STRUCTURE, and the retained direction index so they mark the dry run as implemented and make the next direction the proof-owned binding approval gate. Keep proof-owned evidence binding, ledger writing, obligation closure, and the production active runtime loop explicitly not implemented.
