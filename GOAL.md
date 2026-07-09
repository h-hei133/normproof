# v2.3.1 Goal: Checkpoint Evidence Boundary Hardening

Current task: harden v2.3 checkpoint workspace evidence boundaries without adding verification, gate, repair, or proof behavior.

Goals:
- Update GOAL.md as the active milestone document for this task.
- Keep v2.3 checkpoint storage behavior.
- Keep /np checkpoint connected to stored checkpoint records.
- Keep checkpoint records and observations as process records only.
- Harden workspace revision capture so secret path bodies are not read into dirtyDiffHash material.
- Keep dirtyDiffHash deterministic for non-secret tracked diffs and changed path metadata.
- Preserve awareness that secret paths changed without capturing secret bodies.
- Ensure allowed and forbidden path status accounts for secret path names without reading secret bodies.
- Deny explicit runRoot values outside workspaceRoot.
- Add focused regression tests for secret-safe revision, forbidden secret path status, and runRoot containment.
- Keep package.json unchanged.

Allowed changes:
- GOAL.md
- src/runtime/checkpoint/**
- src/adapters/cli-supervisor/**
- test/runtime/checkpoint/**
- test/adapters/cli-supervisor/**
- docs/architecture/normproof-v2-plan/04-checkpoint-gate.md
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
- Replace full git diff use in workspace revision capture with safe path-scoped diff material.
- Exclude secret path bodies from revision hash input.
- Include redacted secret path names or markers in revision hash input so secret path changes still affect staleness.
- Keep observation diff patch limited to non-secret paths.
- Compute allowed and forbidden path status from all changed path names, while keeping diff body capture limited to non-secret paths.
- Deny explicit runRoot outside workspaceRoot with a controlled failed or denied result.
- Keep non-git workspace behavior as controlled unsupported.
- Keep parent checkpoint chain behavior unchanged.

Suggested tests:
- test/runtime/checkpoint/workspace-revision.test.ts should prove secret body text is not included in dirty material by exposing a safe helper or using a focused regression path.
- test/runtime/checkpoint/workspace-observation.test.ts should prove forbidden secret path changes produce forbidden violation while diff text omits secret content.
- test/runtime/checkpoint/checkpoint-store.test.ts should prove explicit runRoot outside workspaceRoot is denied.
- test/adapters/cli-supervisor/supervisor-checkpoint.test.ts should keep /np checkpoint storage behavior and no proof artifact writes.

Requirements:
- Keep file names short, stable, lowercase, and kebab-case.
- Keep code small and testable.
- Reuse existing checkpoint runtime helpers.
- Do not rebuild basic infrastructure unnecessarily.
- Do not add package scripts.
- Do not add dependencies.
- Do not add verification command execution.
- Do not add gate result generation.
- Do not add repair packet sending.
- Do not add final proof.
- Do not write verdict.json.
- Do not write ledger.json.
- Do not treat checkpoint records, observations, session state, dirty hashes, or metadata as proof truth.
- Do not describe planned v2 behavior as implemented.
- File names and file contents must not use forbidden temporary wording from the user instruction.
- Use serena MCP and Superpowers Plugin effectively.
- Commit the completed changes after verification passes.

Verification:
- npm run typecheck
- npm test -- test/runtime/checkpoint/workspace-revision.test.ts
- npm test -- test/runtime/checkpoint/workspace-observation.test.ts
- npm test -- test/runtime/checkpoint/checkpoint-store.test.ts
- npm test -- test/runtime/checkpoint/stale-check.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-checkpoint.test.ts
- npm test -- test/adapters/cli-supervisor/supervisor-shell.test.ts
- npm test -- test/docs/v2-planning-docs.test.ts
- npm test
