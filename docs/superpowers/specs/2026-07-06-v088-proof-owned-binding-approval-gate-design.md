# v0.88 Proof-Owned Binding Approval Gate Design

## Goal

Add a contract-level approval gate that consumes v0.87 binding dry-run metadata, v0.86 host feedback metadata, and v0.85 binding candidate metadata to decide whether each item may proceed to the next shadow binding planning step.

## Scope

This change adds compact planning metadata only. It does not bind proof evidence, write ledger entries, close obligations, write public proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, read extra files, or change v0.85, v0.86, or v0.87 semantics.

## Contract Surface

Create `src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.ts`.

The module exposes:

- version and contract name constants
- approval gate policy, decision item, decision result, and audit result types
- validators and JSON parsers
- a pure decision builder
- a pure audit function

The builder validates and reuses the existing v0.87 dry-run result and audit validators, the v0.85 candidate result validator, and a light local validator for the v0.86 feedback result shape already used by v0.87.

## Decision Rules

Decision values are:

- `approved_for_shadow_binding`
- `rejected_for_binding`
- `requires_human_review`
- `requires_stronger_evidence`
- `approval_failed`

Approval is allowed only when the dry-run result is accepted, the dry-run audit passed, feedback is `continue_allowed`, the candidate is `ready_for_binding_review`, authority is A0 or A1, selected-read hash metadata exists, source and target links are clean, and no raw content or unsafe boundary claim appears.

A2, A3, and A4 authorities require human review. Missing or oversized selected evidence and missing hash metadata require stronger evidence. Policy blocks and source or target link mismatches reject binding. Unsafe metadata, raw content, unsafe proof claims, inconsistent upstream links, duplicate decision ids, or failed dry-run audit fail approval.

## Proof Boundary

Every policy, decision item, decision result, and audit result keeps:

- `approvalGateOnly: true`
- `canBindToProof: false`
- `canWriteLedger: false`
- `canCloseObligations: false`
- `finalProofBinding: false`
- `rawContentAllowed: false`

Approval metadata is not proof evidence. `verdict.json` and `ledger.json` remain the proof truth surfaces.

## Documentation

Update the current implementation system map and capability map to mark v0.88 implemented and to move the next direction to shadow binding record and builder. README and STRUCTURE should receive only the minimal text updates needed to keep the public implementation summary aligned.

## Testing

Add `test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts` with tests for central exports, validators, parsers, all decision values, A0/A1 approval, A2/A3/A4 human review, failed dry-run audit, non-accepted dry-run inputs, feedback repair, missing hash metadata, source or target link mismatch, raw content, unsafe proof flags, duplicate ids, doc alignment, benchmark totals, and blocked wording checks.
