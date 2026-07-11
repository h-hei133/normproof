# Bounded Repair Orchestration

## Purpose

A repair loop is not an ordinary retry loop.

An ordinary retry repeats the same operation after a transient failure. A NormProof repair cycle changes the task state:

```text
gate identifies gaps
→ repair packet is generated
→ agent changes the workspace
→ NormProof observes a new workspace state
→ verification is rerun
→ a new gate is derived
```

Every round creates new records and may change the applicable obligations.

## Explicit State-Machine Model

A useful conceptual state graph is:

```text
waiting_for_repair_result
        ↓
validating_repair_result
        ↓
capturing_post_repair_checkpoint
        ↓
running_required_verification
        ↓
reconciling_claim_and_observation
        ↓
building_gate
        ↓
┌──────────────────┬──────────────────────┬───────────────┐
repair_required    completion_candidate   terminal_stop
        ↓
building_next_repair
        ↓
sending_next_repair
        ↓
waiting_for_repair_result
```

XState is a useful reference for statecharts, event-driven transitions, and actor-style orchestration. The reusable knowledge is the explicit model: states, events, guards, actions, and terminal outcomes. NormProof can initially express that model with TypeScript discriminated unions and pure transition functions.

## State Ownership

The runtime owns the logical repair state. The adapter owns live child communication.

```text
adapter event
→ validated runtime event
→ state transition
→ durable process record
```

This prevents adapter-specific events from becoming workflow truth.

## Round Identity

Each repair round should identify:

- loop ID;
- round number;
- source gate ID;
- repair packet ID;
- repair delivery ID;
- repair result ID;
- pre-repair checkpoint;
- post-repair checkpoint;
- reconciliation ID;
- resulting gate ID;
- stop-reason candidate.

The loop should be reconstructable from records after restart.

## Boundedness

A repair loop must have explicit bounds:

- maximum round count;
- maximum elapsed duration;
- maximum cumulative verification duration;
- maximum repeated equivalent gate result;
- maximum consecutive no-progress rounds;
- maximum storage or output budget;
- human approval boundary;
- blocked or failed terminal state.

Bounds should be deterministic and recorded in the loop policy.

## No-Progress Detection

Round count alone is not sufficient. An agent may repeatedly make irrelevant changes.

A no-progress fingerprint can include:

- sorted open obligation IDs;
- sorted missing evidence IDs;
- failed verification command IDs;
- changed-file set;
- gate status;
- selected proof-gap categories.

If the same fingerprint repeats without meaningful workspace or evidence improvement, the loop should stop with a structured no-progress reason.

## Repair Packet Derivation

A repair packet should be derived from the current gate and applicable obligations.

It should contain:

- target checkpoint and workspace revision;
- repair instruction IDs and kinds;
- missing evidence IDs;
- failed verifier or command IDs;
- constraints;
- completion rule;
- prohibited automatic actions;
- source gate identity.

It should not contain unrestricted shell instructions or raw secret-bearing content.

## Delivery Is Not Execution

Sending a repair packet proves only the delivery write outcome.

The loop must wait for a structured repair result or another controlled trigger. It must not infer completion from child output text, silence, process exit, a successful write, a tool call item, or an agent statement outside the result contract.

## Reconciliation as the Round Boundary

A round is complete only when NormProof:

1. validates the result claim;
2. captures the new checkpoint;
3. reruns required verification;
4. builds the new gate;
5. records reconciliation;
6. decides the next transition.

## Terminal Outcomes

Useful terminal outcomes include:

- completion candidate;
- blocked;
- failed;
- approval required;
- maximum rounds reached;
- maximum elapsed time reached;
- no progress;
- repeated gate state;
- stale or inconsistent records;
- ambiguous delivery;
- ownership settlement unconfirmed.

A terminal stop is a runtime orchestration outcome, not necessarily a proof verdict.

## Testing the State Machine

Use table-driven transition tests. Each test should provide current state, validated event, policy bounds, expected next state, expected record intent, and prohibited side effects.

Also test restoration from every durable state and every ambiguous operation boundary.

## Learning Outcome

The key reusable pattern is explicit bounded orchestration. Every transition should be explainable from validated events and durable records, while proof evaluation remains a separate later capability.
