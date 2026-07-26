# Real-Process Publication Acceptance

## Objective

Close the publication transaction work with bounded operating-system process acceptance.

Prove that publication authority and recovery remain deterministic across real process termination, fresh restart, and concurrent process execution. Recovery must depend only on durable filesystem state and newly acquired ownership, never inherited module state, open handles, fault maps, or in-memory observations.

This is a focused acceptance task, not a complete crash or adversarial matrix.

## Process Harness

Add a domain-named test worker and parent harness within the existing test fixture structure.

The worker must exercise existing production publication and Supervisor recovery entrypoints. Do not reimplement publication, durability, lifecycle inspection, authority projection, or recovery logic inside the fixture.

Required properties:

1. Publication, termination, recovery, and final inspection run in separate operating-system processes.
2. Workers communicate only through a small deterministic test protocol and durable files.
3. The parent may terminate a worker with SIGKILL only after receiving an explicit boundary event.
4. A recovery worker must start fresh and reopen the run root, restore ownership, inspect lifecycle state, and invoke the existing recovery command.
5. Final inspection must run in another fresh process or through a newly opened root after all workers have exited.
6. Every process must have bounded startup, event, and exit deadlines.
7. The harness must close streams, remove listeners, reap children, and clean temporary resources on success and failure.
8. Use existing Linux platform conventions. Do not add support for another operating system.

Prefer injected publication operations and existing internal test capabilities for deterministic boundary observation. Do not add production-only crash switches or a general process-testing framework.

## Crash Acceptance

Cover these critical durability boundaries:

1. The uncertainty record is durably established before current creation.
2. Current publication creation or synchronization has occurred before durability settlement.
3. Durability settlement has completed before non-authoritative uncertainty cleanup.

For each boundary:

1. Start publication in a dedicated process.
2. Wait for the exact boundary event.
3. Terminate that process with SIGKILL.
4. Start a fresh recovery process.
5. Start a fresh final inspection.
6. Assert the expected lifecycle and operator guidance before and after recovery.

Required invariants:

- Partial or readable current state is not proof authority without the required settled lifecycle.
- Recovery never constructs a second publication candidate.
- Recovery preserves exact candidate, input, commit, artifact, and run identities.
- Uncertainty and settlement records remain non-proof process state.
- Recovery either establishes one valid settled current publication or remains explicitly recovery-required.
- Unknown, invalid, conflicting, or changing state fails closed.
- Mutation reporting reflects operations performed by the current process.
- Operator guidance matches the observed lifecycle and command result.

## Concurrent Process Acceptance

Add bounded real-process competition covering:

1. Two publishers targeting the same run.
2. Publication and recovery competing against the same recovery-required run.

Required invariants:

- At most one current publication authority exists.
- No-replace promotion and exclusive current creation remain effective.
- A losing or interrupted process cannot project proof authority.
- Retained candidate directories do not become independent proof truth.
- Final inspection is deterministic after all competing processes exit.
- Any unresolved outcome remains mutation-blocked and recovery-required.
- A subsequent fresh recovery can converge only through the existing recovery contract.

Do not rely on scheduling luck. Use explicit barriers to place processes at meaningful competition boundaries.

## Test Structure

Keep process fixtures separate from ordinary unit tests while reusing existing publication test builders where appropriate.

Tests must inspect real files and real exit status, but assertions should remain focused on public lifecycle, command result, authority projection, operator guidance, and exact retained identities.

Do not duplicate large candidate builders, manifest builders, or recovery setup already present in focused test support. Extract only narrow shared test support when it clearly reduces duplication.

## Scope Control

Do not implement:

- the complete crash-point matrix;
- long-running stress tests;
- timing infrastructure changes;
- FileHandle warning investigation unrelated to this harness;
- stable command packaging;
- package exports;
- installation testing;
- database storage;
- support for additional operating systems.

Do not change artifact formats, canonical identities, proof evaluation, ledger construction, lifecycle reasons, authority semantics, platform backend behavior, or operator contract vocabulary unless a real-process test exposes a correctness defect.

Any correctness defect discovered must receive a focused regression and a narrowly scoped fix.

## Validation

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Review the final diff for:

- recovery depending on inherited process memory;
- production crash hooks added only for tests;
- unbounded child waits;
- unreaped child processes or open streams;
- timing-based race assumptions;
- duplicate publication or recovery foundations;
- partial current state treated as proof authority;
- new platform or packaging scope.
