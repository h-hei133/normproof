# Internal Reuse Map

## Purpose

NormProof already contains several capability implementations whose semantics should be reused in v2 rather than redesigned.

This document identifies the reusable knowledge and the boundary around that reuse.

## Result Intake Contracts

Current source area:

```text
src/contracts/proof/project-development-feedback/
  agent-result-intake-contracts/
```

Reusable semantics:

- agent results are claim-only metadata;
- post-work observation is required;
- proof-boundary flags remain false;
- changed paths, evidence returns, and verification claims are reconciled separately;
- reconciliation can identify failure, missing observation, blocking conditions, repair needs, and review readiness;
- reconciliation does not write proof artifacts.

Do not copy the old contract wholesale into v2. Adapt the semantics to current v2 packet, delivery, checkpoint, verification, gate, and workspace revision contracts.

The current v2 implementation uses the existing `RepairResult` validator, canonical repair packet
hash, bound sent delivery, repair checkpoint, allowlisted verification store, fresh gate builder,
and claim-versus-observation separation. Its intake and reconciliation records stay process-only
with false proof flags.

## Result Reconciliation Adapter

Current source area:

```text
src/adapters/project-development-feedback/
  agent-result-reconciliation/
```

Reusable semantics:

- validate every input before reconciliation;
- construct intake, reconciliation, and audit outputs;
- isolate external observation adapters from proof evaluation;
- produce deterministic records.

The v2 runtime should own current orchestration and storage. The old adapter is a reference implementation, not the new runtime owner.

## Controlled Proof Re-Evaluation

Current source area:

```text
src/runtime/project-development-feedback/
  controlled-proof-reevaluation/
```

Reusable semantics:

- evaluate baseline proof inputs;
- construct a controlled projected input with admitted evidence pointers;
- evaluate the projected input through the existing proof evaluator;
- build a preview ledger through the existing ledger builder;
- compute a delta;
- do not mutate baseline inputs;
- do not write final proof artifacts.

This is the primary internal basis for terminal proof preview capability.

## v2 Agent Protocol Validators

Current source area:

```text
src/contracts/v2/agent-protocol/
```

Reusable contracts include repair packet, repair result, completion claim, and final proof summary.

Important existing boundaries include:

- repair result fields are narrow and structured;
- completion claim explicitly states that it is not proof and not proof evidence;
- final proof summary references canonical verdict and ledger paths.

These validators should remain the protocol boundary while runtime intake and storage are added.

## Checkpoint and Workspace Observation

Current source areas include:

```text
src/runtime/checkpoint/
src/adapters/cli-supervisor/
```

Reusable capabilities:

- changed-file capture;
- workspace revision;
- allowed-path evaluation;
- bounded diff pointers;
- checkpoint lineage;
- freshness checks;
- controlled storage and restoration.

Post-repair and final-candidate observation should reuse these mechanisms.

## Verification Store

Current source area:

```text
src/runtime/verification/
```

Reusable capabilities:

- allowlisted command identity;
- controlled argv;
- bounded stdout and stderr;
- hashes and byte sizes;
- checkpoint binding;
- deterministic record storage;
- restoration and validation.

Repair reconciliation and final proof preparation should schedule new verification records rather than trusting agent verification claims.

## Gate and Repair Runtime

Current source areas include:

```text
src/runtime/agent-gate/
src/runtime/agent-repair/
src/policy/
```

Reusable capabilities:

- derive gate status from current observations and obligations;
- identify missing evidence and open obligations;
- construct a repair packet;
- bind repair packet to checkpoint and workspace revision;
- prevent stale repair delivery.

The bounded repair loop should orchestrate these existing capabilities rather than introduce another gate or repair format.

## Delivery and Ownership

Current source areas include:

```text
src/runtime/agent-delivery/
src/runtime/run-records/
src/adapters/cli-supervisor/
```

Reusable capabilities:

- canonical packet binding;
- deterministic projections;
- attempt and result records;
- sent, failed, and unknown outcomes;
- quarantine after ambiguous write;
- exclusive run ownership;
- operation settlement;
- no mutation after ownership release.

Repair result intake must verify that the corresponding repair packet has a valid sent delivery. It must not reinterpret delivery as execution.

## Proof Kernel

Current source areas include:

```text
src/core/
src/engine/proof/
src/runtime/sidecar-check-run.ts
```

Reusable authority:

- obligation evaluation;
- evidence binding;
- proof gaps;
- verdict derivation;
- ledger construction;
- canonical proof artifacts.

Final proof should call the existing kernel. The supervisor must not create an alternative terminal decision path.

## Structural Boundary

The repository already defines stable dependency direction:

```text
contracts
  ↓
core / manifest
  ↓
engine / policy
  ↓
runtime
  ↓
adapters
```

New integrations should respect this direction:

- agent protocols belong in adapters and contracts;
- orchestration belongs in runtime;
- verifier normalization belongs in providers or adapters with NormProof contracts;
- proof semantics remain in core and engine;
- external tool packages must not leak into the proof kernel.
