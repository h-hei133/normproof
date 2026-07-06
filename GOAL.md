# v0.85 Goal: Proof-Owned Evidence Binding Candidate Rule

NormProof v0.85 should add a proof-owned evidence binding candidate rule for project-development feedback.

This milestone consumes real observed adapter output from v0.83 and v0.84.

It does not bind proof evidence.

It does not write ledger.

It does not close obligations.

It does not finalize completion.

## Purpose

v0.83 observes real workspace path metadata.

v0.84 reads selected evidence files and returns compact byte and hash metadata.

v0.85 should decide which selected evidence outputs are eligible to become proof-owned binding candidates.

A candidate is not proof evidence.

A candidate only explains whether a selected evidence pointer is ready for future proof-owned binding review, waiting for evidence, blocked by policy, or failed metadata checks.

## Required Implementation

Add a focused contract under project-development feedback contracts.

Suggested source path:

src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts

Suggested test path:

test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts

Export the new public surface from src/contracts/index.ts.

Reuse existing validators where possible.

Expected inputs:

- v0.79 proof-owned handoff metadata
- v0.80 diff policy readiness metadata
- v0.81 command observation readiness metadata
- v0.82 Continuous Integration status readiness metadata
- v0.83 inventory result metadata
- v0.84 selected evidence read result metadata

Expected output:

- candidate policy
- candidate descriptor
- candidate result
- candidate audit
- validators
- parsers
- pure builder
- pure audit

Candidate statuses:

- ready_for_binding_review
- waiting_for_evidence
- blocked_by_policy
- failed_metadata_check

Required safety flags:

- canBindNow false
- canWriteLedger false
- canCloseObligations false
- rawContentAllowed false
- selectedReadHashIsProof false
- currentBehaviorUnchanged true
- proofSurfaceBehaviorUnchanged true
- noRuntimeProofBehavior true

## Required Rules

A candidate may be ready only when:

- source handoff metadata is ready
- selected evidence read status is accepted
- selected evidence hash metadata is present
- inventory source link matches
- target evidence id matches expected input
- authority is A0 or A1
- no raw content is present
- all boundary flags are safe

A candidate must wait when:

- selected evidence is missing
- selected evidence is oversized
- upstream metadata is waiting
- required selected read metadata is absent

A candidate must be blocked when:

- selected evidence is denied
- selected evidence kind is not allowed
- inventory item is not accepted
- authority is A2, A3, or A4
- policy blocks the candidate

A candidate must fail when:

- selected evidence has hash mismatch
- source links do not match
- duplicate candidate ids exist
- duplicate target evidence ids exist
- unsafe metadata appears
- raw content appears
- boundary flags are unsafe

## Documentation Updates

Update current implementation system map.

Add v0.85 to the project-development chain.

Update capability map.

Mark proof-owned evidence binding candidate rule implemented.

Keep proof-owned evidence binding not implemented.

Keep ledger writing not implemented.

Keep obligation closure not implemented.

Keep production active runtime loop not implemented.

Update the next direction to minimal active host feedback loop.

Update README.md and STRUCTURE.md only if needed.

## Tests

Add tests for:

- valid policy, descriptor, result, audit, parsers
- central exports
- builder ready, waiting, blocked, failed
- audit passed, partial, blocked, failed
- accepted selected evidence creates ready candidate
- missing selected evidence creates waiting candidate
- denied selected evidence creates blocked candidate
- hash mismatch creates failed candidate
- A2, A3, A4 authority cannot be ready
- duplicate candidate ids fail
- duplicate target evidence ids fail
- raw content is rejected
- proof claim text is rejected
- unsafe flags are rejected
- selected-read hash is not proof evidence
- capability map and system map are aligned
- benchmark totals remain stable
- new files and content avoid user specified reserved terms

## Boundaries

Do not add a real proof binding layer.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not read additional files.

Do not execute commands.

Do not invoke Continuous Integration.

Do not validate real diff content.

Do not change v0.83 or v0.84 behavior.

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
