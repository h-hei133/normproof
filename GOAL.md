# Shared Evidence Admission Core

## Objective

Extract one host-neutral, deterministic proof-owned evidence admission capability from the existing implementation while preserving all current behavior.

Prepare a clean foundation for later Supervisor integration without adding a Supervisor command, proof preview, proof evaluation, obligation closure, verdict writing, ledger writing, artifact publication, enforcement, or stable external entry.

## Lifecycle Cleanup

Before introducing the shared capability:

- remove the unbound durable-refresh escape from production session state and attach options
- migrate tests to valid active bindings or dedicated test fixtures
- require an explicit active binding and profile resource root for every run-backed canonical durable projection
- keep any initialization-only projection path separate, narrow, and unable to consume an existing run
- correct the active Supervisor command list so it includes final observation consistently

Do not weaken ownership, restoration, durable invalidation, input blocking, profile-source confirmation, or final-observation behavior.

## Shared Contracts

Create one neutral evidence-admission contract under the existing proof contract ownership layer.

The shared contract must define:

- admission eligibility
- evidence candidates
- admitted evidence pointers
- rejected evidence items
- deterministic admission result
- deterministic audit result
- proof-boundary flags

Eligibility controls whether admission may be attempted. It must not itself become evidence.

Evidence candidates must contain bounded metadata only:

- candidate identity
- target evidence identity
- source identity
- normalized contained path when applicable
- authority
- byte size
- hash strategy
- hash value
- source kind

Do not include raw file content, diff bodies, command output bodies, claim summaries, unrestricted paths, executable callbacks, mutable runtime objects, or adapter-specific workflow records.

## Shared Admission Semantics

Implement one pure admission capability under the existing runtime ownership layer.

It must:

- validate eligibility before processing candidates
- validate authority, hash, size, identity, and path metadata
- preserve the existing authority restrictions
- prevent claim or process metadata from replacing stronger evidence authority
- reject conflicting duplicate candidates
- produce stable sorted admitted and rejected buckets
- derive deterministic identities from canonical content
- generate a deterministic audit
- return immutable validated results
- perform no file access
- execute no child process or command
- mutate no baseline RunInputs
- evaluate no obligation
- write no artifact

CompletionClaim, Gate, checkpoint, FinalCandidateObservation, active run binding, admission eligibility, and the admission result itself must never be projected automatically as task-completion evidence.

## Existing Workflow Compatibility

Keep the current project-development feedback contracts, exports, command behavior, fixtures, and result meanings compatible.

The existing adapter must translate its current workflow-specific records into the shared eligibility and candidate inputs, call the shared admission capability once, and translate the result back without changing observable behavior.

Workflow-specific reconciliation, approval, selected-read, intake, and shadow-preview records must remain in their current adapter boundary. They must not leak into the neutral contract.

Do not make the Supervisor depend on the existing workflow adapter.

## Structure

Use small cohesive modules with existing ownership boundaries:

- proof contracts own data shapes, validators, builders, constants, and audits
- runtime owns pure admission decisions
- adapters own workflow-specific translation
- tests mirror those boundaries

Do not create another proof engine, evidence registry, RunInputs model, hash framework, path framework, snapshot system, storage layer, transaction layer, or generic workflow framework.

Keep stable public exports narrow. Internal helpers should remain internal unless more than one owned caller genuinely requires them.

## Tests

Add focused tests for:

- valid eligibility
- ineligible admission rejection
- deterministic identifiers and ordering
- admitted and rejected bucket separation
- authority enforcement
- claim metadata failing to replace stronger evidence
- hash, size, path, and identity validation
- duplicate and conflicting candidates
- raw-content rejection
- immutable results
- deterministic audit output
- compatibility translation preserving existing results
- one shared admission call per compatibility operation
- absence of file access, command execution, RunInputs mutation, proof evaluation, verdict writes, ledger writes, and artifact publication
- mandatory bound durable projection
- removal of the production unbound escape
- active documentation consistency

Preserve all existing proof-authority, Supervisor, checkpoint, verification, Gate, CompletionClaim, final observation, repair-control, ownership, serialization, quarantine, benchmark, and artifact semantics.

## Verification

Run focused contract, runtime, compatibility, lifecycle, documentation, and guard tests.

Then run:

- typecheck
- full test suite
- software benchmark
- cross-domain benchmark
- diff checks
- duplicate implementation scans
- dependency direction scans
- hidden input and output scans
- proof writer scans
- retry and polling scans
- forbidden-content scans

All local checks must pass before committing.

Commit and push the completed implementation. Confirm the local working tree is clean and the branch has been pushed.

Do not inspect, poll, watch, wait for, or report the result of GitHub Actions or any remote CI run. Do not delay completion after the push. State clearly that CI was not checked and will be verified separately by the operator.
