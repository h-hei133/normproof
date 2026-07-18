# Evidence Admission Semantic Closeout

## Objective

Complete the shared evidence admission foundation before any Supervisor admission integration begins.

Make the shared runtime the single neutral admission decision source, make its audit independently verify every semantic invariant, and preserve existing workflow behavior through a narrow compatibility translation.

Do not add a Supervisor admission command, durable admission storage, RunInputs projection, proof evaluation, obligation closure, verdict writing, ledger writing, artifact publication, enforcement, or stable external entry.

## Independent Semantic Audit

Replace the current always-passing audit with an independent semantic audit.

The audit must validate without trusting the producing runtime:

- result identity derived from canonical result content
- admitted pointer identities
- rejection identities
- decision and bucket consistency
- deterministic bucket ordering
- uniqueness of candidates, targets, pointers, and rejections
- eligibility consistency
- proof-boundary flags
- admitted authority restrictions
- source-kind restrictions
- hash requirements
- byte-size bounds
- normalized path requirements
- canonical result hash

The audit must return stable issue identities and failed status for every detected inconsistency.

A manually constructed result that every detected inconsistency.

A manually constructed result that is structurally valid but semantically inconsistent must never receive a passing audit.

Keep result validation, semantic auditing, and runtime construction as separate responsibilities.

## Single Admission Decision

Remove the second neutral admission decision from the project-development compatibility path.

The compatibility adapter must:

- validate its workflow-specific records
- evaluate workflow-specific prerequisites
- translate eligible items into shared evidence candidates
- call the shared admission runtime exactly once
- translate the shared result into the existing compatibility contract

Do not call the previous workflow admission builder as a parallel decision engine.

Workflow-specific reconciliation, selected-read, evidence-return, candidate, approval, and shadow-preview checks remain owned by the compatibility adapter.

Authority, hash, size, normalized path, identity, duplicate, and target-conflict decisions must be owned only by the shared admission runtime.

Preserve existing compatibility contracts, exports, identifiers, reason meanings, fixtures, and observable behavior unless an explicitly tested security correction is required.

## Legacy Hash Compatibility

Restrict historical hash acceptance to an explicit compatibility rule.

The exception must be bound to:

- exact existing compatibility contract identity
- exact supported contract version
- exact historical hash strategy
- a documented bounded historical hash format
- the project-development compatibility adapter only

Do not infer compatibility from a shared rejection reason.

Malformed, empty, oversized, unsupported, or arbitrary noncanonical hash values must remain rejected.

Neutral callers and future Supervisor callers must require canonical lowercase SHA-256 metadata.

## Empty Candidate Semantics

Define one explicit result for an eligible admission attempt with no candidates.

Prefer a stable result-level no-candidates issue and rejected decision unless the existing contract requires input rejection.

The result and audit must clearly explain the condition. Do not produce a rejected result with empty buckets and a passing audit without an issue.

Ineligible attempts must remain distinct from eligible attempts that contain no admissible candidates.

## Bounded Metadata

Add a stable maximum declared evidence byte size suitable for metadata admission.

Reject negative, unsafe, non-integer, or over-limit sizes.

Do not read, allocate, or inspect evidence content.

Keep existing candidate-count, identifier, source-identity, and path limits.

## Compatibility Matrix

Add a complete compatibility test matrix covering:

- admitted result
- failed workflow state
- observation required
- reconciliation not ready
- selected-read failure
- rejected selected-read item
- authority rejection
- missing accepted evidence return
- target mismatch
- candidate not ready
- approval rejection
- shadow-preview rejection
- canonical SHA-256
- exact supported historical hash
- malformed historical hash
- duplicate candidate identity
- duplicate target identity
- multiple admitted and rejected candidates
- deterministic output under reordered inputs

For every case, verify:

- one shared runtime call
- existing compatibility decision
- admitted and rejected compatibility records
- stable reason identities
- deterministic audit
- unchanged proof-boundary flags
- no raw content
- no file or command execution
- no RunInputs mutation
- no proof or artifact writes

## Structure

Keep the existing ownership boundaries:

- proof contracts own types, constants, validators, builders, and audits
- runtime owns the pure neutral admission decision
- compatibility adapters own workflow prerequisites and data translation
- tests mirror these boundaries

Prefer small focused files over expanding one central module.

Reuse existing hashing, authority, validation, canonicalization, and compatibility contracts. Do not create another evidence model, proof engine, hash framework, path framework, storage system, transaction layer, or workflow framework.

Keep internal translation helpers private.

New or modified filenames, code, tests, comments, and active documentation must not contain route、参考、学习、其他仓库名、mvp, or temporary development version numbers, stage numbers, and milestone numbers. Existing stable protocol constants, product identifiers, historical compatibility values, fixture data, and dependency versions may remain when required.

## Local Completion Gate

The work is not complete until every required local command has finished successfully.

Run focused tests first while developing. After the implementation is complete, run all of the following from the final working tree:

- typecheck
- complete test suite
- software benchmark
- cross-domain benchmark
- diff checks
- contract and documentation guards
- duplicate implementation scans
- dependency direction scans
- hidden input and output scans
- proof writer scans
- retry and polling scans
- forbidden-content scans

If any command fails:

- do not stop
- do not commit
- identify the actual cause
- fix the responsible production code, contract, documentation, or test fixture
- avoid weakening assertions or fail-closed behavior merely to pass
- rerun the focused failing tests
- rerun every command in the complete local completion gate

A partial test run, an earlier successful run, or a claim that a failure is unrelated is not sufficient.

Do not commit or push while any required local check is failing or incomplete.

After every required local check passes, review the final diff, commit, push, and confirm:

- the working tree is clean
- HEAD matches the pushed branch
- no uncommitted generated or test files remain

Do not inspect, poll, wait for, or report GitHub Actions or any remote continuous integration result. State clearly that remote continuous integration was not checked and will be verified separately by the operator.
