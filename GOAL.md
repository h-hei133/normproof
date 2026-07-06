# v0.88 Goal: Proof-Owned Binding Approval Gate

NormProof v0.88 should add a proof-owned binding approval gate for project-development feedback.

This next milestone should consume v0.87 dry-run metadata, v0.86 feedback metadata, and v0.85 candidate metadata as compact planning metadata.

It must not bind proof evidence.

It must not write ledger.

It must not close obligations.

It must not finalize completion.

## Purpose

v0.85 classifies selected evidence into binding candidates.

v0.86 turns candidate status into host-facing feedback.

v0.87 explains dry-run accept or reject outcomes for future binding review.

v0.88 should add an approval gate before any real proof-owned evidence binding work.

The approval gate should decide whether a dry-run result is eligible to move to a future binding design.

The approval gate result is planning metadata only.

## Required Direction

Add a focused contract-level approval gate.

Expected input:

- approvalGatePolicy
- dryRunResult
- dryRunAudit
- candidateResult
- feedbackLoopResult
- createdAt

Expected output:

- approvalGatePolicy
- approvalGateItem
- approvalGateResult
- approvalGateAudit
- validators
- parsers
- pure builder
- pure audit

Required flags:

- approvalGateOnly true
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- finalProofBinding false
- rawContentAllowed false

## Boundaries

Do not add real proof binding.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not execute commands.

Do not invoke Continuous Integration.

Do not validate real diff content.

Do not read extra files.

Do not change v0.85, v0.86, or v0.87 semantics.

Do not add large dependency.
