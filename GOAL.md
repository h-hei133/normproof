# Repair Control Advancement Acceptance

## Objective

Complete acceptance of the runtime-owned repair-control advancement core before Supervisor command integration.

Strengthen operation-level coverage, remove avoidable public and module-boundary risks, and preserve the existing one-generation, canonical-record, fail-closed behavior.

Do not add Supervisor commands or implement later capabilities.

## Runtime structure

Keep the existing production inventory:

src/runtime/repair-control/advancement/index.ts
src/runtime/repair-control/advancement/start.ts
src/runtime/repair-control/advancement/advance.ts

Do not add or move production files.

Make advancement/index.ts a pure public export entry. Implementation modules must not import runtime values from it.

Remove the current runtime import cycle without introducing another shared utility layer. Small immutable proof flags may be kept locally rather than creating a new abstraction.

## Stable operation boundary

Keep these root operations:

- startRepairControl
- advanceRepairControl
- approveRepairControl
- stopRepairControl
- validateRepairControlPolicy

Keep internal states, events, records, committed heads, canonical records, transition functions, storage, admission, and mutation internals hidden.

Narrow safe result fields to existing bounded unions:

- state kinds use the existing repair-control state-kind union;
- intent kinds use the existing action-intent kind union;
- statuses and settlement fields remain explicit unions.

Do not expose arbitrary strings where an existing closed union provides the authority.

Remove caller-controlled timestamps from the stable operation inputs.

Production operations must capture current time internally. Preserve deterministic tests through a narrow internal time seam in the existing advancement modules that is not re-exported by the repair-control root entry.

Adapters must not provide workflow timestamps.

## Read-only adapter boundary

Use the stable repair-control root entry for high-level operations and policy validation.

Keep the existing durable projector read-only. It may consume only the exact observation and type modules required for projection.

Strengthen repository guards so adapter imports cannot expand beyond:

- the stable root entry for high-level operations and validation;
- the existing observation module for read-only observation;
- type-only imports required for projection.

Adapters must remain unable to import or name transition events, states, committed heads, transition records, restoration, stores, admission, bindings, commit internals, or canonical selectors.

Do not add another facade or public entry file.

## Operation-level acceptance

Extend focused runtime coverage for the complete high-level operation chain rather than relying only on pure-transition tests.

### Stop behavior

Verify stopRepairControl from every non-terminal state:

- initialized
- needs_repair
- approval_required
- delivery_ready
- waiting_for_result
- reconciliation_required

Each case must commit exactly one generation, preserve the active round, produce operator_stopped, and leave terminal loops immutable.

### Approval pause

When the restored state is approval_required, advanceRepairControl must:

- return approval_required;
- commit no transition;
- preserve the committed sequence;
- expose no executed intent or proof claim.

Approval must still commit exactly one generation, with elapsed-limit priority preserved.

### Delivery outcomes

Verify high-level advancement for all canonical delivery outcomes:

- sent maps to succeeded;
- failed maps to failed;
- attempt without result maps to unknown.

Each outcome must use the existing bound delivery history and existing transition semantics.

### Reconciliation outcomes

Verify high-level canonical reconciliation advancement for:

- needs_repair and future-round creation;
- completion_candidate;
- blocked stop;
- failed stop;
- maximum verification-duration stop;
- repeated Gate decision stop;
- no-progress stop;
- maximum-round stop.

Validate the committed transition, resulting round, counters, stop reason, safe result, and full restoration.

Do not recreate reconciliation calculations in tests when existing fixtures and builders can produce the canonical records.

### Canonical failures

Add operation-level negative coverage proving fail-closed behavior for representative cases:

- repair not bound to the active source Gate;
- delivery not bound to the active repair packet;
- RepairResult not bound to the active delivery or round;
- partial or invalid RepairResult storage;
- reconciliation not bound to the current result;
- missing reconciliation verification accounting;
- invalid canonical store layout.

Invalid durable data must return failed, not not_ready, and must not commit a repair-control transition.

A genuinely absent prerequisite may return not_ready with zero mutation.

### Concurrency

Add concurrent start coverage.

For simultaneous startRepairControl calls on the same run:

- durable storage must contain one loop and one sequence-zero generation only;
- no caller may create a second loop;
- a reused or losing operation must not falsely report a fresh durable commit;
- recovery and release-settlement facts must reflect the existing initialization semantics.

Retain the existing stale-head advancement test and confirm no automatic retry occurs.

## Test organization

Keep the existing advancement test focused on normal lifecycle behavior.

If needed, add at most one test file under test/runtime/repair-control for failure, terminal, and concurrency acceptance. Use a short responsibility-based filename.

Reuse existing fixtures, canonical stores, lifecycle builders, admission, restoration, and transition assertions. Do not create another test framework or duplicate complete lifecycle setup.

Update facade, repository-boundary, manifest, preflight, and documentation tests only where required by the boundary corrections.

## Documentation

Update current documentation only when needed to reflect:

- stable operations no longer accept caller-controlled timestamps;
- runtime advancement acceptance is complete;
- Supervisor commands remain unimplemented;
- intents remain unexecuted;
- automatic advancement, intent settlement, completion claims, and proof remain unimplemented.

Keep manual Supervisor advancement planned in the active product table.

## Scope

Do not add or modify:

- Supervisor command parsing, handling, output, or mutation classification;
- child input behavior;
- state, event, intent, counter, or policy semantics;
- record formats or storage layout;
- observation or admission algorithms;
- process-record contracts;
- proof contracts;
- package scripts, dependencies, or benchmark expectations.

Do not optimize the existing observation plus restoration sequence in this task unless a failing acceptance test proves a correctness defect.

Do not add another state machine, store, lock, transaction, recovery system, projector, clock service, workflow framework, polling mechanism, or retry loop.

## Validation

Run:

- focused advancement lifecycle tests;
- focused advancement failure, terminal, and concurrency tests;
- focused manifest and preflight tests;
- focused facade and repository-boundary tests;
- focused documentation tests;
- npm run typecheck;
- npm test;
- npm run benchmark:run;
- npm run benchmark:cross-domain;
- git diff --check;
- git diff --cached --check.

Inspect the final diff and confirm:

- advancement/index.ts is export-only;
- stable inputs contain no caller-provided time;
- every successful operation commits at most one generation;
- all non-terminal stop states are covered;
- canonical failures cannot become not_ready;
- no intent is executed;
- no adapter gains transition authority;
- no Supervisor command is added;
- no proof artifact is written;
- no parallel mechanism is introduced.

After pushing, verify GitHub Actions and report the exact run identifier and result.

GOAL.md may be committed. After every required check passes, commit and report modified files, corrected boundaries, added acceptance coverage, validation results, remaining risks, and commit identifier.
