# v0.100 v1 Hardening and Dogfood Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the existing v0.99 self-development workflow command for v1 release with dogfood coverage, documentation locks, and boundary regression checks.

**Architecture:** Keep the v0.99 command and v0.94 through v0.98 proof surfaces unchanged. Add a shared test fixture module for compact deterministic project-development metadata, add one chained dogfood adapter test, and update documentation/doc-lock tests to describe the v1 workflow and limits.

**Tech Stack:** TypeScript, Vitest, existing project-development feedback contracts/adapters/runtime, existing `tsx` script runner, no new dependencies.

---

### Task 1: Add Dogfood Red Test

**Files:**
- Create: `test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`
- Create: `test/fixtures/project-development-feedback/self-development-workflow-command.ts`
- Modify: `test/adapters/project-development-feedback-self-development-workflow-command.test.ts`

- [ ] Write the dogfood test first. It must import a future shared fixture module and run `prepare_agent_work`, `intake_agent_result`, `admit_evidence`, `reevaluate_proof` blocked, and `reevaluate_proof` with injected proof runtime helpers.
- [ ] Assert the status sequence is `prepared`, `reconciled`, `admitted`, `blocked`, `reevaluated`.
- [ ] Assert deterministic JSON text output for `prepare_agent_work`.
- [ ] Assert `noArtifactWrite`, locked proof boundary flags, no baseline `RunInputs` mutation, and a v0.98 integrated delta from proof result comparison.
- [ ] Assert package script allowlist and adapter source exclusions for agent execution APIs, command execution APIs, proof artifact writers, ledger patch writers, and Continuous Integration APIs.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts` and verify it fails because the shared fixture module does not exist.

### Task 2: Extract Shared Test Fixture

**Files:**
- Create: `test/fixtures/project-development-feedback/self-development-workflow-command.ts`
- Modify: `test/adapters/project-development-feedback-self-development-workflow-command.test.ts`

- [ ] Move the compact metadata builders currently local to the v0.99 adapter test into the shared fixture module.
- [ ] Export fixture helpers for command input, prepare payload, intake payload, admission payload, re-evaluation payload, baseline run inputs, compiled obligations, task manifest, preview verdict, preview ledger, and package/source paths.
- [ ] Rewrite the v0.99 adapter test to import the shared helpers and keep its existing behavior assertions.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-command.test.ts test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts` and verify both pass.

### Task 3: Update v1 Documentation Locks

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`
- Modify: `GOAL.md`

- [ ] Add a README v1 workflow section for `project-development:self-dev`, the four explicit modes, compact JSON input, deterministic JSON output, external agent work outside NormProof, blocked command-line `reevaluate_proof`, helper-supplied v0.98 preview, and verdict/ledger proof truth surfaces.
- [ ] Add a concise v1 limitations section using the required limits without reserved wording.
- [ ] Mark v0.100 as v1 hardening and dogfood release in system map and capability map.
- [ ] Mark v1 self-development workflow as available with stated limits in the capability map.
- [ ] Update doc-lock tests to assert README workflow text, system map v0.100 status, and capability map v1 availability.
- [ ] Replace reserved wording in `GOAL.md` with equivalent safe wording.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.

### Task 4: Verify, Review, and Commit

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts test/adapters/project-development-feedback-self-development-workflow-command.test.ts`.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Restore only benchmark-generated tracked fixture residue if benchmark commands update it.
- [ ] Run `rtk git diff --check`.
- [ ] Stage intended files.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Review the staged diff for scope, proof-boundary, package-script, dependency, and reserved-word constraints.
- [ ] Commit after all checks pass.
