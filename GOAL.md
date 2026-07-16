# Automatic Bounded Repair Advancement

## Objective

Add one explicit Supervisor command:

- /np run

The command coordinates existing repair-control readiness, controlled execution, and generation advancement within one finite invocation.

It must repeatedly restore current durable truth, perform at most one bounded step, then restore again until reaching a mandatory pause, terminal state, failure, unknown outcome, no-progress condition, or the invocation step ceiling.

It is not a background worker, retry loop, polling loop, transaction, or substitute for the existing repair-control state machine.

Repair-control initialization remains explicit through /np start.

## Structure

Add only:

src/adapters/cli-supervisor/repair-control/driver.ts

Keep responsibilities clear:

- action.ts owns start, next, approve, and stop;
- execution.ts owns one exact-bound controlled action;
- driver.ts owns finite coordination;
- output.ts owns bounded command output.

Do not add production files under the runtime repair-control directory.

Do not place driver behavior in readiness derivation, execution.ts, the command handler, or the Supervisor shell.

## Shared Execution Core

Refine execution.ts only enough to expose an internal adapter-level function that executes one already-selected execute-ready decision.

The existing /np execute wrapper must continue to:

1. validate the exact command;
2. derive fresh readiness;
3. call the shared one-action function.

The driver must call the same one-action function after deriving readiness for its current step.

The shared function must preserve all existing exact Gate, repair packet, delivery, RepairResult, canonical reuse, late delivery, quarantine, and reconciliation behavior.

Do not synthesize control commands or recursively call:

- executeControlAction;
- handleControlCommand;
- /np execute;
- /np next.

Keep the shared function inside execution.ts. Do not create a generic executor framework.

## Command Contract

Support exactly:

- /np run

It accepts no arguments.

Reject malformed forms before readiness derivation, action execution, child write, or durable mutation.

The command is run-mutating for ownership, serialization, shutdown settlement, and mutation-blocking purposes.

It must:

- require an attached configured run;
- confirm live ownership before beginning;
- execute inside the existing serialized Supervisor operation;
- never be forwarded to the child;
- respect durable-invalid and child-input quarantine restrictions;
- use the existing shared finalizer once when the invocation ends.

## Invocation Ceiling

Define one fixed internal hard ceiling for the number of bounded steps in a single invocation.

The ceiling:

- is not user configurable;
- is not part of immutable repair-control policy;
- is not stored in durable records;
- does not add a state, event, intent, counter, or stop reason to repair control;
- allows a later explicit /np run to continue from durable state.

A step is exactly one of:

- one successful generation commit;
- one controlled action attempt;
- one canonical action reuse.

Readiness observation does not consume a step.

Every loop iteration must either consume one step or stop. No zero-progress cycle is permitted.

## Driver Algorithm

Each iteration must begin with a fresh stable readiness observation.

### advance_ready

Call the existing stable advanceRepairControl operation once.

A committed result:

- consumes one step;
- increments the generation count;
- requires a new readiness observation before any further work.

A blocked, terminal, failed, unknown, recovery-required, busy, ownership-lost, or otherwise non-committed result stops the driver without retry.

The driver must not reproduce event derivation or transition logic.

### execute_ready

Call the shared exact-bound execution function with the readiness decision from this iteration.

An executed or already-satisfied result:

- consumes one step;
- updates executed or reused action counts;
- requires a new readiness observation before any further work.

The following execution outcomes stop immediately:

- unknown;
- failed;
- blocked;
- reconciliation attempt newly stored;
- reconciliation attempt reused;
- recovery required;
- quarantine required.

The driver must not derive a different action and execute it within the same step.

### waiting_external

Pause immediately.

Do not poll files, child output, child state, or ordinary text.

Do not create or intake a RepairResult.

### approval_required

Pause immediately and direct the operator to /np approve.

The driver may advance a canonical approval_requested transition when readiness says advance_ready, but it must stop once the resulting state requires approval.

It must never call the approval operation.

### terminal

End the invocation.

completion_candidate remains a non-proof process state.

stopped ends repair-control advancement only and must not stop the child or Supervisor session.

### failed readiness

Fail closed without action or generation mutation.

## No-Progress Protection

After every successful or reused step, compare the next fresh readiness with the decision and durable sequence that justified the previous step.

Stop with a bounded no-progress failure when an operation reports success or reuse but durable truth does not move to a justifiable next condition.

Examples include:

- a committed advancement whose committed sequence does not increase;
- an executed or reused action that leaves the identical execute-ready identity active;
- a result claiming progress while canonical state remains unchanged;
- a transition or action result inconsistent with the next restored readiness.

Do not retry and do not silently skip to another target.

## Required Pause Conditions

The invocation must stop on:

- external result wait;
- approval pause;
- completion candidate;
- stopped loop;
- failed readiness;
- failed action;
- reconciliation attempt;
- unknown delivery;
- child-input quarantine;
- durable state invalid;
- repair-control recovery requirement;
- ownership loss;
- admission uncertainty;
- operation settlement uncertainty;
- no progress;
- invocation ceiling.

Manual commands remain available according to their existing safety rules after the invocation.

## Live Safety State

The driver itself stores no session or workflow state.

Canonical durable projection is rebuilt by the existing finalizer when the invocation ends.

The driver result may carry only the minimal live session update needed to preserve safety that cannot be reconstructed as current-child authority.

In particular:

- an unknown delivery must preserve the existing delivery summary;
- the finalizer must set child-input quarantine for the current child;
- no further driver step may occur after that unknown result;
- a restored historical unknown delivery alone must not invent live quarantine for a new child.

Other action summaries should be reconstructed from canonical durable records whenever possible.

## Bounded Result

Return a closed bounded result with fields such as:

- operation run;
- status paused, terminal, failed, unknown, or limit_reached;
- stop reason;
- message;
- steps performed;
- generations committed;
- actions executed;
- actions reused;
- final readiness kind;
- final state kind;
- final committed sequence;
- next operator control when applicable;
- quarantine required;
- recovery required;
- mutation performed;
- execution performed;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Do not expose:

- internal step arrays;
- events;
- states;
- transitions;
- committed heads;
- complete readiness decisions;
- canonical records;
- packet bodies;
- child text;
- filesystem paths;
- hashes;
- internal timing seams.

mutationPerformed may be true only when at least one existing canonical operation committed or stored its normal process record.

executionPerformed may be true only when at least one controlled action performed new work.

## Supervisor Integration

Extend the existing control action and command result structures.

After /np run:

- apply any required live unknown-delivery update;
- invoke the shared durable finalizer once;
- rebuild the final canonical projection and readiness;
- preserve durable-invalid and quarantine safety;
- render one bounded aggregate result.

Do not recursively finalize every internal step.

The outer Supervisor operation remains active until the driver and finalizer settle, so existing shutdown settlement rules continue to apply.

Existing commands retain their exact meanings:

- /np start initializes only;
- /np next commits at most one generation;
- /np execute performs at most one controlled action;
- /np approve performs one explicit approval;
- /np stop stops only the repair-control loop;
- /np exit ends the Supervisor session.

## Automatic Flow

A normal invocation may advance an initialized loop through:

- loop start transition;
- repair preparation;
- repair-prepared transition;
- repair delivery;
- delivery-settled transition;
- external result wait.

When a valid accepted RepairResult already exists, it may continue through:

- result-accepted transition;
- reconciliation;
- reconciliation-settled transition;
- completion candidate or another bounded repair round.

Every action and transition remains independently durable through its existing store or generation commit.

The driver creates no enclosing transaction and provides no rollback.

## Existing Risk Closeout

Keep the strict delivery reuse semantics established by controlled execution.

Do not weaken unique exact-record validation by selecting an arbitrary latest delivery from complex history.

Add one integrated Supervisor test, using existing seams, that exercises canonical sent or unknown delivery appearing after readiness selection and confirms:

- no additional child write;
- canonical reload determines the result;
- sent reuse may continue safely;
- unknown reuse stops and quarantines;
- generation remains unchanged until an advancement step.

Add operation-count coverage proving that:

- readiness is freshly observed before each step;
- the number of action and advancement calls cannot exceed the step ceiling;
- the driver cannot spin when durable state does not change.

Do not add production-only injection points solely for tests.

## Tests

Add focused coverage for:

- exact /np run recognition and argument rejection;
- ownership confirmation before driver work;
- serialized execution and shutdown settlement;
- no child forwarding;
- absent or uninitialized loop directing to /np start;
- automatic advancement from initialized state to external wait;
- alternating action and generation steps;
- current sequence and exact identity restoration before each step;
- approval request advancement followed by mandatory approval pause;
- no automatic approval;
- completion candidate termination;
- stopped-loop termination without child shutdown;
- accepted result continuing through reconciliation;
- another repair round continuing only while safely actionable;
- reconciliation attempt stopping immediately, including reused attempts;
- unknown delivery stopping immediately and preserving quarantine;
- late sent and unknown delivery reuse through canonical reload;
- failed action and failed readiness stopping without retry;
- recovery, busy, ownership-lost, and admission uncertainty stopping;
- deterministic invocation ceiling;
- no-progress detection;
- action completion before generation advancement and safe restart;
- generation completion before the next action and safe restart;
- stored reconciliation before generation advancement and safe restart;
- manual and automatic command interoperation;
- committed sequence changing only through advancement;
- one child write maximum per delivery action;
- no polling or ordinary child-text interpretation;
- finalizer success and failure;
- bounded output without internal records;
- no proof or finalization authority.

Reuse existing lifecycle fixtures, readiness builders, execution mocks, advancement operations, delivery stores, reconciliation fixtures, ownership helpers, Supervisor integration fixtures, fake clocks, and durable projector assertions.

Do not create a parallel test harness.

## Documentation

After full acceptance passes:

- document /np run as an explicit finite invocation;
- document the fixed internal step ceiling;
- document every mandatory pause condition;
- state that initialization, approval, external result intake, and session exit remain explicit;
- state that actions and generations retain separate durable boundaries;
- state that no driver record or transaction exists;
- mark automatic bounded repair advancement completed in the compact product table;
- keep completion-claim intake planned;
- update STRUCTURE.md for driver.ts.

Do not describe automatic advancement as proof, evidence admission, completion proof, verdict, ledger, or finalization.

## Scope Boundaries

Do not change:

- repair-control states, events, intents, transitions, counters, or immutable policy;
- readiness semantics or canonical event derivation;
- generation commit and committed-head formats;
- repair, delivery, RepairResult, reconciliation, or attempt record formats;
- proof contracts or proof writers;
- existing manual command behavior;
- package scripts, dependencies, or benchmark expectations.

Do not add:

- automatic start;
- automatic approval;
- result polling;
- ordinary child-text interpretation;
- background execution;
- automatic retry;
- stop-intent execution;
- completion claims;
- evidence admission;
- proof preview;
- final proof;
- driver storage;
- driver head;
- another lock;
- another state machine;
- another transaction or recovery mechanism.

## Validation

Run focused driver, execution, advancement, delivery race, reconciliation, ownership, serialization, shutdown settlement, quarantine, finalizer, manual-command, repository-boundary, structure, and documentation tests.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Review the final diff and confirm:

- every iteration restores fresh canonical readiness;
- every iteration consumes one step or stops;
- the ceiling is deterministic and cannot be bypassed;
- actions and generation commits remain separate;
- no action is retried after unknown or failure;
- approval and external wait always pause;
- reconciliation attempts always pause;
- no child write is duplicated;
- no new durable authority exists;
- manual controls remain exact;
- no proof artifact is written.

After all checks pass, commit and push. Inspect GitHub Actions and report the commit identifier, run identifier, modified files, driver algorithm, ceiling behavior, pause conditions, integrated scenarios, validation results, and remaining risks.

GOAL.md may be committed.
