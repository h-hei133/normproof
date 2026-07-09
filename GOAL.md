# v2.2.1 Goal: Terminal Supervisor Cleanup

Current task: clean up the v2.2 terminal supervisor shell without adding new product behavior.

Goals:
- Rename the input classification file and symbols to remove user-forbidden wording.
- Update imports, exports, and tests after the rename.
- Keep the v2.2 launch failure fix.
- Keep the terminal supervisor behavior unchanged.
- Keep /np status, /np checkpoint, and /np exit behavior unchanged.
- Keep /np checkpoint as a session placeholder only.
- Keep control lines away from the agent process.
- Keep invalid JSON contract parsing as controlled V2ContractError.
- Keep checkpoint packet kind aligned with checkpoint record kind.
- Do not leave forbidden wording in this goal file.

Allowed changes:
- src/adapters/cli-supervisor/**
- test/adapters/cli-supervisor/**
- src/contracts/v2/**
- test/contracts/**
- docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md
- docs/architecture/normproof-v2-plan/06-development-plan.md
- docs/architecture/normproof-v2-plan/07-boundaries-and-decisions.md

Do not modify:
- src/runtime/**
- src/core/**
- src/engine/**
- src/policy/**
- package.json
- norm-packs/**
- norm-sources/**
- examples/**
- docs/releases/**
- docs/runbooks/**

Expected cleanup:
- Use input-classifier as the clean stable input classification module name.
- Use classifyInputLine and ClassifiedInput family symbols.
- Update all tests and exports.
- Ensure new and changed file names and file contents avoid the user-provided forbidden wording.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep the shell small and testable.
- Do not add package scripts.
- Do not add dependencies.
- Do not add workspace observation.
- Do not add verification command execution.
- Do not add gate result generation.
- Do not add repair packet sending.
- Do not add final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat session state or placeholder checkpoints as proof truth.
- Do not read real workspace state.
- Do not describe planned v2 behavior as implemented.
- Do not rebuild basic infrastructure unnecessarily.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/contracts/v2-agent-protocol.test.ts
- npm test -- test/contracts/v2-checkpoint-contracts.test.ts
- npm test -- test/adapters/cli-supervisor/input-classifier.test.ts
- npm test -- test/adapters/cli-supervisor/session-state.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
