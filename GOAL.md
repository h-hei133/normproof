# Current Commit Authorization Closeout

## Objective

Close the remaining commit-point ordering and durability-record convergence gaps.

A recovery that creates current-proof-publication.json must prove exact reconstructed identities, current ownership, child absence, and canonical freshness before commit creation. Durability records must never be ignored, removed without exact binding, or reused without renewed durability confirmation.

Preserve the existing Proof Kernel, candidate reconstruction, staged current writer, application capture, session ownership, lifecycle inspector, durability records, and authority resolver.

## Scope

Complete only:

- pre-create identity and authorization checks
- settlement-without-current lifecycle handling
- exact-bound uncertainty cleanup
- durable convergence when an exact record already exists
- real attached recovery after interruption before current creation
- focused tests and documentation

Do not add stable external commands, enforcement, automatic recovery, background work, generic transaction infrastructure, child-session redesign, or unrelated publication refactoring.

## Pre-Create Commit Boundary

For uncertainty without current:

1. inspect the exact retained committed candidate
2. reconstruct its commit record without mutation
3. compare the candidate, input, commit, and artifact identities with the application expectation
4. perform final authorization immediately before current creation
5. confirm session ownership
6. confirm direct-child absence
7. confirm the canonical input fingerprint is unchanged
8. only then invoke the existing staged exclusive current writer

A stale, blocked, mismatched, or uncertain authorization must leave current absent and preserve all retained state.

Do not create current and then discover that reconstructed canonical state does not match.

Keep the final post-durability ownership and freshness checks already present.

## Recovery Authorization

Add one narrow callback or sealed application capability for the mutation boundary before current creation.

It must bind:

- run identity
- publication input identity
- publication candidate identity
- commit record identity
- canonical input fingerprint
- session ownership
- child absence

The store may request authorization but must not construct Supervisor authority itself.

The callback must not expose generic filesystem operations or create another publication entry path.

## Lifecycle Classification

A durability settlement without a valid current commit is not clean.

Classify it as unresolved process state and preserve it.

Rules:

- settlement matching valid current may establish settled current
- settlement without current is unresolved
- settlement conflicting with current or uncertainty is unresolved
- invalid settlement remains unresolved and untouched
- startup must not spawn a normal child from settlement-without-current state
- ordinary publication must not silently consume or ignore this state

## Exact-Bound Cleanup

Uncertainty cleanup must always receive the exact parsed uncertainty record observed by the same operation.

Remove the optional unbound cleanup behavior.

Rules:

- no observed uncertainty means no cleanup attempt
- exact matching uncertainty may be removed only after durable settlement and final lifecycle confirmation
- changed, missing, malformed, or mismatched uncertainty is not removed
- cleanup failure or sync uncertainty preserves settled authority through the exact settlement record
- no operation may delete another invocation's uncertainty

## Existing Record Convergence

When uncertainty or settlement already exists with exact canonical bytes:

- validate it through the strict stable record reader
- confirm exact identity equality
- sync the record file
- sync the pending directory
- sync the publication root
- only then treat the record as durably reusable

A conflicting, changing, malformed, or unreadable record remains unresolved.

Do not pre-delete, replace, patch, or rewrite an existing record.

## Real Attached Recovery Test

Add a production-path test using real session ownership and startInternalAttach.

The test must:

1. create canonical admitted run state
2. start with a real live child
3. submit publish through the attached handle
4. interrupt after uncertainty is durable and before current creation
5. verify current is absent and recovery is required
6. exit and verify lease removal
7. start a fresh control-only attach
8. verify no child is spawned
9. submit recover publication through the same fresh handle
10. prove authorization occurs before current creation
11. prove current is created only after exact canonical matching
12. prove durability settlement and final authority
13. run status and exit
14. verify lease removal

Add a mismatch variant proving canonical state change leaves current absent.

Do not replace this test with direct store calls alone.

## Focused Regressions

Cover:

- reconstructed expected mismatch before current creation
- ownership loss before current creation
- canonical fingerprint change before current creation
- child absence becoming uncertain before current creation
- settlement without current
- conflicting settlement without current
- cleanup attempted without observed uncertainty
- uncertainty changing before cleanup
- exact existing uncertainty durability convergence
- exact existing settlement durability convergence
- parent sync failure during exact record reuse
- successful restart recovery after pre-current interruption

## Documentation and Validation

Update active documentation only where behavior changed.

Run:

- npm run typecheck
- focused durability, lifecycle, application recovery, and internal attach tests
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- structural, dependency, writer, and documentation guards
- git diff --check
- forbidden-content and generated-residue scans

Review the final diff and confirm:

- no current commit is created before exact application authorization
- settlement without current cannot become clean
- cleanup is always bound to one exact observed uncertainty
- existing durability records are resynced before reuse
- real attached recovery proves the pre-current interruption boundary
- no ambiguous state is deleted
- no unrelated capability or architecture was added

GOAL.md may be committed with the implementation.
