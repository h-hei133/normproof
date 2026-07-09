# v2.2 Goal: Terminal Supervisor Shell

Current task: add the first terminal supervisor shell and fix the small v2.1 contract gaps without adding gate, verification, repair, or proof behavior.

Goals:
- Add a minimal terminal supervisor shell under src/adapters/cli-supervisor.
- Add tests under test/adapters/cli-supervisor.
- Add a fixture terminal agent under test/fixtures/cli-supervisor.
- Preserve normal terminal agent input and output.
- Intercept only NormProof control commands that start with /np.
- Support /np status.
- Support /np checkpoint as a session-level placeholder only.
- Support /np exit.
- Return controlled errors for unknown /np commands.
- Ensure /np commands are not forwarded to the agent.
- Handle agent process exit.
- Handle agent launch failure.
- Do not write proof artifacts.
- Fix v2.1 contract gap: agent checkpoint packet kind must use the same checkpoint kind enum as checkpoint records.
- Improve v2 parser error handling so invalid JSON produces a controlled contract error.
- Keep package.json unchanged.

Allowed changes:
- src/contracts/v2/**
- src/adapters/cli-supervisor/**
- test/contracts/**
- test/adapters/cli-supervisor/**
- test/fixtures/cli-supervisor/**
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

Suggested files:
- src/adapters/cli-supervisor/session.ts
- src/adapters/cli-supervisor/input-router.ts
- src/adapters/cli-supervisor/command-handler.ts
- src/adapters/cli-supervisor/supervisor.ts
- src/adapters/cli-supervisor/index.ts
- test/adapters/cli-supervisor/input-router.test.ts
- test/adapters/cli-supervisor/session-state.test.ts
- test/adapters/cli-supervisor/supervisor-shell.test.ts
- test/fixtures/cli-supervisor/echo-agent.ts

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Reuse existing contract and test style.
- Keep the shell small and testable.
- Do not add package scripts.
- Do not add dependencies.
- Do not implement workspace observation.
- Do not implement verification command execution.
- Do not implement gate result generation.
- Do not implement repair packet sending.
- Do not implement final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat session state or checkpoints as proof truth.
- Do not read real workspace state.
- Do not execute commands other than the explicitly provided fixture agent process in tests.
- Do not describe planned v2 behavior as implemented.
- Do not rebuild basic infrastructure unnecessarily.
- File names and file contents must not use forbidden temporary wording from the user instruction.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/contracts/v2-agent-protocol.test.ts
- npm test -- test/contracts/v2-checkpoint-contracts.test.ts
- npm test -- test/adapters/cli-supervisor/input-router.test.ts
- npm test -- test/adapters/cli-supervisor/session-state.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
