# Durable Process Records and Freshness

## Purpose

Agent supervision spans process boundaries, child failures, restarts, and workspace changes. In-memory state is insufficient. NormProof therefore uses durable, validated process records.

Durability does not grant proof authority. It grants recoverability, auditability, and deterministic orchestration.

## Process Record Categories

A supervised run may contain:

- ownership lease;
- task packet and metadata;
- checkpoints;
- workspace observations;
- verification invocations and result pointers;
- gate results;
- repair packets;
- delivery attempts and outcomes;
- repair result claims;
- reconciliation records;
- completion claims;
- proof preview records;
- session diagnostics.

Each record should have a clear owner and schema.

## Canonical Data and Projections

When an object has both a machine form and an agent-facing form:

```text
canonical validated JSON
        ↓ deterministic projection
agent-facing text or protocol message
```

The canonical JSON is the process-record truth. The projection is a delivery representation.

A projection hash can prove which bytes were sent. It cannot prove agent receipt, understanding, or execution.

## Identity Binding

Durable records must be bound to the correct context.

Minimum binding dimensions include:

- run ID;
- task or manifest ID;
- packet ID;
- checkpoint ID;
- workspace revision;
- session ownership where applicable;
- source record ID;
- creation time;
- schema version;
- content hash.

Loading records from the expected directory is not sufficient. Their internal identities and hashes must be validated.

## Ownership and Mutation

Only one active supervisor should mutate a run.

A durable ownership design should ensure:

- ownership is published before mutation becomes visible;
- the direct child identity is bound to the lease;
- active run-mutating operations delay cleanup;
- unconfirmed operation or child settlement retains ownership;
- post-release mutation fails before writing any new record;
- cleanup is idempotent;
- recovery requires positive evidence that the old owner and child are absent.

This prevents two sessions from independently extending the same process history.

## Ambiguous Delivery

A child-input write can have an ambiguous outcome. A timeout or late error may leave uncertainty about whether some bytes reached the child.

The reusable model is:

- `sent` — the controlled write completed;
- `failed` — the write did not complete;
- `unknown` — partial delivery cannot be ruled out.

`unknown` should quarantine further writes to the same child session. Blind retry could duplicate a task or repair instruction.

This pattern applies to other integrations as well: ambiguity must remain explicit.

## Checkpoints and Workspace Revisions

A checkpoint should capture enough information to identify the observed work state:

- repository revision;
- dirty state or workspace fingerprint;
- changed files;
- allowed-path status;
- controlled diff pointers;
- relation to the previous checkpoint;
- observation timestamp;
- evidence pointer metadata.

The checkpoint identity should be stable even if human-readable output changes.

## Freshness Graph

Records should form a freshness graph:

```text
task
  ↓
checkpoint
  ↓
verification result
  ↓
gate
  ↓
repair packet
  ↓
repair result claim
  ↓
new checkpoint
```

Each downstream record must point to the state it evaluates. A new workspace revision invalidates downstream assumptions tied to the previous state.

## Freshness Rules

Typical rules include:

- a verification result is fresh only for its checkpoint and workspace revision;
- a gate is fresh only if all input verification results remain fresh;
- a repair packet is sendable only while its target checkpoint and revision remain current;
- a repair result must bind to the repair packet that was actually sent;
- a completion claim must be followed by a final-candidate checkpoint;
- proof evaluation must use evidence bound to the final checkpoint;
- final proof publication must fail if the workspace changes after final verification.

## Bounded Output Storage

Command and agent output should be bounded.

Store:

- byte size;
- hash;
- truncation flag;
- relative pointer;
- content type;
- encoding;
- collection status.

Do not silently convert missing, unreadable, denied, or oversized content into empty content.

## Restoration

Restoration should reconstruct state from records, not optimistic assumptions.

A restoration process should:

1. validate record schemas;
2. validate hashes and meta records;
3. validate run and manifest binding;
4. validate ordering and uniqueness;
5. validate canonical packet binding;
6. detect partial writes;
7. derive the current capability state;
8. fail closed on inconsistency.

## Learning Outcome

Durable records provide a replayable supervision history. Freshness links determine which records can still be used. Neither durability nor hashing makes a record proof; authority is assigned later by evidence admission and the proof kernel.
