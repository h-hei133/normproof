# v1.0-rc2 Safe Local Proof Preview Path Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an explicit safe local input path for `reevaluate_proof` while preserving the four command modes and proof truth surfaces.

**Architecture:** Add a focused adapter helper that validates `localPreviewInput`, builds a restricted `EvidenceContentReader`, and wires existing proof evaluation plus ledger building into the existing v0.98 controlled proof preview entry. The self-development command keeps injected helpers as the first choice and falls back to local helpers only when explicit local input is valid.

**Tech Stack:** TypeScript, Vitest, existing NormProof contracts, existing proof engine, existing ledger builder.

---

### Task 1: Contract and Reader Tests

**Files:**
- Create: `test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`
- Modify: `test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts`

- [ ] Add tests proving `localPreviewInput` is accepted only in `reevaluate_proof`, requires `evidenceBaseDir`, `compiledObligations`, `task`, and `readerPolicy`, rejects raw content carriers, and preserves strict payload keys.
- [ ] Add tests proving the local reader loads only listed safe relative paths under `evidenceBaseDir`, rejects absolute paths, parent traversal, unlisted paths, and oversized files.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts` and verify the new tests fail before implementation.

### Task 2: Local Preview Helper

**Files:**
- Create: `src/adapters/project-development-feedback/self-development-local-proof-preview/index.ts`

- [ ] Implement `validateSelfDevelopmentLocalProofPreviewInput` with strict object validation and compact error messages.
- [ ] Implement `createSelfDevelopmentLocalProofPreviewReader` using `node:fs/promises`, `node:path`, and `node:crypto`; reject unsafe paths before reading and return content only through the existing reader interface.
- [ ] Implement `buildSelfDevelopmentLocalProofPreviewRuntime` by returning `{ reader, evaluateProof, buildLedger }` backed by `evaluateCompiledRun` and `buildProofLedger`.
- [ ] Run the focused local preview test and contract test.

### Task 3: Command Integration

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/types.ts`
- Modify: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/constants.ts`
- Modify: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/validators.ts`
- Modify: `src/adapters/project-development-feedback/self-development-workflow-command/index.ts`
- Modify: `test/adapters/project-development-feedback-self-development-workflow-command.test.ts`
- Modify: `test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`

- [ ] Add optional `localPreviewInput` to `ReevaluateProofPayload` only.
- [ ] In `runReevaluateProof`, keep injected helpers first; otherwise build local helpers when `localPreviewInput` is present.
- [ ] Keep the current blocked result when no helpers and no local input are supplied.
- [ ] Add tests for helper precedence, local helper execution, deterministic JSON, baseline `RunInputs` stability, no artifact writes, no ledger patching, no extra script, and no unsafe imports.
- [ ] Run focused command and dogfood tests.

### Task 4: Examples and Documentation

**Files:**
- Create: `examples/self-development-v1/06-reevaluate-proof-local-preview.input.json`
- Create: `examples/self-development-v1/evidence/typecheck-summary.txt`
- Modify: `examples/self-development-v1/README.md`
- Modify: `README.md`
- Modify: `docs/releases/v1.md`
- Modify: `docs/dogfood/v1-self-development-demo.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify: `test/docs/v1-release-surface.test.ts`
- Modify: focused architecture doc-lock tests if wording expectations change.

- [ ] Document v1.0-rc2 as a safe local proof preview path.
- [ ] Keep the existing blocked example and add the new local preview recipe.
- [ ] State that preview output is metadata and does not replace `verdict.json` or `ledger.json`.
- [ ] Run doc-focused tests.

### Task 5: Verification and Commit

**Files:**
- No planned source changes beyond Tasks 1-4.

- [ ] Run `rtk npm run typecheck`.
- [ ] Run every verification command listed in `GOAL.md`.
- [ ] Inspect `rtk git status --short` and clean only generated benchmark residue unrelated to the task.
- [ ] Run reserved-word scan over changed files.
- [ ] Commit all intended changes with a concise rc2 message after all checks pass.
