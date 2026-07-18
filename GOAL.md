# Supervisor Admission Lifecycle Closeout

## Objective

Finish the existing Supervisor admission lifecycle without adding proof preview or any later proof capability.

Close only these boundaries:

- real workspace observation is mandatory when selecting a current admission
- publication success is confirmed against the same current source after publication
- historical records remain bound to the immutable run identity
- publication uncertainty always enters the existing durable-invalid safety path

Reuse the existing canonical projection, workspace revision capture, active binding, source replay, admission store, mutation finalizer, quarantine, and status projection.

## Current Workspace Requirement

A current admission may be selected only from a workspace revision that was actually captured at the current operation boundary.

Do not substitute a final checkpoint revision or final observation revision for a missing current workspace observation.

When admission history exists or current admission selection is requested:

- require a workspace root or an explicitly captured current workspace revision
- fail closed when neither is available
- compare the captured revision with the final checkpoint and final observation
- keep old runs without admission history backward compatible

Restoration, refresh, status, mutation finalization, and direct projector usage must follow the same rule.

## Publication Confirmation

Keep complete staging and the pre-publication canonical source check.

After publication begins, perform a final confirmation that:

- the workspace still matches the expected revision
- the canonical durable source still has the expected source identity
- the published record is replay-valid
- the published record is selected as the current admission
- no different record claims the same current source

A published record that is merely valid history is not sufficient for reporting the operation as stored.

Any failure after publication begins, including missing, partial, unreadable, mismatched, stale, or non-current publication state, must return the existing unknown-write result.

The command handler and mutation finalizer must then mark durable state invalid, block later mutations, and keep only status and controlled exit available.

Do not delete an uncertain published directory automatically.

## Historical Run Binding

Historical records may refer to earlier claims, checkpoints, Gates, observations, verification records, workspace revisions, and source identities.

Every historical record must still match the current run immutable identity:

- run identity
- manifest hash
- norm-context identity
- profile selector
- profile source identity and fingerprint
- active allowed command identities
- active required final command identities
- frozen evidence target plan

A replay-valid record from another immutable run context must be rejected rather than counted as history.

Current record selection must remain based on exact current source identity and captured workspace revision.

## Contract Cleanup

Make workspace requirements explicit in the relevant projector, restore, refresh, and admission interfaces.

Remove optionality or fallback behavior where production correctness requires a real workspace observation.

Keep one canonical source replay implementation and one shared admission decision implementation.

Do not create another snapshot system, transaction framework, admission engine, storage abstraction, lifecycle controller, or proof model.

## Tests

Add focused deterministic tests for:

- admission history with no workspace observation cannot select a current record
- restore with admission history requires a real workspace root
- explicitly captured workspace revision is accepted
- checkpoint revision is never used as a current workspace fallback
- publication followed by workspace change returns unknown write
- publication followed by durable source change returns unknown write
- publication followed by current-record selection failure returns unknown write
- post-publication missing, partial, or invalid record returns unknown write
- unknown write marks durable state invalid and blocks later mutations
- uncertain publication is not automatically deleted
- historical record with a different manifest is rejected
- historical record with a different norm context is rejected
- historical record with a different profile binding is rejected
- historical record with a different command binding is rejected
- historical record with a different evidence target plan is rejected
- valid stale and ineligible history remains accepted
- identical current admission is still reused
- status reports only the exact current admission
- old runs without admission history remain valid
- no RunInputs mutation
- no proof evaluation
- no verdict, ledger, publication artifact, enforcement, retry, polling, or background work

Preserve existing Supervisor, ownership, CompletionClaim, checkpoint, verification, Gate, final observation, repair-control, compatibility, benchmark, admission replay, and evidence target behavior.

## Scope Boundary

Do not add:

- immutable RunInputs projection
- proof preview
- Proof Kernel execution
- obligation closure
- verdict or ledger writing
- final proof summary
- artifact publication
- enforcement
- stable external commands

## Local Completion Gate

The task is incomplete until all required local checks pass on the final working tree.

Run focused tests during development, then run:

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
- fix the actual cause
- rerun the failing checks
- rerun the complete local gate

Do not weaken assertions, remove valid tests, bypass fail-closed behavior, or use a reduced test command.

After every local check passes, review the final diff, commit, push, and confirm:

- the working tree is clean
- HEAD matches the pushed branch
- no generated or benchmark residue remains
- unrelated existing stash entries remain untouched

Do not inspect, poll, wait for, or judge remote continuous integration. State that remote continuous integration was not checked and will be verified separately by the operator.
