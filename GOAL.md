# Publication Durability Recovery Closeout

## Objective

Close the restart-safe durability recovery boundary for proof publication.

This work must guarantee that a readable current commit is never treated as durable merely because its bytes can be read, and that an interrupted publication can be recovered only through exact canonical reconstruction, identity matching, filesystem durability confirmation, and final lifecycle inspection.

Preserve the existing Proof Kernel, publication candidate, commit record, authority resolver, application capture, session ownership, anchored filesystem operations, and current proof commit point.

## Scope

Complete only:

- strict durability uncertainty and settlement records
- lifecycle classification for those records
- dedicated durability recovery dispatch
- recovery when current creation was interrupted
- actual fault-driven restart recovery through startInternalAttach
- focused documentation and tests

Do not include:

- stable external commands
- enforcement
- automatic recovery
- remote storage
- signing
- generic transaction or journal infrastructure
- child-settlement session redesign
- retained mutation, pending, and committed recovery expansion
- broad refactoring of unrelated publication paths

## Durability Records

Define strict store-owned contracts for:

- commit durability uncertainty
- confirmed durability settlement

Both records must bind:

- run identity
- publication input identity
- publication candidate identity
- commit record identity
- proofEvidence false
- proofTruth false

Validation must require:

- ordinary contained file
- bounded stable read
- strict UTF-8 and known fields
- canonical bytes
- valid identity formats
- stable file identity across the read
- exact consistency with current and reconstructed publication identities

Malformed, unreadable, symbolic, changing, oversized, non-canonical, or mismatched records are unresolved and must remain untouched.

Create records exclusively without pre-delete or replacement.

## Lifecycle Classification

Extend the existing anchored lifecycle inspection with explicit internal classifications for:

- uncertainty matching current
- uncertainty without current
- exact settled current
- conflicting durability identities
- invalid durability records

Rules:

- current without uncertainty is valid under existing validation
- current with matching uncertainty requires recovery
- current with exact durable settlement may be valid
- uncertainty without current is recoverable only with the exact complete committed candidate
- uncertainty and settlement conflicts are unresolved
- unrelated or malformed residuals prevent authority
- final run-root identity is checked after all observations

Do not reduce durability uncertainty to a generic file-presence check.

## Dedicated Recovery

Durability uncertainty must not be recovered through ordinary publication reuse.

For matching uncertainty and current:

1. confirm session ownership and child absence
2. recapture canonical publication inputs
3. independently reconstruct the expected publication
4. match uncertainty, current, commit record, and artifact identities
5. sync committed artifacts and required directories
6. sync and read back the current commit exactly
7. sync the run root
8. independently audit retained committed content
9. create and sync the exact durability settlement record
10. perform final anchored lifecycle inspection
11. reconfirm ownership and canonical freshness
12. project proof authority

For matching uncertainty without current:

1. require the exact complete committed candidate
2. perform the same canonical reconstruction and identity checks
3. resync retained artifacts
4. create current through the existing staged exclusive writer
5. complete durability settlement and final confirmation

Do not create another candidate or patch retained artifacts.

## Settlement and Cleanup

Durability success is represented by the settlement record, not by deleting uncertainty.

Uncertainty cleanup may occur only after settlement is durable and final inspection succeeds.

If cleanup or cleanup syncing is uncertain:

- preserve both exact records
- keep the settled current authoritative
- do not retry automatically
- do not lose settlement knowledge after restart

The settlement record is process-control state only. current-proof-publication.json remains the sole proof commit point.

## Real Attached Test

Add one production-path end-to-end test using:

- canonical admitted run state
- real session lease
- real live child
- startInternalAttach
- the same attached handle

The test must:

1. submit publish
2. inject current commit-file sync failure after exact bytes are written
3. verify unknown publication, readable current, and durable uncertainty
4. exit and verify lease removal
5. start a fresh internal attach
6. verify no child spawn and recovery-required state
7. submit recover publication through the same fresh handle
8. prove required artifact, directory, current-file, and run-root syncing occurred
9. prove exact read-back and settlement creation
10. verify valid proof authority
11. run status and exit
12. verify lease removal

Do not substitute a successful publication followed by manual uncertainty insertion.

Also test interruption after uncertainty is durable but before current creation.

## Focused Regressions

Cover:

- malformed and non-canonical uncertainty
- uncertainty identity mismatch
- uncertainty changing during read
- settlement identity mismatch
- uncertainty without matching committed content
- existing different-candidate uncertainty
- settlement creation or sync failure
- uncertainty cleanup or cleanup-sync failure
- exact uncertainty and settlement retained together
- final ownership or canonical freshness change

Ambiguous state must remain preserved and non-authoritative.

## Documentation

Update active documentation to state:

- durability records are parsed and identity-bound
- uncertainty recovery does not use ordinary current reuse
- uncertainty before current creation is recoverable
- settlement survives cleanup uncertainty
- actual commit sync failure and restart recovery are tested
- current-proof-publication.json remains the sole proof commit point
- stable external commands and enforcement remain unimplemented

## Validation

Run:

- npm run typecheck
- focused publication durability and recovery tests
- focused lifecycle and internal attach tests
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- structural and writer guards
- active documentation tests
- git diff --check
- forbidden-content and generated-residue scans

Fix every failure and rerun the complete validation set.

Review the final diff and confirm:

- actual durability uncertainty cannot be cleared through ordinary reuse
- every durability record is exact and identity-bound
- interrupted current creation is recoverable
- cleanup uncertainty cannot erase settlement knowledge
- the real restart recovery path grants authority only after full durability confirmation
- no ambiguous state or unrelated architecture was removed or added

GOAL.md may be committed with the implementation.
