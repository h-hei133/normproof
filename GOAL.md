# Repository Structure and Input Safety Cleanup

## Objective

Clean the current Supervisor implementation without changing product behavior, command semantics, durable record formats, proof authority, public output fields, or benchmark meaning.

This work must remove accumulated patch artifacts, consolidate duplicated external-file safety logic, strengthen repository guards, and bring active documentation into agreement with the implemented system.

## Module Hygiene

Clean module organization across the touched Supervisor files.

Requirements:

- move every import to the module header;
- remove unused imports, fields, paths, and result data;
- preserve dependency direction and stable public entry points;
- add a lightweight executable guard that rejects imports appearing after executable declarations;
- add runtime agent-completion files to the existing process-record and proof-artifact boundary checks;
- do not introduce a formatter, linter dependency, broad style framework, or unrelated repository-wide rewrite.

## Structured Input Reader

Create one narrow adapter-owned primitive for bounded structured input file access.

Use a focused location under:

- src/adapters/cli-supervisor/structured-input/

The primitive owns only:

- safe relative path validation;
- workspace path-policy validation;
- physical containment;
- regular non-symlink file validation;
- fixed byte limits;
- file identity checks before and after reading;
- replacement detection;
- one bounded exact-byte read;
- exact-byte hashing;
- safe handle cleanup;
- stable mechanical failure categories.

RepairResult and CompletionClaim readers must reuse this primitive while retaining their own:

- protocol validator;
- domain-specific result type;
- reason mapping;
- public message policy;
- byte-limit constant when required.

Bring repair-result reading to the same replacement-detection standard as completion-claim reading.

Remove the unused repair-result source path from its result contract and consumers.

A file-handle cleanup failure must return a stable failed result rather than reject outside the declared result union.

Do not create a generic intake framework, generic process-record store, automatic retry, polling, rollback, lock, transaction, mutable index, or new durable state.

## Supervisor Diagnostics

Add precise missing-result errors for:

- controlled execution;
- bounded advancement;
- repair reconciliation.

Do not reuse repair packet or repair result diagnostics for unrelated operations.

Keep malformed command ordering, ownership confirmation, serialization, quarantine, one-finalizer behavior, mutation accounting, and proof flags unchanged.

Do not redesign the command pipeline in this task.

## Test Structure

Extract one shared durable completion-candidate fixture for runtime and Supervisor tests.

The fixture must:

- build canonical durable process records only;
- remain independent of Supervisor process spawning;
- allow Supervisor tests to add their own manifest and child process;
- avoid production-only injection points.

Add focused coverage for:

- import placement;
- agent-completion proof boundary;
- both domain readers using the shared bounded reader;
- path policy, physical containment, symlink, size, replacement, read, and cleanup failures;
- unchanged hashes and protocol validation;
- repair-result output compatibility after removing source path;
- exact operation-specific missing-result diagnostics;
- unchanged ownership, serialization, quarantine, finalizer, durable projection, and proof flags.

## Documentation

Update active documentation to describe the current implementation consistently.

Requirements:

- remove the stale statement that automatic bounded advancement is unimplemented;
- distinguish the current direct internal Supervisor command from the future stable entry;
- complete the documented process-record storage layout, including repair results, reconciliation, repair control, and completion claims;
- keep evidence admission, proof evaluation, verdict, ledger, final proof summary, and the public stable entry outside the Supervisor capability;
- consolidate current-capability negative assertions so stale implementation claims are checked in one clear documentation test;
- keep detailed historical implementation material outside active architecture descriptions.

GOAL.md becomes the active cleanup goal and may be committed.

## Scope Boundaries

Do not change:

- command names or arguments;
- repair-control state, event, intent, transition, policy, sequence, or head formats;
- CompletionClaim or RepairResult protocols;
- process-record identities or storage layouts;
- session status keys;
- public result fields or established reason meanings;
- Proof Kernel contracts or proof artifacts;
- package dependencies or scripts;
- benchmark totals, cases, or generated meaning.

Do not begin typed command-pipeline restructuring, durable snapshot restructuring, session-state restructuring, evidence admission, proof handoff, or final proof work.

## Validation

Run focused tests for the shared reader, domain readers, Supervisor diagnostics, guards, fixtures, and documentation.

Then run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Review the final diff and confirm:

- duplicated file-safety mechanics were removed;
- domain-specific validation and messages remain separate;
- no command or durable behavior changed;
- no proof authority was introduced;
- no new dependency or broad abstraction was added;
- active documentation matches the implementation;
- existing tests and benchmarks remain unchanged in meaning.

After all checks pass, commit and push, inspect GitHub Actions, and report the commit, run identifier, modified files, reused primitives, guard coverage, documentation changes, validation results, and remaining risks.
