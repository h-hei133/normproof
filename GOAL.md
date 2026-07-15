# Manual Supervisor Advancement

## Objective

Complete explicit operator-controlled repair-control advancement through the existing Supervisor.

First correct the delivery classification defect where an existing task delivery can be mistaken for an invalid repair delivery. Then add four commands:

- /np start
- /np next
- /np approve
- /np stop

Each command may initialize or commit at most one durable generation. Reuse the accepted runtime advancement operations, ownership checks, serialized control pipeline, shared durable finalizer, canonical projector, and existing failure semantics.

Action intents must remain visible but unexecuted.

## Delivery classification correction

In repair-control advancement, binding checks for a missing active repair delivery must inspect repair deliveries only.

Task deliveries must not affect repair-control delivery readiness.

Add a regression test proving:

1. a canonical task delivery already exists;
2. repair-control reaches delivery_ready;
3. no delivery exists for the active repair packet;
4. advancement returns not_ready with delivery_attempt_missing;
5. the committed sequence remains unchanged;
6. after the active repair delivery is stored, the next advancement consumes it normally.

Keep the existing behavior for repair deliveries bound to an unrelated active identity: those remain fail-closed binding errors.

Do not change delivery record formats, storage, ordering, validation, or packet delivery behavior.

## Adapter structure

Create only:

src/adapters/cli-supervisor/repair-control/action.ts
src/adapters/cli-supervisor/repair-control/output.ts

Do not add more production files for this capability.

action.ts owns command recognition and calls only the stable repair-control entry.

output.ts owns bounded human-readable rendering of repair-control operation results.

Do not create another command dispatcher, finalizer, session projection, ownership system, or output framework.

## Command shapes

Support exactly:

- /np start
- /np next
- /np approve
- /np stop

Each command accepts no additional argument.

Malformed forms must be rejected before any runtime operation or durable mutation.

The commands must never be forwarded to the child.

### /np start

Call startRepairControl with:

- the current run root;
- the current run id;
- the validated immutable repair-control policy supplied through the existing Supervisor options.

Do not accept a Gate identifier, policy field, timestamp, or other operator input.

When no policy is configured, return a bounded not-configured failure with zero mutation.

A successful start creates only the existing sequence-zero loop generation.

An existing, ambiguous, invalid, unsuitable, raced, or recovery-required loop remains fail closed.

### /np next

Call advanceRepairControl once.

The command may commit no more than one transition.

Handle results as follows:

- committed: report the one committed generation and emitted intent kinds;
- not_ready: report the missing canonical prerequisite and no mutation;
- approval_required: report that explicit /np approve is required and no mutation;
- terminal: report the immutable terminal state and no mutation;
- failed: report the structured failure and mutation, release, and recovery facts.

Do not automatically call repair creation, packet delivery, result intake, reconciliation, approval, stop, or another advancement.

### /np approve

Call approveRepairControl once.

It is valid only for an approval pause.

It commits at most the approval generation. It must not also prepare repair or settle delivery.

The existing elapsed-limit priority remains authoritative.

### /np stop

Call stopRepairControl once.

It stops only the repair-control loop.

It must not:

- close child stdin;
- terminate the child;
- stop Supervisor input;
- mark the session as exiting;
- invoke shutdown behavior.

The existing /np exit command remains the only explicit Supervisor session exit command.

## Stable authority boundary

The adapter may import repair-control runtime values and public result types only from:

src/runtime/repair-control/index.ts

It must not import advancement implementation modules or deterministic test seams.

It must not construct or inspect:

- workflow events;
- internal states;
- transition records;
- committed heads;
- restoration results;
- canonical record stores;
- admission records;
- transition or commit internals.

The adapter must not supply operation timestamps.

Update repository guards to keep this boundary executable.

## Existing Supervisor pipeline

Integrate the commands through the current control path:

input classification
→ run-mutation ownership confirmation
→ executeControlAction
→ handleControlCommand
→ shared post-mutation finalizer
→ durable projection refresh
→ bounded output

Add all four commands to the existing run-mutation ownership classification.

Pass the existing validated repair-control policy from AttachSupervisorOptions into the repair-control action.

Extend the existing ControlActionResults and ControlCommandOptions instead of creating a separate settlement path.

Use the existing shared finalizer for every recognized repair-control command result, including no-mutation and failure results, so the session projection is rebuilt from canonical stores.

Map operation outcomes consistently:

- committed is succeeded;
- not_ready, approval_required, and terminal are blocked;
- failed with unknown mutation or required recovery is unknown;
- other failed results are failed.

Do not add local session repair-control authority. Durable projection remains the only source of session repair-control fields.

## Output

Render only bounded fields that are present:

- operation;
- status;
- reason;
- message;
- loop identifier;
- committed sequence;
- previous state kind;
- next state kind;
- emitted intent kinds;
- durable mutation;
- release settlement;
- recovery requirement;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false;
- executionPerformed false.

For approval_required, explicitly show nextControl=/np approve.

For not_ready, report the prerequisite without suggesting that it was executed.

For intent kinds, state that they are process guidance only and were not executed.

Do not render raw state, events, transition records, committed heads, canonical records, or the full policy.

## Safety and failure behavior

Preserve current behavior for:

- session lease ownership failure before mutation;
- child-input quarantine;
- durable-state-invalid mutation blocking;
- serialized control operation settlement;
- projection refresh after success and failure;
- projection failure preserving the last validated durable fields;
- status and exit remaining available;
- recovery-required and unknown mutation outcomes.

A repair-control command must not write to child stdin even when its emitted intent is send_repair.

No command may write proof artifacts or claim proof, completion, verdict, ledger, evidence admission, or finalization.

completion_candidate remains a non-proof process state.

## Tests

Add focused adapter and Supervisor coverage for:

- all four exact command shapes;
- extra and missing arguments rejected with zero mutation;
- commands never forwarded to the child;
- ownership confirmation for all four commands;
- policy passed only to start;
- start without configured policy;
- successful sequence-zero initialization;
- duplicate and raced start behavior;
- next committing exactly one generation;
- repeated next calls consuming no more than one generation each;
- next at approval pause returning zero mutation;
- approve committing one generation;
- approve outside an approval pause failing without mutation;
- stop from active states;
- stop not exiting or terminating the child;
- terminal results remaining immutable;
- quarantine blocking all four commands;
- durable-state-invalid blocking all four commands;
- successful finalizer projection refresh;
- finalizer failure preserving the last validated projection and blocking later mutation;
- status and exit remaining available after failure;
- emitted intents never causing packet creation, child writes, result intake, reconciliation, or another advancement;
- adapters not importing internal advancement modules or time seams;
- the task-delivery regression described above;
- all proof and finalization facts remaining false.

Reuse existing Supervisor helpers, ownership fixtures, durable projector fixtures, repair-control runtime fixtures, child-process doubles, and output assertions.

Add no parallel test harness.

## Documentation and structure

Update current documentation to include:

- /np start;
- /np next;
- /np approve;
- /np stop;
- one committed generation per command;
- the distinction between /np stop and /np exit;
- canonical prerequisite handling;
- approval pauses;
- unexecuted action intents;
- immutable manifest policy;
- non-proof completion candidates.

Update STRUCTURE.md for the two-file adapter responsibility directory.

After the complete command path and acceptance tests pass, mark manual generation-bound Supervisor advancement completed in the existing compact product table.

Keep durable intent settlement, controlled intent execution, automatic advancement, completion claims, proof preview, and final proof unimplemented.

## Scope

Do not change:

- repair-control states, events, intents, transitions, counters, or policy semantics;
- canonical record formats or storage layout;
- restoration, observation, admission, commit, or projection algorithms;
- delivery behavior beyond the task-delivery classification correction;
- existing command meanings;
- package scripts, dependencies, or benchmark expectations.

Do not introduce automatic retries, polling, background work, multi-generation commands, intent execution, another state machine, another store, another lock, another recovery system, or another projector.

## Validation

Run:

- focused repair-control delivery regression tests;
- focused repair-control adapter tests;
- focused Supervisor ownership, command, finalizer, quarantine, and projection tests;
- focused facade, repository-boundary, structure, and documentation tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Audit the final diff and confirm:

- task deliveries cannot affect repair delivery readiness;
- every command initializes or commits at most one generation;
- no action intent is executed;
- no command writes child input;
- /np stop does not exit the Supervisor;
- all four commands require ownership;
- adapters retain no transition authority;
- no internal time seam is imported;
- the shared finalizer remains the only post-mutation path;
- no proof artifact is written;
- later capabilities remain absent.

After pushing, inspect GitHub Actions and report the exact run identifier and result.

GOAL.md may be committed. After every required check passes, commit and report modified files, corrected delivery behavior, command semantics, ownership and finalization coverage, validation results, remaining risks, and commit identifier.
