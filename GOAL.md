# Proof Publication Platform Boundary

## Objective

Isolate Linux filesystem mechanics behind an internal proof-publication backend while preserving proof semantics, durability ordering, recovery behavior, fault injection, and all observable results.

This work establishes a clean platform boundary. It does not add another operating-system implementation and does not change the external product surface.

## Required structure

- Keep src/runtime/proof-publication-store/operations.ts as the platform-neutral contract and shared operation helpers.
- Add src/runtime/proof-publication-store/linux-operations.ts for Linux-specific filesystem implementation.
- Keep src/runtime/proof-publication-store/platform.ts responsible for capability detection and default backend selection.
- Update store.ts and inspection.ts to consume only platform-neutral contracts.
- Update internal.ts only as required for existing application adapters and tests.
- Keep the public index surface unchanged.
- Add focused boundary coverage in test/runtime/proof-publication-platform-boundary.test.ts.
- Prefer modifying existing tests when they already own a behavior. Do not duplicate broad publication scenarios in the new test file.

## Platform-neutral operation contract

Replace raw Node filesystem statistics in the operation contract with a project-owned immutable snapshot.

The snapshot must expose only the semantic information required by publication code:

- entry kind
- symbolic-link status
- byte size
- stable entry identity
- change identity sufficient for before-and-after comparison

Linux-specific conversion from filesystem statistics belongs only in linux-operations.ts.

Provide shared comparison helpers in operations.ts so store.ts and inspection.ts do not duplicate identity and change checks.

No module outside linux-operations.ts may depend on:

- node:fs filesystem constants
- node:fs/promises filesystem operations
- raw descriptor paths
- /proc/self/fd
- raw device fields
- raw inode fields
- Linux-specific path traversal mechanics

Generic Node path utilities may remain where they are semantically appropriate.

## Root anchor contract

Replace the current data-bearing root anchor with an opaque backend-owned capability.

The anchor must provide:

- root-scoped proof-publication operations
- a method that confirms the caller-provided run-root path still identifies the opened root
- an idempotent close method

The anchor must not expose its descriptor path or raw filesystem identity.

Store and inspection logic must continue to use the original normalized run-root path for logical path construction and containment checks. Root-scoped operations must internally resolve those logical paths through the opened anchor.

Centralize the repeated sequence of:

- opening the run root
- executing work through scoped operations
- confirming final root identity
- closing the anchor

Publication, inspection, lifecycle inspection, and durability recovery must not implement platform details independently.

## Linux backend

Move the existing Linux filesystem behavior rather than redesigning it.

Preserve:

- one-component-at-a-time ordinary-directory opening
- no-follow child access
- bounded reads and listings
- exclusive file creation
- exact writes
- file synchronization
- directory synchronization
- no-replace committed materialization
- source cleanup ordering
- root replacement detection
- positive absence classification
- ancestor-not-directory classification

All Linux-specific behavior must remain internal to linux-operations.ts.

Do not add Darwin or Windows filesystem behavior.

## Backend selection

Capability reporting and backend selection must agree.

On Linux, the default backend must use the Linux implementation.

On an unsupported platform:

- opening a proof-publication root must fail with the existing platform-unsupported classification
- no publication directory or file mutation may occur
- inspection, publication, and recovery must preserve their current fail-closed results
- module loading itself must remain safe

Do not broaden the supported capability declaration.

## Behavioral preservation

Preserve all existing behavior for:

- ordinary publication
- publication reuse
- retained mutation handling
- committed candidate reuse
- exclusive current creation
- current read-back
- durability uncertainty
- durability settlement
- restart recovery
- pre-create authorization
- root replacement
- concurrent mutation outcomes
- internal observation events
- internal fault injection
- public authority resolution

Do not change artifact formats, canonical identities, reason strings, lifecycle classifications, publication ordering, or proof-authority rules unless a change is strictly required to preserve the same semantics through the new boundary.

## Tests

Add focused tests proving:

- platform-neutral modules contain no Linux descriptor-path implementation
- the Linux backend satisfies the operation contract used by the store
- root-scoped operations cannot escape the opened run root
- final root identity failure remains fail closed
- unsupported backend selection fails before mutation
- anchor closure remains idempotent
- operation injection used by current tests remains available
- the public index does not expose the Linux backend
- existing publication, inspection, recovery, durability, ownership, and attach tests remain green

Use real filesystem behavior for Linux boundary tests where practical. Do not replace existing adversarial filesystem tests with mocks.

## Implementation constraints

- Inspect existing symbols and callers before changing types.
- Reuse the existing containment, path construction, inspection, durability, and fault-injection mechanisms.
- Avoid compatibility wrappers that preserve obsolete Linux-shaped contracts.
- Avoid parallel abstractions that express the same operation twice.
- Keep naming specific to proof publication and filesystem capabilities.
- Keep modules cohesive and imports directional.
- Remove dead exports and obsolete helpers introduced by the old boundary.
- Do not perform unrelated CLI, packaging, documentation, or application behavior changes.

## Validation

Run and pass:

- npm run typecheck
- npm test
- npm run benchmark:proof-kernel
- npm run benchmark:supervisor
- git diff --check

Inspect the final diff for:

- accidental public exports
- remaining Linux details outside linux-operations.ts
- duplicated identity-comparison logic
- changed reason strings
- changed durability ordering
- unrelated edits

## Completion condition

The work is complete when Linux publication behavior is unchanged, unsupported systems still fail closed before mutation, and store and inspection code no longer know how the opened filesystem anchor is represented.
