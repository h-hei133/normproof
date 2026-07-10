# Internal Supervisor Release Hardening Goal

Current task: make the manifest-driven terminal supervisor reliable for daily internal use before packet delivery, repair result intake, or proof integration.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages in the listed order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Do not mix later-stage work into an earlier stage.
Commit the completed work only after every final check passes.

## Product outcome

The completed internal workflow must support:

manifest input
→ validated task record
→ child process started in the declared workspace
→ exclusive run session
→ restored durable session state
→ checkpoint
→ allowlisted verification
→ gate
→ controlled exit
→ later attach with restored status

The workflow remains an internal process-record surface.

## Global boundaries

- Preserve all current control commands and public packet shapes.
- Preserve existing proof behavior and proof artifact ownership.
- Do not change RunInputs.
- Do not send task packets or repair packets to the child process.
- Do not add automatic repair execution.
- Do not add repair result intake.
- Do not add completion claim handling.
- Do not add final checkpoint or final proof behavior.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not make session, task, checkpoint, verification, gate, repair, lease, or dogfood data proof evidence.
- Do not add dependencies.
- Do not add a native terminal package.
- Do not add a server, daemon, database, desktop surface, editor integration, or network service.
- Do not create a second task manifest format.
- Do not duplicate the existing manifest parser.
- Do not duplicate checkpoint, verification, gate, repair, revision, contained-path, byte-limit, or JSON storage helpers.
- Do not build a general locking framework.
- Keep adapters responsible for input, child lifecycle, session projection, and presentation.
- Keep runtime responsible for validated process-record construction and storage.
- Keep policy responsible for repair decisions.
- Keep new source and test files short, lowercase, kebab-case, and owned by a durable capability.
- Apply the naming restrictions already provided by the user to every file name and file body.
- Do not create temporary planning documents.

## Allowed changes

- GOAL.md only as unchanged task input
- src/adapters/cli-supervisor/**
- src/runtime/agent-task/**
- src/runtime/run-records/**
- src/runtime/checkpoint/**
- src/runtime/verification/**
- src/runtime/agent-gate/**
- src/runtime/agent-repair/**
- test/adapters/cli-supervisor/**
- test/runtime/agent-task/**
- test/runtime/run-records/**
- test/runtime/checkpoint/**
- test/runtime/verification/**
- test/runtime/agent-gate/**
- test/runtime/agent-repair/**
- test/structure.test.ts
- test/docs/**
- README.md
- STRUCTURE.md
- docs/architecture/**
- docs/runbooks/**
- docs/dogfood/runs/**
- examples/internal-supervisor/**

## Do not modify

- Public packet contracts
- Proof core
- Proof engine
- The existing task manifest parser
- Norm packs
- Norm sources
- Existing release records
- Existing benchmark expectations
- Package scripts
- Dependencies

## Stage: Workspace and Child Argument Correctness

Goals:

- Ensure the child process always works in the manifest workspace.
- Keep child arguments opaque after the command separator.
- Align workspace preflight with workspace revision behavior.
- Prevent unsupported manifest semantics from creating false safety expectations.

Requirements:

- Parse supervisor options only before the first command separator.
- Treat every argument after the separator as opaque child input.
- A child argument named --manifest must remain valid child input.
- Pass the validated workspace root as the child process working directory.
- Preserve the current environment unless an existing safety rule requires filtering.
- Resolve the physical workspace path before child spawn.
- Use git to resolve the actual top-level working tree.
- Require the declared workspace to equal that top-level directory.
- Reject a repository subdirectory until explicit subdirectory semantics exist.
- Reject a workspace outside the manifest boundary.
- Perform every workspace and manifest check before child spawn.
- Keep the existing exact-byte manifest hash.
- Continue applying allowed and forbidden path declarations.
- Reject mutation-disabled tasks because the current child process is not sandboxed.
- Reject read-only task modes for this internal coding workflow.
- Reject include patterns, exclude patterns, norm profile selection, or enforcement selection while their runtime meaning is not implemented.
- Return unsupported_manifest_feature for unsupported manifest fields.
- Print only compact applied configuration data.
- Do not print raw manifest text or secrets.

Required tests:

- Starting from a directory outside the workspace still starts the child inside the workspace.
- The child sees the declared workspace as its current directory.
- A child --manifest argument remains untouched.
- Multiple separators are preserved inside child arguments after the first separator.
- A repository subdirectory is rejected before child spawn.
- A non-git workspace is rejected before child spawn.
- A mutation-disabled task is rejected before child spawn.
- A read-only task mode is rejected before child spawn.
- Each unsupported manifest field fails before child spawn.
- Existing supported manifests continue to work.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/checkpoint/

Stop after these checks pass.
Read GOAL.md again before the next stage.

## Stage: Exclusive Run Session

Goals:

- Prevent two active supervisors from mutating one run concurrently.
- Recover abandoned local session ownership safely.
- Keep ownership data outside proof truth.

Suggested structure:

- src/adapters/cli-supervisor/session-lease.ts
- test/adapters/cli-supervisor/session-lease.test.ts

Requirements:

- Store one active session lease under the run directory.
- Create the lease with exclusive file creation.
- The lease must contain runId, sessionId, processId, hostName, startedAt, leaseToken, proofEvidence false, and proofTruth false.
- Validate lease data before use.
- A live lease on the same host must return run_in_use.
- A lease from another host must fail closed.
- An abandoned lease on the same host may be recovered only when its process is definitely absent.
- Do not infer process absence from elapsed time alone.
- Lease release must verify the lease token before deletion.
- One process must never delete another process lease.
- Acquire the lease before child spawn.
- Release the lease after normal exit, child launch failure, supervisor failure, terminal close, or handled process signal.
- Keep lease acquisition and release idempotent.
- Do not expose lease helpers through broad public exports.
- Do not use lease data as proof evidence.

Required tests:

- The first session acquires the lease.
- A second live session for the same run is rejected.
- A lease from another host is rejected.
- An abandoned local lease is recovered.
- A mismatched lease token cannot release the lease.
- Child launch failure releases the acquired lease.
- Normal exit releases the lease.
- Repeated cleanup is safe.
- No lease remains after a completed test session.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before the next stage.

## Stage: Durable Session Projection

Goals:

- Rebuild in-memory status from validated process records.
- Make a later attach accurately describe prior run activity.
- Keep stored records as the only durable source.

Suggested structure:

- src/adapters/cli-supervisor/session-restore.ts
- test/adapters/cli-supervisor/session-restore.test.ts

Requirements:

- Load the stored task record before session creation.
- Reuse existing validated readers for checkpoint, verification, gate, and repair records.
- Do not read raw output bodies during restoration.
- Rebuild checkpoint count from validated checkpoint records.
- Restore the latest checkpoint id and created time.
- Restore the latest verification command id.
- Restore the latest gate status.
- Restore the latest repair packet id when present.
- Use stable created time and id ordering from existing helpers.
- Fail before child spawn when a durable record is invalid, partial, mismatched, or belongs to another run.
- Restoration must not write or alter process records.
- Session state must remain an in-memory projection.
- Status output must distinguish restored durable state from live child state.
- Preserve proofArtifactsWritten as false.

Required tests:

- A fresh run restores an empty process state.
- A run with checkpoints restores the correct count and latest checkpoint.
- A run with verification restores the latest command id.
- A run with gate and repair records restores their latest values.
- Stable ordering is deterministic.
- Invalid checkpoint data prevents child spawn.
- Invalid verification data prevents child spawn.
- Invalid gate data prevents child spawn.
- Invalid repair data prevents child spawn.
- Restoration writes no files.
- Reattach status matches the stored run.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/

Stop after these checks pass.
Read GOAL.md again before the next stage.

## Stage: Controlled Shutdown and Signal Handling

Goals:

- Ensure exit never waits forever for a child that ignores closed input.
- Ensure process signals clean up the child and session lease.
- Keep shutdown behavior deterministic and testable.

Suggested structure:

- src/adapters/cli-supervisor/shutdown.ts
- test/adapters/cli-supervisor/shutdown.test.ts

Requirements:

- Keep one idempotent shutdown sequence.
- On the exit control command, stop accepting new user input.
- Close child stdin first.
- Wait for a bounded grace interval.
- Send a normal termination signal when the child remains active.
- Wait for a second bounded interval.
- Force termination only when the child still remains active.
- Record whether the child exited normally, by signal, or after forced termination.
- Ensure wait always settles.
- Handle process interruption and termination signals through the same shutdown sequence.
- Remove installed signal handlers when the session ends.
- Clear all shutdown timers.
- Release the session lease after child settlement.
- Keep dispose idempotent.
- Preserve current child error behavior.
- Preserve serialized control command handling.
- Do not forward supervisor control lines to the child.

Required tests:

- A child that exits after stdin close ends normally.
- A child that ignores stdin close receives normal termination.
- A child that ignores normal termination receives forced termination.
- wait settles in every shutdown case.
- Repeated exit requests start only one shutdown sequence.
- Repeated dispose calls are safe.
- An interruption signal cleans up child and lease.
- A termination signal cleans up child and lease.
- No signal listener or timer remains after completion.
- A child error followed by close remains failed.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass.
Read GOAL.md again before the next stage.

## Stage: Verification Command Usability

Goals:

- Keep full deterministic command ids in stored records.
- Make manual command selection practical.

Requirements:

- Display each allowlisted command with a short session-local numeric alias.
- Keep the full deterministic command id visible.
- Accept either the full command id or its numeric alias in the verification control command.
- Resolve aliases only in the adapter.
- Pass only the full command id into runtime.
- Never store numeric aliases in packets, meta, session records, or verification directories.
- Alias order must follow the validated task command mapping.
- Status output must display the alias mapping.
- Unknown or out-of-range aliases must fail without command execution.
- Existing full-id command syntax must remain unchanged.

Required tests:

- Startup output shows numeric aliases and full ids.
- A numeric alias executes the expected command.
- A full id still executes the expected command.
- Alias order is deterministic.
- An unknown alias executes nothing.
- An out-of-range alias executes nothing.
- Stored verification data contains only the full id.
- Reattach rebuilds the same alias mapping from task meta.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-task/

Stop after these checks pass.
Read GOAL.md again before the next stage.

## Stage: Real Coding Agent Session

Run a second real internal dogfood session.

Session requirements:

- Use the real project workspace.
- Start the supervisor from a directory outside the workspace.
- Use a real installed coding agent command that supports piped standard input and output.
- Do not use the echo fixture as the authoritative child.
- Do not hardcode machine-specific paths or credentials in committed files.
- Give the child one small bounded task within allowed paths.
- The child must make or propose an actual project change.
- Review the child change before keeping it.
- Use numeric verification aliases during the session.
- Create a checkpoint.
- Run all required verification commands.
- Build a gate.
- Exit through the supervisor command.
- Start a second attach after exit.
- Confirm restored status matches durable records.
- Attempt a concurrent attach while the first session is active and confirm run_in_use.
- Confirm the child current directory matches the declared workspace.
- Confirm no task packet or repair packet was sent to the child.
- Confirm no repair was automatically executed.
- Confirm no proof artifacts were written.
- Remove generated run data before commit.
- Do not commit local agent configuration, credentials, caches, or transcripts.

Create:

- docs/dogfood/runs/2026-07-10-internal-supervisor-agent-session.md

The dogfood record must include:

- task summary
- run id
- manifest hash
- child command category
- workspace launch location
- confirmed child working directory
- command alias mapping
- checkpoint ids
- verification record ids
- gate id and status
- restored session state
- concurrent attach result
- shutdown result
- controlled failures
- terminal compatibility findings
- usability findings
- architecture findings
- confirmation that no proof artifacts were written
- confirmation that agent output and process records were not treated as proof
- exact checks executed after the session

Do not fabricate compatibility or success.
If the selected child requires full terminal control, record that limitation and use another installed pipe-compatible coding agent for the authoritative session.
Do not add a terminal dependency in this task.

## Stage: Internal Usage Surface

Goals:

- Make the internal workflow repeatable without presenting it as an external product release.
- Keep documentation aligned with actual behavior.

Create or update:

- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture terminal supervisor material
- docs/runbooks/internal-supervisor.md
- examples/internal-supervisor/task.json
- examples/internal-supervisor/README.md

Requirements:

- Document the exact internal invocation.
- Document that the child starts in the manifest workspace.
- Document supported manifest fields.
- Document rejected manifest fields.
- Document numeric verification aliases.
- Document session ownership and abandoned lease handling.
- Document controlled shutdown behavior.
- Document reattach and durable status restoration.
- Document the current line-oriented terminal limitation.
- Document that full terminal control is not promised.
- Keep task and repair delivery marked unimplemented.
- Keep automatic repair marked unimplemented.
- Keep repair result intake marked unimplemented.
- Keep completion claim handling marked unimplemented.
- Keep final proof marked unimplemented.
- Keep verdict.json and ledger.json as proof-owned artifacts.
- Do not describe process records, agent output, gate status, lease data, or dogfood records as proof.
- Keep the direct internal command entry.
- Do not add a package script or external command alias in this task.

## Final verification

Run:

- npm run typecheck
- npm test -- test/runtime/agent-task/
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

- Confirm every stage was completed in order.
- Confirm GOAL.md was read again before every new stage.
- Confirm GOAL.md was not edited after work began.
- Confirm child arguments after the separator remain opaque.
- Confirm the child always starts in the declared workspace.
- Confirm unsupported manifest semantics fail before child spawn.
- Confirm only one active supervisor may own a run.
- Confirm abandoned local ownership can be recovered safely.
- Confirm reattach restores durable status.
- Confirm exit and process signals cannot leave a hanging child.
- Confirm numeric aliases never enter stored records.
- Confirm the real coding agent dogfood is documented accurately.
- Confirm public packet shapes remain unchanged.
- Confirm proof behavior remains unchanged.
- Confirm package scripts and dependencies remain unchanged.
- Confirm no task or repair packet was delivered.
- Confirm no automatic repair was executed.
- Confirm no repair result was admitted.
- Confirm no completion claim was processed.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Commit all completed changes after every final check passes.
