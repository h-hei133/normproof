# v2.3 Goal: Checkpoint Store and Workspace Evidence Capture

Current task: turn the v2.2 supervisor checkpoint placeholder into stored checkpoint records and bounded workspace evidence capture.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Add checkpoint storage under src/runtime/checkpoint.
- Add workspace revision calculation for git workspaces.
- Add changed files summary capture.
- Add bounded diff pointer capture.
- Add diff hash capture.
- Add allowed and forbidden path status capture.
- Add stale detection based on checkpoint id and workspace revision.
- Connect /np checkpoint to stored checkpoint records and compact observation metadata.
- Keep checkpoint records as process records, not proof truth.
- Keep supervisor behavior small and line-based.
- Keep package.json unchanged.

Allowed changes:
- GOAL.md
- src/contracts/v2/**
- src/runtime/checkpoint/**
- src/adapters/cli-supervisor/**
- test/contracts/**
- test/runtime/checkpoint/**
- test/adapters/cli-supervisor/**
- test/fixtures/cli-supervisor/**
- test/structure.test.ts
- docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md
- docs/architecture/normproof-v2-plan/04-checkpoint-gate.md
- docs/architecture/normproof-v2-plan/06-development-plan.md
- docs/architecture/normproof-v2-plan/07-boundaries-and-decisions.md

Do not modify:
- src/core/**
- src/engine/**
- src/policy/**
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/runbooks/**

Suggested files:
- src/runtime/checkpoint/checkpoint-store.ts
- src/runtime/checkpoint/workspace-revision.ts
- src/runtime/checkpoint/workspace-observation.ts
- src/runtime/checkpoint/stale-check.ts
- src/runtime/checkpoint/index.ts
- test/runtime/checkpoint/checkpoint-store.test.ts
- test/runtime/checkpoint/workspace-revision.test.ts
- test/runtime/checkpoint/workspace-observation.test.ts
- test/runtime/checkpoint/stale-check.test.ts
- test/adapters/cli-supervisor/supervisor-checkpoint.test.ts

Checkpoint storage requirements:
- Store records under .normproof/runs/<run-id>/checkpoints.
- Store observation metadata under .normproof/runs/<run-id>/observations.
- Store compact diff files by pointer, hash, and byte count.
- Do not embed full diff text in checkpoint records.
- Preserve parent checkpoint chain.
- Use the existing v2 checkpoint contract validator.
- Use root as the first parent marker.
- Use before, turn_end, verification, repair, and final only where the contract allows them.

Workspace capture requirements:
- Support git workspaces only in this version.
- Capture HEAD sha.
- Capture dirty diff hash.
- Capture changed file path ids.
- Capture diff pointer path.
- Capture diff byte count.
- Capture allowed path status.
- Capture forbidden path status.
- Return a controlled unsupported result for non-git workspaces.
- Deny path escape.
- Do not read secret files.
- Do not read full file bodies.
- Do not scan without bounds.

Supervisor integration requirements:
- /np checkpoint should create a stored checkpoint record.
- /np checkpoint should emit a concise human message.
- /np checkpoint should not write verdict.json.
- /np checkpoint should not write ledger.json.
- /np checkpoint should not run verification.
- /np checkpoint should not run gate logic.
- /np checkpoint should not send repair packets.
- /np status should show checkpoint count and last checkpoint id.
- Control lines must not be sent to the agent process.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing v2 contracts and validation helpers.
- Do not rebuild basic infrastructure unnecessarily.
- Do not add package scripts.
- Do not add dependencies.
- Do not add verification command execution.
- Do not add gate result generation.
- Do not add repair packet sending.
- Do not add final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat checkpoint records, observations, session state, or metadata as proof truth.
- Do not describe planned v2 behavior as implemented.
- File names and file contents must not use forbidden temporary wording from the user instruction.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/contracts/v2-agent-protocol.test.ts
- npm test -- test/contracts/v2-checkpoint-contracts.test.ts
- npm test -- test/runtime/checkpoint/checkpoint-store.test.ts
- npm test -- test/runtime/checkpoint/workspace-revision.test.ts
- npm test -- test/runtime/checkpoint/workspace-observation.test.ts
- npm test -- test/runtime/checkpoint/stale-check.test.ts
- npm test -- test/adapters/cli-supervisor/input-classifier.test.ts
- npm test -- test/adapters/cli-supervisor/session-state.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-checkpoint.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
