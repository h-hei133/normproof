# v2.8.1 Goal: Delivery Consistency Closeout

Current task: close the remaining packet delivery consistency gaps before repair result intake.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages strictly in order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Commit only after every final check passes.

## Product outcome

The completed delivery flow must guarantee:

validated canonical packet
→ confirmed current session ownership
→ canonical delivery history binding
→ bounded child input attempt
→ sent, failed, or unknown outcome
→ durable non-proof process records

A sent result means only that the child input write completed without a reported error.

An unknown result means the write outcome cannot be determined and must never be treated as sent or failed.

## Naming and content restrictions

During implementation, do not introduce the following temporary development wording into new file names, source identifiers, tests, runtime records, storage paths, or newly written product documentation:

- route
- 参考
- 学习
- names of unrelated repositories
- mvp
- milestone or release numbers

GOAL.md, existing stable paths, required contract version fields, historical records, and release planning sections are exempt.

Use stable capability names rather than milestone names.

Honor all existing structure and wording tests.

## Global boundaries

- Preserve all public packet contracts and packet shapes.
- Preserve the existing manifest parser.
- Preserve RunInputs.
- Preserve proof core and proof engine behavior.
- Preserve verdict.json and ledger.json as proof-owned truth artifacts.
- Do not add repair result intake.
- Do not add post-work reconciliation.
- Do not add automatic task or repair delivery.
- Do not add automatic repair execution.
- Do not add completion claim handling.
- Do not add evidence admission.
- Do not add final checkpoint or final proof.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not treat packets, projections, leases, delivery records, child writes, child output, acknowledgements, or process records as proof evidence.
- Do not add dependencies or package scripts.
- Do not add a terminal package, server, daemon, database, editor integration, or network service.
- Do not create another task packet, repair packet, lease, or delivery format.
- Do not duplicate packet validation, hashing, projection, lease, path, JSON, ordering, revision, checkpoint, gate, or repair helpers.
- Do not build a general messaging, locking, or stream management framework.
- Keep adapters responsible for command input, live child streams, lifecycle state, and presentation.
- Keep runtime responsible for validated packet state, delivery eligibility, canonical binding, and process records.
- Keep policy responsible for repair decisions.
- Keep new files short, lowercase, stable, and kebab-case.
- Do not create temporary planning documents.

## Allowed changes

- GOAL.md only as unchanged task input
- src/adapters/cli-supervisor/**
- src/runtime/agent-delivery/**
- src/runtime/agent-repair/**
- src/runtime/agent-task/**
- src/runtime/run-records/**
- test/adapters/cli-supervisor/**
- test/runtime/agent-delivery/**
- test/runtime/agent-repair/**
- test/runtime/agent-task/**
- test/runtime/run-records/**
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
- src/runtime/check-run.ts
- src/runtime/sidecar-check-run.ts
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- existing historical dogfood records
- benchmark expectations

## Stage 1: Repair Packet Semantic Alignment

Goals:

- Remove canonical packet wording that contradicts explicit delivery.
- Align supervisor output and active documentation with current behavior.

Requirements:

- Keep the existing repair packet shape unchanged.
- Replace obsolete repair constraints that prohibit agent delivery.
- Use stable constraints that express:
  - delivery is explicit
  - execution is not automatic
  - packet data is not proof truth
  - any result requires later reconciliation
- Keep constraints deterministic and validated by the existing packet validator.
- Update repair packet tests to lock the new constraint set.
- Update control output so it states that repair packets are not sent automatically.
- Remove active statements that claim repair packets are never sent.
- Keep clear statements that repair packets are not automatically executed.
- Do not rewrite historical dogfood records.
- Do not alter repair instruction policy or instruction kinds.

Required tests:

- New repair packets contain the aligned deterministic constraints.
- New repair packets no longer contain contradictory delivery wording.
- Existing packet validation remains unchanged.
- Repair output distinguishes explicit delivery from automatic delivery.
- Active documentation distinguishes delivery from execution.
- Historical records remain unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/docs/

Stop after these checks pass.
Read GOAL.md again before Stage 2.

## Stage 2: Live Ownership Confirmation

Goals:

- Confirm that the active session still owns the run immediately before delivery.
- Prevent delivery from relying only on an in-memory ownership summary.

Suggested structure:

- focused additions to the existing session lease module
- focused additions to packet delivery adapter code

Requirements:

- Reuse the existing session lease reader and validator.
- Add one narrow read-only ownership confirmation operation.
- Confirm all of the following immediately before each packet delivery:
  - lease exists
  - lease is valid
  - lease token matches the active handle
  - run id matches
  - session id matches
  - child process id matches
  - child process marker confirms the child identity is bound
  - owner process is the current supervisor process
- Do not refresh or rewrite the lease during confirmation.
- Reject missing, invalid, replaced, mismatched, or unbound ownership before creating a delivery attempt.
- Use specific controlled failure reasons.
- A deleted or replaced lease must prevent delivery.
- Ownership confirmation failure must write no attempt or result record.
- Keep the existing in-memory ownership summary only as a convenience projection, not as authority.
- Do not add an unsafe ownership bypass.

Required tests:

- Matching live ownership permits delivery.
- Missing lease prevents delivery.
- Replaced lease token prevents delivery.
- Mismatched run id prevents delivery.
- Mismatched session id prevents delivery.
- Mismatched child process id prevents delivery.
- Unbound child marker prevents delivery.
- Ownership confirmation performs no writes.
- Ownership rejection creates no delivery record.
- Existing normal delivery behavior remains unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 3.

## Stage 3: Canonical Delivery History Binding

Goals:

- Validate delivery records against the canonical task or repair packet.
- Ensure restored delivery status and duplicate checks use bound records only.

Suggested structure:

- src/runtime/agent-delivery/delivery-binding.ts
- focused updates to delivery store and session restoration

Requirements:

- Keep the current attempt and result record shapes unchanged.
- Load and validate delivery record pairs with the existing store.
- Add a higher-level binding pass over loaded records.
- For task delivery require:
  - packet type is task
  - packet id equals the active run id
  - canonical task packet exists and is valid
  - packet hash matches the canonical task packet
  - projection hash matches a newly generated deterministic projection
  - projection byte size matches
- For repair delivery require:
  - packet type is repair
  - packet id identifies an existing valid repair packet
  - repair packet belongs to the active run
  - packet hash matches the canonical repair packet
  - projection hash matches a newly generated deterministic projection
  - projection byte size matches
- Reject records whose canonical packet is missing, invalid, changed, cross-run, or mismatched.
- Use bound delivery history for:
  - restoration
  - duplicate successful-send prevention
  - latest delivery selection
  - later result intake readiness
- An attempt-only record remains unknown when its canonical binding is valid.
- Invalid binding must fail reattach before child spawn.
- Do not modify canonical packets during binding.
- Do not store projection bodies.
- Do not treat hashes as authenticated proof.

Required tests:

- Valid task delivery binds successfully.
- Valid repair delivery binds successfully.
- Changed task packet hash fails closed.
- Changed repair packet hash fails closed.
- Changed projection hash fails closed.
- Changed projection byte size fails closed.
- Missing canonical packet fails closed.
- Cross-run repair binding fails closed.
- Attempt-only valid record remains unknown.
- Duplicate detection ignores no invalid record and fails closed instead.
- Restoration uses the latest valid bound record.
- Binding performs no writes.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before Stage 4.

## Stage 4: Bounded Unknown Write Outcome

Goals:

- Prevent packet delivery from waiting indefinitely.
- Preserve uncertainty when a child input write does not settle in time.

Requirements:

- Add one validated internal write deadline.
- Keep the deadline finite, positive, and below an existing hard internal ceiling.
- Do not expose a new public configuration surface in this task.
- Start the deadline immediately before the child input write.
- Clear the deadline on every settled path.
- Preserve existing handling for:
  - closed input
  - synchronous errors
  - callback errors
  - stream errors
  - stream close
  - backpressure drain
  - child settlement
- When the deadline expires before a definitive callback, error, close, drain, or settlement result:
  - return write_outcome_unknown
  - do not write a failed result
  - leave the attempt without a result
  - keep its durable outcome as unknown
  - update session status with unknown delivery
  - print a message that partial child input cannot be ruled out
- An unknown attempt must prevent another send of the same packet hash in the same session.
- A later session may retry only after valid restoration and explicit user action.
- Do not automatically terminate the child after a write deadline.
- Do not automatically resend.
- Ensure a pending delivery cannot permanently block shutdown:
  - child settlement abort must still end the write wait
  - external process signals must still work
- Keep sent meaning limited to confirmed callback and required drain completion.
- Keep failed meaning limited to a definitive write failure.

Required tests:

- Callback and drain completion before the deadline produce sent.
- Definitive stream failure before the deadline produces failed.
- Deadline expiry produces unknown.
- Deadline expiry leaves attempt-only storage.
- Unknown does not create result.json.
- Unknown prevents duplicate send in the same session.
- Child settlement before the deadline produces failed.
- Child settlement after deadline does not change the stored unknown outcome.
- Timers and listeners are removed after every result.
- Shutdown remains usable during a pending backpressure write.
- No packet is written more than once for one attempt.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before final validation.

## Documentation Alignment

Update active material to state:

- controlled task and repair delivery is complete after this task.
- repair packet constraints permit explicit delivery but prohibit automatic execution.
- every send confirms current lease ownership from durable state.
- delivery history is rebound to canonical packets during loading and restoration.
- a write deadline may produce an unknown outcome.
- unknown means partial child input cannot be ruled out.
- unknown delivery is not sent, failed, acknowledgement, execution, or proof.
- the same packet cannot be blindly resent in the same child session after an unknown outcome.
- repair result intake and post-work reconciliation are the next capability.
- automatic repair, completion claim handling, evidence admission, and final proof remain unimplemented.
- direct-child process ownership and line-oriented terminal limitations remain documented.
- verdict.json and ledger.json remain proof-owned truth artifacts.

Update:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- active terminal supervisor, protocol, capability, and development plan documents
- docs/runbooks/internal-supervisor.md

Do not rewrite historical release or dogfood records.

## Final Validation

Run:

- npm run typecheck
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/agent-repair/
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Completion requirements:

- Confirm every stage was completed in order.
- Confirm GOAL.md was read again before every new stage.
- Confirm GOAL.md was not edited after work began.
- Confirm repair packet semantics match explicit delivery.
- Confirm no active output claims repair packets can never be sent.
- Confirm current durable ownership is checked before every send.
- Confirm ownership rejection creates no delivery attempt.
- Confirm delivery history is bound to canonical task and repair packets.
- Confirm restoration fails closed on mismatched delivery data.
- Confirm duplicate prevention uses canonical bound delivery history.
- Confirm child input writes have a bounded deadline.
- Confirm deadline expiry remains unknown and creates no result record.
- Confirm unknown attempts cannot be blindly resent in the same session.
- Confirm public packet contracts remain unchanged.
- Confirm proof core and engine behavior remain unchanged.
- Confirm package scripts and dependencies remain unchanged.
- Confirm no repair result intake was added.
- Confirm no post-work reconciliation was added.
- Confirm no automatic repair was added.
- Confirm no completion claim was processed.
- Confirm no evidence was admitted.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Commit all completed changes after every final check passes.
