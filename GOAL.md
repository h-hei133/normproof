# v2.7.1 Goal: Internal Supervisor Lifecycle Closeout

Current task: close the remaining supervisor ownership and shutdown gaps before controlled packet delivery.

GOAL.md is immutable task input.
Do not edit GOAL.md.
Complete the stages in order.
After each stage passes its checks, read GOAL.md again before starting the next stage.
Keep each stage focused.
Commit only after every final check passes.

## Product outcome

The completed workflow must guarantee:

validated manifest and workspace
→ exclusive run ownership
→ task record initialization
→ durable state restoration
→ child spawn
→ controlled child settlement
→ confirmed ownership cleanup

No run mutation may occur before exclusive ownership is acquired.

A session lease may be removed only when child termination is confirmed and lease ownership cleanup succeeds.

## Global boundaries

- Preserve all current supervisor commands.
- Preserve public packet contracts.
- Preserve proof core and proof engine behavior.
- Preserve the existing manifest parser.
- Preserve RunInputs.
- Do not add packet delivery.
- Do not add automatic repair execution.
- Do not add repair result intake.
- Do not add completion claim handling.
- Do not add final checkpoint or final proof.
- Do not write verdict.json or ledger.json from the supervisor flow.
- Do not make task, lease, session, checkpoint, verification, gate, repair, shutdown, or diagnostic records proof evidence.
- Do not add dependencies or package scripts.
- Do not add a terminal package, server, daemon, database, editor integration, or network service.
- Do not build a general process manager or locking framework.
- Reuse existing manifest, contained-path, JSON, process-record, session, and shutdown helpers.
- Keep adapters responsible for child lifecycle, ownership, session projection, and presentation.
- Keep runtime responsible for validated process records.
- Keep policy responsible for repair decisions.
- Keep new file names short, stable, lowercase, and kebab-case.
- Apply the naming restrictions already provided by the user to every new file name and every changed file body.
- Do not introduce milestone labels outside GOAL.md.
- Required existing contract fields and stable existing paths are exempt from the milestone-label restriction.
- Do not create temporary planning documents.

## Allowed changes

- GOAL.md only as unchanged task input
- src/adapters/cli-supervisor/**
- src/runtime/agent-task/**
- src/runtime/run-records/**
- test/adapters/cli-supervisor/**
- test/runtime/agent-task/**
- test/runtime/run-records/**
- test/structure.test.ts
- test/docs/**
- README.md
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md
- docs/architecture/normproof-v2-plan/06-development-plan.md
- docs/runbooks/internal-supervisor.md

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
- docs/dogfood/**
- benchmark expectations

## Stage 1: Ownership Before Run Mutation

Goals:

- Acquire exclusive run ownership before creating or changing task records.
- Separate read-only manifest preflight from owned run initialization.
- Ensure a rejected concurrent attach cannot mutate the run.

Requirements:

- Read manifest bytes, parse the manifest, validate supported fields, resolve the physical workspace, derive run id, and derive runRoot without writing files.
- Create only the minimum ordinary parent directories required for exclusive lease acquisition.
- Acquire the session lease before task packet or task meta initialization.
- Initialize or validate the stored task record only after lease acquisition.
- Restore durable session state only after task initialization succeeds.
- Spawn the child only after all owned initialization and restoration succeeds.
- Release the lease when task initialization or restoration fails.
- Preserve the exact-byte manifest hash.
- Preserve existing task conflict behavior.
- Do not create a second manifest model.
- Keep the implementation in the existing internal attach and task input ownership areas unless a small focused helper is clearly needed.

Required tests:

- A rejected second attach does not write or replace task records.
- Two first attaches for the same run cannot initialize task records concurrently.
- The winning owner initializes one valid task packet and meta pair.
- Task initialization failure releases the lease.
- Restoration failure releases the lease.
- Child spawn still occurs only after task initialization and restoration.
- Existing valid attach behavior remains unchanged.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/agent-task/
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 2.

## Stage 2: Complete Exclusive Lease Creation

Goals:

- Ensure the final lease path is never observed as partially written.
- Preserve atomic exclusive ownership.
- Bind the lease to the spawned child process.

Requirements:

- Replace direct exclusive writing of the final lease body with a complete-before-visible operation.
- Write and close a complete temporary lease body before atomically claiming the final lease path.
- Final ownership creation must fail when another lease already exists.
- Remove temporary lease files after success or failure when possible.
- Keep path containment checks before and after all operations.
- Do not replace an existing lease.
- Extend internal lease data with an optional positive child process id.
- Validate the child process id when present.
- Bind the child process id immediately after successful spawn.
- Updating the lease must verify the current lease token.
- A process must not alter another session lease.
- Recovery may remove an abandoned local lease only when both the recorded owner process and recorded child process are definitely absent.
- A live or uncertain child process must return run_in_use.
- Ownership from another host must continue to fail closed.
- Lease data remains non-proof process state.

Required tests:

- Concurrent exclusive lease creation has exactly one winner.
- The final lease file is always complete and valid.
- No temporary lease file remains after normal acquisition.
- A failed acquisition leaves no new temporary file.
- Child process id binding requires the matching token.
- A mismatched token cannot update the lease.
- A live recorded child prevents abandoned-owner recovery.
- An absent owner and absent child permit recovery.
- A lease without a child process id remains compatible before child spawn.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/session-lease.test.ts
- npm test -- test/adapters/cli-supervisor/internal-attach.test.ts
- npm test -- test/runtime/run-records/

Stop after these checks pass.
Read GOAL.md again before Stage 3.

## Stage 3: Confirmed Child Settlement

Goals:

- Never report confirmed termination solely because a timeout expired.
- Keep ownership when child state remains uncertain.
- Ensure wait still settles in every case.

Requirements:

- Keep the existing close-input, normal-termination, and forced-termination sequence.
- Treat the child close event as confirmed settlement.
- After the final bounded wait, check whether the recorded child process is definitely absent.
- Only report forced termination as confirmed when close was observed or process absence is confirmed.
- When termination cannot be confirmed, return a controlled termination_unconfirmed failure.
- Do not treat a failed signal call as successful termination.
- Preserve the child error as a failure reason while still attempting controlled settlement when a child may exist.
- Distinguish launch failure with no child process from failure after a child process exists.
- Remove signal handlers and timers in every settled path.
- Ensure wait resolves for normal, signaled, forced-confirmed, failed, and unconfirmed outcomes.
- Record the final child settlement kind in the session projection.
- CLI exit status must be nonzero for termination_unconfirmed.
- Do not release the session lease after termination_unconfirmed.
- A later attach must inspect the retained child process id before any recovery.
- Preserve idempotent exit and dispose behavior.

Required tests:

- A child exiting after input close is confirmed normal.
- A child exiting after normal termination is confirmed signaled.
- A child closing after forced termination is confirmed forced.
- A child process confirmed absent after forced termination is confirmed forced.
- A child still alive after the final wait returns termination_unconfirmed.
- A failed signal call cannot produce confirmed termination.
- Child error followed by confirmed close remains failed and releases ownership.
- Child error with uncertain process state retains ownership.
- Repeated exit and dispose calls run one shutdown sequence.
- All timers and signal listeners are removed.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/shutdown.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/adapters/cli-supervisor/internal-attach.test.ts

Stop after these checks pass.
Read GOAL.md again before Stage 4.

## Stage 4: Cleanup Outcome and Recovery Guidance

Goals:

- Make lease cleanup part of the observable session result.
- Prevent a successful CLI status when ownership cleanup failed.
- Document safe manual recovery without adding an unsafe unlock command.

Requirements:

- Await lease release before the wrapped attach wait resolves.
- Treat released and already missing as successful cleanup.
- Treat token mismatch, invalid lease, unreadable lease, and deletion failure as cleanup failure.
- Convert cleanup failure into a failed session result with a specific reason.
- Preserve the original child outcome alongside the cleanup failure when possible.
- CLI exit status must be nonzero when lease cleanup fails.
- Status and error output must clearly identify ownership cleanup failure.
- Do not silently discard lease release errors.
- Do not delete a lease after termination_unconfirmed.
- Keep getSession consistent with the final wrapped wait result.
- Add no automatic force-unlock action.
- Update the internal runbook with a safe diagnostic procedure:
  - inspect the recorded host
  - inspect owner and child process ids
  - confirm both processes are absent
  - preserve a copy of the lease
  - remove it manually only after confirmation
  - attach again
- Explain that elapsed time alone is not sufficient for recovery.
- Explain that another-host ownership remains fail closed.

Required tests:

- Successful lease release preserves the child session outcome.
- An already missing owned lease is accepted as cleaned.
- Token mismatch changes the final session to failed.
- Lease deletion failure changes the final session to failed.
- CLI returns nonzero for cleanup failure.
- getSession returns the same final failure observed by wait.
- termination_unconfirmed retains the lease.
- Normal confirmed exit releases the lease.
- Launch failure before child creation releases the lease.
- Documentation tests lock the recovery guidance.

Stage checks:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/docs/
- npm test -- test/structure.test.ts

Stop after these checks pass.
Read GOAL.md again before final validation.

## Documentation Alignment

Update active architecture material to state:

- internal supervisor hardening is complete after this task.
- exclusive ownership covers all run mutations.
- lease visibility is complete-before-visible.
- child settlement must be confirmed before ownership cleanup.
- uncertain child termination retains ownership and returns failure.
- lease cleanup failure is a failed session outcome.
- safe manual recovery requires positive process absence checks.
- controlled packet delivery is the next capability direction.
- packet delivery, automatic repair, repair result intake, completion claim handling, and final proof remain unimplemented.
- process records, session state, leases, child output, and cleanup results are not proof evidence or proof truth.

Correct any active planning statement that still presents internal supervisor hardening as future work.

Do not rewrite historical release or dogfood records.

## Final Validation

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

- Confirm all stages were completed in order.
- Confirm GOAL.md was read again before each new stage.
- Confirm GOAL.md was not edited after work began.
- Confirm lease acquisition precedes every run mutation.
- Confirm rejected concurrent attaches write nothing.
- Confirm the final lease path cannot contain a partial body.
- Confirm child process identity is bound to lease ownership.
- Confirm recovery requires both owner and child absence.
- Confirm uncertain child termination retains ownership.
- Confirm lease cleanup failure produces a failed session and nonzero CLI status.
- Confirm no automatic unlock action was added.
- Confirm active planning material identifies controlled packet delivery as the next capability.
- Confirm public packet contracts remain unchanged.
- Confirm proof behavior remains unchanged.
- Confirm package scripts and dependencies remain unchanged.
- Confirm no packet was delivered.
- Confirm no automatic repair was executed.
- Confirm no repair result was admitted.
- Confirm no completion claim was processed.
- Confirm no verdict.json or ledger.json was written by the supervisor flow.
- Commit all completed changes after every final check passes.
