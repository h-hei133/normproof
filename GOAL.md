# Proof Publication Candidate

## Objective

Implement the first proof-owned publication capability as an in-memory, deeply immutable publication candidate.

The capability must rebuild its own canonical final proof input from current Supervisor state, perform one final integrated proof evaluation, independently audit the result, and produce the exact validated bytes, hashes, sizes, and identities needed for later durable publication.

This task must not write proof artifacts, create a publication commit point, add a Supervisor command, perform enforcement, or treat preview output as publication authority.

## Existing Authority Chain

Reuse the existing:

- canonical durable Supervisor projection
- active run binding
- current admission source selection and replay validation
- proof-owned admitted evidence projection
- immutable RunInputs construction
- contained restricted evidence reader
- canonical TaskManifest binding
- frozen RunNormContext
- shared Proof Kernel evaluation
- shared proof ledger builder
- proof preview semantic validation primitives
- FinalProofSummary contract and validator
- workspace freshness and durable failure classification

Do not create another evidence admission system, RunInputs model, task model, evidence reader, Proof Kernel invocation, ledger builder, semantic audit framework, snapshot system, ownership model, or lifecycle controller.

The publication path must not invoke the preview operation or consume preview output, preview identity, preview delta, or preview audit status.

## Capability Boundary

The result of this task is an in-memory candidate only.

It is not:

- a durable publication
- a commit record
- proof artifact visibility
- proof mutation authority
- enforcement authority
- a replacement for verdict.json or ledger.json
- a new process record
- a public command result

No filesystem mutation is allowed anywhere in the candidate construction or audit path.

## Canonical Current Input

Build the candidate from a fresh canonical view of the current run.

Require and bind:

- current session ownership
- valid non-quarantined durable state
- canonical task bytes and manifest hash
- frozen active run binding
- frozen RunNormContext and compiled obligation fingerprint
- exact current replay-valid fully admitted Supervisor admission
- exact current admission source and evidence target plan
- eligible final candidate observation
- final checkpoint
- final Gate and decision
- completion claim and completion candidate identities
- confirmed current workspace revision
- admitted contained file-backed evidence pointers
- immutable integrated RunInputs

The current admission must match the current workspace, canonical source, active run binding, final observation, final checkpoint, final Gate, and frozen evidence target plan.

Historical admissions may remain valid history but must not be selected as current publication input.

Keep the existing boundary that admissions without one canonical file-backed source for every required target fail before Proof Kernel evaluation.

Load the canonical final checkpoint record and use its createdAt value as the ledger generatedAt value. Do not use the current wall clock while constructing or auditing the candidate.

Create one deterministic publication input identity that binds at least:

- run identity
- manifest hash
- canonical task fingerprint
- norm context identity
- compiled obligations fingerprint
- profile source identity and fingerprint
- workspace revision
- completion claim identity
- completion candidate identity
- final observation identity
- final checkpoint identity and created time
- final Gate identity and decision identity
- admission source, attempt, result, and audit identities
- evidence target plan fingerprint
- immutable integrated RunInputs fingerprint

Do not include raw evidence content, command output, diff content, agent text, absolute paths, or mutable display output in identities.

## Publication-Owned Evaluation

Evaluate only the final integrated RunInputs.

Do not evaluate a baseline and do not construct preview delta fields.

Use the shared Proof Kernel and shared ledger builder. The verdict and ledger must be derived from the same:

- canonical task
- immutable integrated RunInputs
- compiled obligations
- restricted reader
- final checkpoint created time

The candidate construction path must fail closed if evidence becomes missing, unreadable, denied, oversized, replaced, hash-mismatched, or stale.

## Independent Semantic Audit

Provide one neutral semantic audit for a single integrated proof result.

Reuse or extract the existing proof preview semantic validation so preview and publication do not own separate proof semantics.

The audit must independently recompute and verify:

- proof run identity
- canonical task binding
- integrated RunInputs binding
- compiled obligation identity and fingerprint
- unique and complete obligation identities
- verdict obligation identities and statuses
- evidence binding to integrated RunInputs
- ledger binding to the verdict, task, integrated RunInputs, and compiled obligations
- ledger obligations, evidence registry, evidence bindings, proof gaps, summary, schema contracts, and derivation
- verdict status agreement between verdict, ledger, and FinalProofSummary
- exact artifact bytes, hashes, sizes, and candidate identities

Do not trust caller-provided candidate identity, artifact hash, byte size, verdict status, ledger summary, FinalProofSummary, or audit status.

Only a fully audited result may be returned as a publication candidate. Audit failures must discard all candidate content and return bounded deterministic issue identities.

Existing proof preview behavior and tests must remain valid.

## Canonical Artifact Candidate

Before any future durable mutation, construct and validate in memory:

- canonical verdict value
- canonical ledger value
- validated FinalProofSummary value
- exact verdict.json bytes
- exact ledger.json bytes
- exact FinalProofSummary bytes
- SHA-256 hash of each exact byte sequence
- UTF-8 byte size of each exact byte sequence
- publication input identity
- publication candidate identity

Use one shared deterministic JSON serialization implementation. Do not duplicate canonical serializers.

The exact bytes must:

- recursively use deterministic key ordering
- use deterministic array ordering already owned by the underlying contracts
- use UTF-8
- use stable JSON formatting
- end with exactly one newline
- exclude undefined values
- remain identical for identical canonical input

The future store must be able to write these exact bytes without rebuilding or modifying them.

The publication candidate identity must bind the publication input identity, artifact paths, artifact hashes, artifact sizes, and FinalProofSummary identity.

Deep-freeze the validated candidate and all nested values.

## FinalProofSummary

Reuse the existing FinalProofSummary protocol shape and validator.

Construct it only from the audited final integrated result.

It must bind:

- run ID
- final checkpoint ID
- verdict.json path
- ledger.json path
- exact verdict status

It must not include preview identity, preview status, process-record authority claims, raw evidence, command output, diff content, or an invented durable publication path.

Do not change the stable packet shape unless an existing contract defect makes candidate correctness impossible. Any necessary tightening must preserve the current wire fields and receive focused compatibility tests.

## Freshness Confirmation

Capture canonical current state before evaluation and confirm it again after evaluation and audit.

Discard the candidate as stale if any relevant identity changes, including:

- task or manifest
- workspace revision
- active run binding
- norm context
- compiled obligations
- profile source
- completion claim or candidate
- final observation
- final checkpoint
- final Gate
- admission source or admitted result
- evidence target plan

Canonical durable corruption must remain distinct from ordinary freshness change and must preserve the exact bounded canonical failure reason.

No stale or failed evaluation may expose artifact bytes or candidate identity.

## Result Model

Return a narrow discriminated result that distinguishes at least:

- candidate ready
- blocked
- stale
- failed

Failure output must be bounded, deterministic, and free of raw internal data.

A ready result may expose the immutable candidate and its compact identities. Other results must not expose verdict, ledger, FinalProofSummary, or artifact bytes.

The result must explicitly state that no durable mutation or proof artifact write occurred.

## Structure

Keep responsibilities in the existing dependency direction:

- contracts own stable data shapes and validation
- core owns host-neutral proof and canonical artifact semantics
- runtime composes proof evaluation and audit
- adapters own current Supervisor state and filesystem-backed evidence access

Do not create a new top-level architectural layer.

Keep new directories focused and new files short, lowercase, and kebab-case. Prefer extracting a narrowly shared primitive over copying logic from proof preview.

Update STRUCTURE.md only when required to record real new ownership.

## Tests

Add focused deterministic tests covering at least:

- valid current canonical state produces one audited candidate
- only integrated proof is evaluated
- baseline proof and preview delta are absent
- repeated construction from identical input produces identical values, bytes, hashes, sizes, and identities
- final checkpoint createdAt controls ledger generatedAt
- wall-clock changes do not change the candidate
- exact verdict, ledger, and FinalProofSummary bytes end with one newline
- UTF-8 byte sizes are calculated from bytes rather than character count
- artifact hashes cover the exact returned bytes
- candidate identity changes when any bound input or artifact changes
- forged candidate identity is rejected
- forged artifact bytes, hash, or size are rejected
- forged verdict or ledger is rejected
- mismatched verdict and ledger are rejected
- forged or mismatched FinalProofSummary is rejected
- invalid verdict status agreement is rejected
- duplicate, missing, or unexpected obligation identities are rejected
- stale task, workspace, norm context, final observation, final checkpoint, Gate, or admission discards all candidate content
- canonical durable corruption remains distinct and preserves its bounded reason
- historical but non-current admission cannot produce a candidate
- process records and preview output cannot enter proof input
- multi-command aggregate-only admission remains blocked before Proof Kernel invocation
- no filesystem write, artifact writer, command execution, enforcement, retry, polling, or background work occurs
- existing proof preview behavior remains unchanged

Use negative tests and mutation-detection tests, not only happy paths.

## Documentation

Update only active documentation directly affected by the implemented capability.

Document accurately that:

- an audited in-memory publication candidate is implemented
- durable proof publication is still unimplemented
- verdict.json and ledger.json are not written by this capability
- FinalProofSummary is constructed but not durably published
- the candidate grants no publication, enforcement, or stable CLI authority
- atomic storage, commit records, recovery, and Supervisor publication control remain outside this task

Do not describe later publication storage or stable product entry as implemented.

## Out of Scope

Do not add:

- durable artifact writes
- staging directories
- a current publication record
- a publication commit point
- atomic rename logic
- publication restoration
- unknown publication recovery
- Supervisor publication command
- enforcement
- stable external CLI
- packaging
- database domain work
- multi-command aggregate evidence
- remote artifact storage
- retries
- polling
- background activity
- another transaction framework
- another proof architecture

## Completion Gate

Run focused tests during development.

Before completion, run the complete final validation on the final working tree:

- typecheck
- complete standard test suite
- software benchmark
- cross-domain benchmark
- contract and documentation guards
- architecture and dependency checks
- structure checks
- diff checks
- duplicate implementation scans
- hidden input and output scans
- proof writer scans
- RunInputs mutation scans
- retry and polling scans
- forbidden-content scans

Any failure means the task is incomplete. Fix the actual cause, rerun the failed checks, and then rerun the complete validation set.

Do not weaken assertions, remove valid tests, bypass fail-closed behavior, reduce validation scope, or alter benchmark expectations merely to obtain a passing result.

Review the complete diff after all checks pass. Confirm that no proof artifact, staging record, publication marker, generated residue, or unrelated change was added.

GOAL.md is part of this task and may be committed with the implementation.
