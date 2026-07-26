# Publication Mutation Reporting and Operator Recovery Contract

## Objective

Complete publication closeout in two ordered stages:

1. Make durable mutation reporting reflect actual store operations.
2. Define and document a consistent operator recovery contract based on lifecycle state, command outcome, mutation restriction, and recovery action.

Complete each stage independently and commit it before starting the next.

## Stage One: Durable Mutation Reporting

Move durable mutation tracking to the layer that performs filesystem durability operations.

Required behavior:

1. Inspection, applicability checks, identity checks, and validation failures before any durable operation report durableMutationPerformed as false.
2. Set mutation state when the first actual durability operation begins, including:
   - file or directory synchronization;
   - file creation or write;
   - removal;
   - directory promotion;
   - durability settlement creation;
   - equivalent durable filesystem mutation.
3. Once a durable operation starts, later uncertainty or failure reports durableMutationPerformed as true.
4. Same-byte synchronization and convergence still count when a durability operation was actually executed.
5. Do not infer mutation from lifecycle serialization or final filesystem shape.
6. Do not treat entry into an application or store function as mutation.
7. Already-current recovery must propagate the actual mutation result instead of forcing false.
8. Mutation reporting must not grant publication authority or proof truth.

Prefer a narrow internal mutation disposition propagated by the existing store, production, application, and command layers. Do not introduce a general tracing framework.

Add focused tests proving:

- invalid lifecycle before the first durability operation reports false;
- expected identity mismatch before the first durability operation reports false;
- actual synchronization reports true even when lifecycle content is unchanged;
- settlement creation followed by ownership or freshness failure reports true;
- already-current recovery reports the actual result;
- operation uncertainty after mutation begins reports true;
- publication authority remains fail closed.

Run the complete validation commands and commit this stage separately.

## Stage Two: Operator Recovery Contract

After Stage One is committed, establish one authoritative mapping from publication lifecycle and command results to operator action.

Cover at least:

- clean absence;
- valid settled current;
- valid current requiring durability confirmation;
- uncertainty matching current;
- uncertainty without current;
- settlement without current;
- recoverable residual;
- invalid residual;
- conflicting durability;
- root identity change;
- unsupported platform;
- incomplete reconstruction inputs;
- child settlement or ownership failure;
- canonical freshness failure.

For each state define:

- whether proof authority exists;
- whether mutations are blocked;
- whether recovery is required;
- whether durable mutation may already have occurred;
- which command is allowed;
- the required operator action;
- whether retry is safe;
- when manual inspection or isolation is required.

Reuse existing lifecycle classifications, reason strings, authority projection, command results, and output fields. Do not create a parallel recovery state model.

Update the existing operator-facing documentation and command descriptions for:

- /np publish
- /np recover publication

Ensure documentation matches runtime behavior and clearly states that command success, process success, durable mutation, and proof publication authority are distinct.

Add focused consistency tests or documentation assertions so lifecycle classifications, stable reasons, command output, and documented actions cannot silently drift.

Run the complete validation commands and commit this stage separately.

## Structure and Scope

Keep runtime mapping beside existing publication authority or recovery command code. Keep operator documentation in the existing documentation structure. Extend existing tests rather than creating broad duplicate suites.

Do not modify platform backends, artifact formats, canonical identity construction, proof kernel, ledger construction, timing infrastructure, package configuration, or support for additional operating systems.

Do not include multi-process races, crash injection, FileHandle warning investigation, timing correction, packaging, or installation work.

## Validation

Run after each stage:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Review each final diff for:

- mutation reported before a real durability operation;
- actual durability work reported as false;
- mutation state treated as proof authority;
- duplicated lifecycle or recovery classification;
- documentation inconsistent with runtime behavior;
- unrelated changes.
