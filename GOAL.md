# Proof Publication Invariant Closeout

## Objective

Close the remaining proof publication authority and durability invariants without adding product capability.

The completed boundary must guarantee:

- only a fully durable publication is projected as proof authority
- unknown publication outcomes never expose verdict or publication identities as valid
- canonical proof inputs are derived inside the controlled application operation
- every residual state is observed through one anchored and bounded inspection
- commit creation, writing, syncing, read-back, and parent syncing have distinct outcomes
- committed artifact placement never overwrites a competing leaf
- live-child publication transitions into a usable control-only Supervisor
- control-only exit releases ownership cleanly

Preserve the current Proof Kernel, candidate construction, commit record, artifact contracts, directory layout, ownership model, child controller, and single commit point.

## Scope

Complete only:

- publication outcome and lifecycle-state authority resolution
- explicit recovery of durability-uncertain current publications
- application-owned canonical input capture
- publication import and writer boundaries
- coherent residual-tree inspection
- staged commit-point durability
- no-replace artifact materialization
- publication control-only lifecycle tests
- focused documentation and structural guards

Do not add:

- the stable external command
- enforcement
- automatic publication or recovery
- remote storage
- signing or attestation
- database work
- retries, polling, timers, or background work
- destructive cleanup of ambiguous state
- another Proof Kernel, ledger builder, evidence system, ownership system, child controller, snapshot system, or generic transaction framework

## Existing Capabilities to Reuse

Reuse and extend the existing:

- serialized Supervisor control execution
- active run binding and ownership confirmation
- canonical task and proof-state capture
- restricted admitted-evidence reader
- primary and independent proof evaluation
- ledger construction and artifact validation
- publication candidate and commit-record identities
- anchored root access and physical containment
- exact publication store result model
- child settlement controller
- startup restoration and session projection
- mutation restriction and ownership cleanup

Do not create parallel capture, evaluation, recovery, or process-control paths.

## Authority Resolution

Introduce one explicit authority resolver for publication attempts.

It must receive:

- the store outcome
- the requested publication input and candidate identities when available
- the post-attempt lifecycle observation
- whether the observation is startup restoration or follows the current mutation attempt

The resolver must implement these rules:

### Published outcome

A session may become proof-published only when:

- the store returned published
- lifecycle inspection returned valid
- the inspected current publication matches the requested run, input, candidate, commit record, and exact artifacts

Any mismatch becomes recovery required.

### Unknown outcome

For every unknown store result:

- publication state is recovery required
- mutation remains blocked
- candidate identity is not projected as authoritative
- publication input identity is cleared
- commit record identity is cleared
- verdict status is cleared
- the result reason remains visible as bounded diagnostic state
- readable current bytes do not change the result to valid

Unknown durability must never be represented as proof-published.

### Not-published outcome

A not-published result may return to ordinary absence only when lifecycle inspection proves a completely clean publication tree.

Any recoverable, unresolved, invalid, partial, conflicting, unreadable, changing, or unexpected retained state requires recovery.

### Startup restoration

A valid current publication discovered during a fresh startup may restore proof-published state after complete anchored validation.

This startup rule must not override an unknown outcome from the current process invocation.

Keep the resolver pure and exhaustively tested. Do not spread these combinations across ad hoc branches.

## Recovery of a Durability-Uncertain Current Publication

When the current session is recovery restricted and lifecycle inspection finds a structurally valid current publication, recovery must not immediately declare it current.

Perform one bounded durability confirmation:

- recapture the canonical current Supervisor state
- reconstruct and independently audit the expected candidate
- require exact identity and artifact equality with the inspected current publication
- confirm ownership
- confirm direct-child absence
- sync all committed artifact files
- sync the committed candidate directory
- sync the committed parent
- sync the publication root where required
- sync the current commit record file
- read back and validate the exact current commit record
- sync the run root
- perform a final anchored lifecycle inspection

Only after all stages succeed may recovery project valid proof authority.

Failure or uncertainty in any stage remains recovery required and preserves all retained content.

Do not rewrite or replace an existing current commit record during this confirmation.

A fresh startup that validates an already durable publication remains read-only and does not require an unnecessary recovery command.

## Controlled Application Authority

The exported application publication operation must accept only Supervisor-owned execution context, such as:

- Supervisor session
- confirmed ownership
- manifest location and canonical manifest binding
- norm context
- child-settlement result or confirmed absence

It must not accept:

- captured proof fields
- RunInputs
- compiled obligations
- task values
- evidence readers
- publication identity fields
- evaluators
- ledger builders
- candidate objects
- filesystem operations
- authorization callbacks

Inside the application operation:

- confirm ownership
- capture canonical proof inputs
- create the restricted evidence reader
- compute the initial freshness fingerprint
- run the fixed primary and independent evaluation path
- construct and validate the candidate
- recapture canonical state for final freshness
- bind final authorization to the exact input and candidate identities
- invoke the sole publication writer
- return the store outcome and requested identities needed by the authority resolver

Remove the production seal constructor as an application API.

Do not export caller-constructible captured publication authority.

The controlled application module may be the single production module allowed to import the internal publication writer. Supervisor, command execution, public runtime barrels, and unrelated production modules must not import it.

Test-only evaluator and filesystem injection must remain in an isolated internal test surface.

Add dependency and source guards that enforce the single production writer import.

## Lifecycle Inspection

Use one store-owned operation to inspect current authority and all retained publication state.

The complete observation must remain under one opened run-root anchor.

Validate the publication tree before classifying it:

- the publication root is absent or an ordinary contained directory
- only the expected pending and committed roots may exist
- expected roots are ordinary contained directories
- every listing is bounded
- every entry name is valid
- every candidate entry is an ordinary directory
- every artifact read is bounded, stable, contained, canonical, and contract-valid

Inspect all entries before returning a classification.

Do not return the first apparently complete candidate while another candidate or malformed entry remains unobserved.

Classification rules:

- no publication root and no current record is clean
- an empty candidate directory is incomplete and unresolved
- a partial candidate directory is unresolved
- multiple retained candidates are unresolved unless the existing conflict semantics prove a single unambiguous state
- a complete mutation, pending, or committed candidate may be recoverable only when no competing or malformed retained state exists
- unexpected publication-root entries are unresolved
- symbolic links are unresolved
- unreadable or changing entries are unresolved
- oversized listings or files are unresolved

Distinguish a missing leaf from a malformed ancestor.

Do not treat an ancestor-not-directory error as clean absence.

Confirm the caller-visible run-root device and inode again after the entire current and residual observation has completed.

Any root replacement during any part of inspection must return invalid or unresolved, never clean or valid.

The public inspector must always anchor the root. Any already-opened-root helper remains private to the store.

## Commit-Point Durability

Replace the combined commit create-and-write operation with an explicit commit-file lifecycle owned by the store.

Required stages:

1. exclusive creation
2. exact complete write
3. file sync
4. exact read-back from the created file
5. close confirmation
6. run-root directory sync
7. final anchored publication inspection

The implementation must know which stage failed.

Classification rules:

- exclusive creation failure with positively confirmed absence is not published
- an existing conflicting current record is not published
- uncertainty after successful creation is unknown
- partial or uncertain write is unknown
- failure after a complete write but before confirmed file sync is unknown
- file sync failure is unknown even when bytes are readable
- close uncertainty is unknown
- read-back failure or mismatch is unknown
- parent sync failure is unknown
- published requires every stage and final exact inspection

Do not use readability as proof that file or directory durability succeeded.

The internal filesystem seam should expose only the narrow handle or operations needed to test these stages. Do not introduce a generic file transaction abstraction.

## Retained Candidate Materialization

The mutation boundary and committed destination must remain exclusive.

Requirements:

- mutation acquisition fails if any destination entry already exists
- no check-then-rename acquisition
- committed destination creation is exclusive
- each committed artifact placement is no-replace
- no ordinary rename may overwrite a competing artifact leaf
- exact bytes and contracts are validated after materialization
- files and directories are synced before commit-point work
- an uncertain partial destination is retained and remains non-authoritative
- incomplete committed content is never patched during ordinary publication
- recovery may continue only from exact retained content matching the reconstructed candidate

Use a platform-proven no-replace primitive or a narrowly designed equivalent whose race behavior is covered by real filesystem tests.

Remove unused mutation primitives or make one clearly owned primitive the only acquisition path.

Do not leave two competing mutation-acquisition mechanisms.

## Supervisor Lifecycle

Keep the existing distinction between ordinary child exit and publication-owned child settlement.

Prove the complete behavior through the real attached Supervisor:

- a live child is settled before canonical proof capture
- publication-owned child close does not settle the Supervisor
- no proof evaluation begins while the child remains live
- successful publication leaves the input interface open
- the session becomes terminal control-only
- status remains available
- ordinary input and mutating commands remain blocked
- exit completes without child termination waits
- ownership is released
- repeated dispose remains bounded and idempotent

Also prove startup behavior:

- valid publication starts without a child
- recovery-required publication state starts without a child
- status is available in both states
- exit and dispose perform no signal attempt
- ownership is released through the existing cleanup path

Do not create a second Supervisor or shutdown implementation for these tests.

## Tests

Add focused tests for the authority resolver covering every store-outcome and lifecycle-state combination.

Add regressions proving:

- unknown plus readable valid current content remains recovery required
- unknown projection exposes no proof identities or verdict
- recovery of commit-file sync uncertainty performs explicit durability confirmation
- failed durability confirmation cannot become publication already current
- startup valid restoration remains supported
- not-published plus empty pending directory is recovery required
- malformed publication root cannot become clean
- an ancestor-not-directory error cannot become clean
- multiple retained candidates are not reduced to the first candidate
- a malformed sibling prevents recoverable classification
- run-root replacement during the final residual scan fails closed
- final root identity is checked after all reads

Add staged commit tests for failure:

- before exclusive creation
- after creation but before complete write
- after complete write but before sync
- during file sync
- after sync but before read-back
- during read-back
- during close
- during parent sync
- during final inspection

Readable bytes in all pre-sync uncertainty cases must remain unknown.

Add no-replace materialization tests for:

- empty competing mutation destination
- non-empty competing mutation destination
- competing committed destination
- competing artifact leaf inserted immediately before placement
- two same-candidate publishers
- two different-candidate publishers
- uncertain partial materialization retained without overwrite or patching

Add real Supervisor end-to-end tests for live-child publication, status, exit, dispose, startup restoration, recovery restriction, and lease release.

Avoid static source assertions where observable runtime tests can prove the invariant. Keep structural tests only for import and writer boundaries.

## Documentation

Update active documentation to state:

- only published plus exact valid inspection grants proof authority
- unknown outcomes expose no proof identities
- current durability uncertainty requires explicit confirmation
- canonical publication inputs are captured inside the application operation
- lifecycle inspection validates the complete retained tree
- empty or partial candidate directories are unresolved
- commit durability is stage-aware
- committed artifact placement is no-replace
- live-child publication transitions into control-only operation
- current-proof-publication.json remains the sole proof commit point
- retained pending, mutation, and orphan committed content remain non-authoritative
- the stable external command and enforcement remain unimplemented

Do not claim support broader than the tested platform and lifecycle.

## Validation

Run focused tests during development.

Before completion run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- all publication authority tests
- all publication store tests
- all lifecycle inspection tests
- all durability fault tests
- all Supervisor publication and shutdown tests
- all startup, recovery, ownership, and lease tests
- all structure and dependency guards
- all active documentation tests
- git diff --check
- writer and internal-import scans
- forbidden-content scans
- retry, polling, timer, and process-execution scans
- generated residue scans

Fix every failure and rerun the complete validation set.

Review the final diff and confirm:

- unknown can never be projected as valid proof authority
- explicit recovery resyncs durability-uncertain current content
- no caller can inject canonical proof inputs into production publication
- the full residual tree is observed before classification
- malformed ancestors cannot become clean absence
- commit failures are classified by their exact stage
- no artifact leaf can be overwritten
- live-child and startup control-only sessions exit and release ownership correctly
- ambiguous state is preserved
- no unrelated architecture or generated residue was added

GOAL.md may be committed with the implementation.
