# v2.4 Goal: Verification Capture and Gate Result

Current task: add bounded verification capture and gate result process records without adding repair sending, final proof, or proof artifact writes.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Add verification capture under src/runtime/verification.
- Add gate result building under src/runtime/agent-gate.
- Capture allowed verification command results as bounded process records.
- Store stdout and stderr as pointer files with byte limits.
- Store exit code, duration, command id, command text, truncation flags, and checkpoint binding.
- Emit verification_result packets using existing v2 agent protocol contracts.
- Create verification checkpoint records for captured command runs.
- Emit gate_result packets using existing v2 agent protocol contracts.
- Return continue_allowed when required verification evidence is present and successful.
- Return repair_required when required verification evidence is missing or failed.
- Keep all verification and gate outputs as process records only, not proof truth.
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
- test/structure.test.ts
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
- src/runtime/verification/command-allowlist.ts
- src/runtime/verification/verification-capture.ts
- src/runtime/verification/verification-store.ts
- src/runtime/verification/index.ts
- src/runtime/agent-gate/gate-result-builder.ts
- src/runtime/agent-gate/index.ts
- test/runtime/verification/command-allowlist.test.ts
- test/runtime/verification/verification-capture.test.ts
- test/runtime/verification/verification-store.test.ts
- test/runtime/agent-gate/gate-result-builder.test.ts
- test/adapters/cli-supervisor/supervisor-verification.test.ts

Verification capture requirements:
- Accept only explicitly allowed command ids.
- Use argv arrays for execution.
- Reject shell string execution.
- Reject unknown command ids.
- Reject commands outside the allowlist.
- Capture exit code.
- Capture duration in milliseconds.
- Capture stdout pointer file.
- Capture stderr pointer file.
- Enforce stdout and stderr byte limits.
- Record truncation status.
- Bind verification_result to run id and checkpoint id.
- Store records under .normproof/runs/<run-id>/verification.
- Do not embed raw stdout or stderr in JSON records.
- Do not read secret files.
- Do not scan workspace files.
- Do not write verdict.json.
- Do not write ledger.json.

Gate result requirements:
- Build gate_result from required evidence ids and captured verification records.
- Use continue_allowed only when all required verification evidence is present and successful.
- Use repair_required when required verification evidence is missing or failed.
- Include open obligation ids and missing evidence ids.
- Keep gate_result as a process record only.
- Do not send repair packets.
- Do not inject messages into the agent.
- Do not finalize proof.
- Do not write verdict.json.
- Do not write ledger.json.

Supervisor integration requirements:
- Add /np verify as a controlled command only when an allowlist is configured.
- /np verify should run one allowed command id and store verification records.
- /np verify should create a verification checkpoint.
- /np gate should build and store a gate_result packet from current process records.
- /np status should show last verification id and last gate status when present.
- Control lines must not be sent to the agent process.
- Unknown /np commands must still return controlled errors.
- If no verification configuration exists, /np verify and /np gate should return controlled errors.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing v2 agent protocol validators.
- Reuse existing checkpoint runtime helpers.
- Reuse existing process record style.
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
- npm test -- test/runtime/checkpoint/workspace-observation.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-checkpoint.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-verification.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
