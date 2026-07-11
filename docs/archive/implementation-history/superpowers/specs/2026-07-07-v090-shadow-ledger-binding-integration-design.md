# v0.90 Shadow Ledger Binding Integration Design

## Goal

Add a compact shadow ledger binding integration for project-development feedback. It consumes v0.89 shadow binding records plus adjacent approval, candidate, and feedback metadata, then produces a ledger-adjacent preview of possible obligation impact.

## Boundary

The integration is metadata-only and preview-only. It cannot bind proof evidence, write ledger entries, close obligations, finalize completion, execute commands, invoke Continuous Integration, validate real diffs, or write proof artifacts.

The proof truth surfaces remain `verdict.json` and `ledger.json`. Shadow ledger binding output is not proof evidence.

## Contract Surface

Create `src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.ts`.

The contract exports:

- `ShadowLedgerBindingPolicy`
- `ShadowObligationProjection`
- `ShadowLedgerBindingItem`
- `ShadowLedgerBindingResult`
- `ShadowLedgerBindingAuditResult`
- validators and JSON parsers for each shape
- `buildShadowLedgerBindingResult`
- `auditShadowLedgerBinding`

The contract reuses v0.85 candidate, v0.88 approval gate, and v0.89 shadow binding validators. Obligation projections are compact declared metadata: projection id, obligation id, target evidence id, required authority, required hash strategy, and whether the projection accepts shadow binding.

## Builder Rules

The pure builder emits one shadow ledger binding item per shadow binding record.

- `shadow_record_ready` plus a matching projection, sufficient authority, matching hash strategy, present hash metadata, and passed shadow binding audit becomes `would_satisfy`.
- `shadow_record_ready` with missing projection, insufficient authority, hash mismatch, missing hash metadata, or target mismatch becomes `would_not_satisfy`.
- `shadow_record_blocked` becomes `blocked`.
- `shadow_record_waiting` becomes `rejected`.
- `shadow_record_failed` or failed shadow binding audit becomes `failed`.

The result includes all requested item buckets, obligation buckets, checked shadow record ids, and checked projection ids.

## Required Flags

Policy, items, result, and audit keep these proof boundary flags locked:

- `shadowLedgerOnly: true`
- `ledgerPreviewOnly: true`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `rawContentIncluded: false`
- `rawContentAllowed: false`
- `selectedReadHashIsProof: false`
- `shadowBindingIsProofEvidence: false`

## Adapter Integration

Create `src/adapters/project-development-feedback/shadow-ledger-binding-integration/index.ts`.

The adapter accepts the validated metadata inputs, delegates result and audit construction to the contract, validates both outputs, and returns them. It does not perform filesystem writes, process execution, Continuous Integration invocation, real diff validation, ledger writes, context bundle writes, verdict writes, or obligation closure.

## Documentation

Update the system map, capability map, README, STRUCTURE, and focused doc-lock tests to mark v0.90 shadow ledger binding integration as implemented. Keep proof-owned evidence binding, ledger writing, obligation closure, production active runtime loop, and metadata-as-proof boundaries explicitly not implemented.

The next direction becomes sidecar shadow binding artifact output.

## Verification

Use test-first implementation for contract and adapter behavior. Final verification must run:

- `rtk npm run typecheck`
- `rtk npm test`
- `rtk npm run benchmark:run`
- `rtk npm run benchmark:cross-domain`
- `rtk git diff --check`
- `rtk git diff --cached --check`
