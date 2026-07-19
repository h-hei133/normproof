# Proof Publication Lifecycle Closeout

## Objective

Close the remaining proof publication authority, child lifecycle, recovery, and durability gaps without adding new product capability.

The completed lifecycle must be:

canonical Supervisor state
→ confirmed direct-child settlement
→ proof-owned final evaluation
→ independently audited candidate
→ mandatory final authorization
→ exact durable publication
→ anchored current-publication inspection
→ terminal control-only Supervisor state
→ clean exit and ownership release

Keep current artifact identities, commit record, directory layout, Proof Kernel semantics, and single commit point unless a narrowly required correction is identified.

## Scope

Complete only:

- production publication authority sealing
- live-child transition into control-only publication state
- clean control-only shutdown
- anchored bounded residual inspection
- retained mutation recovery
- exact commit-point durability classification
- exclusive publication mutation acquisition
- immediate Supervisor restriction after unresolved publication mutation
- focused documentation and tests

Do not add:

- enforcement
- the stable external command
- packaging or distribution
- remote storage
- database work
- signing or attestation
- automatic publication
- automatic recovery
- destructive cleanup
- retries, polling, timers, or background workers
- a new process controller
- a new ownership system
- a generic transaction framework
- another proof evaluator, ledger builder, admission system, or snapshot system

## Existing Capabilities to Reuse

Reuse the existing:

- canonical Supervisor durable projection
- active run binding and ownership confirmation
- child shutdown and settlement controller
- serialized control execution
- canonical task and final-state capture
- admitted evidence projection and restricted evidence reader
- shared Proof Kernel and ledger builder
- independent publication candidate audit
- exact publication artifacts and commit record
- anchored publication inspector
- filesystem containment and identity checks
- publication result classification
- startup restoration and mutation restriction
- run-mutation finalization and safe output

Extend these narrowly instead of creating parallel implementations.

## Production Publication Authority

The production publication capability must not be callable with a structurally constructed proof input.

Production callers must not provide or replace:

- RunInputs
- compiled obligations
- evidence readers
- task values
- publication identity fields
- proof evaluators
- ledger builders
- evaluation options
- candidate objects
- filesystem operations
- audit flags
- optional final authorization callbacks

Create one application-level publication operation that receives Supervisor-owned context and internally performs:

- canonical current-state capture
- restricted evidence reader creation
- primary proof evaluation
- independent proof evaluation
- ledger construction and validation
- publication candidate construction
- final ownership and freshness authorization
- store mutation

Use a module-private capability, closure, nominal runtime seal, or equivalent boundary that cannot be recreated from a matching object.

The final authorization must be mandatory in the production flow and bound to the exact publication input and candidate identities.

Keep test injection available only through an internal test surface that is not imported by production Supervisor code.

The production facade must not expose:

- raw publication operations
- the injectable store entry
- an already-anchored inspection option
- a caller-built sealed input type
- any function capable of creating the current commit point outside the controlled application operation

## Child Settlement and Terminal Transition

Publishing with a live direct child must reuse the existing child lifecycle.

The sequence must be:

- stop child input
- request termination through the existing controller
- observe and confirm direct-child settlement
- retain ownership
- rebuild canonical final state after settlement
- perform proof work
- enter control-only state

A child exit requested for publication must not trigger ordinary Supervisor shutdown.

Introduce one explicit lifecycle distinction between:

- ordinary child exit that ends the attached session
- child settlement expected for publication

When publication settlement is expected:

- the global child observer must not settle the whole Supervisor
- the publication operation must receive the confirmed exit
- the input interface must remain available
- successful publication must leave status and exit available
- unknown publication must leave status, recovery, and exit available
- no child may be restarted or resumed

Do not create a second shutdown controller.

The publication path must not wait on its own active control operation.

Serialization of user input must remain the guarantee that no earlier control operation is concurrently executing.

## Control-Only Shutdown

A Supervisor started without a child because publication is valid or recovery is required must exit cleanly.

When no child exists:

- shutdown must immediately recognize confirmed absence
- no grace, termination, or force timeout may run
- no signal may be attempted
- the session must settle normally
- ownership must be released through the existing cleanup path
- dispose must have the same bounded behavior

The same behavior must apply after a live child has been settled for publication.

## Publication State Inspection

Move current authority and residual inspection behind one proof-store-owned anchored operation.

It must return one bounded state:

- clean absence
- valid current publication
- recoverable exact retained publication
- unresolved publication state
- invalid current publication

The inspection must:

- open and anchor the run root
- use no-follow contained access
- bound every directory listing and file read
- confirm file and directory identities
- reject root or ancestor replacement
- distinguish missing paths from unreadable or changing paths
- inspect current, pending, mutation, and committed state in one coherent observation
- perform no mutation

Remove ordinary filesystem directory reads from Supervisor publication projection and recovery logic.

Any unreadable, malformed, changing, uncontained, oversized, or unexpectedly shaped residual must be unresolved.

Only clean absence may permit ordinary child startup or clear a recovery restriction.

The option that bypasses root anchoring must remain private to callers that already own the verified anchor.

## Exclusive Mutation Acquisition

The publication mutation boundary must be acquired through a true exclusive operation.

Do not use:

- check-then-rename
- ordinary rename that can replace an empty destination
- a caller-visible lock writer
- time-based ownership
- retry loops

Acquisition must fail if the mutation destination already exists.

After acquisition, recheck:

- current publication
- retained committed content
- input conflicts
- storage limits
- final authorization

An existing mutation boundary is non-authoritative and must be classified by anchored inspection.

Ambiguous acquisition must retain state and require recovery.

## Committed Materialization

Committed content must never be replaced or patched.

Promotion must guarantee:

- exclusive committed destination creation
- exclusive artifact placement
- no overwrite of empty or non-empty destinations
- exact-byte equality
- artifact contract validation
- complete directory inspection before commit-point creation

If promotion creates a destination and later becomes uncertain, retain it as non-authoritative state.

Do not delete or repair incomplete committed content.

## Commit-Point Durability

Separate commit-point mutation into observable stages:

- exclusive file creation
- exact-byte write
- file sync
- exact read-back
- parent directory sync
- final anchored inspection

A readable commit record does not prove that file sync succeeded.

Classification rules:

- failure before creation with confirmed absence is not published
- creation or write with uncertain result is unknown
- file sync failure or uncertainty is unknown
- parent sync failure or uncertainty is unknown
- published requires every durability stage plus valid anchored inspection

Do not use one combined write-and-sync operation where its failure stage cannot be determined.

Artifact and directory durability must remain explicit:

- artifact file sync
- candidate directory sync
- pending parent sync
- committed directory sync
- committed parent sync
- publication root sync where required
- commit record file sync
- run-root sync

Exact reused committed content must be resynced during the current invocation before commit-point creation.

## Recovery

The recovery command must perform one bounded attempt based on store-owned publication-state inspection.

For a valid current publication:

- confirm it without mutation
- restore terminal publication state

For clean absence:

- clear recovery restriction only when no residual state exists

For an exact recoverable retained candidate:

- rebuild the canonical candidate from current Supervisor state
- independently evaluate and audit it
- compare exact identities, artifact paths, bytes, hashes, and sizes
- confirm ownership and child absence
- resync retained artifacts and directories
- continue the remaining publication steps exclusively
- inspect the resulting current publication

Recovery must support exact retained content in:

- the publication mutation directory
- a complete candidate pending directory
- a complete committed directory without a current record

Recovery must not:

- trust a directory name by itself
- trust previous process memory
- patch content
- replace content
- delete ambiguous state
- clear restriction after inspection failure
- perform more than one mutation attempt
- automatically repeat after unknown

Stale canonical state, different candidate content, conflicting input identity, or incomplete retained content must remain restricted.

## Supervisor State

After every publication or recovery attempt, derive the in-memory publication projection from the store-owned anchored state inspection.

Do not derive it only from the immediate store result.

If any retained state is recoverable, unresolved, or invalid:

- set publication recovery required
- block ordinary run mutation immediately
- keep status, recovery, and exit available
- do not spawn or resume a child

If a valid current publication exists:

- set terminal proof-published state
- block all ordinary mutating commands
- keep status, publication confirmation through recovery, and exit available
- expose only bounded proof identities and verdict status

If clean absence is confirmed:

- grant no proof authority
- allow ordinary mutation only when no other session restriction exists

The current commit record and inspected artifacts remain the only proof truth.

## Tests

Add end-to-end Supervisor tests for:

- live child followed by publication settlement
- proof evaluation occurring only after child settlement
- child close during publication not settling the whole Supervisor
- successful publication leaving a control-only session
- status working after live-child publication
- exit after live-child publication completing without timeout
- ownership release after control-only exit
- startup with valid publication spawning no child
- startup recovery state spawning no child
- exit and dispose with no child completing immediately
- no publication self-wait under the active control gate

Add authority tests proving:

- production callers cannot construct publication inputs
- production callers cannot provide a reader
- production callers cannot provide RunInputs or compiled obligations
- final authorization cannot be omitted
- production Supervisor imports no internal writer or injectable store
- the public inspector cannot bypass anchoring
- only the controlled publication operation reaches commit-point creation

Add store tests for:

- exclusive mutation acquisition against an empty competing destination
- exclusive mutation acquisition against a non-empty competing destination
- no destination replacement under a race
- commit create failure before mutation
- commit write uncertainty
- commit file sync failure
- commit file sync uncertainty with readable bytes
- commit parent sync failure
- exact published classification only after all stages
- retained committed content resync
- retained mutation recovery
- retained pending recovery
- stale retained content remaining untouched
- malformed residual returning unresolved
- unreadable residual returning unresolved
- changing residual returning unresolved
- bounded residual listing
- root and ancestor replacement during residual inspection
- no automatic deletion or retry

Add regression tests proving that a store attempt leaving any residual state immediately restricts the current Supervisor session.

Use real temporary filesystem tests for observable behavior and narrow internal fault injection for individual durability stages.

## Documentation

Update active documentation to state accurately:

- production publication authority is application-sealed
- live-child publication transitions to control-only mode
- control-only sessions exit and release ownership cleanly
- publication state inspection includes bounded residual state
- exact retained mutation can be recovered explicitly
- commit file sync uncertainty is unknown
- current-proof-publication.json remains the only proof commit point
- pending, mutation, and orphan committed content are not proof truth
- unsupported detached workspace-mutating descendants remain outside the model
- enforcement and the stable external command remain unimplemented

Do not claim broader platform or product support than the code proves.

## Validation

Run focused tests while developing.

Before completion run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- all publication authority tests
- all publication store tests
- all durability fault tests
- all Supervisor publication lifecycle tests
- all startup and ownership tests
- all recovery tests
- all structure and dependency guards
- all active documentation tests
- git diff --check
- forbidden-content scans
- proof writer scans
- internal import boundary scans
- retry, polling, and timer scans
- generated residue scans

Any failure means the task is incomplete.

Fix the underlying cause and rerun the complete validation set.

Review the final diff and confirm:

- no production caller can manufacture publication authority
- live-child publication remains control-only after settlement
- no-child exit is immediate and releases ownership
- residual state cannot be mistaken for clean absence
- exact mutation content can be recovered
- commit sync uncertainty never becomes published
- mutation and committed destinations are never replaced
- no ambiguous state is deleted
- no unrelated code or generated residue remains

GOAL.md may be committed with the implementation.
