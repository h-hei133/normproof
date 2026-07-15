# Repair Control Advancement Core

## Objective

Implement the runtime-owned core for explicit generation-bound repair-control advancement.

This task prepares the high-level runtime operations required by later Supervisor command integration. It must not add or modify Supervisor commands.

Reuse the existing repair-control policy validation, state machine, restoration, observation, canonical record loaders, transition records, admission, generation-bound commit, durable rounds, trusted Gate derivation, measurements, and recovery semantics.

Each high-level operation may initialize or commit at most one durable generation.

## Required work

### Manifest policy input

Extend the existing task manifest with one optional repairControl object whose fields directly match the existing RepairControlPolicy:

- maximumRounds
- maximumElapsedMs
- maximumVerificationDurationMs
- maximumRepeatedGateDecisions
- maximumConsecutiveNoProgressRounds
- maximumStorageBytes
- approvalBoundary

Keep the existing manifest schema identifier and preserve compatibility for manifests without this field.

The manifest parser may parse the bounded object but must not duplicate repair-control policy ceilings or semantic validation.

During internal task preflight, validate the parsed object with the existing repair-control policy validator before session ownership acquisition and child spawn.

Carry the validated immutable policy through the existing internal task input and Supervisor options for later use.

When the field is absent, existing task and Supervisor behavior remains unchanged.

Do not introduce another policy shape, validator, configuration file, environment variable, command-line policy input, or default policy.

### Runtime structure

Create only this responsibility-based production directory:

src/runtime/repair-control/advancement

Use no more than:

- index.ts
- start.ts
- advance.ts

Do not add files directly under src/runtime/repair-control and do not move or split existing foundation files.

Expose these high-level runtime operations:

- startRepairControl
- advanceRepairControl
- approveRepairControl
- stopRepairControl

The stable repair-control root entry may expose only these high-level operations, their safe result types, and the existing policy validator required by preflight.

Continue hiding workflow states, events, transition records, committed-head records, canonical selectors, pure transition authority, admission internals, and storage internals from adapters.

### Validated generation restoration

Reuse the existing restoration path for:

- immutable loop definition and policy;
- durable rounds;
- transition history;
- current state;
- counters;
- committed sequence;
- committed-head validation.

The advancement implementation needs the already validated expected committed-head hash.

Extend the internal restored result to return that validated hash or a narrow validated generation value.

Do not create another head reader, another restoration path, or another committed-head representation.

Do not expose the full committed-head record through the stable facade.

### Start operation

startRepairControl must:

1. confirm stable absence through existing repair-control observation;
2. load the latest trusted Gate through the existing Gate store;
3. require the Gate to be repair_required;
4. require a validated manifest policy;
5. call the existing complete initialization operation;
6. create only the loop definition, first round, and sequence-zero committed head;
7. return a bounded safe result.

It must not accept a Gate identifier from callers.

If the loop already exists, the Gate is absent or unsuitable, observation is ambiguous, policy is absent, or initialization fails, return a structured failure without creating another loop.

This operation relies on the existing run ownership and serialized Supervisor pipeline for production invocation. Do not add another run lock or admission mechanism.

### Shared one-generation commit

Implement one internal advancement chain reused by advanceRepairControl, approveRepairControl, and stopRepairControl:

1. restore the stable current loop and validated generation;
2. capture the operation time once;
3. derive exactly one event;
4. call the existing pure transition;
5. create one existing transition record;
6. commit against the restored expected head hash;
7. return a safe summary.

Do not retry after a committed-head conflict.

Do not derive or commit another event during the same operation.

Do not execute emitted action intents.

### Normal advancement

advanceRepairControl must derive one event from current state and canonical durable records.

Rules:

- initialized derives loop_started from restored Gate identities;
- needs_repair handles the immutable approval boundary and then consumes a canonical repair packet bound to the active source Gate;
- approval_required returns approval_required without mutation;
- delivery_ready consumes the latest canonical delivery bound to the active repair packet;
- waiting_for_result consumes the canonical accepted RepairResult bound to the active delivery and round;
- reconciliation_required consumes the canonical reconciliation bound to the current accepted result;
- completion_candidate and stopped return terminal without mutation.

Before ordinary advancement, evaluate the existing elapsed-time boundary. When reached, derive elapsed_limit_reached.

#### Later-round approval

For approvalBoundary before_repair, a later round entering needs_repair must first commit approval_requested.

Because approval_granted returns to needs_repair, inspect the latest committed transition to distinguish:

- approval not yet requested;
- approval requested and waiting;
- approval already granted.

Do not infer approval only from the current state shape.

For approvalBoundary before_delivery, repair_prepared may enter approval_required exactly as defined by the existing state machine.

#### Delivery outcomes

For a delivery bound to the active repair packet:

- no delivery attempt returns not_ready without mutation;
- a settled sent delivery derives delivery_settled with succeeded;
- a settled failed delivery derives delivery_settled with failed;
- an attempt without a result derives delivery_settled with unknown.

Do not treat an attempt-only delivery as not_ready.

Use existing bound delivery loading and ordering. Do not create another delivery classifier.

#### Canonical selection

Use existing validated loaders, bindings, and ordering.

Do not use Supervisor session projection fields as event authority.

Repair selection must bind to the active source Gate.

Delivery selection must bind to the active repair packet.

RepairResult selection must bind to the active delivery and repair round.

Reconciliation selection must use the existing result-bound reconciliation loader.

Invalid, partial, ambiguous, mismatched, or conflicting canonical data must fail closed.

Missing required canonical data returns not_ready with zero repair-control mutation.

#### Reconciliation event

Reuse existing trusted Gate derivation, Gate equivalence, substantive progress calculation, bound verification records, verification-duration accounting, and reconciliation outcome mapping.

Do not duplicate these rules.

### Approval operation

approveRepairControl is valid only when the restored state is approval_required.

Before approval, evaluate the elapsed-time boundary. If reached, commit elapsed_limit_reached instead of approval_granted.

Otherwise commit exactly one approval_granted event.

Do not combine approval with repair preparation or delivery settlement.

### Stop operation

stopRepairControl is valid for every non-terminal state and commits exactly one stop_requested event.

It affects only the repair-control loop.

It must not terminate a child process or Supervisor session.

Terminal loops remain immutable.

### Safe results

High-level results may contain only bounded information such as:

- operation status;
- reason and message;
- loop identifier;
- committed sequence;
- previous state kind;
- next state kind;
- emitted intent kinds;
- durable mutation outcome;
- release settlement;
- recovery requirement;
- proofEvidence false;
- proofTruth false;
- finalizationAllowed false.

Do not expose arbitrary state, event, transition-record, committed-head, policy-storage, or canonical-record objects through the stable facade.

### Intent boundary

The existing intents may be returned as summaries but must never be executed.

Do not automatically:

- create a repair packet;
- send a repair;
- wait or poll for a result;
- reconcile a result;
- approve;
- stop a child;
- advance again.

This task must not implement intent settlement, intent execution, automatic advancement, completion claims, proof preview, verdict, ledger, or final proof.

### Tests

Add focused tests for:

- valid optional manifest policy;
- invalid policy rejected during preflight before ownership and spawn;
- absent policy preserving existing behavior;
- initialization from the latest trusted repair-required Gate;
- absent, unsuitable, ambiguous, and existing-loop initialization failures;
- one-generation advancement from every non-terminal state;
- later-round before_repair approval request and grant history;
- before_delivery approval behavior;
- approval elapsed-limit priority;
- stop from every non-terminal state;
- delivery sent, failed, and attempt-only unknown outcomes;
- missing canonical prerequisites returning not_ready with zero mutation;
- invalid, partial, ambiguous, or mismatched records failing closed;
- exact repair, delivery, result, reconciliation, Gate, and round binding;
- stale expected head without retry;
- multiple later records still producing one committed transition;
- later-round creation and restoration;
- terminal immutability;
- emitted intents remaining unexecuted;
- all proof and finalization flags remaining false.

Reuse existing repair-control fixtures and lifecycle builders. Consolidate duplicated setup where practical, but do not create a parallel testing framework.

Update facade and repository-boundary tests so only the new high-level operations and safe result types are public while adapters retain no transition authority.

### Documentation

Update only current documentation needed to state:

- optional immutable manifest policy is available;
- runtime high-level advancement operations exist;
- Supervisor commands are not implemented by this task;
- one operation commits at most one generation;
- action intents remain unexecuted;
- automatic advancement and proof capabilities remain unimplemented.

Do not mark manual Supervisor advancement completed.

## Scope boundaries

Do not add or modify Supervisor command parsing, command handling, command output, mutation classification, child input, or runbook command lists.

Do not change:

- repair-control state kinds;
- event kinds;
- intent kinds;
- transition rules;
- policy ceilings;
- record formats;
- storage layout;
- admission protocol;
- observation algorithm;
- canonical process-record formats;
- proof contracts;
- package scripts;
- dependencies;
- benchmark expectations.

Do not introduce another state machine, event format, policy validator, durable store, lock, transaction, recovery system, projector, workflow framework, background poller, or automatic retry.

Every changed line must directly support the runtime advancement core or its acceptance coverage.

## Repository wording

New or modified active filenames, source, tests, comments, and current documentation must not contain route, 参考, 学习, other repository names, mvp, or temporary version and milestone wording.

Existing historical records and the compact active product table may retain their established identifiers.

## Validation

Run:

- focused manifest and preflight tests;
- focused repair-control advancement tests;
- focused facade and repository-boundary tests;
- focused documentation tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Audit the final diff and confirm:

- no Supervisor command was added;
- every successful operation initializes or commits at most one generation;
- later-round approval history is correct;
- attempt-only delivery becomes unknown rather than not_ready;
- canonical records are the only event source;
- no intent is executed;
- adapters retain no transition authority;
- no parallel state, storage, lock, restoration, recovery, or projection mechanism was introduced;
- no proof artifact was written;
- the worktree is clean after commit.

GOAL.md may be committed.

After all checks pass, commit and report modified files, manifest policy handling, runtime operation behavior, canonical selection rules, transition coverage, validation results, complexity audit, remaining risks, and commit identifier.
