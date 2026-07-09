# v2.4.1 Goal: Verification Capture Boundary Hardening

Current task: harden v2.4 verification capture boundaries without adding repair sending, final proof, or proof artifact writes.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Keep v2.4 verification capture and gate result behavior.
- Keep /np verify and /np gate connected to process records only.
- Harden stdout and stderr capture so process memory remains bounded during command execution.
- Keep stdout and stderr pointer files bounded by configured byte limits.
- Keep truncation flags accurate.
- Ensure invalid command ids fail before checkpoint or observation records are written.
- Ensure unknown command ids do not run commands.
- Ensure unknown command ids do not create verification checkpoints.
- Keep argv execution with shell disabled.
- Keep package.json unchanged.

Allowed changes:
- GOAL.md
- src/runtime/verification/**
- src/runtime/agent-gate/**
- src/runtime/checkpoint/**
- src/adapters/cli-supervisor/**
- test/runtime/verification/**
- test/runtime/agent-gate/**
- test/runtime/checkpoint/**
- test/adapters/cli-supervisor/**
- docs/architecture/normproof-v2-plan/04-checkpoint-gate.md
- docs/architecture/normproof-v2-plan/05-json-protocol-and-artifacts.md
- docs/architecture/normproof-v2-plan/06-development-plan.md
- docs/architecture/normproof-v2-plan/07-boundaries-and-decisions.md

Do not modify:
- src/contracts/v2/**
- src/core/**
- src/engine/**
- src/policy/**
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/runbooks/**

Required fixes:
- Change default command execution capture so stdout and stderr are bounded while data is received.
- Do not collect unbounded stdout or stderr before applying byte limits.
- Continue consuming command output after the limit is reached so the child process can finish.
- Keep stdout and stderr pointer file contents within byte limits.
- Keep result JSON free of raw stdout and raw stderr fields.
- Resolve allowlist command id before creating verification checkpoint records.
- If command id is unknown or invalid, return a controlled failed result without writing checkpoint, observation, stdout, stderr, or result records.
- Preserve successful verification checkpoint behavior for allowed command ids.
- Preserve gate result behavior.
- Preserve missing verification config controlled errors.
- Keep all records as process records only, not proof truth.

Suggested tests:
- test/runtime/verification/verification-capture.test.ts should prove very large stdout and stderr are bounded during capture and files remain within limits.
- test/runtime/verification/verification-store.test.ts should prove unknown command ids do not create verification checkpoints or verification records.
- test/adapters/cli-supervisor/supervisor-verification.test.ts should prove /np verify unknown id returns a controlled error and does not write verification checkpoints.
- Existing gate tests should continue to pass unchanged.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing verification, checkpoint, and gate helpers.
- Do not rebuild basic infrastructure unnecessarily.
- Do not add package scripts.
- Do not add dependencies.
- Do not add repair packet sending.
- Do not add repair result handling.
- Do not add final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat verification records, gate results, checkpoint records, observations, session state, dirty hashes, or metadata as proof truth.
- Do not describe planned v2 behavior as implemented.
- File names and file contents must not use forbidden temporary wording from the user instruction.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/runtime/verification/command-allowlist.test.ts
- npm test -- test/runtime/verification/verification-capture.test.ts
- npm test -- test/runtime/verification/verification-store.test.ts
- npm test -- test/runtime/agent-gate/gate-result-builder.test.ts
- npm test -- test/runtime/checkpoint/checkpoint-store.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-verification.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
