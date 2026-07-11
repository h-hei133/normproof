# Controlled Packet Delivery Goal

Current task: add explicit task and repair packet delivery to the internal terminal supervisor while preserving current packet contracts, lifecycle ownership, process-record boundaries, and proof ownership.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages strictly in order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Do not mix later work into an earlier stage.
Commit only after every final check passes.

## Product outcome

The completed internal workflow must support:

validated manifest
→ exclusive session ownership
→ child attachment
→ explicit task packet delivery
→ agent work
→ checkpoint
→ verification
→ gate
→ optional repair packet storage
→ explicit repair packet delivery
→ controlled exit

Packet delivery must always be initiated by an explicit user command.

A successful child input write does not prove that the agent read, understood, accepted, or executed the packet.

## Global boundaries

- Preserve all existing public packet contracts and packet shapes.
- Preserve the existing manifest parser.
- Preserve RunInputs.
- Preserve proof core and proof engine behavior.
- Preserve verdict.json and ledger.json as proof-owned truth artifacts.
- Do not add automatic task delivery.
- Do not add automatic repair delivery.
- Do not add automatic repair execution.
- Do not add repair result intake.
- Do not add post-work reconciliation.
- Do not add completion claim handling.
- Do not add evidence admission.
- Do not add final checkpoint or final proof.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not treat packets, projections, delivery records, child input writes, child output, acknowledgements, session state, or process records as proof evidence.
- Do not add dependencies or package scripts.
- Do not add a terminal package, server, daemon, database, editor integration, or network service.
- Do not create a second task packet or repair packet format.
- Do not duplicate manifest, task, checkpoint, revision, gate, repair, contained-path, byte-limit, JSON, ordering, or lifecycle helpers.
- Do not build a general messaging framework.
- Keep adapters responsible for explicit commands, child input, session state, and presentation.
- Keep runtime responsible for packet validation, eligibility decisions, deterministic projection, and delivery process records.
- Keep policy responsible for repair decisions.
- Keep new files short, stable, lowercase, and kebab-case.
- Honor the reserved-word restrictions enforced by the existing structure tests.
- Do not create temporary planning documents.

## Allowed changes

- GOAL.md only as unchanged task input
- src/adapters/cli-supervisor/**
- src/runtime/agent-task/**
- src/runtime/agent-repair/**
- src/runtime/agent-gate/**
- src/runtime/agent-delivery/**
- src/runtime/checkpoint/**
- src/runtime/run-records/**
- test/adapters/cli-supervisor/**
- test/runtime/agent-task/**
- test/runtime/agent-repair/**
- test/runtime/agent-gate/**
- test/runtime/agent-delivery/**
- test/runtime/checkpoint/**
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

## Stage 1: Lifecycle Preconditions

Goals:

- Close the two small lifecycle gaps identified before delivery work.
- Ensure packet delivery starts from a stable manifest and explicit retained ownership state.

Requirements:

- After session ownership is acquired, read the manifest bytes again before task record initialization.
- Recompute the exact-byte manifest hash.
- Fail with manifest_changed when the second hash differs from preflight.
- Do not initialize or alter task records after manifest_changed.
- Release ownership after manifest_changed when cleanup succeeds.
- Preserve the original parsed manifest only when the bytes remain unchanged.
- Do not create a second parser or manifest model.
- Convert an unexpected attached wait rejection into a controlled failed session.
- Mark ownership as retained when child settlement cannot be confirmed after a wait rejection.
- Return a nonzero command status for the controlled failure.
- Preserve the original rejection message for diagnosis.
- Do not silently delete ownership after an uncertain wait failure.

Required tests:

- Manifest bytes unchanged after ownership acquisition continue normally.
- Manifest bytes changed before initialization return manifest_changed.
- Manifest change writes no task packet or task meta.
- Manifest change releases ownership.
- Unexpected wait rejection returns a controlled failed session.
- Wait rejection with uncertain child state retains ownership.
- Existing normal attach and shutdown behavior remains unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 2.

## Stage 2: Deterministic Packet Projection

Goals:

- Produce compact deterministic child-facing text from existing canonical packets.
- Keep stored JSON packets as the only packet truth.

Suggested structure:

- src/runtime/agent-delivery/task-projection.ts
- src/runtime/agent-delivery/repair-projection.ts
- src/runtime/agent-delivery/projection-hash.ts
- src/runtime/agent-delivery/index.ts

Requirements:

- Accept only packets validated by the existing packet validators.
- Build one deterministic task projection from the existing task packet.
- Build one deterministic repair projection from the existing repair packet.
- Include the full canonical packet JSON in each projection.
- Use stable field order and stable whitespace.
- End each projection with exactly one newline.
- Include a compact header that identifies the packet type and packet id when available.
- Do not add claims, instructions, paths, commands, evidence, or status not present in the packet.
- Do not include task meta, repair meta, lease data, session state, raw diff, verification output, secrets, or child output.
- The same packet must always produce identical bytes.
- Different packet content must produce a different projection hash.
- Reuse existing packet hash helpers when available.
- Add only a small shared hash helper when both packet kinds need it.
- Apply a validated internal byte ceiling before child input.
- Oversized projection must fail before any child write or delivery record creation.
- Projections remain non-proof text.

Required tests:

- Valid task packet produces stable bytes.
- Valid repair packet produces stable bytes.
- Repeated projection is byte-identical.
- Canonically equal packets produce equal hashes.
- Changed packet content changes the projection hash.
- Unknown or invalid packet fields fail through existing validation.
- Projection contains no meta body, raw diff, command output, lease data, or secret fixture.
- Oversized projection is rejected before delivery.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/agent-repair/
- npm test -- test/contracts/v2-agent-protocol.test.ts

Stop after these checks pass.
Read GOAL.md again before Stage 3.

## Stage 3: Delivery Eligibility

Goals:

- Decide whether the current task packet or latest repair packet may be sent.
- Fail closed when packet state, workspace state, session state, or cross-record bindings are stale or invalid.

Suggested structure:

- src/runtime/agent-delivery/task-eligibility.ts
- src/runtime/agent-delivery/repair-eligibility.ts
- src/runtime/agent-delivery/types.ts

### Task packet eligibility

Require all of the following:

- Active session run id matches the stored task packet and task meta.
- Exact manifest hash matches task meta.
- Task packet and task meta pass existing validation.
- Task packet hash matches task meta.
- Session ownership is active and belongs to the current session.
- Child process id is positively bound in the owned lease.
- Child settlement has not started.
- Child input is available for writing.

Reject with specific reasons for:

- task_missing
- task_invalid
- task_conflict
- manifest_mismatch
- ownership_missing
- ownership_mismatch
- child_unavailable
- delivery_not_allowed

### Repair packet eligibility

Require all task delivery conditions plus:

- Latest gate record is valid and belongs to the active run.
- Latest gate status is repair_required.
- Latest repair packet and meta are valid.
- Repair packet status is ready.
- Repair packet belongs to the active run.
- Repair target checkpoint matches the latest gate checkpoint.
- Repair target workspace revision matches the checkpoint revision.
- Current workspace revision matches the repair target revision.
- No newer checkpoint exists after the repair target checkpoint.
- No newer gate exists after the gate used to build the repair packet.
- A stale, blocked, failed, partial, mismatched, or superseded repair packet must not be sent.

Reject with specific reasons for:

- gate_missing
- gate_not_repair_required
- repair_missing
- repair_invalid
- repair_not_ready
- repair_stale
- repair_superseded
- checkpoint_mismatch
- workspace_revision_stale

Requirements:

- Reuse existing validated task, checkpoint, gate, repair, revision, ordering, and ownership readers.
- Do not duplicate latest-record ordering.
- Eligibility checks must not write files.
- Eligibility results are process decisions, not proof decisions.
- Do not automatically create a repair packet during send.
- The user must run the existing repair command first when a packet does not exist.

Required tests:

- Eligible task packet passes.
- Missing or damaged task record fails closed.
- Manifest mismatch fails closed.
- Missing or mismatched ownership fails closed.
- Child unavailable fails closed.
- Eligible ready repair packet passes.
- Missing gate fails closed.
- Continue-allowed, blocked, or failed gate cannot send repair.
- Missing repair packet fails closed.
- Stale, blocked, or failed repair packet cannot be sent.
- Cross-run repair packet fails closed.
- Cross-checkpoint repair packet fails closed.
- Workspace change after repair creation prevents delivery.
- A newer checkpoint prevents delivery.
- A newer gate prevents delivery.
- Eligibility checks write no files.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/

Stop after these checks pass.
Read GOAL.md again before Stage 4.

## Stage 4: Delivery Process Records

Goals:

- Record each eligible child input attempt without claiming agent receipt or execution.
- Detect incomplete, damaged, duplicate, and cross-session delivery data.

Suggested structure:

- src/runtime/agent-delivery/delivery-meta.ts
- src/runtime/agent-delivery/delivery-store.ts
- src/runtime/agent-delivery/delivery-order.ts

Storage layout:

delivery/
  delivery-id/
    attempt.json
    result.json

### Attempt record

The attempt record must contain:

- deliveryId
- runId
- sessionId
- childProcessId
- packetType
- packetId
- packetHash
- projectionHash
- projectionByteSize
- attemptedAt
- proofEvidence false
- proofTruth false

### Result record

The result record must contain:

- deliveryId
- runId
- sessionId
- status
- completedAt
- errorCode when failed
- proofEvidence false
- proofTruth false

Allowed internal result statuses:

- sent
- failed

Requirements:

- Validate all ids, hashes, timestamps, packet kinds, byte sizes, statuses, and false proof flags.
- Create a unique compact delivery id.
- Store attempt.json before writing to child input.
- Store result.json only after the child write callback settles.
- A missing result means the attempt outcome is unknown, not sent.
- A sent result means only that the supervisor child input write completed without a reported stream error.
- It must not mean the agent read, understood, accepted, or executed the packet.
- Detect attempt-only, result-only, invalid, mismatched, cross-run, cross-session, and damaged records.
- Keep stable created-time and id ordering.
- Prevent a second successful send of the same packet hash within the same session.
- Return packet_already_sent without writing another attempt.
- A failed prior attempt may be attempted again with a new delivery id.
- Do not store the projection body in delivery records.
- Do not store child output in delivery records.
- Keep packet and projection hashes for audit only.
- Store delivery records under the existing run root.
- Use contained paths and existing safe JSON helpers.
- Do not expose low-level store helpers through broad exports.

Required tests:

- Attempt is stored before child write begins.
- Successful write creates matching sent result.
- Failed write creates matching failed result.
- Process crash simulation leaves attempt-only state that is never treated as sent.
- Result-only state fails closed.
- Attempt and result mismatch fails closed.
- Cross-run and cross-session data fails closed.
- Duplicate successful send in one session returns packet_already_sent.
- Failed prior attempt may be retried.
- Projection body and child output are absent from records.
- Stable latest delivery selection is deterministic.
- Unsafe record paths are rejected.
- Storage failure returns a controlled delivery_write_failed result.

Stage checks:

- npm run typecheck
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/
- npm test -- test/structure.test.ts

Stop after these checks pass.
Read GOAL.md again before Stage 5.

## Stage 5: Controlled Child Input

Goals:

- Add a narrow child input primitive that handles write callbacks, backpressure, closure, and concurrent child exit.
- Connect explicit supervisor commands to validated delivery.

Suggested adapter structure:

- src/adapters/cli-supervisor/packet-send.ts
- focused updates to command-handler.ts
- focused updates to control-actions.ts
- focused updates to supervisor.ts
- focused updates to session.ts
- focused updates to control-output.ts

Required commands:

- /np send task
- /np send repair

Requirements:

- Preserve all existing commands and their meanings.
- Do not send any packet automatically.
- Do not send a packet during attach.
- Do not send a repair packet after gate or repair creation automatically.
- The command handler must accept only the two exact send forms.
- Unknown send targets must fail without a child write.
- Runtime must perform eligibility and build the deterministic projection.
- Adapter must perform the child input write.
- Runtime must own delivery attempt and result records.
- The child input primitive must:
  - reject when stdin is closed, destroyed, or unavailable
  - use the write callback
  - handle synchronous write errors
  - handle callback errors
  - handle backpressure and drain
  - stop waiting when child settlement begins
  - settle exactly once
- Do not pass packet text through the ordinary user-line classifier.
- Do not interpret packet content as supervisor commands.
- Do not append additional agent instructions outside the deterministic projection.
- A successful command must print delivery id, packet type, packet id, packet hash, projection hash, and sent status.
- A failed command must print a specific reason.
- Add the latest delivery id, packet type, and status to the in-memory session projection.
- Restore latest valid delivery summary during reattach.
- Invalid or partial delivery records must fail before child spawn.
- Status output must state that delivery status is not proof and not agent acknowledgement.
- Control command lines must remain hidden from the child.
- Packet content must be sent exactly once for one successful attempt.

Required tests:

- No packet is sent on attach.
- /np send task sends the exact deterministic task projection.
- /np send repair sends the exact deterministic repair projection.
- Existing ordinary user input still passes through unchanged.
- Supervisor command text is not sent to the child.
- Unknown send target writes nothing.
- Closed stdin produces a controlled failure.
- Synchronous stream error produces a failed result record.
- Callback stream error produces a failed result record.
- Backpressure waits for drain before completion.
- Child settlement during write produces a controlled failure.
- Successful send creates one attempt and one sent result.
- Duplicate successful send is rejected.
- Reattach restores the latest delivery summary.
- Invalid delivery records prevent child spawn.
- Session and status output keep proof flags false.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/agent-repair/
- npm test -- test/runtime/agent-gate/

Stop after these checks pass.
Read GOAL.md again before Stage 6.

## Stage 6: Real Delivery Session

Run one real internal dogfood session that demonstrates explicit task and repair packet delivery.

Session requirements:

- Use the real project workspace.
- Use the current manifest-driven internal supervisor.
- Use an installed pipe-compatible coding agent.
- Do not use an echo-only fixture as the authoritative child.
- Do not hardcode machine-specific paths, credentials, or local configuration in committed files.
- Confirm no packet is sent during attach.
- Explicitly send the task packet.
- Have the child output identify the delivered task packet type or run id.
- Create a checkpoint.
- Intentionally leave one required verification command unexecuted.
- Run the remaining required verification command.
- Build a gate that returns repair_required.
- Create the repair packet through the existing repair command.
- Explicitly send the repair packet.
- Have the child output identify the delivered repair packet id or instruction kind.
- Do not admit an agent result.
- Do not automatically execute repair instructions.
- Do not proceed to a successful second gate in this task.
- Exit through the supervisor command.
- Confirm delivery attempt and result records are valid.
- Confirm task and repair projections are not stored in delivery records.
- Confirm no verdict.json or ledger.json was written.
- Remove generated run data before commit.
- Do not commit credentials, local agent configuration, caches, or raw transcripts.

Create:

- docs/dogfood/runs/2026-07-11-controlled-packet-delivery.md

The record must include:

- task summary
- run id
- manifest hash
- child command category
- task packet hash
- task projection hash
- task delivery id and status
- checkpoint id
- executed verification id
- intentionally missing verification id
- gate id and repair_required status
- repair packet id
- repair packet hash
- repair projection hash
- repair delivery id and status
- child output acknowledgement wording
- controlled failures encountered
- confirmation that delivery status did not imply agent execution
- confirmation that no result intake occurred
- confirmation that no automatic repair occurred
- confirmation that no proof artifacts were written
- exact final checks executed

Record the actual observed outcome.
Do not fabricate success or acknowledgement.

## Documentation Alignment

Update active documentation to state:

- explicit task and repair packet delivery is implemented for the internal line-oriented supervisor.
- packet delivery requires an explicit user command.
- canonical JSON packets remain the packet truth.
- deterministic projections are child-facing text only.
- delivery records state child input write outcomes only.
- delivery records do not prove agent receipt, understanding, execution, or repair success.
- task and repair packets are never sent automatically.
- stale or superseded repair packets cannot be sent.
- process-tree ownership remains limited to the direct child.
- authoritative children must not leave detached workspace-mutating descendants.
- full terminal control remains unsupported.
- repair result intake, post-work reconciliation, automatic repair, completion claim handling, evidence admission, and final proof remain unimplemented.
- verdict.json and ledger.json remain proof-owned truth artifacts.
- the next capability direction is repair result intake and post-work reconciliation.

Update:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- active terminal supervisor and protocol documents
- active development plan
- docs/runbooks/internal-supervisor.md

Do not rewrite historical release or dogfood records.

## Final Validation

Run:

- npm run typecheck
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/agent-delivery/
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check

Completion requirements:

- Confirm all stages were completed in order.
- Confirm GOAL.md was read again before each new stage.
- Confirm GOAL.md was not edited after work began.
- Confirm manifest bytes are rechecked after ownership acquisition.
- Confirm unexpected wait rejection retains ownership when child state is uncertain.
- Confirm existing task and repair packet contracts were reused unchanged.
- Confirm projections are deterministic and contain only validated packet data.
- Confirm delivery eligibility fails closed.
- Confirm delivery records distinguish attempted, sent, failed, and unknown outcomes.
- Confirm successful delivery means only a completed child input write.
- Confirm no packet is sent automatically.
- Confirm task and repair packets require explicit commands.
- Confirm duplicate successful sends in one session are rejected.
- Confirm stale or superseded repair packets cannot be sent.
- Confirm reattach validates and restores delivery state.
- Confirm the real delivery session is documented accurately.
- Confirm package scripts and dependencies remain unchanged.
- Confirm no automatic repair was executed.
- Confirm no repair result was admitted.
- Confirm no completion claim was processed.
- Confirm no evidence was admitted.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Commit all completed changes after every final check passes.
