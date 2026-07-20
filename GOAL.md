# Control-Only Publication Ownership Closeout

## Objective

Close the remaining publication command, ownership, restart-safety, and attached-session lifecycle gaps without adding new product capability.

The completed behavior must guarantee:

- a control-only Supervisor can prove session ownership without requiring a live child
- child-bound ownership remains mandatory where a live child is actually controlled
- publication durability uncertainty survives process restart
- a partial publication directory tree is never classified as clean
- final publication authorization is mandatory for new and reused publications
- authorization is bound to the exact input and candidate identities
- publication recovery rechecks ownership and canonical freshness after durability work
- one real internal Supervisor session can publish, remain open, report status, exit, and release its lease
- startup recovery uses the real command path and real lease ownership

Preserve the current Proof Kernel, canonical capture, candidate construction, authority resolver, publication artifacts, commit record, child settlement controller, session lease model, anchored inspection, and single proof commit point.

## Scope

Complete only:

- control-only session ownership confirmation
- operation-specific ownership requirements
- publication lease state during child settlement and control-only startup
- durable restart-visible publication uncertainty
- exact publication directory-tree inspection
- identity-bound final authorization
- final recovery freshness and ownership confirmation
- real internal attach publication and recovery tests
- removal of unused publication mutation operations
- focused documentation and structural guards

Do not add:

- the stable external entry
- enforcement
- automatic publication or recovery
- remote storage
- signing or attestation
- database work
- background workers
- polling or retries
- destructive cleanup of ambiguous publication state
- another lease system
- another child controller
- another proof evaluator
- another candidate format
- a generic transaction or lock framework

## Ownership Semantics

Separate the existing lease checks into two explicit capabilities.

### Session ownership

Session ownership confirms:

- lease exists and is valid
- lease token matches
- run identity matches
- session identity matches
- owner process matches
- host matches

It must not require a child process identity.

Use session ownership for:

- control-only publication recovery
- durability confirmation of a current publication
- post-settlement publication work
- final publication authorization after the direct child is confirmed absent
- control-only exit cleanup

### Child-bound ownership

Child-bound ownership additionally confirms:

- the lease records that a child may exist
- the expected child process identity is bound
- the child identity matches the attached direct child

Use child-bound ownership only when an operation still controls or writes to a live direct child.

Do not weaken ownership checks for delivery or ordinary child-dependent mutations.

Do not use a test bypass in production execution.

## Lease State and Child Absence

A startup that intentionally suppresses child spawn must not mark the lease as if a child may exist.

Before spawning a child:

- mark child possibility through the existing lease mutation
- spawn the child
- bind the exact child process identity

When startup is control-only:

- retain a session-owned lease with no child identity
- do not set ambiguous child-possible state
- confirm child absence through the intentional no-child lease state and process observation

When a live child is settled for publication:

- preserve session ownership
- record or project confirmed child absence using the existing lease model
- do not require the terminated child identity for subsequent control-only publication or recovery
- do not release the lease until the attached Supervisor exits

Any uncertain child settlement must keep publication recovery required and ownership retained.

## Command Ownership

Do not apply one generic child-bound ownership gate to every run-mutating command.

The command execution boundary must select ownership requirements by operation:

- ordinary child-dependent mutations require child-bound ownership
- publication with a live child requires child-bound ownership before settlement
- publication after confirmed settlement requires session ownership and child absence
- publication recovery in a control-only session requires session ownership and child absence
- status remains read-only
- exit uses the existing shutdown and lease cleanup path

Publication and recovery must still perform their own final ownership checks inside the controlled application operation.

No command may bypass lease validation merely because the session has no child.

## Restart-Visible Durability Uncertainty

An unknown result after current commit-file creation must remain recovery required after process restart.

Introduce one narrowly scoped store-owned non-proof residual state for commit durability uncertainty, or reuse an existing residual mechanism only if it can express this invariant unambiguously.

The residual state must:

- be created and durably synced before current commit-file mutation can begin
- bind the run, publication input, candidate, and commit record identities
- never count as proof truth
- remain present for write, file-sync, read-back, close, parent-sync, or final-inspection uncertainty
- be inspected under the same anchored and bounded lifecycle observation
- prevent startup from projecting a readable current publication as valid
- be removed only after every commit durability step and final exact inspection succeed
- require parent-directory durability confirmation after removal
- remain recovery required if removal or removal durability is uncertain

Recovery may remove this state only after:

- session ownership is confirmed
- child absence is confirmed
- canonical inputs are recaptured
- the expected candidate is independently reconstructed
- all bound identities and artifact hashes match
- committed artifacts and directories are resynced
- the current commit record is resynced and read back exactly
- the run root is synced
- final lifecycle inspection succeeds

A new process must never lose knowledge of an earlier durability-unknown result merely because current commit bytes are readable.

The current commit record remains the sole proof commit point. The uncertainty state is only a fail-closed recovery residual.

## Publication Directory Shape

Lifecycle inspection must distinguish true absence from a partially created publication tree.

Rules:

- no publication root and no current commit record may be clean
- if the publication root exists, it must be an ordinary contained directory
- an existing publication root must contain exactly pending and committed
- missing pending is unresolved
- missing committed is unresolved
- an empty publication root is unresolved
- a pending-only root is unresolved
- a committed-only root is unresolved
- unexpected root entries are unresolved
- unreadable, changing, symbolic, unbounded, or malformed roots are unresolved
- every expected root must be independently confirmed as an ordinary directory
- current authority and all residual state must be observed before classification
- final caller-visible run-root identity must be checked after all reads

Do not let a failed root-creation sequence become clean absence.

Keep startup, post-attempt projection, and recovery based on this same store-owned lifecycle inspector.

## Final Authorization

Final authorization is mandatory for every production result that would return published, including exact current reuse.

The controlled application operation must reconstruct the expected audited publication identities from canonical captured inputs before invoking the store.

The authorization closure must compare the identities supplied by the store with the expected:

- publication input identity
- publication candidate identity

A mismatch must return stale and must not return published.

The authorization closure must also confirm:

- current session ownership
- direct-child absence
- unchanged canonical input fingerprint

Do not ignore the identities supplied to the authorization callback.

The store must invoke authorization before:

- creating a new current commit record
- returning a reused current publication as published
- returning a retained exact publication as published

Authorization failure must not alter existing proof authority or delete retained state.

## Recovery Final Confirmation

Durability recovery must not project valid immediately after filesystem confirmation.

After the store reports confirmed:

- reconfirm session ownership
- reconfirm direct-child absence
- recapture canonical proof inputs again
- confirm the canonical fingerprint still matches the reconstructed expectation
- confirm the returned current publication still matches the expected input, candidate, commit record, and artifact identities
- perform the final authority projection only after these checks

Any change or uncertainty remains recovery required and exposes no proof identities or verdict.

Do not rewrite the current commit record during durability confirmation.

## Publication Operations Cleanup

Review the publication filesystem operation interface and retain only operations used by the production store or required test seams.

Remove unused competing mutation operations, including any unused check-then-move or separate acquisition primitive.

Keep one clear no-replace path for:

- pending candidate creation
- mutation ownership
- committed materialization
- exclusive artifact placement
- commit-file creation

Do not leave an alternative production-capable mutation path that can later bypass the chosen semantics.

## Real Attached-Session Tests

Use startInternalAttach and the existing canonical test builders or fixtures.

Do not simulate completion by combining independent helper calls, raw store publication, separate Supervisor instances, or missing-ownership test bypasses.

Add a real same-session publication test:

- create a valid manifest and canonical durable run state
- start internal attach with a real live child and real session lease
- submit the exact publish command through the attached handle
- prove the child is settled before proof evaluation and store mutation
- prove publication-owned child close does not resolve the attached session
- prove the same input interface remains open
- submit the exact status command through the same handle
- verify terminal proof-published projection
- verify ordinary input and mutation commands are blocked
- submit the exact exit command through the same handle
- wait for the attached session
- verify ownership cleanup reports released or missing
- verify the session lease file is absent
- call dispose repeatedly and prove bounded idempotence

Add real startup recovery tests:

- prepare an exact recoverable retained candidate using narrow store fault injection before startup
- start internal attach and verify no child is spawned
- verify the real lease is session-owned without a child binding
- submit the exact recovery command through the attached handle
- verify canonical recapture, reconstruction, ownership, child absence, and exact recovery
- verify status through the same handle
- exit and verify lease removal

Add a durability-uncertain restart test:

- inject failure after current commit-file creation at each uncertainty boundary
- verify the first session remains recovery required
- terminate the session without clearing the uncertainty
- start a fresh internal attach
- verify startup remains recovery required despite readable valid current bytes
- recover through the real command
- verify only complete confirmation removes the residual and grants proof authority

Add a mismatch recovery test proving reconstructed canonical state cannot confirm retained content from another candidate.

## Focused Regression Tests

Add tests for:

- control-only session ownership success without child identity
- child-bound ownership rejection without a bound child
- live child operations still requiring child-bound ownership
- suppress-child startup not setting child-possible lease state
- settlement preserving session ownership
- uncertain settlement retaining ownership
- root-only publication tree returning unresolved
- pending-only tree returning unresolved
- committed-only tree returning unresolved
- failure between each publication-root creation step returning unresolved
- valid current plus durability uncertainty residual returning recovery required
- restart preserving commit durability uncertainty
- reused current invoking final authorization
- retained exact publication invoking final authorization
- authorization identity mismatch rejecting publication
- ownership change during durability confirmation failing closed
- canonical state change after durability confirmation failing closed
- unused publication mutation operations absent from the production interface

Prefer observable runtime tests over source-string assertions except for strict import and writer boundaries.

## Documentation

Update active documentation to state accurately:

- control-only recovery uses session ownership rather than live-child ownership
- child-bound ownership remains required for live-child operations
- intentionally childless startup has an unambiguous lease state
- durability uncertainty survives restart as non-proof residual state
- partial publication roots are unresolved
- every published or reused result requires identity-bound final authorization
- recovery performs final ownership and canonical freshness confirmation
- same-session internal publication and lease release are tested
- current-proof-publication.json remains the sole proof commit point
- enforcement and the stable external entry remain unimplemented

Remove any claim that publication recovery or ownership release is complete unless the real internal attach tests prove it.

## Validation

Run focused tests while developing.

Before completion run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- all ownership and lease tests
- all internal attach tests
- all Supervisor publication and shutdown tests
- all publication authority tests
- all publication recovery tests
- all lifecycle inspection tests
- all store durability tests
- all no-replace mutation tests
- all startup restoration tests
- all structure, dependency, and writer guards
- all active documentation tests
- git diff --check
- forbidden-content scans
- internal writer import scans
- unused production operation scans
- retry, polling, timer, and process-execution scans
- generated residue scans

Fix every failure and rerun the complete validation set.

Review the final diff and confirm:

- control-only recovery works through a real lease
- live-child ownership remains strict
- unknown commit durability cannot disappear after restart
- partial publication roots cannot become clean
- every published result receives exact identity-bound authorization
- recovery rechecks ownership and canonical state after durability work
- one real attached session publishes, reports status, exits, and releases ownership
- one real control-only session recovers, exits, and releases ownership
- no alternative publication mutation mechanism remains
- no ambiguous state is deleted
- no unrelated architecture or generated residue was added

GOAL.md may be committed with the implementation.
