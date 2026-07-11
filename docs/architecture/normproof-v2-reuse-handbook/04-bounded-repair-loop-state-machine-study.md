# Bounded Repair Loop State-Machine Study

## 1. Target v2 capability

v2.10 extends one explicit repair reconciliation into a bounded repair loop.

The loop is not a generic retry mechanism. Each round may create:

- a new repair packet;
- a new delivery;
- a new agent claim;
- a new checkpoint;
- a new workspace revision;
- new verification records;
- a new gate;
- a new reconciliation.

This requires explicit state ownership.

## 2. Why study XState

XState provides a mature vocabulary for:

- finite states;
- events;
- guarded transitions;
- actor boundaries;
- invoked effects;
- terminal states;
- statecharts;
- deterministic transition testing.

NormProof can reuse this modeling discipline even if the v2 implementation remains a small TypeScript transition reducer.

The proof system must remain outside the state-machine library. The state machine may decide which operation is permitted next; it may not decide that an obligation is proven.

## 3. Proposed state model

```text
idle
  ↓ start_repair_round
building_repair
  ↓ repair_stored
delivering_repair
  ├─ sent ────────────────→ awaiting_repair_result
  ├─ failed ──────────────→ stopped_failed
  └─ unknown ─────────────→ stopped_quarantined

awaiting_repair_result
  ↓ result_received
validating_repair_result
  ├─ invalid ─────────────→ stopped_failed
  └─ valid ───────────────→ capturing_checkpoint

capturing_checkpoint
  ├─ failed ──────────────→ stopped_failed
  └─ captured ────────────→ running_verification

running_verification
  ├─ failed infrastructure → stopped_failed
  └─ complete ─────────────→ building_gate

building_gate
  ↓ gate_stored
reconciling
  ├─ continue_allowed ─────→ completion_candidate
  ├─ repair_required ──────→ evaluating_loop_bounds
  ├─ blocked ──────────────→ stopped_blocked
  └─ failed ───────────────→ stopped_failed

evaluating_loop_bounds
  ├─ more work allowed ────→ building_repair
  ├─ no progress ──────────→ stopped_no_progress
  ├─ max rounds ───────────→ stopped_limit
  ├─ max time ─────────────→ stopped_limit
  └─ approval needed ──────→ stopped_approval_required
```

## 4. State versus durable record

In-memory state must be derivable from durable records. The durable record set is authoritative for recovery.

Example derivation:

| Durable state | Derived loop state |
| --- | --- |
| Gate requires repair; no repair packet | `building_repair` |
| Repair packet exists; no delivery attempt | `delivering_repair` |
| Delivery result sent; no repair result | `awaiting_repair_result` |
| Repair result exists; no reconciliation checkpoint | `capturing_checkpoint` |
| Checkpoint exists; required verification incomplete | `running_verification` |
| Verification complete; gate missing | `building_gate` |
| Gate exists; reconciliation missing | `reconciling` |
| Reconciliation requires repair | `evaluating_loop_bounds` |
| Reconciliation accepts next decision | `completion_candidate` |

The implementation must not persist a second opaque workflow state that can contradict the record graph.

## 5. Loop bounds

At minimum, v2.10 should support internal policy for:

### Maximum rounds

A small integer limit. The count should be based on durable reconciliation rounds, not transient attempts.

### Maximum elapsed time

Measured from the first repair round or gate requiring repair. Use a monotonic clock for live waits and durable timestamps for recovery classification.

### Repeated gate fingerprint

Compute a deterministic fingerprint from the meaningful unresolved state:

```text
open obligation IDs
missing evidence IDs
failed verification command IDs
path-policy violations
repair instruction kinds
```

If the same fingerprint repeats without meaningful workspace or verification progress, stop.

### Workspace progress fingerprint

Possible inputs:

```text
workspace revision
changed-file set
relevant diff hash
verification result hashes
gate fingerprint
```

A different Git revision alone is not sufficient progress if the same proof gaps remain.

### Human approval boundary

Stop when policy requires approval. A loop must never simulate approval.

### Delivery uncertainty

An unknown task or repair delivery outcome stops the loop and quarantines the active child session.

## 6. Guards

Every transition should have explicit guards.

Examples:

```ts
canStartRound =
  ownershipHeld
  && previousGate.status === "repair_required"
  && loopBounds.allowAnotherRound
  && noUnknownDelivery
  && !workspaceStale;

canReconcile =
  repairResultIntake.valid
  && sourceDelivery.status === "sent"
  && checkpointCaptured
  && requiredVerificationSettled;
```

A guard failure should generate a bounded reason code rather than silently doing nothing.

## 7. Effects

State transitions should not hide side effects.

Use a separation such as:

```text
transition reducer
→ declares required effect
→ runtime executes existing operation
→ durable record is written
→ new event is emitted
→ reducer derives next state
```

Effects include:

- store repair packet;
- send packet;
- capture checkpoint;
- run verification;
- build gate;
- store reconciliation.

The state machine must call existing runtime owners rather than duplicating storage or verification code.

## 8. Cancellation and shutdown

The loop must cooperate with current ownership and settlement rules.

During shutdown:

- stop accepting new loop events;
- allow active run-mutating operation to settle;
- retain ownership if settlement is unconfirmed;
- do not remove child-input protection before final child settlement;
- do not write new process records after ownership release.

Cancellation is not success. It produces a terminal or recoverable state with explicit reason.

## 9. Test strategy derived from statecharts

### Transition coverage

Every allowed transition has a positive test.

### Forbidden transitions

Examples:

- result before sent delivery;
- gate before checkpoint;
- next repair before reconciliation;
- completion candidate while gate requires repair;
- finalization from quarantined state.

### Recovery coverage

Restart after every durable boundary and derive the same next state.

### Repeated-event coverage

- duplicate close;
- duplicate result;
- duplicate gate event;
- repeated shutdown;
- repeated reconciliation request.

### Bound coverage

- max rounds exactly reached;
- elapsed limit exactly reached;
- repeated fingerprint;
- meaningful progress resets repetition counter;
- unrelated file change does not count as progress;
- approval requirement stops the loop.

## 10. Reuse decision

Reuse XState's:

- statechart vocabulary;
- guard/effect separation;
- transition-table thinking;
- model-based negative testing approach.

Keep the v2 implementation TypeScript-native unless the state model becomes difficult to audit without the XState runtime.

Whether a library is used or not, the state machine remains an orchestration mechanism. The gate and proof kernel remain the sources of semantic decisions.
