# Supervisor Proof Publication and Recovery

## Objective

Close the remaining proof publication authority and durability gaps, then connect the proof-owned publication capability to the internal Supervisor with bounded restoration and recovery.

The completed capability must establish this authority chain:

canonical current Supervisor state
→ confirmed direct-child settlement
→ proof-owned final input
→ primary integrated proof evaluation
→ independent integrated proof evaluation
→ audited immutable publication candidate
→ final freshness and ownership confirmation
→ exact durable publication
→ authoritative current publication inspection
→ terminal Supervisor proof state

This task completes the internal final-proof publication lifecycle.

Do not add enforcement, the stable external entry, packaging, database work, remote storage, attestation, signing, retries, polling, timers, or background activity.

## Existing Capabilities to Reuse

Reuse the existing:

- canonical durable Supervisor projection
- active run binding
- current admission replay validation and selection
- final observation, checkpoint, Gate, completion claim, and completion candidate binding
- immutable integrated RunInputs
- contained admitted-evidence reader
- shared Proof Kernel
- shared ledger builder and ledger artifact validator
- proof publication candidate construction and independent semantic audit
- proof publication commit record
- exact artifact inspection and restoration
- current publication commit point
- direct-child ownership, termination, and settlement controls
- serialized Supervisor control execution
- run-mutation failure and quarantine behavior
- physical path containment
- durable snapshot and freshness confirmation
- existing atomic and exclusive filesystem helpers
- existing structured mutation outcome patterns

Do not create another:

- Proof Kernel
- verdict derivation
- ledger builder
- ledger validator
- evidence admission system
- RunInputs model
- canonical task model
- workspace snapshot system
- child process controller
- ownership or lease system
- command parser framework
- generic transaction framework
- retry or polling framework

Prefer narrow extraction or extension of existing primitives over parallel implementations.

## Proof Authority Sealing

The production publication entry must own all proof authority.

Production callers must not provide or replace:

- the Proof Kernel evaluator
- the ledger builder
- the evidence reader implementation
- artifact validators
- canonical serialization
- publication candidate values
- audit status
- filesystem mutation operations
- commit record bytes

The production entry must select the existing shared implementations internally.

Test injection seams may exist only in narrowly scoped internal modules that are not exported from the production facade and cannot be reached by Supervisor callers.

Do not export raw exact-byte writers, directory mutation operations, or an unaudited store entry from the public runtime index.

The externally usable production capability must accept canonical Supervisor-owned inputs rather than arbitrary evaluator functions or caller-built candidates.

Use an internal opaque authority value or equivalent module-private boundary so only the proof-owned audited construction flow can invoke durable publication.

A structurally matching object must not be sufficient to obtain publication authority.

Add dependency and source-boundary guards proving that:

- production Supervisor code cannot inject a Proof Kernel
- production Supervisor code cannot inject a ledger builder
- production Supervisor code cannot inject raw filesystem operations
- no public facade accepts a caller-supplied publication candidate
- no module outside the proof publication implementation can create the current commit point

## Candidate and Freshness Boundary

Continue to perform:

- one primary integrated evaluation
- one independent integrated evaluation
- one independently rebuilt ledger
- exact semantic comparison
- ledger artifact validation
- exact candidate validation

Both evaluations must use the same canonical:

- task
- manifest binding
- frozen norm context
- compiled obligations
- immutable integrated RunInputs
- contained evidence reader
- final checkpoint creation time

The candidate must remain independent of preview output and must not include baseline or delta fields.

After candidate construction and semantic audit, confirm again:

- session ownership
- direct-child settlement
- task and manifest
- workspace revision
- active run binding
- norm context
- compiled obligations
- profile source
- completion claim and completion candidate
- final observation
- final checkpoint
- final Gate and decision
- current admission source, result, and audit
- evidence target plan
- admitted evidence source identity

The proof-owned application flow must also perform one final confirmation immediately before creating the current publication commit point.

A relevant change after candidate construction must discard the candidate and prevent commit-point creation.

The final confirmation must be inseparably bound to the exact publication input identity and candidate identity. Do not expose it as a caller-provided boolean or ordinary audit flag.

## Direct-Child Settlement

Final proof must not be published while the owned direct child can still mutate the workspace.

The internal publication control must reuse the existing child lifecycle and settlement mechanisms to ensure:

- no child input write is in progress
- no controlled action is in progress
- direct-child termination has been requested through the existing lifecycle when needed
- direct-child exit and stream settlement are confirmed
- ownership remains retained until settlement is confirmed
- final canonical state is captured only after confirmed settlement

Do not create a second process termination implementation.

If child settlement cannot be confirmed:

- do not evaluate final proof
- do not create proof artifacts
- retain ownership as required by the existing lifecycle
- return a bounded failure
- enter the existing fail-closed restricted state when settlement is ambiguous

Detached workspace-mutating descendants remain unsupported and must continue to be documented as an explicit limitation.

## Store Authority Hardening

### Non-Replacing Committed Materialization

The committed publication directory must never be replaced.

Remove reliance on an ordinary directory rename that can replace an existing empty destination.

Use one contained no-replace promotion capability or an equivalent exclusive materialization protocol that guarantees:

- destination creation fails if any destination entry already exists
- existing committed directories are never replaced
- existing committed artifacts are never overwritten
- same candidate identity with different content is a conflict
- incomplete committed content is never patched
- concurrent destination creation cannot be mistaken for successful publication

Reuse existing exclusive creation primitives where possible.

Do not add a general transaction system.

If the runtime platform cannot provide the required no-replace and containment guarantees, return a specific fail-closed platform capability result before mutation.

### Mutation Serialization

Retain one bounded proof-publication mutation serialization boundary.

It must:

- be acquired exclusively
- have no proof authority
- serialize competing publication mutations
- be inspected before use
- never be treated as a current publication
- remain retained when its durable outcome is ambiguous
- not be silently removed on unknown outcomes

After acquisition, recheck:

- current commit point
- requested committed destination
- publication input conflicts
- path containment
- storage capacity
- final freshness authorization

Do not rely on a pre-acquisition observation after acquisition succeeds.

### Exact Durability Stages

Separate durable operations sufficiently to distinguish:

- path not created
- file created but sync unconfirmed
- file fully synced
- directory entry created but parent sync unconfirmed
- directory fully synced
- commit point created but file sync unconfirmed
- commit point file synced but parent sync unconfirmed
- publication fully confirmed

Do not collapse file creation, byte writing, file sync, and post-sync classification into one indistinguishable failure.

A failed or unconfirmed file sync must not become published merely because bytes are readable.

A failed or unconfirmed parent-directory sync must return unknown when publication durability may be incomplete.

### Directory Hierarchy Durability

On first publication, durably confirm creation of:

- proof-publications
- proof-publications/pending
- proof-publications/committed

After each directory entry creation, sync the containing parent directory before depending on that entry.

The success path must establish a documented and tested sync order covering:

- artifact file sync
- candidate directory sync
- pending parent sync
- committed publication materialization
- committed directory sync
- committed parent sync
- publication root sync where required
- current commit record file sync
- run-root parent entry sync

Do not claim published unless every required durability stage is confirmed.

### Reused Content Durability

A committed candidate that already exists without a current commit record may be reused only after the current invocation confirms:

- exact canonical bytes
- hashes and sizes
- artifact contracts
- directory identity and containment
- artifact file sync
- committed directory sync
- containing parent sync

Readability alone is not durability confirmation.

The same requirement applies to any exact retained pending or mutation content used during recovery.

### Anchored Inspection

The public current-publication inspector must anchor the run root with an opened directory handle before reading any publication state.

All inspection must occur through the anchored root.

Before returning, confirm that the caller-visible run root still resolves to the same device and inode.

The unanchored helper may remain internal only when its caller already owns the verified anchor.

Reject root replacement, ancestor replacement, symlink substitution, and descriptor-path escape.

Use the same anchored inspector for:

- ordinary publication preflight
- post-write confirmation
- startup restoration
- status refresh
- post-failure classification
- explicit recovery

### Platform Capability

Move descriptor-relative filesystem behavior behind one narrow proof-publication filesystem capability.

The capability must explicitly report whether the current platform can provide:

- anchored root access
- no-follow child access
- no-replace committed materialization
- file sync
- directory sync
- stable identity confirmation

Provide safe supported implementations where the repository can verify their behavior.

Unsupported or unverified platforms must fail closed with a distinct bounded reason before publication mutation.

Do not hide platform inability behind a generic preflight failure.

### Orphan and Conflict Inspection

Replace boolean orphan conflict inspection with a discriminated result:

- no conflict
- conflict
- unresolved

A malformed, unreadable, uncontained, changing, or oversized orphan directory must be unresolved rather than ignored.

Unresolved orphan state must prevent new publication and must not be deleted.

Bound all directory scans and artifact reads.

## Internal Supervisor Commands

Add exactly these internal commands:

- /np publish
- /np recover publication

Do not add aliases.

Do not expose these commands through the future stable external entry in this task.

### Publication Command

The exact /np publish command must:

- use the existing typed command model
- execute through serialized Supervisor control
- require configured current ownership
- require valid non-quarantined durable state
- reject an existing unrelated current publication
- settle the owned direct child before final proof work
- rebuild canonical current state after settlement
- construct the candidate through the proof-owned production entry
- independently audit the candidate
- perform final ownership and freshness confirmation
- invoke the sealed atomic publication capability
- inspect the current commit point after the store result
- update only in-memory Supervisor projection derived from proof truth
- return bounded safe output

The command must execute at most one publication attempt.

It must not retry, poll, loop, automatically repair, automatically approve, run enforcement, or continue child work.

### Recovery Command

The exact /np recover publication command must perform one bounded explicit recovery attempt.

Recovery must begin with anchored current-publication inspection.

It may complete publication only when all of the following are independently proven:

- no different valid current publication exists
- canonical current Supervisor input can be rebuilt
- direct child is confirmed settled
- current task, workspace, norm context, final records, and admission are still fresh
- the exact publication candidate is independently reconstructed and audited
- retained committed or mutation content exactly matches that candidate
- no publication input conflict exists
- every reused artifact and directory receives required sync confirmation
- final commit-point creation is exclusive
- post-commit inspection proves the exact current publication

Recovery must not:

- trust retained directory names
- trust a prior candidate identity without reconstruction
- repair incomplete artifact content
- overwrite a current record
- replace a committed directory
- delete ambiguous state
- blindly repeat the previous write sequence
- perform more than one bounded mutation attempt

Recovery outcomes must distinguish:

- publication recovered
- valid publication already current
- positively confirmed no current publication and no unresolved mutation
- recovery still required
- recovery blocked by stale canonical state
- recovery blocked by conflict
- recovery failed before mutation

If current publication is absent and all retained mutation state is positively proven non-authoritative, absent, and non-ambiguous, the Supervisor may clear the publication recovery restriction without deleting unrelated history.

## Supervisor Publication State

Add one narrow in-memory Supervisor publication projection derived from the proof store.

It must distinguish at least:

- no current publication
- current publication valid
- publication recovery required
- current publication invalid

A valid current publication projection may expose only bounded proof-owned fields such as:

- publication candidate identity
- publication input identity
- final checkpoint identity
- verdict status
- commit record identity

Do not expose raw verdict, ledger, evidence, task text, command output, absolute paths, or artifact bytes in ordinary command output.

The current commit record and inspected artifacts remain proof truth.

The session projection is not an additional proof record and must never override store inspection.

## Terminal Behavior

Once a valid current publication exists:

- the run is proof-published
- no further workspace-mutating Supervisor control is allowed
- no new task, repair, verification, Gate, checkpoint, admission, preview, execution, advancement, or publication attempt may mutate the run
- status and exit remain available
- recovery may only confirm the already valid publication without mutation

When publication returns unknown or restoration finds ambiguous publication state:

- block ordinary run mutation
- restrict commands to status, /np recover publication, and exit
- retain relevant ownership and durable state
- do not spawn or resume a child
- do not expose candidate or artifact content
- do not automatically retry

When publication is positively not published before commit-point creation:

- grant no proof authority
- retain the bounded reason
- preserve all non-destructive state
- do not report final proof completion

## Startup and Restoration

Before spawning a child for an existing run, inspect proof publication state through the anchored inspector.

If one valid current publication exists:

- restore it as the terminal proof-published state
- do not spawn a child
- do not run proof evaluation again
- expose only status and exit behavior

If current publication is invalid, ambiguous, or a retained mutation boundary exists:

- enter publication recovery-required state
- do not spawn a child
- allow only status, /np recover publication, and exit

If no current publication and no unresolved publication state exists:

- preserve the existing Supervisor startup behavior

Restoration must not treat:

- pending content
- mutation content
- orphan committed content
- FinalProofSummary alone
- verdict.json alone
- ledger.json alone

as proof truth.

## Status and Output

Extend /np status with one compact publication section.

It must report:

- publication state
- verdict status only when restored from valid proof truth
- compact publication identities only when valid
- recovery requirement
- bounded failure reason when invalid or unresolved

Output must remain deterministic and free of raw internal errors.

The /np publish and /np recover publication outputs must separately report:

- operation outcome
- durable publication outcome
- current inspection outcome
- mutation restriction
- recovery requirement

Do not merge process success with proof publication success.

## Mutation Classification

Preserve the store result model:

- published
- not_published
- unknown

Supervisor integration must not reinterpret:

- unknown as failure with confirmed absence
- not_published as proof success
- a readable commit record as valid without full artifact inspection
- a committed directory as proof truth

Published is accepted only when anchored inspection confirms the exact requested current publication after all required sync stages.

Unknown always requires restricted recovery state.

## Tests

Add focused authority tests proving:

- the production publication entry fixes the shared Proof Kernel
- the production publication entry fixes the shared ledger builder
- the production publication entry fixes the contained evidence reader
- arbitrary evaluator injection cannot reach publication
- arbitrary filesystem operation injection cannot reach publication
- caller-built candidates cannot reach publication
- raw current-record writers are not exported
- only the sealed store can create the commit point

Add store hardening tests covering:

- committed destination appearing after preflight is never replaced
- an empty competing destination is never replaced
- a non-empty competing destination is never replaced
- same identity with different bytes remains unchanged
- each exact file-sync failure returns unknown when durability is ambiguous
- each required directory-sync failure is classified correctly
- root directory creation and parent sync order is enforced
- pending and committed parent creation sync order is enforced
- reused committed artifacts are resynced before commit creation
- readable but unsynced retained content cannot produce published
- commit file sync failure cannot produce published
- commit parent sync failure returns unknown
- anchored inspection rejects complete run-root replacement
- anchored inspection rejects ancestor replacement
- unsupported platform capability fails before mutation
- malformed orphan content returns unresolved
- unreadable orphan content returns unresolved
- changing orphan content returns unresolved
- no unresolved state is deleted
- all directory scans remain bounded

Add Supervisor publication tests covering:

- exact command recognition
- publication requires current ownership
- direct child is settled before canonical final capture
- unconfirmed child settlement prevents proof evaluation
- canonical state is rebuilt after child settlement
- final freshness is confirmed immediately before commit-point creation
- workspace change after candidate audit prevents publication
- admission change after candidate audit prevents publication
- ownership change after candidate audit prevents publication
- one successful publication restores valid current proof
- published state blocks every ordinary mutating command
- published state does not spawn or resume a child
- not_published grants no proof authority
- unknown enters restricted recovery state
- unknown exposes no artifact content
- startup restores a valid current publication without child spawn
- startup with invalid current publication enters recovery-required state
- startup with retained mutation state enters recovery-required state
- startup with no publication preserves existing behavior
- status derives publication fields from inspected proof truth
- command output remains bounded and deterministic

Add recovery tests covering:

- valid current publication is confirmed without mutation
- exact orphan committed content can be durably resynced and committed
- exact retained mutation content can be completed only after candidate reconstruction
- stale canonical state blocks recovery
- different publication input blocks recovery
- malformed retained state remains untouched
- incomplete committed content is never repaired
- current commit record is never replaced
- recovery performs at most one bounded attempt
- repeated recovery is idempotent
- resolved absence can clear recovery restriction without deleting history
- ambiguous recovery remains restricted
- no retry, polling, timer, or background activity is introduced

Use real temporary filesystem tests for observable durability and concurrency behavior.

Use narrow internal fault injection for each durability stage.

Do not weaken existing candidate, preview, store, Supervisor, benchmark, or proof-boundary tests.

## Structure

Keep responsibilities in the existing dependency direction:

- contracts own strict DTOs and validation
- core owns proof identities and immutable proof values
- runtime owns proof evaluation, sealed publication, storage, inspection, and recovery semantics
- adapters own current Supervisor state, commands, process settlement, and safe output

Do not add a new top-level source layer.

Keep production and test-only injection boundaries separate.

Keep files focused, lowercase, and kebab-case.

Do not move unrelated code.

Update STRUCTURE.md only for real ownership changes.

## Documentation

Update only active documentation affected by this implementation.

Document accurately that:

- proof publication production authority is sealed
- committed materialization cannot replace existing content
- file and directory durability stages are explicit
- current publication inspection is anchored
- platform capability failures are explicit
- /np publish is the internal final publication command
- /np recover publication is the bounded explicit recovery command
- valid current proof produces a terminal Supervisor state
- ambiguous publication prevents child spawn and ordinary mutation
- current-proof-publication.json remains the single commit point
- pending, mutation, and orphan committed content are not proof truth
- enforcement and the stable external entry remain unimplemented
- detached workspace-mutating descendants remain unsupported

Do not describe enforcement, stable packaging, remote publication, attestation, or signing as implemented.

## Out of Scope

Do not add:

- enforcement
- stable external CLI
- package publishing
- database domain work
- remote artifact storage
- multi-command aggregate evidence
- attestation
- signing
- automatic publication
- automatic recovery
- destructive orphan cleanup
- arbitrary proof replacement
- retries
- polling
- timers
- background tasks
- a new process controller
- a new ownership system
- a generic transaction framework
- another proof architecture

## Completion Gate

Run focused tests during development.

Before completion, run on the final working tree:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- all candidate semantic audit tests
- all proof publication store tests
- all publication durability and fault tests
- all Supervisor command and lifecycle tests
- all restoration and recovery tests
- all contract tests
- all structure tests
- all documentation tests
- all dependency and proof-boundary guards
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

Fix the actual cause, rerun the failed check, and then rerun the complete validation set.

Do not weaken assertions, reduce validation scope, skip sync checks, bypass anchored inspection, reinterpret unknown as success, or alter benchmark expectations to obtain a passing result.

Review the complete diff after validation.

Confirm that:

- production callers cannot inject proof authority
- no existing committed directory can be replaced
- every published result has complete durability confirmation
- only the current commit record grants proof authority
- valid publication prevents further run mutation
- unknown publication enters restricted recovery state
- recovery never deletes ambiguous state
- no child is spawned for a published or unresolved run
- no unrelated files changed
- no generated residue remains

GOAL.md is part of this task and may be committed with the implementation.
