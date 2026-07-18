# Supervisor Proof Preview Integration

## Objective

Add one exact internal Supervisor proof preview control.

The control must consume the current replay-validated Supervisor admission, project only admitted evidence pointers through a proof-owned boundary, build immutable RunInputs, invoke the existing shared Proof Kernel in memory, and return one bounded preview.

The preview is not durable proof truth and grants no finalization authority.

Do not write verdict, ledger, final proof summary, obligation closure, publication, enforcement, or any other proof artifact.

## Existing Foundations

Reuse the existing:

- canonical durable projection
- current workspace revision capture
- active run binding
- Supervisor admission source replay
- shared evidence admission contracts and audit
- frozen RunNormContext and compiled obligations
- canonical task and baseline RunInputs construction
- proof-owned evidence admission contracts
- controlled proof reevaluation capability
- shared Proof Kernel evaluation
- ledger preview construction
- bounded evidence readers and physical containment checks

Do not create another admission model, evidence model, RunInputs model, obligation compiler, proof evaluator, ledger builder, snapshot system, storage layer, or transaction framework.

The Supervisor must not depend directly on a project-development compatibility adapter. When a neutral shared primitive is missing, extract the smallest shared capability from the existing implementation while preserving compatibility behavior.

## Internal Control

Add one exact no-argument internal command:

/np preview

The command must:

- require an active configured run
- require exact current session ownership
- perform no durable mutation
- execute no verification command
- create no checkpoint, Gate, observation, claim, or admission
- use a fresh canonical durable projection
- capture the actual current workspace revision
- select exactly one current admission
- return a bounded terminal result

The command is read-only and must not use the run-mutation finalizer or alter ordinary status state.

## Proof-Owned Input Gate

Before proof evaluation, require all of the following:

- current canonical admission exists
- admission source matches the fresh canonical source
- current workspace matches the admission-confirmed revision
- immutable run identity matches
- source replay succeeds
- eligibility is eligible
- shared admission audit passed
- admission decision is fully admitted
- admitted pointer set is non-empty
- evidence target plan matches the frozen RunNormContext
- compiled obligations and task identity match the active run

Partial, rejected, ineligible, absent, stale, ambiguous, or invalid admission state must return a blocked preview without invoking the Proof Kernel.

Supervisor process records must never be treated as proof evidence.

## Proof-Owned Evidence Projection

Create one neutral proof-owned projection from the current Supervisor admission.

Each projected evidence item may contain only:

- target evidence identity
- normalized contained path
- authority
- declared byte size
- canonical hash strategy
- canonical hash value
- source candidate identity
- admission pointer identity
- source admission identity

Every projected target must:

- exist in the frozen required evidence set
- meet the required obligation authority
- have exactly one admitted source
- have a physically contained path
- have complete bounded size and hash metadata
- match the canonical admission result

Reject duplicate targets, conflicting sources, unknown targets, authority mismatch, missing metadata, invalid paths, and any candidate not present in the admitted result.

CompletionClaim, completion candidate, checkpoint, Gate, FinalCandidateObservation, active binding, eligibility, attempt, result, audit, and preview metadata must never become evidence items.

Do not include raw file content, command output bodies, diff bodies, callbacks, handles, or absolute paths in the projection contract.

## Immutable RunInputs

Reuse the canonical baseline RunInputs builder used by the existing Proof Kernel path.

Build integrated RunInputs by copying the baseline and adding only the proof-owned projected evidence map.

Required behavior:

- baseline RunInputs remains unchanged
- integrated RunInputs preserves run identity, task text, mutation policy, and all existing evidence
- projected evidence uses present true and contentLoaded false
- no input object, evidence object, obligation document, manifest, or admission record is mutated
- all returned projection structures are deeply immutable
- identical canonical input produces identical projection identity and bytes

Do not expose complete RunInputs through terminal output.

## Evidence Reading

Use an evidence reader restricted to the admitted projected pointers.

Before returning evidence content to the Proof Kernel, confirm:

- physical containment
- regular file type
- byte-size bound
- exact recorded byte size
- exact canonical hash
- unchanged admitted pointer identity

A missing, replaced, resized, rehashed, uncontained, or unreadable source must block the preview.

Do not permit arbitrary path reads or fallback file discovery.

## In-Memory Proof Preview

Reuse the existing shared proof reevaluation capability rather than duplicating proof semantics.

For a valid input:

- evaluate the unchanged baseline RunInputs
- evaluate the integrated immutable RunInputs
- build baseline and integrated ledger previews in memory
- calculate the bounded proof delta
- audit the preview result
- write nothing to durable storage

The Proof Kernel remains the only authority for obligation and verdict evaluation.

The preview must not claim that an obligation is durably closed.

## Freshness After Evaluation

After proof evaluation and before returning an evaluated result:

- recapture the current workspace revision
- rebuild the canonical durable projection
- require the same current admission source identity
- require the same attempt, result, and audit identities
- require the same frozen norm context and compiled obligations
- require the workspace revision to remain unchanged

If any value changes during evaluation, discard the evaluated result and return a stale or blocked preview.

Do not retry or automatically reevaluate.

## Bounded Preview Contract

Return only bounded summary fields such as:

- preview identity
- preview status
- run identity
- admission source identity
- admission attempt identity
- projected and blocked evidence counts
- baseline verdict status
- integrated verdict status
- newly satisfied obligation identities
- still-open obligation identities
- regressed obligation identities
- preview audit status
- proof artifacts written as false
- finalization allowed as false

Sort and bound every identity list.

Do not expose:

- raw evidence content
- stdout or stderr content
- complete paths
- complete hashes
- complete RunInputs
- complete verdict objects
- complete ledger objects
- unrestricted diagnostics

The preview identity must be derived from canonical semantic input and must not depend on operation time.

## Failure Semantics

Distinguish at least:

- not configured
- ownership missing or mismatched
- durable state invalid
- current admission absent
- admission not eligible
- admission not fully admitted
- admission audit invalid
- projection invalid
- evidence source invalid
- proof evaluation failed
- preview became stale

Every failure must preserve:

- proof artifacts written as false
- finalization allowed as false
- durable state unchanged
- RunInputs unchanged

A read-only preview failure must not quarantine the run unless the canonical durable projection itself is invalid.

## Tests

Add focused deterministic tests for:

- exact command parsing and no-argument enforcement
- active configuration and ownership
- read-only execution
- absent current admission
- ineligible, rejected, partial, and invalid admission
- empty admitted pointer set
- exact current source and workspace binding
- immutable run identity and target-plan binding
- deterministic proof-owned projection
- unknown and duplicate target rejection
- authority mismatch rejection
- path containment
- byte-size and hash validation
- process records never becoming evidence
- raw content exclusion from contracts and output
- baseline RunInputs remaining unchanged
- deeply immutable integrated RunInputs
- identical input producing identical identities
- blocked paths invoking no proof evaluation
- valid preview invoking baseline and integrated evaluation only
- reuse of the shared Proof Kernel and ledger preview builders
- workspace change during evaluation
- durable source change during evaluation
- admission change during evaluation
- bounded and sorted output
- no durable record creation
- no verdict, ledger, final proof, publication, enforcement, retry, polling, or background execution
- compatibility behavior remaining unchanged

Preserve all existing Supervisor admission, completion, checkpoint, verification, Gate, observation, repair-control, benchmark, compatibility, and proof-authority behavior.

## Local Completion Gate

The task is incomplete until all required local checks pass on the final working tree.

Run focused tests during development, followed by:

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

If any check fails:

- do not finish
- do not commit
- do not push
- fix the actual cause
- rerun the failed checks
- rerun the complete local gate

Do not weaken assertions, remove valid tests, bypass fail-closed behavior, or use a reduced test command.

After every local check passes, review the complete diff, commit, push, and confirm:

- the working tree is clean
- HEAD matches the pushed branch
- no generated or benchmark residue remains
- unrelated stash entries remain untouched

Do not inspect, poll, wait for, or judge remote continuous integration. State that remote continuous integration was not checked and will be verified separately by the operator.
