# Proof Preview Semantic Closeout

## Objective

Complete the existing Supervisor proof preview semantic boundary without adding publication, finalization, enforcement, new evidence capabilities, or another proof architecture.

Reuse the existing canonical durable projection, admission replay, proof-owned projection, immutable RunInputs builder, restricted evidence reader, shared Proof Kernel evaluation, ledger preview builder, and bounded terminal output.

## Semantic Preview Audit

Replace the current shallow preview pair check with one neutral, deterministic semantic validator and audit.

The audit must independently recompute and verify:

- baseline and integrated proof run identity
- exact compiled obligation identity and fingerprint
- exact baseline and integrated RunInputs binding
- exact canonical TaskManifest binding
- unique and complete obligation identities
- verdict obligation identity and status consistency
- baseline and integrated ledger binding to the corresponding verdict, RunInputs, task, and compiled obligations
- ledger obligation, summary, evidence binding, proof gap, and derivation consistency
- proof delta derived from the two verdicts
- deterministic pair identity derived from canonical semantic input

Do not trust caller-provided pair identity, delta, ledger summary, or audit status.

Only a fully validated pair may return previewAuditStatus passed. Any mismatch must discard all evaluated output and return a bounded proof evaluation failure with no proof artifact write and no finalization authority.

Reuse existing contract validators and proof primitives where available. Do not duplicate Proof Kernel, verdict, ledger, evidence binding, or obligation semantics.

## Canonical Task Binding

The TaskManifest used by the preview must be derived from or verified against canonical manifest bytes or the canonical durable task record.

Do not rely on a mutable in-memory TaskManifest object merely because its taskId matches.

Bind and confirm at least:

- task identity
- manifest hash
- goal
- mode
- mutation policy
- norm profile selector
- verification requirement and commands
- constraints relevant to proof evaluation

Create one deterministic semantic task fingerprint and include it in:

- initial preview input validation
- final freshness validation
- proof preview pair identity
- final preview identity

The baseline RunInputs and Proof Kernel task input must come from the same verified canonical task value.

If the supplied task object differs from the canonical value, fail closed before proof evaluation. If canonical task identity changes during evaluation, discard the result as stale.

Do not solve this with shallow freezing. Deep immutability may be used after canonical validation.

## Durable Failure Reason

Preserve the exact bounded canonical durable failure reason separately from the terminal preview reason.

When final freshness detects canonical corruption:

- discard the preview result
- require quarantine
- mark the session invalid using the original canonical failure reason
- keep the terminal output bounded and free of raw internal diagnostics

Transient snapshot or workspace changes must remain stale and session-neutral.

## Current Multi-Command Boundary

Do not add a new aggregate evidence format in this closeout.

Keep multi-command aggregate-only admissions fail closed before proof evaluation when no canonical file-backed evidence source exists for each projected target.

Add a regression test proving this is an intentional bounded capability rather than an accidental evaluation path.

Do not synthesize evidence content inside the preview adapter and do not assign several files to one evidence target.

## Documentation

Remove contradictions that describe proof-owned projection or terminal proof preview as both implemented and not implemented.

Document the current boundary accurately:

- read-only proof preview is implemented
- only canonical file-backed admitted evidence can be projected
- multi-command aggregate-only admission remains blocked
- final proof derivation, durable proof publication, enforcement, and the stable public entry remain unimplemented

Only modify documents directly affected by this contradiction.

## Tests

Add focused deterministic tests for:

- forged pair identity rejected
- forged delta rejected
- verdict and compiled obligation mismatch rejected
- duplicate, missing, or unexpected obligation identities rejected
- ledger bound to the wrong verdict or RunInputs rejected
- inconsistent ledger summary, proof gaps, evidence bindings, or derivation rejected
- shallow synthetic ledger cannot pass semantic audit
- valid shared evaluator output passes
- mutated task goal rejected
- mutated mutation policy rejected
- mutated verification commands rejected
- mutated norm selector or relevant constraints rejected
- canonical task change during evaluation returns stale
- task fingerprint contributes to pair and preview identities
- original canonical durable failure reason reaches session invalidation
- transient freshness failures do not quarantine
- multi-command aggregate-only admission remains blocked before Proof Kernel invocation
- existing single-command preview remains evaluated and read-only
- no durable artifact, verdict, ledger, final proof, publication, enforcement, retry, polling, or background work

Preserve existing admission replay, workspace freshness, evidence containment, hash and size checks, inode replacement detection, immutable RunInputs behavior, controlled reevaluation compatibility, and bounded output.

## Scope Discipline

Only change the proof preview core, shared preview runtime, Supervisor preview integration, narrowly related contracts, affected tests, and contradictory documentation.

Do not create another audit framework, RunInputs system, task model, proof evaluator, ledger implementation, evidence reader, storage layer, snapshot system, transaction layer, or lifecycle controller.

New or modified filenames, code, tests, comments, and active documentation must not contain route, 参考, 学习, any other repository name, mvp, or temporary development version, stage, or milestone numbers. Existing stable protocol constants, product identifiers, compatibility fixtures, dependency versions, and historical immutable data may remain.

Do not modify or delete unrelated stash entries.

## Local Completion Gate

Run focused tests during development, then complete all required local validation on the final working tree:

- typecheck
- standard complete test suite
- software benchmark
- cross-domain benchmark
- contract and documentation guards
- architecture and dependency checks
- diff checks
- duplicate implementation scans
- hidden input and output scans
- proof writer scans
- RunInputs mutation scans
- retry and polling scans
- forbidden-content scans

Any failure means the task is incomplete. Fix the actual cause, rerun the failed checks, and then rerun the complete local gate.

Do not weaken assertions, remove valid tests, bypass fail-closed behavior, or use reduced validation as completion evidence.

After every local check passes, review the complete diff, commit, push, and confirm:

- the working tree is clean
- HEAD matches the pushed branch
- no generated or benchmark residue remains
- unrelated stash entries remain untouched

Do not inspect, poll, wait for, or judge remote continuous integration. Report that remote continuous integration was not checked and will be verified separately by the operator.
