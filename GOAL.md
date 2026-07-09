# v2.5.1 Goal: Repair Packet Boundary Hardening

Current task: harden v2.5 repair packet storage and binding without automatic repair execution, agent injection, final proof, or proof artifact writes.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Keep v2.5 repair packet behavior.
- Keep /np repair connected to process records only.
- Load the latest gate result by createdAt from gate meta.
- Use file name as a tie breaker only when createdAt is equal or missing.
- Bind repair packets to the checkpoint id from the selected gate result.
- Use the matching checkpoint record for target workspace revision.
- Return a controlled failed result if the matching checkpoint record is missing.
- Store repair packet meta next to the repair packet.
- Include open obligation ids, missing evidence ids, failed evidence ids, createdAt, and proof flags in repair meta.
- Keep the public repair_packet contract unchanged.
- Keep package.json unchanged.

Allowed changes:
- GOAL.md
- src/runtime/agent-repair/**
- src/runtime/agent-gate/**
- src/runtime/checkpoint/**
- src/adapters/cli-supervisor/**
- test/runtime/agent-repair/**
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
- Update gate loading so latest gate selection uses gate meta createdAt.
- Preserve deterministic ordering when createdAt values match.
- Add a helper to read a checkpoint record by checkpoint id if an existing helper already fits.
- Bind repair packet target checkpoint id to the selected gate result checkpoint id.
- Bind repair packet target workspace revision to the matching checkpoint record.
- Do not silently bind to a later checkpoint that was created after the gate result.
- Store repair meta under .normproof/runs/<run-id>/repair.
- Keep repair meta outside the public repair_packet contract.
- Do not embed stdout, stderr, diff bodies, or secret file bodies in repair packet or repair meta.
- Do not read secret files.
- Do not scan workspace files.
- Do not write verdict.json.
- Do not write ledger.json.

Suggested tests:
- test/runtime/agent-gate/gate-result-builder.test.ts should prove latest gate loading uses createdAt, not file name order.
- test/runtime/agent-repair/repair-store.test.ts should prove repair target uses the gate checkpoint record, not a later checkpoint.
- test/runtime/agent-repair/repair-store.test.ts should prove missing matching checkpoint returns a controlled failed result.
- test/runtime/agent-repair/repair-store.test.ts should prove repair meta stores open obligation ids and missing or failed evidence ids.
- test/adapters/cli-supervisor/supervisor-repair.test.ts should keep /np repair behavior and status output unchanged.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing v2 agent protocol validators.
- Reuse existing checkpoint, verification, gate, and repair helpers.
- Reuse existing process record style.
- Do not rebuild basic infrastructure unnecessarily.
- Do not add package scripts.
- Do not add dependencies.
- Do not add automatic repair execution.
- Do not add agent message injection.
- Do not add repair result handling.
- Do not add final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat repair packets, repair meta, gate results, verification records, checkpoint records, observations, session state, dirty hashes, or metadata as proof truth.
- Do not describe planned v2 behavior as implemented.
- File names and file contents must not use forbidden temporary wording from the user instruction.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/runtime/agent-repair/repair-packet-builder.test.ts
- npm test -- test/runtime/agent-repair/repair-store.test.ts
- npm test -- test/runtime/agent-gate/gate-result-builder.test.ts
- npm test -- test/runtime/verification/verification-store.test.ts
- npm test -- test/runtime/checkpoint/checkpoint-store.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-repair.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
