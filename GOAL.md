# Repository Structure Boundary Hardening

## Objective

Improve repository clarity before the next capability is implemented.

This task is a behavior-preserving structural refactor. Tighten module boundaries, reduce active documentation history, organize governance tests by responsibility, and prevent the completed repair-control foundation from becoming a growing flat subsystem.

Use the smallest coherent changes. Do not redesign working runtime mechanisms.

## Required work

### Clean the active product line

Update the compact active product table so it contains only product capability entries.

Remove all internal closeout and patch entries from the active table. Preserve historical details only in existing historical material.

Keep the completed repair-control foundation and the planned capability sequence unchanged.

Update documentation tests so internal closeout entries cannot return to the active table.

### Make STRUCTURE.md current-only

Reduce STRUCTURE.md to current repository truth:

- directory purpose;
- dependency direction;
- public artifact names;
- stable structure rules;
- current inventory;
- explicitly approved current exceptions.

Move completed cleanup narratives and historical ordering into one document under:

docs/archive/implementation-history/structure/README.md

Preserve historical meaning during the move. Link the new history location from the existing implementation-history index.

Remove inaccurate claims that contradict executable structure tests. In particular, the active document must not claim that no flat-directory exceptions exist while explicit exceptions remain.

Do not move unrelated documentation or rewrite archive packages.

### Tighten the repair-control facade

Replace wildcard exports in src/runtime/repair-control/index.ts with explicit exports.

The stable root facade may expose only:

- types and constants required by current external source consumers;
- read-only observation operations;
- complete initialization, complete generation-bound transition commit, and restoration operations.

The root facade must not expose pure transition execution, arbitrary workflow event construction, durable record internals, low-level admission, layout, binding, measurement, settlement, or commit internals unless an existing external source consumer proves that a specific type is required.

Update source imports to use the narrowest appropriate entry. Internal repair-control source and focused tests may import focused internal modules directly.

Adapters must not:

- invoke the pure transition function;
- construct arbitrary repair-control workflow events;
- import internal mutation modules;
- interpret durable transition records;
- decide the next workflow state.

Add executable boundary tests that lock the root facade and reject these adapter dependencies.

Do not create another public facade file or another abstraction layer.

### Freeze the repair-control root

Do not move the completed repair-control implementation files.

Do not split model.ts, transition.ts, observation.ts, restoration.ts, admission.ts, or commit.ts.

Do not add new source files directly under src/runtime/repair-control.

Document and test that future orchestration capabilities must use responsibility-based subdirectories rather than increasing the flat root allowance. Do not create empty future directories in this task.

Do not change any repair-control state, event, transition, identity, storage, admission, restoration, observation, settlement, or proof behavior.

### Separate repository governance tests

Reduce test/structure.test.ts to current source layout, grouping, flat-directory limits, dependency direction, and public artifact path checks.

Move documentation hierarchy and structure-history assertions into one focused file under test/docs.

Move naming, forbidden dependency, proof-boundary, and facade guards into one focused file under test/guard.

Create no more than these two new test files. Move existing assertions rather than duplicating them.

Keep test ownership clear:

- test/structure.test.ts owns present directory shape;
- test/docs owns documentation and history placement;
- test/guard owns prohibited dependencies and semantic boundaries.

### Preserve product boundaries

Do not add or modify:

- supervisor commands;
- repair-control advancement;
- intent settlement;
- intent execution;
- automatic repair;
- completion-claim intake;
- proof preview;
- final proof publication;
- process-record formats;
- storage layouts;
- public proof contracts;
- dependencies;
- package scripts;
- benchmark expectations.

No production behavior may change.

## Scope control

Every changed line must serve one of these purposes:

- active product-line cleanup;
- current structure documentation;
- historical structure relocation;
- repair-control facade narrowing;
- repository boundary enforcement;
- governance test responsibility separation.

Do not perform broad formatting, opportunistic cleanup, file renaming, or unrelated refactoring.

Expected changes are limited to:

- GOAL.md;
- STRUCTURE.md;
- the compact product plan;
- the implementation-history index and one structure-history document;
- src/runtime/repair-control/index.ts;
- imports required by the narrowed facade;
- structure, documentation, guard, and facade tests.

## Validation

Run:

- focused repair-control facade tests;
- focused structure tests;
- focused documentation tests;
- focused guard tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Audit the final diff and confirm:

- no product behavior changed;
- no repair-control implementation file moved;
- no additional abstraction or facade was created;
- no root repair-control source file was added;
- wildcard repair-control exports are gone;
- adapters cannot access transition authority;
- active structure documentation contains current truth only;
- historical structure detail remains discoverable;
- governance tests are moved rather than duplicated;
- active product planning contains no internal closeout entries;
- the worktree is clean after commit.

GOAL.md may be committed with the implementation.

After every required check passes, commit the complete structural refactor and report modified files, moved responsibilities, facade changes, validation results, complexity audit, remaining risks, and commit identifier.
