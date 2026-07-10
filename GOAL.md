# v2 Process Record Hardening Goal

Current task: close the remaining v2 process-record safety and correctness gaps while preserving current commands, public packet shapes, proof boundaries, and cleaned architecture.

Execution discipline:
- Treat GOAL.md as immutable task input.
- Do not edit GOAL.md.
- Complete phases strictly in order.
- Before starting each phase, read GOAL.md again and review that phase in full.
- Do not start the next phase until the current phase checks pass.
- Fix current-phase failures before continuing.
- Keep each phase focused.
- Do not create temporary planning files.
- Include this unchanged GOAL.md in the final commit if it is uncommitted.

Global boundaries:
- Do not add product commands or product features.
- Do not change src/contracts/v2 or public packet shapes.
- Do not change core or engine proof behavior.
- Do not add repair delivery, automatic repair execution, agent injection, repair-result admission, self-development execution, or final proof.
- Do not write verdict.json or ledger.json from the v2 supervisor flow.
- Do not add dependencies or package scripts.
- Do not weaken bounded capture, secret protection, stale detection, validation, or fail-closed behavior.
- Keep adapters limited to lifecycle, invocation, session projection, and presentation.
- Keep checkpoint, observation, verification, gate, repair, session, and meta files as non-proof process records.
- Keep file names short, stable, lowercase, and kebab-case.
- Reuse the existing run-record, checkpoint, revision, validation, and path safety helpers.
- Add small shared helpers only when at least two runtime areas need the same behavior.
- Do not build a large generic storage framework.
- Honor the reserved-word restrictions enforced by the structure tests.

Allowed changes:
- src/runtime/run-records/**
- src/runtime/checkpoint/**
- src/runtime/verification/**
- src/runtime/agent-gate/**
- src/runtime/agent-repair/**
- src/adapters/cli-supervisor/**
- test/runtime/run-records/**
- test/runtime/checkpoint/**
- test/runtime/verification/**
- test/runtime/agent-gate/**
- test/runtime/agent-repair/**
- test/adapters/cli-supervisor/**
- test/structure.test.ts
- test/docs/v2-planning-docs.test.ts
- STRUCTURE.md
- docs/architecture/current-implementation-system-map.md
- docs/architecture/normproof-v2-plan/**

Do not modify:
- src/contracts/v2/**
- src/core/**
- src/engine/**
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/runbooks/**

## Phase 1: Physical Path Containment

Goals:
- Prevent process-record reads and writes from escaping workspaceRoot or runRoot through symbolic links.
- Keep lexical containment checks as an early check.
- Add physical containment checks for existing roots and existing parent directories.
- Reject unsafe run roots before any process record is created.

Requirements:
- Resolve workspaceRoot to its physical path.
- Validate an explicit or derived runRoot against the physical workspace root.
- Reject a runRoot when the run root itself or an existing parent segment is a symbolic link that escapes the workspace.
- Reject record paths whose existing parent chain resolves outside the expected physical root.
- Apply the same contained-path rules to checkpoint, observation, verification, gate, repair, and shared JSON helpers.
- Keep contained-path helpers small and free of domain decisions.
- Return controlled domain failures instead of uncaught path errors.
- Do not follow unsafe symbolic links for reads or writes.

Required tests:
- .normproof symbolic link to a directory outside workspaceRoot.
- runs symbolic link to a directory outside workspaceRoot.
- record directory symbolic link outside runRoot.
- safe ordinary directories still work.
- no outside file is created during rejected operations.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 2.

## Phase 2: Validate Before Writing

Goals:
- Validate caller-controlled identifiers, timestamps, hashes, limits, and path policy before creating directories or writing observations.
- Ensure invalid input leaves no checkpoint, observation, verification, gate, or repair records.

Requirements:
- Validate runId before storage work.
- Validate taskManifestHash before checkpoint observation capture.
- Validate provided checkpointId and createdAt before observation capture.
- Validate required evidence ids before gate reads or writes.
- Validate provided gate id, verification record id, repair id, and command id before path construction.
- Validate path policy shape before workspace capture.
- Return specific controlled failure reasons.
- Do not create runRoot for invalid input.
- Preserve existing contract validators as the final validation authority for packet shapes.

Required tests:
- malformed task manifest hash writes nothing.
- malformed run id writes nothing.
- malformed checkpoint id writes nothing.
- malformed created time writes nothing.
- malformed record id writes nothing.
- malformed gate id writes nothing.
- invalid path policy writes nothing.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 3.

## Phase 3: Gate-Time Workspace Freshness

Goals:
- Ensure a gate evaluates the workspace state represented by its target checkpoint.
- Prevent an old successful verification from producing continue_allowed after the workspace changes.

Requirements:
- Capture the current workspace revision immediately before gate construction.
- Ignore the active run directory during revision capture.
- Compare the current revision with the target checkpoint revision.
- Do not write a positive gate when the revisions differ.
- Use a controlled repair_required result for a valid changed workspace state.
- Record a compact stale obligation in gate meta.
- Use failed only when current revision capture cannot be evaluated reliably.
- Keep public gate_result fields unchanged.
- Do not silently fall back to an older successful verification when a later stale capture exists for the same command and checkpoint.
- Select the latest valid or stale capture for each command first, then classify that selected capture.
- A latest stale capture must make the evidence stale even when an older successful capture exists.

Required tests:
- workspace changes after successful verification but before gate.
- old success followed by newer stale success.
- old success followed by newer failed capture.
- unchanged workspace still allows continue_allowed.
- current revision capture failure returns a controlled failed result.
- no positive gate is written for a stale workspace.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 4.

## Phase 4: Controlled Storage Failures

Goals:
- Convert file-system write failures into controlled domain results.
- Prevent silent command completion when storage fails.
- Keep partial record states detectable.

Requirements:
- Catch directory creation, file write, safe replacement, rename, and cleanup failures at each domain store boundary.
- Preserve domain-specific reasons:
  - checkpoint_write_failed
  - observation_write_failed
  - verification_write_failed
  - gate_write_failed
  - repair_write_failed
- Do not collapse all storage failures into one generic reason.
- Ensure supervisor commands render the controlled failure.
- Ensure serialized command processing continues after a controlled failure.
- Keep packet and meta partial states detectable by existing readers.
- Do not claim transactional writes across multiple files.
- Remove temporary files after failed safe replacement when possible.

Required tests:
- checkpoint write denied.
- observation write denied.
- verification pointer write denied.
- verification packet or meta write denied.
- gate packet or meta write denied.
- repair packet or meta write denied.
- supervisor prints a controlled failure and remains usable.
- no uncaught rejection escapes from control command processing.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 5.

## Phase 5: Bounded Configuration Validation

Goals:
- Ensure all byte limits are finite, non-negative, safe integers, and capped.
- Preserve current defaults and bounded streaming behavior.

Requirements:
- Define small internal validation helpers for byte limits.
- Validate maxDiffBytes, maxStdoutBytes, and maxStderrBytes before workspace reads or process execution.
- Reject NaN, Infinity, negative values, fractions, unsafe integers, and values above a hard ceiling.
- Keep zero as a valid fully truncated limit if existing behavior supports it consistently.
- Keep default limits unchanged.
- Do not allocate buffers based on unchecked caller values.
- Return controlled invalid_limit failures.
- Do not spawn a command or write process records when limits are invalid.

Required tests:
- NaN.
- positive Infinity.
- negative value.
- fractional value.
- unsafe integer.
- value above the hard ceiling.
- zero limit.
- default limit.
- command runner is not invoked for invalid limits.
- workspace capture does not start for invalid diff limits.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 6.

## Phase 6: Verification Pointer Integrity

Goals:
- Ensure verification stdout and stderr pointers remain present, contained, bounded, and consistent with meta hashes.
- Prevent damaged pointer files from satisfying a gate.

Requirements:
- Validate stdoutPointer and stderrPointer against the verification record directory.
- Reject absolute paths and paths outside the record directory.
- Require both pointer files to exist.
- Read pointer files with explicit byte ceilings.
- Verify stored byte sizes do not exceed configured or recorded limits.
- Verify stdout and stderr hashes against verification meta.
- Distinguish pointer missing, pointer invalid, pointer oversized, and pointer hash mismatch.
- Make damaged pointer records fail gate evaluation reliably.
- Keep raw output outside packet and meta JSON.
- Do not expose pointer readers through public barrel exports.

Required tests:
- stdout file missing.
- stderr file missing.
- stdout file modified.
- stderr file modified.
- pointer path escapes the record directory.
- pointer is absolute.
- pointer file exceeds the permitted size.
- intact pointer files still allow normal gate behavior.
- damaged pointer files cannot produce continue_allowed.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts

Stop after these checks pass. Read GOAL.md again before final validation.

## Final Cleanup and Validation

Goals:
- Remove obsolete helpers, duplicate checks, stale comments, and unused exports introduced or exposed during hardening.
- Keep active architecture documents aligned with the implemented behavior.
- Preserve the cleaned ownership boundaries.

Documentation requirements:
- Document physical containment, pre-write validation, gate-time freshness, controlled storage failures, bounded limits, and pointer integrity as implemented.
- Keep repair delivery, automatic execution, repair-result admission, self-development execution, and final proof marked as unimplemented.
- Keep active documents focused on current behavior.
- Do not alter historical release documents.

Final checks:
- npm run typecheck
- npm test -- test/runtime/
- npm test -- test/policy/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
- git diff --check

Completion:
- Confirm all six phases were completed in order.
- Confirm GOAL.md was read again before each phase.
- Confirm GOAL.md was not edited.
- Confirm invalid inputs write no process records.
- Confirm unsafe symbolic links cannot escape physical roots.
- Confirm stale workspaces cannot produce continue_allowed.
- Confirm storage failures are controlled.
- Confirm all configured byte limits are bounded.
- Confirm damaged verification pointers cannot satisfy a gate.
- Confirm command syntax and public packet shapes remain unchanged.
- Confirm the v2 supervisor writes no proof artifacts.
- Commit all completed changes after every final check passes.
