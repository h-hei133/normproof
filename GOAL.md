# v2.8.3 Goal: Delivery Settlement Regression Closeout

Current task: close the remaining delivery settlement regression gaps before repair result intake.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages strictly in order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Keep the work narrow and reuse the existing supervisor, shutdown, lease, delivery, and fixture foundations.
Commit only after every final check passes.

## Product outcome

The completed lifecycle must guarantee:

attached child
→ lifecycle stdin observer remains active
→ run-mutating control operation begins
→ child settlement starts
→ operation settles or remains unconfirmed
→ ownership is released or retained correctly
→ no run mutation occurs after ownership cleanup

Starting disposal must not remove child-input protection before final child settlement.

Committed integration tests must lock the ownership and delivery behavior previously observed during the lifecycle exercise.

## Naming and content restrictions

During implementation, do not introduce the following temporary development wording into new file names, source identifiers, tests, runtime record ids, storage paths, or newly written product documentation:

- route
- 参考
- 学习
- names of unrelated repositories
- mvp
- milestone or release numbers

GOAL.md, release planning sections, required contract fields, historical records, and existing stable paths are exempt.

Use stable capability names rather than milestone names.
Do not rename existing stable paths solely for this task.
Honor existing structure and wording checks.
Do not create temporary planning documents.

## Global boundaries

- Preserve all public packet contracts and packet shapes.
- Preserve task, repair, delivery attempt, and delivery result record shapes.
- Preserve the existing manifest parser.
- Preserve RunInputs.
- Preserve proof core and proof engine behavior.
- Preserve verdict.json and ledger.json as proof-owned truth artifacts.
- Do not add repair result intake.
- Do not add post-work reconciliation.
- Do not add automatic task or repair delivery.
- Do not add automatic repair execution.
- Do not add a repair loop.
- Do not add completion claim handling.
- Do not add evidence admission.
- Do not add final checkpoint or final proof.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not treat packets, projections, leases, delivery records, diagnostics, session state, or child output as proof evidence.
- Do not add dependencies or package scripts.
- Do not add a terminal package, server, daemon, database, editor integration, or network service.
- Do not create another packet, lease, session, shutdown, operation, or delivery format.
- Do not duplicate existing lifecycle, lease, projection, canonical binding, path, JSON, ordering, or storage helpers.
- Do not build a general transaction, process management, event management, or scheduling framework.
- Keep adapters responsible for live child lifecycle, control settlement, stream observation, and presentation.
- Keep runtime responsible for validated canonical records and delivery history.
- Keep new files short, lowercase, stable, and kebab-case.

## Allowed changes

- GOAL.md only as unchanged task input
- src/adapters/cli-supervisor/**
- src/runtime/agent-delivery/**
- src/runtime/run-records/**
- test/adapters/cli-supervisor/**
- test/runtime/agent-delivery/**
- test/runtime/run-records/**
- test/fixtures/agent-delivery/**
- test/structure.test.ts
- test/docs/**
- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/normproof-v2-plan/**
- docs/runbooks/internal-supervisor.md

## Do not modify

- src/contracts/**
- src/core/**
- src/engine/**
- src/manifest/task-manifest.ts
- src/policy/**
- src/runtime/agent-task/**
- src/runtime/agent-repair/**
- src/runtime/agent-gate/**
- src/runtime/checkpoint/**
- src/runtime/verification/**
- src/runtime/check-run.ts
- src/runtime/sidecar-check-run.ts
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/dogfood/**
- benchmark expectations

## Stage 1: Final-Settlement Stdin Observer

Goals:

- Keep the child stdin lifecycle observer active until final child settlement.
- Prevent disposal from reopening the late-error failure window.
- Preserve immutable delivery outcomes.

Requirements:

- Do not remove the lifecycle stdin error observer when disposal merely begins.
- Disposal must:
  - become idempotent
  - stop new user input
  - request the existing controlled shutdown
  - close the readline interface
- Remove the stdin lifecycle observer only after the final shutdown outcome settles.
- Remove the observer on a launch path only when no attached child lifecycle remains.
- Keep the observer active while graceful close, normal termination, forced termination, operation settlement, or unconfirmed termination is pending.
- A late stdin error after disposal begins but before child settlement must:
  - remain handled
  - produce bounded diagnostic output
  - mark child input unavailable
  - not crash the supervisor
  - not alter an already stored sent, failed, or unknown delivery outcome
  - not create result.json after an unknown attempt
- Repeated dispose calls must not add or remove listeners more than once.
- Final settlement must leave no lifecycle stdin error observer.
- Preserve the existing write-specific listener behavior.
- Do not automatically resend or change packet history.

Required tests:

- Disposal begins while child remains alive and the stdin observer remains installed.
- A late stdin error after disposal begins does not crash.
- A late stdin error after disposal begins does not rewrite an unknown outcome.
- A late stdin error after disposal begins does not rewrite a sent outcome.
- Final child settlement removes the observer.
- Repeated disposal performs one shutdown and one final listener cleanup.
- Normal exit, signal exit, forced exit, and unconfirmed settlement preserve correct listener behavior.
- Diagnostic output contains no packet body, child output, raw diff, or secret fixture.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/packet-send.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/adapters/cli-supervisor/shutdown.test.ts
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before Stage 2.

## Stage 2: Ownership Settlement Integration Lock

Goals:

- Commit an end-to-end regression test for active operation settlement and ownership cleanup.
- Replace reliance on scratch exercise evidence for critical lifecycle guarantees.

Use the real internal attach wrapper and existing deterministic local child fixtures.

Requirements:

- Exercise the real sequence:
  - acquire ownership
  - attach child
  - begin explicit packet delivery
  - keep the child write in flight
  - trigger child close or controlled shutdown
  - observe the lease while the operation remains active
  - settle the delivery operation
  - observe final ownership cleanup
- Confirm the lease remains present while the active run-mutating operation is unsettled.
- Confirm ownership cleanup occurs only after the operation settles.
- Confirm no process record is written after successful lease release.
- Confirm a post-release packet send fails with lease_missing before attempt creation.
- Confirm the delivery record count remains unchanged after post-release rejection.
- Confirm operation_settlement_unconfirmed retains the lease.
- Confirm a second attach is rejected while retained ownership remains.
- Confirm normal operation settlement releases the lease.
- Confirm wait, exit, child close, and dispose remain idempotent.
- Use deterministic synchronization rather than arbitrary sleep where possible.
- Do not depend on scratch files, external agents, network access, or machine-specific paths.
- Remove all generated run data through test cleanup.

Suggested location:

- focused additions to internal-attach.test.ts
- or one focused test file under test/adapters/cli-supervisor when separation improves clarity

Required tests:

- Active delivery blocks ownership cleanup until settlement.
- Operation settlement releases ownership exactly once.
- Unconfirmed operation settlement retains ownership.
- Post-release send writes no attempt or result.
- Retained ownership blocks another attach before child spawn.
- Repeated settlement signals do not cause duplicate cleanup.
- Test cleanup leaves no generated workspace data.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/internal-attach.test.ts
- npm test -- test/adapters/cli-supervisor/shutdown.test.ts
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 3.

## Stage 3: Projection Fixture Binding Lock

Goals:

- Prove that committed projection fixtures are accepted by real canonical delivery binding.
- Keep projection compatibility tests aligned with durable delivery restoration.

Requirements:

- Reuse the committed task and repair packet fixtures.
- Reuse the committed packet hashes, projection hashes, and byte sizes.
- Store validated canonical task data in a temporary run.
- Create a task delivery attempt using the committed fixture values.
- Load the attempt through loadBoundDeliveryRecords.
- Confirm the task fixture delivery binds successfully.
- Build the required checkpoint, gate, and repair storage needed for the repair fixture.
- Create a repair delivery attempt using the committed fixture values.
- Load the attempt through loadBoundDeliveryRecords.
- Confirm the repair fixture delivery binds successfully.
- Confirm attempt-only fixture records remain unknown.
- Confirm a matching sent result remains sent after binding.
- Confirm one changed fixture hash fails closed.
- Confirm one changed fixture byte size fails closed.
- Do not weaken existing packet or projection validation.
- Do not alter current projection bytes.
- Do not add a public projection format field.
- Keep fixtures free of meta records, lease data, output, raw diff, and secrets.

Required tests:

- Committed task fixture passes real stored canonical binding.
- Committed repair fixture passes real stored canonical binding.
- Fixture attempt-only outcome remains unknown.
- Fixture sent outcome remains sent.
- Changed packet hash fails closed.
- Changed projection hash fails closed.
- Changed byte size fails closed.
- Production builders still reproduce all committed fixture bytes and hashes.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/projection-fixtures.test.ts
- npm test -- test/runtime/agent-delivery/delivery-binding.test.ts
- npm test -- test/runtime/agent-delivery/
- npm test -- test/structure.test.ts

Stop after these checks pass.
Read GOAL.md again before Stage 4.

## Stage 4: Settlement Bound Validation

Goals:

- Validate the internal control-operation settlement interval.
- Keep shutdown timing finite and deterministic.

Requirements:

- Add one narrow validation helper for the internal operation settlement interval.
- Require a finite positive safe integer.
- Add a conservative hard internal ceiling.
- Preserve the existing default unless a proven defect requires adjustment.
- Do not expose a new CLI or public configuration option.
- Validate before child spawn or before the value is first used.
- Invalid values must fail in a controlled way.
- Invalid values must not leave timers, listeners, child processes, leases, or run records.
- Reuse the same validated value for every operation settlement wait in the session.
- Keep child write deadline validation separate.
- Do not build a general timeout configuration system.

Required tests:

- Default value is accepted.
- Positive value below the ceiling is accepted.
- Zero, negative, fractional, infinite, NaN, unsafe, and oversized values are rejected.
- Rejected configuration starts no child.
- Rejected configuration leaves no timer or listener.
- Valid operation timeout still produces operation_settlement_unconfirmed when work remains unsettled.
- Existing shutdown timings remain unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/shutdown.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before documentation and final validation.

## Version Plan Alignment

Update the active development plan so it clearly records:

- v2.8 controlled packet delivery completed
- v2.8.1 delivery consistency closeout completed
- v2.8.2 delivery lifecycle settlement completed
- v2.8.3 delivery settlement regression closeout completed after this task
- v2.9 repair result intake and single reconciliation is next
- v2.10 bounded repair loop is planned
- v2.11 completion claim and proof preview is planned
- v2.12 final proof is planned

Remove obsolete expanded descriptions of early completed work from the active current-and-next section.

Keep concise historical version rows where they still help explain the product line.

Version numbers are allowed only in GOAL.md and release planning sections.
Do not introduce version numbers into source names, test names, runtime ids, storage paths, product commands, or capability identifiers.

## Documentation Alignment

Update active material to state:

- the stdin lifecycle observer remains active until final child settlement.
- starting disposal does not remove child-input error protection.
- ownership cleanup waits for active run-mutating control work.
- unconfirmed operation settlement retains ownership.
- committed integration tests lock no-write-after-release behavior.
- projection fixtures pass real canonical delivery binding.
- internal operation settlement timing is finite and validated.
- controlled packet delivery is closed after this task.
- repair result intake and single reconciliation are next.
- automatic repair, repair loops, completion claims, evidence admission, proof preview, and final proof remain unimplemented.
- direct-child ownership and line-oriented terminal limitations remain documented.
- verdict.json and ledger.json remain proof-owned truth artifacts.

Update only where needed:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- active terminal supervisor and development plan documents
- docs/runbooks/internal-supervisor.md

Do not create or rewrite dogfood records for this small closeout.

## Final Validation

Run:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Completion requirements:

- Confirm every stage was completed in order.
- Confirm GOAL.md was read again before every new stage.
- Confirm GOAL.md was not edited after work began.
- Confirm disposal does not remove the stdin observer before final child settlement.
- Confirm late stdin errors remain handled during disposal and shutdown.
- Confirm delivery outcomes remain immutable after settlement.
- Confirm ownership cleanup waits for active run-mutating operations.
- Confirm operation settlement uncertainty retains ownership.
- Confirm post-release sends create no process records.
- Confirm committed task and repair fixtures pass real canonical binding.
- Confirm operation settlement timing is finite and validated.
- Confirm the active development plan records v2.8.3 and the next versions.
- Confirm public packet and process-record shapes remain unchanged.
- Confirm proof core and engine behavior remain unchanged.
- Confirm package scripts and dependencies remain unchanged.
- Confirm no repair result intake was added.
- Confirm no post-work reconciliation was added.
- Confirm no automatic repair or repair loop was added.
- Confirm no completion claim was processed.
- Confirm no evidence was admitted.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Commit all completed changes after every final check passes.
