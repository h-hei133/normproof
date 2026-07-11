# v2.8.2 Goal: Delivery Lifecycle Settlement

Current task: close the remaining child-input and ownership settlement gaps before repair result intake.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages strictly in order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Keep the work narrow and reuse existing lifecycle and delivery foundations.
Commit only after every final check passes.

## Product outcome

The completed delivery lifecycle must guarantee:

active owned session
→ one serialized control operation
→ bounded packet write
→ sent, failed, or unknown outcome
→ completed or quarantined child-input state
→ operation settlement
→ child settlement
→ ownership cleanup

Ownership must not be released while a run-mutating control operation can still write process records.

An unknown packet write must quarantine further input to the current child without changing the durable outcome to sent or failed.

## Naming and content restrictions

During implementation, do not introduce the following temporary development wording into new file names, source identifiers, tests, runtime record ids, storage paths, or newly written product documentation:

- route
- 参考
- 学习
- names of unrelated repositories
- mvp
- milestone or release numbers

GOAL.md, release planning sections, required contract version fields, historical records, and existing stable paths are exempt.

Use stable capability names rather than milestone names.
Do not rename existing stable paths solely to satisfy this task.
Honor all existing structure and wording checks.

## Global boundaries

- Preserve all public packet contracts and packet shapes.
- Preserve existing task, repair, delivery attempt, and delivery result record shapes.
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
- Do not treat packets, projections, leases, session state, delivery records, child writes, diagnostics, or child output as proof evidence.
- Do not add dependencies or package scripts.
- Do not add a terminal package, server, daemon, database, editor integration, or network service.
- Do not create another packet, delivery, lease, session, or shutdown format.
- Do not duplicate packet validation, projection, canonical binding, lease validation, path safety, JSON storage, ordering, or shutdown helpers.
- Do not build a general transaction, scheduler, process manager, or stream framework.
- Keep adapters responsible for live child state, control serialization, lifecycle settlement, and presentation.
- Keep runtime responsible for validated canonical records and delivery history.
- Keep new files short, lowercase, stable, and kebab-case.
- Do not create temporary planning documents.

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
- docs/dogfood/runs/**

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
- existing historical dogfood records
- benchmark expectations

## Stage 1: In-Flight Control Operation Settlement

Goals:

- Prevent ownership cleanup while a control operation can still mutate run records.
- Coordinate child settlement with the currently executing serialized control action.
- Keep the mechanism narrow and local to the supervisor lifecycle.

Requirements:

- Reuse the existing serialized control command chain.
- Track at most one active control operation for the attached session.
- Treat checkpoint, verification, gate, repair creation, and packet delivery as run-mutating control operations.
- Do not treat status or exit as run-mutating operations.
- Register the active operation before invoking its adapter or runtime action.
- Clear the active operation only after all action writes and session updates settle.
- When child settlement begins:
  - stop accepting new user input
  - abort the active delivery write through the existing settlement signal
  - allow the current operation a bounded interval to settle
  - do not release ownership before the operation settles
- If the operation settles within the bound, continue normal child settlement and ownership cleanup.
- If the operation cannot be confirmed settled:
  - return operation_settlement_unconfirmed
  - retain ownership
  - return a failed session and nonzero command status
  - do not claim that run mutation has stopped
- Do not start a second shutdown sequence.
- Keep wait and dispose idempotent.
- Do not allow process-record writes after successful ownership cleanup.
- Preserve the existing command serialization order.
- Do not add a general operation registry.

Suggested ownership:

- focused changes to supervisor.ts
- focused changes to shutdown or session lifecycle helpers
- one small helper only when it reduces lifecycle duplication

Required tests:

- Child close during an active delivery waits for delivery settlement before cleanup.
- Child close before attempt creation prevents a new attempt.
- Child close after attempt creation permits the controlled failed or unknown outcome to settle before cleanup.
- Confirmed operation settlement permits normal lease release.
- Unconfirmed operation settlement retains the lease.
- No process-record write occurs after lease release.
- Repeated child close, exit, and dispose events start one settlement sequence.
- Status remains available only while input has not entered quarantine.
- Existing checkpoint, verification, gate, repair, and delivery order remains unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 2.

## Stage 2: Persistent Child Input Error Handling

Goals:

- Prevent late child-input errors from becoming unhandled process errors.
- Keep delivery outcomes immutable after they settle.
- Preserve diagnostic visibility without inventing a new durable truth surface.

Requirements:

- Install one lifecycle-level error observer on child stdin immediately after spawn.
- Keep the observer active for the entire attached child lifecycle.
- Remove it only after final child settlement and listener cleanup.
- A write-specific error listener may coexist only when both listeners are safe and deterministic.
- A late error after sent, failed, or unknown must not change the stored delivery outcome.
- A late error after unknown must not create result.json.
- A late error must not throw an unhandled EventEmitter error.
- Record or display a compact diagnostic message without storing raw stream content.
- Mark child input unavailable after a stdin error.
- Abort any active packet write when the error occurs.
- Do not automatically resend the packet.
- Do not automatically execute shutdown unless existing lifecycle safety requires it.
- Preserve existing child process error and close handling.
- Keep diagnostics non-proof.

Required tests:

- A late stdin error after unknown does not crash.
- A late stdin error after unknown does not create result.json.
- A late stdin error does not rewrite unknown to failed.
- A late stdin error after sent does not rewrite sent.
- A stdin error during an active write produces one deterministic outcome.
- The lifecycle observer and write-specific observer do not double-settle.
- Listener cleanup leaves no stdin error observer after child settlement.
- Diagnostic output contains no packet body, child output, or secret fixture.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/packet-send.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/

Stop after these checks pass.
Read GOAL.md again before Stage 3.

## Stage 3: Unknown Session Quarantine

Goals:

- Prevent new child input after an uncertain packet write.
- Permit safe inspection and controlled exit.
- Allow a later attached session to make a new explicit decision.

Requirements:

- Add an in-memory child-input state with stable capability wording.
- Keep this state separate from durable delivery records.
- A newly attached session starts with child input available unless another lifecycle condition closes it.
- Restoring an old unknown delivery record must not automatically quarantine the newly attached child.
- A write_outcome_unknown result must quarantine the current child input immediately.
- While quarantined, permit only:
  - /np status
  - /np exit
- While quarantined, reject:
  - ordinary agent input
  - task send
  - repair send
  - checkpoint
  - verification
  - gate
  - repair creation
  - unknown control commands
- Rejections must not write run records or child input.
- Status output must show that current child input is uncertain and quarantined.
- Status output must explain that partial packet input cannot be ruled out.
- Exit must remain usable and must use the existing controlled shutdown path.
- Do not automatically terminate the child when quarantine begins.
- Do not clear quarantine within the same attached child session.
- A later session may explicitly retry according to existing canonical history and session-scoped duplicate rules.
- Do not alter delivery attempt or result record shapes.

Required tests:

- Unknown delivery quarantines the current session.
- Ordinary input after unknown is not written to the child.
- Another packet send after unknown is rejected before attempt creation.
- Checkpoint, verification, gate, and repair commands after unknown write no records.
- Status remains available after unknown.
- Exit remains available after unknown.
- Quarantine survives later child stream events within the same session.
- Reattach restores the unknown delivery summary but starts with a usable new child input state.
- A later session may explicitly retry the packet.
- Quarantine state remains non-proof and is not stored as proof truth.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 4.

## Stage 4: Projection Compatibility Lock

Goals:

- Treat current deterministic projection bytes as a durable compatibility surface.
- Detect accidental formatting changes before they invalidate stored delivery history.

Create stable fixtures under:

- test/fixtures/agent-delivery/task-packet.json
- test/fixtures/agent-delivery/task-projection.txt
- test/fixtures/agent-delivery/repair-packet.json
- test/fixtures/agent-delivery/repair-projection.txt
- test/fixtures/agent-delivery/projection-hashes.json

Requirements:

- Use validated canonical packets in the fixtures.
- Required contract version fields are allowed.
- Lock the complete projection bytes.
- Lock the packet hash.
- Lock the projection hash.
- Lock the projection byte size.
- Confirm exactly one trailing newline.
- Confirm stable header text and canonical JSON formatting.
- Confirm the fixture projections contain no task meta, repair meta, lease data, child output, raw diff, command output, or secrets.
- Production projection builders must reproduce the fixtures exactly.
- Do not add a format id to public packets.
- Do not change current projection output in this task unless required to correct a proven defect.
- Document that future projection changes require an explicit compatibility design rather than silently changing the builder.
- Keep hashes as integrity checks, not authenticated proof.

Required tests:

- Task projection exactly equals the committed task projection fixture.
- Repair projection exactly equals the committed repair projection fixture.
- Task packet and projection hashes match the committed hash fixture.
- Repair packet and projection hashes match the committed hash fixture.
- Byte sizes match the committed hash fixture.
- Any header, whitespace, field, or newline change fails the fixture test.
- Canonical binding accepts the committed fixtures.
- Projection fixtures contain no prohibited raw content.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/contracts/v2-agent-protocol.test.ts
- npm test -- test/structure.test.ts

Stop after these checks pass.
Read GOAL.md again before Stage 5.

## Stage 5: Ownership Confirmation Alignment

Goals:

- Align live ownership confirmation with lease acquisition semantics.
- Keep the correction read-only and narrow.

Requirements:

- Confirm the durable lease host name equals the current host during live ownership confirmation.
- Return a specific host mismatch reason.
- A host mismatch must prevent delivery before attempt creation.
- Preserve all existing token, run, session, owner process, child marker, and child process checks.
- Do not rewrite or refresh the lease.
- Do not add an ownership bypass.
- Keep another-host ownership fail closed.

Required tests:

- Matching host permits confirmation.
- Another host fails live confirmation.
- Host mismatch creates no delivery attempt.
- Host confirmation performs no lease write.
- Existing ownership confirmation tests remain valid.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/session-lease.test.ts
- npm test -- test/adapters/cli-supervisor/packet-send-records.test.ts
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before documentation and final validation.

## Lifecycle Exercise

Run one controlled internal lifecycle exercise using a deterministic local child fixture.

The exercise must demonstrate:

- explicit task packet send begins
- child input applies backpressure
- write deadline produces unknown
- the delivery remains attempt-only
- current child input enters quarantine
- ordinary input is rejected
- another send is rejected
- status remains available
- exit remains available
- a late stdin error is handled without process failure
- ownership cleanup waits for the active control operation
- no run record is written after lease release
- a later attach restores unknown history without carrying the old quarantine
- the later session can make a new explicit retry decision
- no proof artifacts are written

Create:

- docs/dogfood/runs/2026-07-11-delivery-lifecycle-settlement.md

The record must contain only actual observed results.
Do not include raw packet bodies, raw child output, credentials, machine-specific paths, or local configuration.
Remove generated run data before commit.

## Version Plan Alignment

Update the active development plan so the version line clearly records:

- v2.8 controlled packet delivery completed
- v2.8.1 delivery consistency closeout completed
- v2.8.2 delivery lifecycle settlement completed after this task
- v2.9 repair result intake and single reconciliation is next
- v2.10 bounded repair loop is planned
- v2.11 completion claim and proof preview is planned
- v2.12 final proof is planned

Replace the obsolete immediate work list with the current and next capability sequence.

Version numbers are allowed in the release planning section only.
Do not introduce version numbers into source names, test names, runtime ids, storage paths, product commands, or capability identifiers.

## Documentation Alignment

Update active material to state:

- ownership cleanup waits for active run-mutating control work.
- unconfirmed control settlement retains ownership.
- child stdin has a lifecycle-level error observer.
- a write outcome of unknown quarantines the current child input.
- quarantine allows status and exit only.
- a later attached session does not inherit the old live quarantine.
- projection bytes, hashes, and sizes are compatibility-locked.
- controlled packet delivery is complete after this task.
- repair result intake and single reconciliation are the next capability.
- automatic repair, repair loops, completion claims, evidence admission, and final proof remain unimplemented.
- direct-child ownership and line-oriented terminal limitations remain documented.
- verdict.json and ledger.json remain proof-owned truth artifacts.

Update:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- active terminal supervisor, protocol, and development plan documents
- docs/runbooks/internal-supervisor.md

Do not rewrite historical release or dogfood records.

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
- Confirm ownership is not released while a run-mutating control operation can still write.
- Confirm unconfirmed operation settlement retains ownership.
- Confirm late child-input errors cannot crash the supervisor.
- Confirm settled delivery outcomes cannot be rewritten by late stream events.
- Confirm unknown delivery quarantines the current child input.
- Confirm only status and exit remain available during quarantine.
- Confirm a later attach does not inherit the old live quarantine.
- Confirm projection bytes, hashes, and byte sizes are compatibility-locked.
- Confirm live ownership includes host confirmation.
- Confirm the active development plan records the current version line and next versions.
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
