# Supervisor Evidence Admission Integration

## Objective

Connect the existing terminal Supervisor final-state records to the shared evidence admission capability.

Build one canonical admission source snapshot, derive Supervisor-owned eligibility and bounded evidence candidates, execute the shared admission runtime once, validate the complete output pair, and store one durable non-proof admission record.

Do not implement RunInputs projection, proof preview, proof evaluation, obligation closure, verdict writing, ledger writing, final proof artifacts, publication, enforcement, or a stable external interface.

## Existing Foundations

Reuse the existing:

- active run binding
- canonical durable projection
- profile source confirmation
- CompletionClaim
- completion candidate
- final checkpoint
- final verification records
- Gate validation
- FinalCandidateObservation
- bounded durable fingerprint
- ownership and serialized mutation controls
- complete-before-visible stores
- shared evidence admission contracts, runtime, audit, and output-pair validator

Do not create another snapshot system, evidence model, authority model, hash framework, path framework, ownership mechanism, transaction framework, or proof engine.

## Canonical Admission Source

Build the admission source from one validated canonical durable projection.

The source must bind:

- run identity
- manifest hash
- norm-context identity
- profile selector
- profile source identity and fingerprint
- active run binding
- CompletionClaim record and completion candidate identity
- final checkpoint and workspace revision
- final Gate identity, decision, and checkpoint binding
- FinalCandidateObservation identity and eligibility
- required final verification command and record identities
- canonical source-state fingerprint

Use one explicit profile resource root and the same active binding already owned by the live session.

Do not reload or reinterpret the profile through the caller working directory.

The source-state fingerprint must avoid a circular dependency on the admission record being written. Reuse the existing bounded snapshot capability and define one narrow source fingerprint that excludes only the admission store while the complete durable fingerprint continues covering the admission store itself.

Any missing, stale, conflicting, replaced, partially written, or mismatched source record must fail closed before admission storage.

## Supervisor Eligibility

Add one immutable Supervisor-specific eligibility contract.

Eligibility determines only whether the shared admission attempt may proceed. It is not evidence and must never be converted into an evidence candidate.

Eligibility must verify:

- active run and canonical context bindings
- one current completion candidate and matching CompletionClaim
- one matching final checkpoint
- final workspace revision consistency
- a passing final Gate bound to that checkpoint
- one matching FinalCandidateObservation
- fresh successful verification for every required final command
- exact required command and verification record coverage
- profile source confirmation
- source-state fingerprint consistency

Produce stable sorted reason identities for every failed condition.

Derive the neutral eligibility identity from canonical Supervisor eligibility content without placing claim summaries, absolute resource paths, raw output, or mutable session state into the neutral contract.

## Evidence Candidate Assembly

Assemble candidates only from existing canonical evidence-bearing records and pointer metadata.

Candidate sources may include:

- final workspace observation pointers
- bounded changed-file or diff metadata already represented by canonical records
- fresh required final verification records
- verified stdout and stderr pointers
- task or manifest source evidence
- norm-required artifact pointers already described by existing contracts

Use the authority and target evidence identity defined by existing norm, task, or evidence requirements. Do not infer stronger authority from process success or agent claims.

Every candidate must contain only the metadata accepted by the shared admission contract:

- candidate identity
- target evidence identity
- source identity
- normalized contained path when applicable
- authority
- declared byte size
- canonical hash metadata
- source kind

Do not include raw file content, diff bodies, command output bodies, claim summaries, callbacks, handles, or unrestricted paths.

CompletionClaim, completion candidate, checkpoint, Gate, FinalCandidateObservation, active run binding, eligibility, admission result, and admission audit must never become evidence candidates.

Optional allowlisted verification commands must not be included automatically. Only required final verification records bound to the final checkpoint may participate.

## Admission Execution

Add one internal exact Supervisor control for the admission operation.

The operation must:

- require current ownership
- use existing serialized control execution
- reject invalid or mutation-blocked durable state
- build one canonical admission source
- derive one Supervisor eligibility value
- assemble one bounded candidate set
- translate to one neutral admission input
- call the shared admission runtime exactly once
- validate the returned attempt, result, and audit as one output pair
- store the durable record
- run the existing mutation finalizer once
- rebuild the canonical durable projection once

The Supervisor and adapter must not duplicate shared authority, size, hash, path, identity, conflict, disposition, decision, or audit semantics.

## Durable Admission Record

Store each admission under the existing run root using one dedicated admission store beside the other canonical process-record stores.

Use one deterministic attempt-owned directory containing:

- Supervisor eligibility record
- shared attempt
- shared result
- shared audit
- binding metadata

The binding metadata must connect the stored output to:

- run identity
- manifest hash
- norm-context identity
- profile source fingerprint
- completion candidate
- final checkpoint
- final Gate
- FinalCandidateObservation
- required verification records
- source-state fingerprint

Use canonical JSON, bounded sizes, physical containment, pre-write validation, complete-before-visible publication, deterministic identities, and exact byte reuse.

An identical invocation must reuse the existing record without changing provenance.

A conflicting record, partial directory, unknown file, invalid audit pair, source mismatch, or changed canonical source must fail closed and block further mutations through the existing durable-invalid behavior.

The record is process state only. It must explicitly state that it:

- is not proof evidence
- is not proof truth
- cannot mutate RunInputs
- cannot evaluate proof
- cannot close obligations
- cannot write verdict or ledger artifacts
- cannot publish final proof artifacts
- cannot enforce policy

## Restoration and Status

Extend the canonical durable projection to load and validate the admission store once.

Restoration, live status, and mutation finalization must use the same loader and binding validation.

Runs without an admission record remain valid and backward compatible.

Expose only a bounded status summary such as:

- admission presence
- attempt identity
- eligibility state
- admission decision
- admitted and rejected counts
- audit status
- proof artifacts written as false

Do not expose claim summaries, raw candidate paths, hashes, command output, absolute resource paths, or evidence content in ordinary terminal status.

## Failure Semantics

Invalid canonical source state must prevent the admission attempt.

A valid but ineligible canonical source may produce and store an audited ineligible admission record.

Storage or finalization failure must preserve the operation outcome and durable validation outcome separately.

Unknown write state must use the existing quarantine behavior and permit only status and controlled exit.

Do not retry writes, poll files, start background work, execute verification again, create a new checkpoint, create a new Gate, or create a new FinalCandidateObservation during admission.

## Tests

Add deterministic focused tests for:

- exact command parsing and ownership
- serialized execution
- eligible admission
- every eligibility failure reason
- ineligible durable record
- exact final checkpoint and Gate binding
- exact required final verification coverage
- optional command exclusion
- profile source confirmation
- source-state fingerprint stability
- source-state mutation rejection
- no circular fingerprint dependency
- canonical candidate assembly
- authority and target mapping from existing requirements
- process records never becoming candidates
- raw content exclusion
- one shared runtime call
- output-pair validation
- deterministic record identity
- identical byte reuse
- conflicting record rejection
- partial and unknown store rejection
- restoration and status summary
- old runs without admission records
- bounded loader call counts
- durable invalidation and mutation blocking
- no RunInputs mutation
- no proof evaluation
- no verdict or ledger writes
- no publication, enforcement, retry, polling, or background execution

Preserve all existing Supervisor, ownership, repair-control, CompletionClaim, checkpoint, verification, Gate, final observation, compatibility, benchmark, and proof-authority behavior.

## Local Completion Gate

The task is not complete until every required local check succeeds on the final working tree.

Run focused tests while developing. After implementation, run:

- typecheck
- standard complete test suite
- software benchmark
- cross-domain benchmark
- contract and documentation guards
- architecture and dependency checks
- diff checks
- duplicate foundation scans
- hidden input and output scans
- proof writer scans
- RunInputs mutation scans
- retry and polling scans
- forbidden-content scans

If any check fails, do not finish, commit, or push. Fix the actual cause, rerun the failed checks, and then rerun the complete local gate.

Do not weaken fail-closed behavior, remove valid tests, bypass ownership or binding checks, or use a reduced test command to obtain a passing result.

Only after every local check passes, review the final diff, commit, push, and confirm the working tree is clean and HEAD matches the pushed branch.

Do not inspect, poll, wait for, or report remote continuous integration results. The operator will verify them separately.
