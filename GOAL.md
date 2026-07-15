# Repair Control Intent Readiness

## Objective

Implement deterministic, read-only repair-control intent fulfilment and execution readiness.

Readiness must be derived from the existing committed transition history, restored state, immutable policy, and action-specific canonical records. It must describe whether the current loop should advance, requires one controlled action, is waiting for an external result, requires approval, is terminal, or is invalid.

The next generation-bound transition remains the only durable accounting of an action outcome.

Do not add an intent settlement store, settlement record, settlement identity, settlement command, durable head, lock, admission path, transaction path, or additional repair-control mutation.

Do not execute action intents in this task.

## Planning document alignment

Before changing runtime behavior, align the active planning documents with current executable truth.

Update only the current planning material required to state:

- repair-result intake and single reconciliation are complete;
- the bounded repair-control foundation is complete;
- manual generation-bound Supervisor advancement is complete;
- automatic bounded repair orchestration remains incomplete;
- the next planned capability is deterministic intent fulfilment and execution readiness;
- controlled intent execution, automatic advancement, and completion-claim intake remain planned.

Update:

- docs/architecture/normproof-v2-plan/INDEX.md
- docs/architecture/normproof-v2-plan/02-v2-capabilities.md
- docs/architecture/normproof-v2-plan/06-development-plan.md
- docs/architecture/normproof-v2-reuse-learning-handbook/current-v2-mapping/README.md

Keep the compact product table as the only active numbered product line.

Do not change permanent reuse knowledge, compatibility records, archives, releases, research, or dogfood observations merely to rewrite historical status.

Mark this capability complete in the compact product table only after its full implementation and acceptance checks pass.

## Runtime structure

Create only:

src/runtime/repair-control/readiness/index.ts
src/runtime/repair-control/readiness/derive.ts

Do not add files directly under src/runtime/repair-control.

Responsibilities:

- derive.ts owns the internal shared canonical decision used by both readiness observation and advancement;
- index.ts owns the stable read-only operation, bounded public types, and safe result projection.

Keep index.ts as a narrow public entry without unrelated orchestration.

Expose through the stable repair-control entry:

- observeRepairControlReadiness
- RepairControlReadinessResult
- bounded supporting types required by callers

Reuse the existing RepairControlOperationInput rather than adding another run input shape.

Do not expose:

- internal events;
- full states;
- transition records;
- committed heads;
- restoration results;
- canonical process records;
- internal deterministic time seams;
- mutation or admission internals.

## Shared canonical decision

Refactor the existing advancement implementation so readiness and advanceRepairControl use one internal canonical decision path.

The shared decision must:

1. perform the existing stable loop observation and restoration;
2. preserve the restored committed generation and transition history;
3. capture operation time once;
4. apply the existing elapsed-time rule;
5. inspect the current state and latest committed transition;
6. load only the canonical records required by that state;
7. return one internal decision.

An internal decision may contain the exact existing RepairControlEvent required by advanceRepairControl, but that event must never cross the stable facade.

advanceRepairControl must consume this shared internal decision and preserve its existing behavior:

- commit at most one generation;
- use the restored expected head hash;
- never retry a stale head;
- preserve current mutation, release, and recovery semantics;
- return no mutation for approval pauses, missing prerequisites, or terminal states.

Do not maintain a second copy of canonical selection, approval-history, delivery classification, reconciliation, or elapsed-time logic.

## Readiness model

Use a closed readiness kind:

- advance_ready
- execute_ready
- waiting_external
- approval_required
- terminal
- failed

Use a closed next-control kind:

- advance
- execute
- approve
- wait
- none

The bounded public result may contain:

- operation status;
- reason and message;
- loop identifier;
- committed sequence;
- current state kind;
- readiness kind;
- next-control kind;
- relevant action-intent kind or null;
- required canonical identity when safely bounded;
- mutationPerformed false;
- executionPerformed false;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Do not expose the internal candidate event or arbitrary canonical record objects.

## Required readiness semantics

### initialized

Return advance_ready.

The internal decision must be the existing loop_started event.

Sequence-zero initialization has no prior transition intent and must not invent one.

### needs_repair

Preserve the existing approval-history behavior.

For an uncompleted later-round before-repair approval boundary:

- return advance_ready;
- the internal decision is approval_requested.

After approval has been granted:

- if a canonical repair packet bound to the active source Gate exists, return advance_ready;
- if no such packet exists, return execute_ready with prepare_repair.

Invalid, conflicting, ambiguous, or mismatched repair records return failed rather than execute_ready.

### approval_required

Return approval_required with next-control kind approve.

Do not derive an executable approval action.

Do not mutate or execute anything.

### delivery_ready

Inspect repair deliveries only.

If no delivery exists for the active repair packet:

- return execute_ready with send_repair.

If a canonical active repair delivery exists:

- return advance_ready;
- preserve the exact existing sent, failed, unknown, or partially-persisted outcome for the internal delivery_settled event.

Existing task deliveries must not affect this decision.

A repair delivery bound to an unrelated active identity remains a fail-closed error.

### waiting_for_result

If the exact accepted RepairResult bound to the active delivery, repair packet, and round exists:

- return advance_ready.

If no such result exists:

- return waiting_external with wait_for_result.

Invalid, partial, conflicting, cross-delivery, cross-packet, or cross-round result data returns failed rather than waiting_external.

Do not poll or inspect ordinary child text.

### reconciliation_required

If the exact reconciliation bound to the current RepairResult exists:

- return advance_ready.

If it is genuinely absent:

- return execute_ready with reconcile_result.

Invalid, partial, conflicting, or mismatched reconciliation data returns failed.

Reuse the existing reconciliation outcome, trusted Gate, verification-duration, semantic equivalence, progress, and round-binding calculations.

### completion_candidate

Return terminal with next-control kind none.

Do not describe completion_candidate as proof, completion proof, evidence admission, verdict, ledger, or finalization permission.

### stopped

Return terminal with next-control kind none.

A stop intent recorded by the terminal transition is already part of that committed transition. It must not be described as pending or executable.

### elapsed boundary

When the existing elapsed boundary has been reached in a non-terminal state:

- return advance_ready;
- the internal decision must be elapsed_limit_reached.

Do not execute another action first.

## Supervisor projection

Extend the existing durable Supervisor projection with a bounded repair-control readiness summary.

Reuse the existing status, restoration, finalizer, and projection ownership. Do not add another session state or projector.

The projected summary may contain:

- readiness kind;
- next-control kind;
- relevant intent kind;
- reason;
- committed sequence.

It must remain derived process metadata.

After every existing run mutation, the shared finalizer must refresh the readiness projection from canonical durable records.

The readiness summary must also be available through /np status.

Do not add a new Supervisor command in this task.

Status must remain usable when child input is quarantined. Invalid durable repair-control data must remain fail closed and must not be converted into an actionable readiness result.

## Authority boundaries

The existing authority chain remains:

canonical action record
→ canonical event derivation
→ generation-bound transition
→ committed head

Readiness is a read-only projection of this chain.

It must not become:

- workflow truth;
- proof evidence;
- proof truth;
- a substitute for a transition;
- an execution receipt;
- a completion claim;
- a finalization decision.

Adapters must import the stable readiness operation and safe types only from the repair-control root entry.

Adapters must not import readiness/derive.ts, advancement implementation modules, internal time seams, events, states, transition records, restoration, committed heads, stores, bindings, or admission internals.

Update executable repository guards accordingly.

## Tests

Add focused runtime coverage for:

- sequence-zero initialized readiness;
- every non-terminal and terminal state;
- elapsed-limit priority;
- first-round and later-round approval history;
- before-delivery approval behavior;
- missing repair packet producing execute_ready;
- existing bound repair packet producing advance_ready;
- task delivery being ignored;
- missing repair delivery producing execute_ready;
- sent, failed, unknown, and partially-persisted repair deliveries producing advance_ready;
- missing RepairResult producing waiting_external;
- accepted bound RepairResult producing advance_ready;
- missing reconciliation producing execute_ready;
- bound reconciliation producing advance_ready;
- invalid, partial, ambiguous, conflicting, and mismatched canonical records producing failed;
- completion_candidate and stopped producing terminal;
- stop intent never appearing as pending or executable;
- readiness observation performing no durable mutation;
- committed head, sequence, transitions, and rounds remaining byte-identical after observation;
- deterministic repeated readiness;
- concurrent snapshot changes failing closed;
- readiness and advance using the same internal candidate event;
- advance behavior and one-generation semantics remaining unchanged.

Add focused Supervisor coverage for:

- /np status rendering the bounded readiness summary;
- finalizer refresh after start, next, approve, repair, send, intake, reconcile, and stop;
- execute-ready, advance-ready, waiting, approval, terminal, and failed projections;
- quarantine preserving status availability;
- invalid durable state blocking mutation while status remains available;
- no child input caused by readiness;
- no new command recognition;
- no proof or finalization claim.

Reuse existing repair-control fixtures, lifecycle builders, canonical stores, Supervisor helpers, finalizer fixtures, and projection assertions.

Do not create another test harness.

## Documentation

Update current documentation only after behavior is implemented.

Document:

- readiness is read-only;
- canonical action records plus the next generation transition remain the durable accounting path;
- readiness distinguishes advance, controlled action, external wait, approval, terminal, and failure;
- no settlement store or settlement command exists;
- no action intent is executed;
- controlled execution and automatic advancement remain unimplemented.

Update STRUCTURE.md for the readiness directory.

Do not lengthen the active numbered product line beyond the existing four planned capabilities.

## Scope boundaries

Do not add or modify:

- repair-control state kinds;
- event kinds;
- intent kinds;
- transition rules;
- outcome semantics;
- counter rules;
- immutable policy fields or ceilings;
- canonical process-record formats;
- repair, delivery, RepairResult, or reconciliation storage;
- committed-head format;
- admission protocol;
- generation commit behavior;
- existing Supervisor command meanings;
- child input behavior;
- package scripts;
- dependencies;
- benchmark expectations;
- proof contracts or proof artifact writers.

Do not introduce:

- a settlement store;
- an execution store;
- another state machine;
- another head;
- another lock;
- another transaction or recovery system;
- polling;
- background work;
- automatic retries;
- controlled action execution;
- automatic advancement;
- completion claims;
- proof preview;
- final proof.

## Validation

Run:

- focused readiness runtime tests;
- focused advancement parity and regression tests;
- focused Supervisor status, finalizer, quarantine, and projection tests;
- focused facade, repository-boundary, structure, and documentation tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Audit the final diff and confirm:

- readiness and advancement share one canonical decision path;
- readiness performs no durable mutation;
- no settlement storage or command exists;
- no action intent is executed;
- no current command changes meaning;
- terminal stop intent is not considered pending;
- canonical invalid data cannot become execute-ready or waiting;
- adapters retain no transition authority;
- no proof artifact is written;
- later capabilities remain absent.

After pushing, inspect GitHub Actions and report the exact run identifier and result.

GOAL.md may be committed. After every required check passes, commit and report modified files, shared decision design, readiness semantics, projection behavior, validation results, remaining risks, and commit identifier.
