# Controlled Intent Execution

## Objective

Add one explicit Supervisor command:

- /np execute

The command executes at most one action selected from a fresh repair-control readiness decision.

It must reuse the existing repair builder, packet delivery, reconciliation, ownership, serialized control execution, durable projector, finalizer, quarantine, and canonical records.

Executing an action does not advance the repair-control generation. A later explicit /np next remains responsible for generation-bound durable accounting.

## Structure

Add only:

src/adapters/cli-supervisor/repair-control/execution.ts

Keep existing responsibilities:

- action.ts owns start, next, approve, and stop;
- execution.ts owns fresh readiness selection and one controlled action;
- output.ts owns bounded repair-control command rendering.

Do not add another dispatcher, projector, action store, state machine, lock, transaction system, recovery system, or execution framework.

Do not place new files directly under src/runtime/repair-control.

## Command contract

Support exactly:

- /np execute

It accepts no additional arguments.

Malformed forms must be rejected before readiness derivation, external action, child write, or durable mutation.

The command is run-mutating for ownership and serialization purposes, even when its result is blocked.

It must:

- require a valid attached run;
- confirm live ownership before action;
- use the existing serialized Supervisor operation;
- never be forwarded to the child;
- respect child-input quarantine and durable mutation blocking;
- pass every recognized result through the existing durable refresh and finalizer path.

## Fresh readiness

Derive readiness after ownership confirmation and inside the serialized operation.

Do not use the readiness summary cached in the session.

Use only the stable repair-control facade and bounded canonical identity type.

Possible handling:

- execute_ready with prepare_repair: execute one repair creation;
- execute_ready with send_repair: execute one repair delivery;
- execute_ready with reconcile_result: execute one reconciliation;
- advance_ready: block and direct the operator to /np next;
- waiting_external: block without polling;
- approval_required: block and direct the operator to /np approve;
- terminal: block without stopping the child or Supervisor;
- failed: fail closed.

request_approval, wait_for_result, and stop are never executor actions.

## Exact canonical binding

The action must consume the exact canonical identity returned by fresh readiness.

### Repair preparation

Reuse the existing repair builder.

Extend its existing input only as needed to support an expected source Gate guard.

The builder must fail closed when the latest trusted Gate does not equal the expected Gate selected by readiness.

Do not create a second repair builder.

Existing manual /np repair behavior must remain unchanged when no expected Gate is supplied.

A repair packet already created for the exact Gate may be reused and must not produce a duplicate packet.

### Repair delivery

Reuse the existing packet delivery pipeline and child-write settlement behavior.

Extend its existing input only as needed to support an expected repair packet guard.

The selected repair packet must exactly match the repair packet identity returned by readiness.

A different latest packet, changed active packet, or mismatched projection must fail before child write.

Existing manual /np send repair behavior must remain unchanged when no expected packet is supplied.

An existing sent or unknown attempt for the same exact packet must prevent a blind resend.

### Reconciliation

Reuse the existing single-reconciliation operation with the exact RepairResult record identity returned by readiness.

Before execution, confirm that the result remains bound to the current repair-control state.

Do not create another reconciliation operation.

An existing identical canonical reconciliation may be reused without running verification again.

## Race and reuse behavior

Canonical state may change after readiness derivation and before the action begins.

Handle this without retries:

- if the exact action record now exists, return an already-satisfied result and perform no duplicate action;
- if the selected identity is no longer current, fail closed;
- if an external write outcome is unknown, preserve the existing quarantine and recovery behavior;
- never select a replacement Gate, repair packet, delivery, or RepairResult silently;
- never derive readiness again to execute a different action in the same command.

Each invocation may attempt at most the single action selected by its first fresh readiness decision.

## Execution result

Use a bounded result model that distinguishes:

- executed;
- already_satisfied;
- blocked;
- failed;
- unknown.

Include only safe fields such as:

- operation;
- status;
- reason and message;
- readiness kind;
- action kind;
- required canonical identity;
- executionPerformed;
- generationCommitted false;
- canonical mutation or reuse facts when available;
- recovery or quarantine requirement;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Do not expose full readiness decisions, events, states, transition records, committed heads, canonical records, packet bodies, or internal paths.

Intent and readiness remain process guidance, not proof.

## Supervisor integration

Extend the existing control action and command result structures rather than introducing a separate command pipeline.

After execution:

- repair creation success reuses the existing session repair projection update;
- delivery results reuse existing delivery projection and unknown-write quarantine handling;
- reconciliation success or attempt results reuse existing reconciliation session updates;
- blocked and failed results still perform the existing read-only durable refresh;
- final readiness is rebuilt from canonical stores.

The command must not change committed repair-control sequence.

It must not call:

- advanceRepairControl;
- approveRepairControl;
- stopRepairControl;
- another execution action;
- result intake;
- completion-claim intake.

## Required behavior

### prepare_repair

On success:

- exactly one canonical repair packet is created or reused;
- executionPerformed reflects whether new action work occurred;
- committed sequence is unchanged;
- refreshed readiness becomes advance_ready;
- the next operator control is /np next.

### send_repair

On success:

- exactly the expected active repair packet is sent;
- at most one child write is attempted;
- existing delivery attempt/result semantics remain authoritative;
- committed sequence is unchanged;
- refreshed readiness becomes advance_ready.

Unknown delivery:

- reports unknown;
- preserves child-input quarantine;
- performs no retry;
- does not advance the generation.

### reconcile_result

On success:

- exactly the expected RepairResult is reconciled;
- existing verification allowlist, checkpoint, Gate, and reconciliation semantics remain authoritative;
- committed sequence is unchanged;
- refreshed readiness becomes advance_ready.

### Non-executable states

advance, wait, approval, terminal, and failed readiness perform:

- no action;
- no child write;
- no generation commit;
- no automatic control transition.

## Tests

Add focused coverage for:

- exact /np execute recognition and rejection of arguments;
- ownership confirmation and serialized execution;
- no child forwarding;
- fresh readiness instead of cached session readiness;
- prepare_repair exact Gate binding;
- repair reuse without duplication;
- Gate change before action failing closed;
- send_repair exact packet binding;
- one child write maximum;
- sent packet not resent;
- unknown delivery not resent and quarantine preserved;
- changed packet before write failing closed;
- reconcile_result exact result binding;
- existing reconciliation reuse without verification rerun;
- changed result binding failing closed;
- advance_ready directing to /np next;
- waiting_external performing no polling;
- approval_required directing to /np approve;
- terminal state not stopping child or session;
- failed readiness performing no action;
- committed sequence unchanged for every execution outcome;
- shared finalizer refresh after executed, reused, blocked, failed, and unknown results;
- finalizer failure preserving live safety state and blocking later mutation;
- manual repair, send, reconcile, next, approve, stop, status, and exit behavior remaining unchanged;
- no intent execution beyond the one selected action;
- no automatic advancement;
- no proof or finalization output.

Reuse existing fixtures, action results, child doubles, ownership tests, canonical loaders, session update helpers, durable projector, and output assertions.

Do not create another test harness.

## Documentation

After all implementation and acceptance checks pass:

- document /np execute;
- state that it executes at most one exact-bound action;
- state that it never advances a generation;
- retain /np next as the only manual generation advancement command;
- document approval, external wait, terminal, unknown-delivery, and recovery pauses;
- mark controlled intent execution completed in the compact product table;
- keep automatic bounded advancement and completion-claim intake planned;
- update STRUCTURE.md for execution.ts.

Do not describe process actions as proof, evidence admission, completion, verdict, ledger, or finalization.

## Scope boundaries

Do not change:

- repair-control states, events, intents, transitions, counters, or immutable policy;
- generation commit, committed-head, restoration, observation, or readiness semantics;
- canonical record formats;
- existing manual command meanings;
- proof contracts or proof writers;
- package scripts, dependencies, or benchmark expectations.

Do not add:

- automatic /np next;
- multi-action execution;
- retries;
- polling;
- background work;
- automatic approval;
- stop execution;
- completion claims;
- automatic bounded advancement;
- proof preview;
- final proof.

## Validation

Run:

- focused exact-binding runtime tests;
- focused execution adapter and Supervisor tests;
- focused ownership, serialization, quarantine, finalizer, status, and projection tests;
- focused manual command regression tests;
- focused facade, repository-boundary, structure, and documentation tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Review the final diff and confirm:

- each command executes at most one exact-bound action;
- no action silently changes its target;
- no duplicate repair, send, or reconciliation occurs;
- no generation is advanced;
- no retry or polling exists;
- no new authority or storage mechanism exists;
- child quarantine and recovery remain fail closed;
- later capabilities remain absent;
- no proof artifact is written.

After pushing, inspect GitHub Actions and report the exact run identifier and result.

GOAL.md may be committed. After all checks pass, commit and report the commit identifier, modified files, exact-binding behavior, execution outcomes, validation results, and remaining risks.
