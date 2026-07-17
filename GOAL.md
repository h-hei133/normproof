# Final Candidate Observation and Norm Context

## Objective

Build the final non-proof observation boundary that must exist before evidence admission.

The flow must be:

CompletionClaim
→ final checkpoint
→ final workspace observation
→ required verification rerun
→ final Gate
→ immutable FinalCandidateObservation

This work must not admit evidence, evaluate proof, publish proof artifacts, or grant finalization authority.

## Immutable Run Norm Context

Resolve the run norm context before lease acquisition and child spawn.

The context must bind:

- run identity
- exact manifest hash
- selected norm profile identity
- norm profile source fingerprint
- compiled obligations fingerprint
- required evidence set fingerprint
- verification plan fingerprint

The selected norm profile must remain immutable for the run and must be reused by task initialization, Gate construction, repair derivation, completion candidacy, final observation, and future proof work.

Enforcement policy must remain separate from proof selection. It may be immutable run configuration, but it must not affect the proof input fingerprint or compiled obligation identity.

Reuse the existing manifest parser, norm profile loader, obligation compiler, task records, checkpoint contracts, verification capture, Gate construction, trusted Gate validation, workspace revision capture, durable projection, ownership, serialization, and mutation finalizer.

Do not create a second norm loader, verifier, Gate evaluator, checkpoint model, manifest parser, or proof evaluator.

## Final Candidate Observation

Add one cohesive runtime-owned capability for final candidate observation.

It must require:

- fresh canonical completion_candidate state
- one current candidate-bound CompletionClaim
- immutable run norm context
- current manifest and task binding
- live run ownership for mutation
- a stable workspace throughout the operation

The operation must:

1. create a checkpoint using the existing final checkpoint kind
2. capture a fresh bounded workspace observation
3. derive the required verification plan from the immutable run context
4. execute every required allowlisted verification command for the final checkpoint
5. build a Gate bound only to the final checkpoint and its fresh verification records
6. store one deterministic FinalCandidateObservation process record
7. rebuild the shared canonical durable projection once

Verification records bound to earlier checkpoints must never satisfy the final Gate.

The FinalCandidateObservation must bind:

- run identity
- manifest hash
- norm context identity
- CompletionClaim record identity
- repair-control loop, sequence, round, Gate, and candidate identity
- source candidate checkpoint
- final checkpoint
- final workspace revision
- final verification record identities
- final Gate identity and status
- deterministic observation fingerprint
- proofEvidence false
- proofTruth false
- admissionAllowed false
- proofArtifactsWritten false

The record may report eligible or ineligible for later admission, but it must not itself admit evidence or authorize proof publication.

Use complete-before-visible storage, exact reuse for identical canonical content, conflict rejection for different content, bounded contained paths, deterministic identities, and fail-closed loading.

Include the new store in restoration, canonical durable projection, fingerprint confirmation, status projection, and reattach validation without duplicating protocol loading.

## Failure Semantics

Fail closed when:

- completion candidacy or CompletionClaim binding is absent, stale, conflicting, partial, or ambiguous
- the manifest or norm context changes
- the workspace changes during final observation
- required verification cannot run or cannot be validated
- a verification record is bound to another checkpoint
- final Gate construction is unreliable
- an existing final observation conflicts
- durable state changes during projection or finalization

A failed final Gate must not silently reopen repair control, rewrite the CompletionClaim, advance a generation, admit evidence, or write proof artifacts.

## Supervisor Integration

Add one exact typed Supervisor operation for final candidate observation.

Keep command recognition in the existing command model. The handler must consume only the matching discriminated result. Reuse ownership, serialized control execution, run-mutation finalization, safe output projection, and quarantine behavior.

Do not add multiple overlapping commands, raw argument reparsing, a second transaction layer, a background driver, retry loops, polling, or automatic human approval.

## Structure

Place contracts, runtime logic, storage, adapter orchestration, and tests under their existing ownership layers.

Prefer a small cohesive module over adding logic to repair-control, command-handler, or durable-projection central files.

Do not expose private storage helpers through stable runtime entries. Add only the narrow capability and result types required by Supervisor and future proof admission.

## Tests

Add focused tests for:

- norm context resolution and immutable restoration
- manifest or profile mismatch rejection
- enforcement policy exclusion from proof context identity
- final checkpoint creation from a valid completion candidate
- mandatory fresh verification for the final checkpoint
- rejection of verification records from an earlier checkpoint
- final Gate binding and stale workspace rejection
- exact final observation reuse
- conflict, partial write, tampering, ambiguity, and cross-run rejection
- reattach and live projection equivalence
- durable fingerprint coverage for the new store
- no evidence admission, proof evaluation, verdict write, ledger write, or obligation closure
- typed command parsing, ownership, finalization, and safe output behavior

## Compatibility

Preserve existing commands, messages, reason identities, record formats, ownership, serialization, quarantine, repair-control semantics, CompletionClaim behavior, sidecar proof behavior, public artifact meanings, and benchmark results unless the new capability requires an explicitly tested additive contract.

Do not modify evidence admission, controlled proof reevaluation, proof publication, stable external entry, optional integrations, or domain expansion.

## Verification

Run focused contract, norm context, final checkpoint, verification, Gate, completion, projection, command, restoration, and guard tests.

Then run:

- typecheck
- full test suite
- software benchmark
- cross-domain benchmark
- diff checks
- dependency and proof-authority guards
- duplicate parser, loader, restoration, proof writer, retry, polling, hidden file access, and forbidden-content scans

Commit GOAL.md with the implementation. Push the completed commit and inspect GitHub Actions before reporting completion.
