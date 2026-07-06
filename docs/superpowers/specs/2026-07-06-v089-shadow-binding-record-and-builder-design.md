# v0.89 Shadow Binding Record And Builder Design

## Goal

Add a shadow-only binding record surface that consumes v0.88 approval decisions and produces compact planning records for a future proof-owned binding layer.

## Scope

This change adds one contract module and one adapter-level builder. It does not bind proof evidence, write `verdict.json`, write `ledger.json`, write context bundles, close obligations, execute commands, invoke Continuous Integration, validate real diffs, add a public command, or change v0.85, v0.86, v0.87, or v0.88 semantics.

## Contract Surface

Create `src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.ts`.

The module exposes:

- version and contract name constants
- shadow binding policy, record, result, and audit types
- validators and JSON parsers
- a pure result builder
- a pure audit function

The builder validates and reuses the existing v0.88 approval gate result and audit validators, v0.87 dry-run result validator, v0.85 candidate result validator, and v0.86 feedback result shape validator. The contract only carries compact ids, statuses, authority labels, selected-read hash metadata, and non-proof boundary flags.

## Record Rules

Each approval decision item maps to one shadow binding record:

- `approved_for_shadow_binding` -> `shadow_record_ready`
- `requires_human_review` -> `shadow_record_waiting`
- `requires_stronger_evidence` -> `shadow_record_waiting`
- `rejected_for_binding` -> `shadow_record_blocked`
- `approval_failed` -> `shadow_record_failed`

Every record carries the v0.88 decision item id, v0.85 candidate id, v0.87 dry-run item id, target evidence id, selected-read item id, selected evidence request id, selected-read hash strategy and value, expected authority, `bindingMode: "shadow"`, and `proofRole: "candidate_shadow"`.

## Proof Boundary

Every policy, record, result, and audit keeps:

- `shadowOnly: true`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `rawContentIncluded: false`
- `rawContentAllowed: false`
- `selectedReadHashIsProof: false`

Shadow binding records are planning metadata only. They are not proof evidence, cannot close obligations, and cannot write ledger entries. `verdict.json` and `ledger.json` remain the proof truth surfaces.

## Adapter Builder

Create `src/adapters/project-development-feedback/shadow-binding-builder/index.ts`.

The adapter accepts `approvalGateResult`, `approvalGateAudit`, `dryRunResult`, `candidateResult`, `feedbackLoopResult`, `policy`, and `createdAt`, delegates construction and audit to the contract module, validates both outputs, and returns the validated `shadowBindingResult` plus `shadowBindingAudit`. It does not read files, write artifacts, run commands, invoke Continuous Integration, or validate real diffs.

## Documentation

Update the current implementation system map and capability map to mark v0.89 shadow binding record and builder implemented. Keep proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop explicitly not implemented. Change the next direction to shadow ledger binding integration. README and STRUCTURE receive only minimal alignment updates if their current v0.88 wording becomes stale.

## Testing

Add separate tests:

- `test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts`
- `test/adapters/project-development-feedback-shadow-binding-builder.test.ts`

Cover central exports, validators, parsers, pure audit, all approval-decision-to-record-status mappings, required record linkage fields, locked proof-boundary flags, raw-content rejection, unsafe metadata rejection, source id mismatch audit failures, adapter delegation, and docs alignment.
