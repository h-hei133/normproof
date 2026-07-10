# v2.5.1 Goal: Terminal Supervisor Architecture Cleanup

Current task: clean up high-confidence v2 architectural debt while preserving the implemented terminal-supervisor behavior and proof boundaries.

Goals:

- Audit the v2 supervisor flow across contracts, runtime storage, and CLI presentation.
- Keep checkpoint, verification, gate, repair, session, and metadata files as process records only.
- Keep proof truth limited to the established kernel decisions and proof artifacts.
- Correct internal process-record bindings when a supervisor session references a stored checkpoint.
- Fail closed with a controlled repair result when the selected stored gate record is invalid or unreadable.
- Keep v2 planning documents explicit about the implemented v2.5.1 boundary.
- Record repair delivery, automatic execution, repair-result admission, and final proof as planned work only.

Implemented cleanup scope:

- Bind a verification checkpoint retained in supervisor session state to the durable checkpoint record's `createdAt` value.
- Do not manufacture a new session timestamp for an already stored checkpoint record.
- Convert an invalid or unreadable latest gate record into a controlled `gate_invalid` repair failure.
- Document that `/np repair` stores a packet only: it is not sent to the agent and is not executed.
- Document that the current v2.5.1 supervisor does not write `verdict.json` or `ledger.json`.
- Add focused regression coverage for the durable session binding and planning-document boundary.

Allowed changes:

- GOAL.md
- src/adapters/cli-supervisor/command-handler.ts
- src/adapters/cli-supervisor/session.ts
- src/runtime/agent-repair/repair-store.ts
- test/adapters/cli-supervisor/session-state.test.ts
- test/runtime/agent-repair/repair-store.test.ts
- test/docs/v2-planning-docs.test.ts
- docs/architecture/normproof-v2-plan/01-product-definition.md
- docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md
- docs/architecture/normproof-v2-plan/06-development-plan.md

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

Constraints:

- Do not add product features or commands.
- Do not add automatic repair execution, agent injection, or repair-result admission.
- Do not add final proof behavior.
- Do not write `verdict.json` or `ledger.json` from the v2 supervisor flow.
- Do not weaken validation, containment, bounded capture, stale detection, or fail-closed behavior.
- Do not change protocol contracts or public packet shapes.
- Do not add dependencies or package scripts.
- Keep file names short, stable, and lowercase kebab-case.

Verification:

- npm run typecheck
- npm test -- test/adapters/cli-supervisor/session-state.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
- git diff --check
