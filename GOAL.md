# Publication Recovery Projection and Mutation Reporting

## Objective

Close the remaining publication preflight gaps by preserving fail-closed recovery projection on static rejection and reporting durable mutation from the layer that performs it.

This is a bounded correction to the current publication execution flow. Do not redesign publication preflight, storage, platform handling, or authority resolution.

## Recovery projection

When publication lifecycle inspection identifies an unresolved, invalid, conflicting, or otherwise recovery-required state, a later static validation failure must not return a session that appears mutation-capable.

Required behavior:

1. Static validation failure must still occur before child settlement and storage mutation.
2. Settlement hooks must not run when required recovery inputs are incomplete or statically invalid.
3. The returned session must reflect the already-observed durable lifecycle:
   - publication recovery remains required;
   - mutations remain blocked;
   - proof publication authority is not granted;
   - publication identities and verdict authority are cleared when required by the existing projection rules.
4. Reuse the existing publication authority projection mechanism rather than duplicating lifecycle classification.
5. Clean publication absence must retain its current control-only recovery behavior and must not require unrelated reconstruction configuration.
6. A static rejection must report durableMutationPerformed as false.

Do not convert every blocked recovery command into recovery restriction. Apply restriction only when the inspected lifecycle or existing session state requires it.

## Durable mutation reporting

Stop inferring durable mutation from lifecycle JSON differences and stop returning a fixed false after durability work may already have occurred.

The mutation-owning application or storage layer must explicitly propagate whether the command entered a durable mutation operation.

Required behavior:

1. Report false when failure occurs before any durable write, removal, synchronization, promotion, or equivalent durability operation.
2. Once a durability mutation operation is invoked, later ownership, freshness, identity, read-back, or lifecycle failure must not cause the command to report false.
3. When an operation may have mutated durable state but confirmation is unavailable, report conservatively that durable mutation occurred.
4. Same-byte convergence, synchronization, or a mutation that leaves the same logical lifecycle must still be reported from the executed operation rather than inferred from before-and-after lifecycle equality.
5. Remove lifecycle serialization comparison used only to guess whether mutation occurred.
6. Preserve the existing public SupervisorPublicationCommandResult shape and durableMutationPerformed field.
7. Keep mutation reporting separate from proof authority. A mutation report must never imply successful publication or proof truth.

Prefer a narrow internal result field or execution record passed from the mutation-owning function to the Supervisor command layer. Do not add a broad tracing framework.

## Tests

Add focused regression coverage proving:

1. Durability recovery with an unresolved lifecycle, an unprojected session, and incomplete inputs:
   - performs no settlement;
   - performs no storage mutation;
   - returns the existing failure reason;
   - returns a recovery-restricted session.
2. Other recovery-required residual states preserve the same fail-closed projection on static rejection.
3. Clean absence recovery still succeeds without workspace, manifest, task, or norm reconstruction configuration.
4. Failure before durability mutation reports durableMutationPerformed as false.
5. Failure after durability mutation but before final ownership confirmation reports true.
6. Failure after durability mutation but before final canonical freshness confirmation reports true.
7. A durability operation that leaves lifecycle content unchanged still reports true.
8. Publish and recovery continue to settle a child at most once.
9. Existing reason strings, authority projection, lifecycle classifications, recovery restrictions, and store behavior remain unchanged.

Use explicit mutation observations or injected operation events. Do not rely only on final filesystem shape or lifecycle serialization.

## Scope control

Keep changes within the existing publication execution, application durability result, and focused tests unless a small type change in the storage boundary is strictly required.

Reuse existing authority resolution, lifecycle inspection, ownership confirmation, canonical capture, durability, and mutation observation mechanisms.

Do not modify:

- platform backend implementation;
- artifact formats;
- canonical identity construction;
- proof kernel or ledger construction;
- command documentation;
- package configuration;
- timing infrastructure;
- support for additional operating systems.

Avoid broad renames, generic utility modules, duplicate validation systems, and unrelated cleanup.

## Validation

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Review the final diff for:

- static rejection that leaves a recovery-required lifecycle mutation-capable;
- settlement before static validation;
- mutation reporting inferred from final state;
- post-mutation failure reported as no mutation;
- proof authority derived from mutation reporting;
- changed public result shapes or reason strings.
