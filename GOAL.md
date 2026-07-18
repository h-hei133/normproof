# Supervisor Admission Integration Closeout

## Objective

Close the existing Supervisor admission integration by making every stored admission replayable from its canonical source, binding admission to the current workspace, preserving historical attempts safely, and mapping candidates to frozen norm evidence requirements.

Do not implement proof preview, RunInputs projection, Proof Kernel evaluation, obligation closure, verdict, ledger, final proof artifacts, publication, enforcement, or a stable external interface.

## Canonical Source Replay

Create one bounded canonical Supervisor admission source contract sufficient to deterministically rebuild:

- Supervisor eligibility
- neutral admission policy
- complete evidence candidate set
- shared admission attempt
- shared result
- shared audit
- Supervisor binding
- complete Supervisor admission record

Persist the bounded canonical source descriptor with each admission record. Prefer one dedicated source component beside the existing eligibility, attempt, result, audit, and binding components.

The source descriptor must contain only canonical metadata needed for replay. It must not contain raw file content, command output bodies, claim summaries, callbacks, handles, mutable session state, or absolute resource paths.

Store writing, loading, restoration, and status projection must use the same pure replay function.

A loaded record is valid only when replaying its stored source descriptor produces the exact stored eligibility, attempt, result, audit, binding, and record identity.

Do not accept a record merely because its internal identities are self-consistent.

Keep shared admission as the only owner of policy, disposition, conflict, decision, and audit semantics.

## Current Workspace Freshness

Admission must confirm that the live workspace still equals the final workspace revision.

Reuse the existing workspace revision capture and comparison capabilities used by final candidate observation.

Use the same run-root exclusion semantics and do not create another workspace snapshot implementation.

Before building an admission:

- capture the current workspace revision
- require it to match the final checkpoint revision
- require it to match the FinalCandidateObservation revision

Include the confirmed workspace revision in the canonical admission source, source identity, stored binding, and replay validation.

Before publishing the staged record:

- capture the workspace revision again
- reconfirm the canonical durable source
- require both to remain identical to the initial confirmed values

After publication, use the existing mutation finalizer and canonical projection confirmation.

A workspace or durable source change before publication must prevent publication.

An unknown publication outcome must use the existing durable-invalid and quarantine behavior.

Do not rerun verification or create another checkpoint, Gate, CompletionClaim, completion candidate, or FinalCandidateObservation.

## Historical Admission Lifecycle

Admission records are append-only process history.

Every historical record must remain independently valid through replay of its own stored source descriptor.

A historical record is not required to match the current canonical source.

Determine the current admission only by exact canonical source identity and current workspace revision.

Required behavior:

- no matching record means current admission is absent
- one exact matching record means it is current
- repeated identical admission reuses that record
- a stale historical record remains valid history
- an old ineligible record must not block later process progress
- an ineligible attempt may later be followed by an eligible attempt
- multiple different records claiming the same current source must fail closed
- malformed, partial, copied, conflicting, or non-replayable history must fail closed

Do not select the current record by lexical attempt identity, directory order, or insertion accident.

Status must report only the current matching admission. It may report that historical records exist without exposing their candidate details.

## Frozen Evidence Target Plan

Do not use verification command identities as proof evidence target identities.

Derive one immutable evidence target plan from the validated RunNormContext:

- required evidence identities
- compiled obligation requirements
- required authority for each evidence identity
- required final verification commands
- canonical command mappings

Bind the target plan and its fingerprint into the canonical admission source.

Candidate target identities and authorities must come from this frozen plan.

For verification-backed requirements, derive bounded canonical candidate descriptors from the complete required final verification set.

Support the existing verification evidence requirements only where canonical metadata exists, including:

- verification command
- verification exit code
- verification output

When several verification records support one evidence requirement, build one deterministic aggregate descriptor from sorted canonical record metadata rather than creating conflicting candidates for the same target.

The aggregate descriptor may contain only bounded metadata such as:

- record identities
- command identities
- canonical command bindings
- exit codes
- stdout and stderr pointer identities
- hashes
- declared byte sizes
- checkpoint and workspace bindings

Its identity, hash, and declared size must be derived from canonical serialized metadata.

Do not aggregate raw stdout, stderr, command output, diff bodies, or workspace content.

Only create candidates for required evidence identities present in the frozen norm context.

If canonical source metadata does not exist for changed files, diff, task source, manifest source, or required artifacts, leave that evidence target without a candidate. Do not fabricate evidence.

CompletionClaim, completion candidate, checkpoint, Gate, FinalCandidateObservation, active binding, eligibility, admission source, admission result, and admission audit must never become evidence candidates.

An admitted candidate means only that the candidate metadata passed admission. It must not imply that all proof obligations are closed.

## Store and Projection

Keep the dedicated admission store bounded and complete-before-visible.

The store must provide:

- canonical JSON
- component size limits
- physical containment
- exclusive staging writes
- one atomic directory publication
- exact byte reuse
- replay validation
- bounded record count
- unknown file rejection
- partial directory rejection
- duplicate current-source rejection

The source-state fingerprint must continue excluding the admission store to avoid a circular dependency.

The full durable fingerprint must continue covering the admission store.

Restoration and status must:

- load the admission store once
- replay every historical record once
- derive the current canonical source once
- select the exact current matching record
- expose only bounded current admission status

Keep runs without admission history backward compatible.

## Contract Boundaries

Reuse the existing proof admission contracts, RunNormContext, durable fingerprint, workspace revision, active binding, ownership, mutation finalizer, record path, JSON storage, and canonical projection capabilities.

Remove duplicate local definitions when the contract already owns the type.

The exported Supervisor admission record validator must perform or require complete shared output-pair validation and canonical source replay. Shape validation alone is insufficient.

Do not introduce another evidence model, policy system, hashing framework, snapshot system, transaction framework, storage abstraction, proof engine, or generic workflow layer.

Keep files narrowly owned and place helpers beside the contract, runtime, store, or adapter that owns their responsibility.

## Tests

Add focused deterministic tests for:

- exact replay of a valid stored record
- self-consistent forged eligibility rejection
- self-consistent forged candidate rejection
- self-consistent forged result and audit rejection
- current workspace changed before admission
- workspace changed before publication
- durable source changed before publication
- workspace revision binding during restoration
- ineligible attempt followed by later eligible attempt
- stale historical attempt preservation
- current record selected by source identity rather than directory order
- duplicate current-source record rejection
- malformed historical record rejection
- missing current admission with valid history
- exact record reuse
- required evidence target mapping
- obligation authority mapping
- command identity never used as an evidence target
- deterministic verification aggregate identity
- reordered verification records producing identical output
- aggregate changes when command, exit code, pointer, hash, size, checkpoint, or workspace changes
- unsupported evidence targets remaining absent
- process records never becoming candidates
- no raw output or workspace content in source or candidates
- exactly one shared admission runtime call
- exact output-pair validation
- bounded store loading
- restoration and status summaries
- no RunInputs mutation
- no proof evaluation
- no verdict, ledger, publication, enforcement, retry, polling, background work, or command execution

Preserve all existing Supervisor, ownership, CompletionClaim, checkpoint, verification, Gate, final observation, repair-control, compatibility, benchmark, and proof-authority behavior.

## Development Restrictions

New or modified filenames, source, tests, comments, and active documentation must not contain route、参考、学习、其他仓库名、mvp, or temporary development version numbers, stage numbers, and milestone numbers.

Existing stable protocol constants, product identifiers, historical compatibility data, fixtures, and dependency versions may remain when required.

## Local Completion Gate

The task is incomplete until every required local check passes on the final working tree.

Run focused tests during development. After implementation, run:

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

If any check fails:

- do not finish
- do not commit
- do not push
- identify and fix the actual cause
- rerun the failing checks
- rerun the complete local gate

Do not weaken assertions, bypass ownership or binding checks, delete valid tests, or use a reduced test command.

After every local check passes, review the final diff, commit, push, and confirm:

- the working tree is clean
- HEAD matches the pushed branch
- no generated or benchmark residue remains

Do not inspect, poll, wait for, or judge remote continuous integration. State that remote continuous integration was not checked and will be verified separately by the operator.
