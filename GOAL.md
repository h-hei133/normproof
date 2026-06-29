# v0.29 Goal: Gate Engine v0

This milestone turns Norm Engineering Runtime direction into executable runtime behavior.

v0.29 must add a small Gate Engine v0.
It must not be another documentation-only milestone.

Core rule:

Gate Engine is a runtime layer for checking norm constraints before or around proof-kernel evaluation.
Gate results are runtime artifacts.
Gate results are not terminal verdicts.
The Norm-Proof Kernel still owns proof semantics, ledger, obligation closure, proof gaps, and verdict derivation.

Required work:

1. Add a small gate contract.

Create a clean contract module for Gate Engine v0.

It must define:

- gate id
- gate type
- gate severity
- gate status
- required evidence ids
- observed evidence ids
- reason
- source
- compact metadata-only result shape

Supported gate types for v0.29 only:

- artifact_exists
- schema_valid
- checklist_complete
- command_passed
- human_review_required

Supported gate statuses:

- pass
- fail
- warn
- not_applicable

Supported gate severities:

- blocking
- advisory

2. Add a small Gate Engine runtime.

Create a focused runtime module that evaluates gate definitions against compact inputs.

The engine must support the five v0.29 gate types.

Rules:

- artifact_exists checks evidence pointer presence
- schema_valid uses explicit validator functions or compact validation results only
- checklist_complete checks required evidence ids
- command_passed checks captured command status evidence only and must not execute commands
- human_review_required requires explicit A2 evidence when blocking

The engine must not read arbitrary files.
The engine must not execute commands.
The engine must not call host tools.
The engine must not load raw evidence bodies.
The engine must not decide terminal truth.

3. Preserve proof kernel boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- context bundle proof-source semantics
- benchmark verdict totals

Gate results may be used as runtime diagnostics.
Gate results must not replace proof obligations.
Gate results must not close blocking deterministic obligations through A3 or A4 evidence.
A host final answer must not pass a blocking deterministic gate.

4. Metadata-only safety.

Gate results must not contain:

- raw evidence body
- raw command output
- raw diff body
- host final answer body
- report body
- context bundle body
- arbitrary long text copied from artifacts

All references must be ids, compact paths, statuses, authority levels, or short controlled reasons.

5. Tests required.

Add focused tests proving:

- artifact_exists passes when required evidence is present
- artifact_exists fails when required evidence is missing
- checklist_complete passes when all required evidence ids are present
- checklist_complete fails when any required evidence id is missing
- command_passed passes only for captured passing command evidence
- command_passed fails for nonzero or missing command status evidence
- human_review_required passes with explicit A2 evidence
- human_review_required fails or warns without explicit A2 evidence
- A3 and A4 evidence cannot satisfy blocking deterministic gates
- GateResult remains metadata-only
- Gate Engine does not change terminal verdict
- Gate Engine does not alter RunInputs

6. Keep project structure clean.

Prefer focused files under existing architecture boundaries.

Allowed areas:

- src/contracts
- src/engine
- test/contracts
- test/engine
- docs/architecture/NER_ARCHITECTURE.md only if needed for a short current-behavior note
- README.md only if needed for a short current-behavior note
- GOAL.md

Do not touch generated benchmark artifacts.
Do not add a new domain.
Do not add a new norm pack.
Do not add real host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or registry work.
Do not add files or content containing the user-specified development-only wording.

7. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for Gate Engine v0.
