# v2.5 Goal: Repair Packet Flow

Current task: add repair packet process records from repair_required gate results without automatic repair execution, agent injection, final proof, or proof artifact writes.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Add repair packet building under src/runtime/agent-repair.
- Build repair_packet from stored gate_result process records.
- Include target checkpoint id.
- Include target workspace revision.
- Include missing evidence ids.
- Include failed evidence ids when available.
- Include concise agent-facing repair instructions.
- Store repair_packet as a process record only.
- Add /np repair as a controlled supervisor command.
- /np repair should build and store a repair_packet when the latest gate requires repair.
- /np repair should return a controlled error when repair is not needed or gate data is missing.
- Keep /np verify and /np gate behavior unchanged.
- Keep package.json unchanged.

Allowed changes:
- GOAL.md
- src/runtime/agent-repair/**
- src/runtime/agent-gate/**
- src/runtime/verification/**
- src/runtime/checkpoint/**
- src/adapters/cli-supervisor/**
- test/runtime/agent-repair/**
- test/runtime/agent-gate/**
- test/runtime/verification/**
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

Suggested files:
- src/runtime/agent-repair/repair-packet-builder.ts
- src/runtime/agent-repair/repair-store.ts
- src/runtime/agent-repair/index.ts
- test/runtime/agent-repair/repair-packet-builder.test.ts
- test/runtime/agent-repair/repair-store.test.ts
- test/adapters/cli-supervisor/supervisor-repair.test.ts

Repair packet requirements:
- Use existing v2 agent protocol repair_packet validator.
- Accept only gate_result packets with repair_required status.
- Reject continue_allowed gate results with a controlled failed result.
- Bind repair_packet to run id, target checkpoint id, and target workspace revision.
- Use latest checkpoint record for target workspace revision when available.
- Include missing evidence ids from the gate result.
- Include failed evidence ids when the gate store can provide them.
- Include compact open obligation ids.
- Include concise agent-facing instructions.
- Store records under .normproof/runs/<run-id>/repair.
- Do not embed stdout, stderr, diff bodies, or secret file bodies.
- Do not read secret files.
- Do not scan workspace files.
- Do not write verdict.json.
- Do not write ledger.json.

Supervisor integration requirements:
- Add /np repair as a controlled command.
- /np repair should load the latest stored gate result.
- /np repair should build and store a repair_packet when the gate status is repair_required.
- /np repair should show the repair packet path and summary.
- /np repair should not send content to the agent process.
- /np repair should not execute commands.
- /np repair should not mark obligations closed.
- /np repair should not write proof artifacts.
- /np status should show last repair packet id when present.
- Control lines must not be sent to the agent process.
- Unknown /np commands must still return controlled errors.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing v2 agent protocol validators.
- Reuse existing checkpoint, verification, and gate helpers.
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
- Do not treat repair packets, gate results, verification records, checkpoint records, observations, session state, dirty hashes, or metadata as proof truth.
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
- npm test -- test/adapters/cli-supervisor/supervisor-verification.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-repair.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
