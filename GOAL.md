# Architecture Cleanup Goal: v2 Internal Coherence

Current task: clean the v2 implementation architecture while preserving current commands, public packet shapes, process-record boundaries, and proof behavior.

Execution discipline:
- Treat GOAL.md as immutable task input.
- Do not edit GOAL.md.
- Complete the phases in the listed order.
- Before starting each phase, read GOAL.md again and review that phase in full.
- Do not start a later phase until the current phase checks pass.
- Fix failures inside the current phase before continuing.
- Keep each phase focused and avoid unrelated changes.
- Do not create temporary planning files.
- Preserve completed behavior unless this document explicitly requires a correction.
- Include the existing GOAL.md in the final commit if it is uncommitted, but do not change its contents.

Global boundaries:
- Do not add product commands or product features.
- Do not change src/contracts/v2 or public packet shapes.
- Do not add repair delivery, automatic repair execution, agent injection, repair-result admission, or final proof.
- Do not write verdict.json or ledger.json from the v2 supervisor flow.
- Do not add dependencies or package scripts.
- Do not weaken path containment, bounded capture, secret protection, stale detection, validation, or fail-closed behavior.
- Keep adapters from deciding proof truth.
- Keep checkpoint, verification, gate, repair, session, and meta data as process records only.
- Keep file names short, stable, lowercase, and kebab-case.
- Use only durable product terminology in file names and file contents.
- Honor the reserved-word restrictions enforced by the existing structure tests.
- Reuse existing validators, revision helpers, checkpoint helpers, and path safety helpers.
- Do not build a large generic storage framework.

Allowed changes:
- src/runtime/checkpoint/**
- src/runtime/verification/**
- src/runtime/agent-gate/**
- src/runtime/agent-repair/**
- src/runtime/run-records/**
- src/adapters/cli-supervisor/**
- src/policy/v2-repair/**
- test/runtime/checkpoint/**
- test/runtime/verification/**
- test/runtime/agent-gate/**
- test/runtime/agent-repair/**
- test/runtime/run-records/**
- test/adapters/cli-supervisor/**
- test/policy/v2-repair/**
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

## Phase 1: Record Identity and Fail-Closed Reads

Goals:
- Remove manufactured checkpoint and manifest values from the supervisor flow.
- Require a real task manifest hash for checkpoint and verification actions.
- Require a real stored checkpoint before gate construction.
- Remove the ckpt_gate_root fallback.
- Validate run id consistency across checkpoint, verification, gate, and repair records.
- Distinguish missing records from invalid records.
- Do not silently skip invalid verification records.
- Convert invalid stored data into controlled failed results.
- Keep status and exit behavior available when execution configuration is incomplete.

Requirements:
- A checkpoint or verification action without a task manifest hash must fail without writing process records.
- A gate action without a real stored checkpoint must fail without writing a gate result.
- A record with a different run id must not participate in the active run.
- Invalid verification JSON must not be treated as missing evidence.
- Invalid checkpoint, verification, gate, or repair records must not produce a positive gate result.
- Preserve current command syntax and public packet shapes.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 2.

## Phase 2: Verification and Gate Revision Consistency

Goals:
- Preserve verification history instead of overwriting one result per command id.
- Give each stored verification capture a stable internal record id and created time.
- Bind each capture to its run id, checkpoint id, and checkpoint workspace revision through validated process meta.
- Capture workspace revision after command execution.
- Mark verification stale when the workspace changes during execution.
- Select gate evidence only from the target run and target checkpoint.
- Select the latest valid capture for each required command by created time and stable id ordering.
- Prevent stale, mismatched, invalid, or missing captures from producing continue_allowed.

Storage requirements:
- Store each verification capture in its own contained directory.
- Keep stdout and stderr bounded and stored by pointer.
- Keep raw output outside packet and meta JSON.
- Keep the public verification_result packet unchanged.
- Store internal revision and ordering data in validated process meta.
- Do not delete earlier verification captures when the same command runs again.

Gate requirements:
- Verify that each selected capture belongs to the active run.
- Verify that each selected capture binds to the gate checkpoint.
- Verify that its pre-execution revision matches the checkpoint revision.
- Verify that its post-execution revision remains unchanged.
- Use the existing gate statuses.
- Use failed when the gate cannot evaluate stored records reliably.
- Use repair_required for valid missing, failed, or stale evidence.
- Never use exit code alone as sufficient evidence.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/checkpoint/
- npm test -- test/adapters/cli-supervisor/

Stop after these checks pass. Read GOAL.md again before Phase 3.

## Phase 3: Process Record Storage Cleanup

Goals:
- Make storage behavior consistent across checkpoint, verification, gate, and repair records.
- Separate pure packet construction from file storage and stored-record loading.
- Remove repeated contained-path, JSON read, JSON write, and stable ordering code where a small shared helper is justified.
- Keep helpers internal and narrow.

Suggested structure:
- src/runtime/agent-gate/gate-result-builder.ts
- src/runtime/agent-gate/gate-store.ts
- src/runtime/agent-repair/repair-packet-builder.ts
- src/runtime/agent-repair/repair-store.ts
- src/runtime/verification/verification-capture.ts
- src/runtime/verification/verification-store.ts
- src/runtime/run-records/json-files.ts
- src/runtime/run-records/record-order.ts
- src/runtime/run-records/record-paths.ts

Requirements:
- Create a shared helper only when at least two runtime areas use the same behavior.
- Validate JSON before returning stored records.
- Use contained paths for every read and write.
- Use stable created time and id ordering.
- Distinguish absent packet, invalid packet, absent meta, and invalid meta.
- Make packet and meta partial-write states detectable.
- Use safe replacement writes for compact JSON records when practical.
- Do not hide domain-specific failure reasons behind generic errors.
- Remove duplicate comments and obsolete local helpers after replacement.
- Preserve all public packet files and command behavior.

Phase checks:
- npm run typecheck
- npm test -- test/runtime/run-records/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/

Stop after these checks pass. Read GOAL.md again before Phase 4.

## Phase 4: Supervisor Responsibility Cleanup

Goals:
- Keep supervisor.ts focused on child process lifecycle, stream handling, serialized input, and session lifetime.
- Move control action execution into a focused module.
- Move terminal message construction into a focused module.
- Keep session updates as pure projections from validated successful results.
- Prevent session state from manufacturing durable record fields.

Suggested structure:
- src/adapters/cli-supervisor/supervisor.ts
- src/adapters/cli-supervisor/control-actions.ts
- src/adapters/cli-supervisor/control-output.ts
- src/adapters/cli-supervisor/command-handler.ts
- src/adapters/cli-supervisor/session.ts
- src/adapters/cli-supervisor/input-classifier.ts

Requirements:
- Keep command handling explicit.
- Do not add a dynamic command registry.
- Keep control lines out of the child agent input.
- Preserve command syntax and human output meaning.
- Preserve serialized control execution.
- Keep child process error and close behavior stable.
- Session checkpoint data must come from durable checkpoint results.
- Gate and repair session fields must come from validated stored results.
- Keep proofArtifactsWritten fixed to false in this supervisor flow.

Phase checks:
- npm run typecheck
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/runtime/checkpoint/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/runtime/agent-repair/

Stop after these checks pass. Read GOAL.md again before Phase 5.

## Phase 5: Ownership and Export Cleanup

Goals:
- Put repair instruction decisions under policy ownership.
- Keep repair runtime responsible for packet construction, validation, and storage.
- Keep adapters responsible only for invoking runtime work and presenting results.
- Reduce public index exports to stable entry points and required types.
- Keep internal helpers imported from their owning files.

Repair ownership requirements:
- Move missing and failed evidence to instruction decisions into src/policy/v2-repair.
- Keep the policy pure and free of file-system or process side effects.
- Keep repair packet validation and storage in runtime.
- Preserve current instruction output and packet shape.

Export requirements:
- Inspect all call sites before removing an export.
- Keep stable high-level runtime functions exported.
- Remove implementation helpers from index files when no external caller requires them.
- Import test-only helpers from their owning files.
- Remove obsolete deprecated session fields only when no caller remains.
- Do not create compatibility wrappers without a real caller.

Phase checks:
- npm run typecheck
- npm test -- test/policy/v2-repair/
- npm test -- test/runtime/agent-repair/
- npm test -- test/runtime/verification/
- npm test -- test/runtime/agent-gate/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts

Stop after these checks pass. Read GOAL.md again before Phase 6.

## Phase 6: Architecture Locks and Final Validation

Goals:
- Add focused architecture tests for the cleaned ownership boundaries.
- Add regression tests for damaged, stale, mismatched, and partial process records.
- Update active architecture documents to describe current behavior clearly.
- Remove stale wording that presents planned behavior as implemented.
- Preserve historical release documents.

Required architecture checks:
- adapters may depend on runtime, policy, and contracts.
- runtime must not depend on adapters.
- policy must not depend on adapters.
- process-record code must not decide final proof truth.
- the v2 supervisor must not write proof artifacts.
- session projection must not manufacture durable record fields.
- stored-record readers must fail closed on invalid data.
- public packet shapes remain unchanged.

Required scenario coverage:
- verification result from another run
- verification result from another checkpoint
- verification output with invalid JSON
- verification meta with invalid JSON
- gate packet with invalid JSON
- gate meta with invalid JSON
- checkpoint missing
- checkpoint invalid
- packet present with meta absent
- meta present with packet absent
- repeated verification command
- repeated gate for one checkpoint
- workspace change during verification
- stale verification excluded from a positive gate
- repair packet bound to its gate checkpoint
- no verdict.json or ledger.json from supervisor actions

Documentation requirements:
- Describe implemented behavior, planned behavior, compatibility-only behavior, test-only behavior, proof truth, and process records separately.
- Keep active documents focused on current architecture rather than a long history log.
- Keep the current command set accurate.
- Do not claim repair delivery, execution, repair-result admission, or final proof is implemented.

Final verification:
- npm run typecheck
- npm test -- test/runtime/
- npm test -- test/policy/
- npm test -- test/adapters/cli-supervisor/
- npm test -- test/structure.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
- git diff --check

Completion:
- Confirm every phase was completed in order.
- Confirm GOAL.md was read again before each phase.
- Confirm GOAL.md was not edited.
- Confirm public packet shapes and command syntax remain unchanged.
- Confirm no proof artifacts were written by the v2 supervisor flow.
- Commit all completed cleanup changes after every final check passes.
