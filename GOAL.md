# Atomic Proof Publication Store

## Objective

Close the remaining proof publication candidate gaps and implement a proof-owned atomic publication store.

The completed capability must:

- independently verify final integrated proof semantics
- produce environment-independent canonical artifact bytes
- validate the final ledger artifact contract
- persist the exact audited candidate bytes without rebuilding them
- expose one authoritative commit point
- support deterministic inspection and exact restoration
- classify every publication attempt as published, not published, or unknown
- remain idempotent and fail closed on conflict, corruption, concurrency, or ambiguous mutation

The store is the only new proof mutation authority in this task.

Do not add a Supervisor publication command, session recovery integration, enforcement, stable external CLI, packaging, database work, or a broader transaction framework.

## Existing Capabilities to Reuse

Reuse the existing:

- canonical task and manifest binding
- frozen RunNormContext
- current replay-valid Supervisor admission selection
- proof-owned evidence projection
- immutable integrated RunInputs
- restricted contained evidence reader
- shared Proof Kernel evaluator
- shared proof ledger builder
- proof result and publication candidate modules
- FinalProofSummary contract and validator
- ledger artifact validator and artifact contract metadata builder
- contained path validation
- atomic and exclusive run-record write patterns
- read-after-write confirmation
- repair-control durable mutation classification patterns
- deterministic current-state and freshness identities

Do not create another:

- Proof Kernel
- obligation evaluator
- verdict derivation
- ledger builder
- ledger validator
- evidence admission system
- evidence reader
- RunInputs model
- canonical task model
- ownership model
- snapshot framework
- restoration framework
- generic transaction framework
- retry or polling system

Narrowly extract or extend existing primitives where exact-byte writing, syncing, inspection, or shared semantic verification is required.

## Candidate Semantic Closeout

### Independent Integrated Re-evaluation

The publication candidate must not be authorized only because its proof, verdict, ledger, summary, and hashes agree with one another.

Perform:

- one primary integrated Proof Kernel evaluation
- one independent integrated Proof Kernel re-evaluation from the same canonical input
- one independently rebuilt ledger using the same final checkpoint creation time
- exact semantic comparison between the primary and independently recomputed results

Both evaluations must use the same:

- canonical task
- immutable integrated RunInputs
- frozen compiled obligations
- restricted evidence reader
- final checkpoint creation time

Neither evaluation may use a baseline or preview delta.

The independent audit must reject a consistently forged result where evaluated obligation statuses, evidence references, proof gaps, verdict, ledger, FinalProofSummary, and artifact bytes have all been changed to agree with one another.

Do not authorize publication from a caller-supplied audit status or a candidate-only structural check.

Any externally callable audit path capable of returning a publication-ready result must require enough canonical input and shared evaluator capability to perform independent semantic verification.

A mismatch between the two integrated evaluations must fail closed with bounded deterministic issue identities and no candidate content.

### Ledger Artifact Validation

Before canonical ledger bytes are accepted:

- validate the complete ledger with the existing ledger artifact validator
- use the existing artifact contract metadata builder where validation metadata is required
- reject any failed ledger contract
- independently validate the rebuilt ledger
- ensure verdict status, input verdict status, derived verdict status, and FinalProofSummary status agree

Do not duplicate ledger schema rules.

If a narrow shared ledger finalization helper is necessary, preserve current sidecar behavior and add compatibility tests.

### Canonical JSON Contract

Replace locale-sensitive object-key ordering with one explicit environment-independent ordering rule.

The canonical serializer must:

- sort object keys with a comparator that does not depend on locale or ICU configuration
- apply the same ordering recursively
- preserve contract-owned array order
- exclude undefined object fields
- reject undefined array entries
- reject non-finite numbers
- reject bigint, function, and symbol values
- reject symbol-keyed data
- reject Date, Map, Set, typed containers, and custom class instances
- accept only JSON primitives, arrays, and plain objects with an ordinary or null prototype
- reject cyclic values
- use UTF-8
- produce exactly one trailing newline for artifacts
- calculate SHA-256 and byte size from the exact returned bytes

The same canonical implementation must remain shared by preview fingerprints, publication identities, artifact candidates, commit records, and store inspection where applicable.

Add explicit tests for ASCII case differences, non-ASCII keys, insertion-order differences, null-prototype objects, and different locale settings.

### FinalProofSummary Artifact Path

Make FinalProofSummary a complete publication artifact with one stable relative leaf path:

- final-proof-summary.json

The publication candidate must bind all three artifact paths, exact bytes, hashes, and sizes:

- verdict.json
- ledger.json
- final-proof-summary.json

The candidate identity must change when any of those paths or encodings changes.

FinalProofSummary must continue to point to verdict.json and ledger.json relative to the committed publication directory.

## Proof Publication Layout

Use one contained proof-owned layout under the run root:

proof-publications/
  pending/
    <publication-candidate-identity>/
  committed/
    <publication-candidate-identity>/
      verdict.json
      ledger.json
      final-proof-summary.json

current-proof-publication.json

Exact names may be adjusted only when an existing repository naming convention requires it. Preserve the same ownership and authority model.

The committed publication directory is immutable.

The current-proof-publication.json record is the single proof publication commit point.

Readers must treat these as non-authoritative:

- a pending directory
- a complete committed directory without a valid current commit record
- isolated verdict or ledger files
- a caller-provided candidate identity
- a FinalProofSummary by itself

A proof publication becomes current only when a valid commit record exists and its complete referenced publication passes read-back inspection.

Do not copy verdict.json or ledger.json into an additional run-root location.

## Commit Record

Define one strict validated canonical commit record.

It must bind at least:

- run ID
- publication candidate identity
- publication input identity
- final proof summary identity
- committed relative directory
- verdict relative path, SHA-256, and byte size
- ledger relative path, SHA-256, and byte size
- FinalProofSummary relative path, SHA-256, and byte size

Its identity must be deterministic from canonical content.

Do not include:

- raw verdict or ledger content
- raw evidence
- command output
- task text
- diff content
- absolute paths
- agent text
- wall-clock publication time
- mutable process status
- preview fields

The same candidate must always produce the same commit record bytes and identity.

Use a strict validator that rejects unknown fields, invalid paths, mismatched identities, malformed hashes, invalid sizes, and unsupported artifact names.

## Store Input Authority

The store must consume only an in-memory candidate that has passed the independent semantic audit in the same controlled application flow.

Do not accept:

- terminal preview output
- preview identity
- serialized candidate files
- agent-provided candidates
- caller-provided audit flags
- arbitrary verdict and ledger pairs
- a structurally typed object claimed to be audited

Use a narrow in-process sealing or application boundary so the ordinary store entry cannot be invoked with an unaudited candidate.

The store must still revalidate before mutation:

- candidate structure
- artifact paths
- exact bytes
- hashes
- sizes
- candidate identity
- summary identity
- commit record derivation

The store must write the candidate-provided exact artifact bytes. It must not parse and reserialize the artifacts before writing.

## Atomic Publication Protocol

Implement one bounded proof-owned mutation protocol.

### Preflight

Before writing:

- confirm the run root and proof publication paths are physically contained
- reject symlinks and unexpected file types
- inspect the current commit record
- inspect any existing committed directory for the requested candidate
- inspect any candidate-owned pending directory
- validate storage limits
- validate the audited candidate again
- derive the exact commit record in memory

If a valid current publication already points to the exact same candidate and all artifacts match, return published with reuse and perform no mutation.

If a different valid publication is already current, fail closed as not published with a deterministic conflict reason.

If the current commit record or its referenced publication is unreadable, malformed, uncontained, incomplete, or inconsistent, return unknown and perform no cleanup or further mutation.

### Pending Publication

Create only a candidate-owned contained pending directory.

Write exactly:

- candidate verdict bytes
- candidate ledger bytes
- candidate FinalProofSummary bytes

Each file must be created exclusively.

Do not overwrite, append, patch, or repair an existing artifact.

After every write:

- confirm physical containment
- confirm regular-file identity
- read back the exact bytes
- confirm exact byte equality
- confirm SHA-256
- confirm byte size
- parse and validate the artifact contract

Sync every artifact before it can participate in a committed directory.

Sync the pending directory after all entries are complete.

### Immutable Committed Directory

Atomically move the complete pending directory to the deterministic committed directory on the same filesystem.

After the move:

- sync the proof publication parent directory
- inspect the complete committed directory
- confirm all paths, bytes, hashes, sizes, and contracts
- confirm no extra files or directories exist
- confirm the directory is physically contained and contains no symlinks

If the exact committed directory already exists:

- reuse it only when every byte and identity matches
- report conflict when the same deterministic identity has different content
- never replace or mutate it

A committed directory alone is not a published proof.

### Single Commit Point

Only after the committed directory passes full inspection may the store create current-proof-publication.json.

Create the commit record exclusively.

Do not overwrite or replace an existing current commit record.

Sync the commit record and its parent directory before returning published.

After any commit-point write attempt, perform read-only publication inspection.

Return published only when inspection proves that:

- the current commit record is valid
- it points to the requested candidate
- the complete committed directory exists
- all three artifacts exactly match the commit record
- verdict, ledger, and FinalProofSummary bindings agree
- the restored publication identity equals the requested candidate identity

## Exact Durability

Add or extend narrow contained exact-byte filesystem primitives as needed.

The proof store must explicitly control:

- exclusive file creation
- exact-byte writing
- file sync
- atomic same-filesystem directory rename
- directory sync
- contained read-back
- file and directory identity checks
- post-failure inspection

Do not silently ignore a failed sync.

Do not claim published before the commit record and its parent directory have been durably confirmed.

Keep injected filesystem operations narrow enough to support deterministic fault tests.

Do not convert this work into a generic storage library.

## Publication Inspection and Restoration

Implement one read-only proof publication inspector used by:

- preflight
- idempotent reuse
- post-write confirmation
- post-failure classification
- later Supervisor restoration

The inspector must return a bounded discriminated result that distinguishes:

- no current publication
- one valid current publication
- invalid or ambiguous current publication

For a valid publication it must reconstruct one deeply immutable current publication value from:

- the commit record
- exact artifact bytes
- parsed and validated verdict
- parsed and validated ledger
- parsed and validated FinalProofSummary

It must independently recompute:

- artifact hashes
- artifact byte sizes
- commit record identity
- summary identity
- publication candidate identity

It must reject:

- missing files
- extra files
- unexpected directories
- symlinks
- physical path escape
- non-regular files
- oversized files
- invalid UTF-8
- invalid JSON
- unknown contract fields
- verdict and ledger run mismatch
- verdict and ledger status mismatch
- FinalProofSummary mismatch
- artifact hash or size mismatch
- commit record identity mismatch
- directory and candidate identity mismatch

Inspection performs no Proof Kernel evaluation and no mutation.

Restoring the same valid current publication repeatedly must produce the same immutable value.

## Mutation Classification

Every store invocation must end with one of these durable publication states:

- published
- not_published
- unknown

Use deterministic bounded reasons in addition to the primary state.

### Published

Return published only after exact current-publication inspection succeeds.

Published may indicate whether the publication was newly committed or exactly reused.

### Not Published

Return not_published only when positive inspection proves that the requested candidate is not current and the commit point could not have been created by this invocation.

Examples include:

- validation failure before mutation
- storage limit rejection
- current publication conflict established before mutation
- exclusive pending creation failure with confirmed absent current commit
- committed directory conflict with confirmed absent current commit

### Unknown

Return unknown whenever publication may have become current but inspection cannot prove either published or not published.

Examples include:

- commit-point creation throws and current inspection is unreadable
- commit record exists but referenced files cannot be confirmed
- sync outcome is ambiguous
- path or directory identity changes during confirmation
- post-failure inspection itself fails
- concurrent mutation leaves current authority unresolved

Unknown must:

- retain all possibly relevant files and directories
- perform no destructive cleanup
- expose recoveryRequired as true
- return no trusted verdict, ledger, summary, or artifact bytes
- permit later read-only inspection

Do not add session quarantine or recovery commands in this task. Those belong to later Supervisor integration.

## Idempotency and Conflict

The same exact candidate must be safely reusable.

Required behavior:

- same current candidate and exact bytes returns published reuse
- same committed candidate without a current record may be reused before creating the commit point
- same candidate identity with different bytes is a conflict
- same publication input identity with a different candidate is a conflict
- another valid current publication is a conflict
- an existing invalid current record is unknown
- an incomplete committed directory is never repaired or patched
- an immutable committed directory is never deleted
- an existing ledger is never overwritten or patched
- no current commit record is replaced

Concurrent same-candidate invocations must converge on one exact publication or an explicitly classified non-destructive result.

Concurrent different-candidate invocations must produce at most one valid current publication.

## Storage Bounds

Define conservative immutable limits for:

- artifact count
- artifact byte size
- total publication byte size
- commit record byte size
- pending directory entries
- committed directory entries
- publication directory count inspected by one invocation

Reject oversized or unbounded state before mutation where possible.

Do not scan unrelated run history without a fixed bound.

## Structure

Keep responsibilities in the current dependency direction:

- contracts own commit record, store result, paths, limits, and validators
- core owns canonical candidate and identity semantics
- runtime owns contained publication storage, inspection, and mutation classification
- adapters remain free of publication commands in this task

Prefer focused directories associated with proof publication.

Do not add a new top-level source layer.

Keep new files short, lowercase, and kebab-case.

Place reusable exact-byte filesystem operations beside existing contained run-record filesystem primitives when they are not proof-specific.

Do not move unrelated files or perform broad cleanup.

Update STRUCTURE.md only for real ownership changes.

## Tests

Add focused tests for candidate semantic closeout:

- primary integrated evaluation and independent integrated re-evaluation both occur
- no baseline or preview delta is evaluated
- consistently forged obligation results, verdict, ledger, summary, and bytes are rejected
- evaluator nondeterminism is rejected
- evidence changes between primary evaluation and independent audit fail closed
- invalid ledger artifact contract is rejected
- existing sidecar ledger behavior remains compatible
- preview behavior remains compatible
- canonical key order is independent of locale
- ASCII case and non-ASCII key ordering are fixed
- insertion order does not change bytes or identities
- null-prototype plain objects are supported
- Date, Map, Set, typed containers, class instances, symbols, and cyclic data are rejected
- FinalProofSummary has the fixed publication artifact path
- all three artifact paths contribute to candidate identity

Add focused tests for proof publication storage:

- exact candidate bytes are written without reserialization
- all three artifact files are present in one committed directory
- a pending directory never grants proof authority
- a committed directory without a current commit record is not published
- current commit record is created only after complete artifact confirmation
- commit record is the single visibility point
- same candidate publishes once and then reuses exactly
- same identity with different bytes conflicts
- another current candidate conflicts
- no ledger or verdict overwrite is possible
- incomplete committed content is not patched
- invalid current record returns unknown
- missing, extra, malformed, oversized, or changed artifact returns unknown
- symlink and physical containment attacks fail closed
- exact artifact and commit record sync sequence is enforced
- failure before each mutation boundary is classified
- failure immediately before and after directory rename is classified
- failure immediately before and after commit-point creation is classified
- commit-point write error followed by valid read-back returns published
- commit-point write error followed by confirmed absence returns not_published
- commit-point write error followed by failed inspection returns unknown
- unknown never deletes possibly relevant state
- repeated inspection restores the same immutable publication
- concurrent same-candidate calls converge safely
- concurrent different-candidate calls produce at most one valid current publication
- storage and directory limits reject unbounded state
- no retry, polling, timer, background task, command execution, or enforcement is introduced
- no Supervisor command is exposed
- no proof truth is visible through isolated files
- all existing tests continue to pass

Use real temporary filesystem tests for observable atomic behavior and injected narrow I/O tests for every interruption boundary.

Do not weaken existing assertions or replace adversarial tests with happy-path mocks.

## Documentation

Update only active documentation affected by the implemented capability.

Document accurately that:

- the candidate now uses independent integrated semantic re-evaluation
- canonical artifact bytes use an environment-independent ordering rule
- candidate ledgers pass the existing artifact contract validator
- one proof-owned atomic store is implemented
- current-proof-publication.json is the single commit point
- committed directories without a valid current record are not proof truth
- exact current publication inspection and restoration are implemented
- the store can return published, not_published, or unknown
- no Supervisor publication command exists yet
- no session quarantine or recovery integration exists yet
- enforcement and stable external CLI remain unimplemented

Correct any active documentation that describes candidate freshness as completed publication freshness.

Do not describe later Supervisor control or recovery as implemented.

## Out of Scope

Do not add:

- a Supervisor publication command
- command parser changes
- command handler changes
- session mutation finalization integration
- session quarantine state
- publication recovery command
- automatic publication
- enforcement
- stable external CLI
- packaging
- database domain work
- multi-command aggregate evidence
- remote or database artifact storage
- attestation
- signing
- retries
- polling
- timers
- background cleanup
- arbitrary publication replacement
- a general transaction framework
- another ownership or lease system
- another proof architecture

## Completion Gate

Run focused tests during development.

Before completion run, on the final working tree:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- all structure tests
- all contract tests
- all documentation tests
- all dependency and proof-boundary guards
- all publication candidate tests
- all publication store and inspection tests
- git diff --check
- forbidden-content scans
- duplicate implementation scans
- hidden input and output scans
- proof writer scans
- RunInputs mutation scans
- retry and polling scans
- command exposure scans
- generated residue scans

Any failure means the task is incomplete.

Fix the actual cause, rerun the failed checks, and then rerun the complete validation set.

Do not weaken assertions, remove valid tests, bypass fail-closed behavior, reduce validation scope, skip sync or read-back checks, or alter benchmark expectations merely to obtain a passing result.

Review the complete diff after all checks pass.

Confirm that:

- only the proof-owned store can create the commit point
- no isolated artifact is treated as proof truth
- no current publication can be overwritten
- no unknown result deletes state
- no Supervisor command was added
- no unrelated file changed
- the working tree contains no generated residue

GOAL.md is part of this task and may be committed with the implementation.
