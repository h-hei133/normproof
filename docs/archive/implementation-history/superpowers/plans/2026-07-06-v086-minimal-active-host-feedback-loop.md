# v0.86 Minimal Active Host Feedback Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the minimal adapter-level host feedback loop for project-development feedback.

**Architecture:** The new adapter owns only orchestration and compact feedback mapping. It delegates workspace metadata to v0.83, selected-read metadata to v0.84, and candidate classification plus audit to v0.85.

**Tech Stack:** TypeScript ESM, Vitest, existing Node APIs, no new package.

---

### Task 1: Red Test And Fixtures

**Files:**
- Create: `test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`
- Create: `test/fixtures/project-development-feedback/minimal-active-host-feedback-loop/src/index.ts`
- Create: `test/fixtures/project-development-feedback/minimal-active-host-feedback-loop/private/secret.txt`

- [ ] Add tests for work step repair, repair step continue, finalization block, hash mismatch failure, denied selected evidence, A2-A4 authority blocking, raw-content absence, proof artifact absence, v0.83-v0.85 reuse, docs alignment, benchmark totals, and blocked text guards.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`.
- [ ] Confirm the test fails because the new adapter module is not implemented yet.

### Task 2: Minimal Adapter Implementation

**Files:**
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`

- [ ] Add exported input, result, status, next-action, and repair-item types.
- [ ] Implement compact id, timestamp, step-kind, and requested-path consistency checks.
- [ ] Call `observeReadOnlyWorkspaceInventory`.
- [ ] Call `observeSelectedEvidenceReads`.
- [ ] Call `buildProofOwnedEvidenceBindingCandidateResult`.
- [ ] Call `auditProofOwnedEvidenceBindingCandidates`.
- [ ] Map candidate/audit results into feedback status, next action, repair items, and false proof-surface flags.
- [ ] Catch validation failures and return a compact `failed` result with an unsafe-metadata repair item.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`.

### Task 3: Documentation Alignment

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] Mark the minimal active host feedback loop implemented at adapter level.
- [ ] Keep production active runtime loop, proof-owned evidence binding, ledger writing, and obligation closure not implemented.
- [ ] Change the next documented direction to proof-owned binding dry run.
- [ ] Keep verdict and ledger as the proof truth surfaces and metadata as non-proof.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.

### Task 4: Review And Verification

**Files:**
- Review all changed files.

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Inspect `rtk git status --short` for benchmark residue.
- [ ] Run `rtk git diff --check`.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Commit after all required checks pass.
