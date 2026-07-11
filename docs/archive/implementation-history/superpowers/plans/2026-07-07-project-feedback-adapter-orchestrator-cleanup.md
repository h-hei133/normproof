# Project Feedback Adapter Orchestrator Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the two long project feedback adapter entries into focused internal files while preserving public exports and output behavior.

**Architecture:** Keep both existing adapter directories and old `index.ts` entry paths. Move input validation, observed metadata collection, stage summaries, repair projection, blocked projection, and result assembly into sibling files that call existing contract validators, builders, and audits.

**Tech Stack:** TypeScript, Vitest, existing adapter and contract modules.

---

### Task 1: Inspect Current Adapter Shape

**Files:**
- Inspect: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`
- Inspect: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`
- Inspect: `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`
- Inspect: `test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`

- [ ] **Step 1: Use Serena symbol overview on both target adapter entries**

Expected: Identify public exports, input types, observed metadata assembly, stage helpers, repair helpers, blocked projection, result assembly, and fallback behavior.

- [ ] **Step 2: Locate old import surfaces and test assertions**

Run:
```bash
rtk rg -n "runGuardedProjectDevelopmentLoopEntry|runMinimalActiveHostFeedbackLoop" src test
```

Expected: Old imports remain through the existing adapter `index.ts` paths.

### Task 2: Split Minimal Feedback Adapter

**Files:**
- Modify: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/input.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/observed-metadata.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/stages.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/repairs.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/blocked-reasons.ts`
- Create: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/result.ts`

- [ ] **Step 1: Move input types and validation into `input.ts`**

Expected: Input shape, upstream metadata shape, compact ID checks, timestamp checks, step kind checks, requested path consistency, and `validateLoopInput` live in `input.ts`.

- [ ] **Step 2: Move observed metadata collection into `observed-metadata.ts`**

Expected: Inventory observation, selected evidence read observation, candidate builder, and candidate audit use existing modules and return the same observed metadata shape.

- [ ] **Step 3: Move repair item projection into `repairs.ts`**

Expected: Repair reason and action mapping stay unchanged.

- [ ] **Step 4: Move status and blocked projection into `blocked-reasons.ts`**

Expected: `finalization_attempt`, blocked, failed, partial, and continue behavior stays unchanged.

- [ ] **Step 5: Move result shell and public builders into `result.ts`**

Expected: Failed fallback and observed metadata result builder return exactly the existing shape.

- [ ] **Step 6: Keep `index.ts` thin**

Expected: `index.ts` re-exports public types and functions and keeps `runMinimalActiveHostFeedbackLoop` as the old public entry.

### Task 3: Split Guarded Loop Adapter

**Files:**
- Modify: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/input.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/observed-metadata.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/stages.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/repairs.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/blocked-reasons.ts`
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/result.ts`

- [ ] **Step 1: Move public input and output types into `input.ts`**

Expected: Old type exports remain available from `index.ts`.

- [ ] **Step 2: Move stage helper and stage part shape into `stages.ts`**

Expected: Stage IDs, status compaction, and metadata-only boundary flags remain unchanged.

- [ ] **Step 3: Move repair projection into `repairs.ts`**

Expected: Selected read, feedback, and approval repair behavior stay unchanged.

- [ ] **Step 4: Move blocked reason projection into `blocked-reasons.ts`**

Expected: Finalization, candidate, dry-run, approval, shadow binding, and shadow ledger blocked behavior stay unchanged.

- [ ] **Step 5: Move result assembly and fallback output into `result.ts`**

Expected: Build and audit calls still use existing guarded loop contract functions.

- [ ] **Step 6: Move observed metadata orchestration into `observed-metadata.ts`**

Expected: Inventory, selected read, candidate, feedback, dry-run, approval, shadow binding, shadow ledger, and sidecar artifact calls remain unchanged.

- [ ] **Step 7: Keep `index.ts` as the public adapter entry**

Expected: `runGuardedProjectDevelopmentLoopEntry` keeps the old path and output shape.

### Task 4: Tests And Docs

**Files:**
- Modify: `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`
- Modify: `test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`

- [ ] **Step 1: Extend adapter architecture assertions**

Expected: Tests scan all target adapter `.ts` files, prove old imports still work, prove key surfaces still appear, and reject proof-writing or command execution APIs.

- [ ] **Step 2: Update docs minimally**

Expected: Docs say Stage 3 starts adapter orchestrator cleanup and preserves behavior, output shape, public entries, and proof truth.

### Task 5: Verify And Commit

**Files:**
- Verify: full worktree

- [ ] **Step 1: Run required verification**

Run:
```bash
rtk npm run typecheck
rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts
rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

Expected: All commands pass.

- [ ] **Step 2: Commit**

Run: `rtk git commit -m "Split project feedback adapter orchestrators"`

Expected: Commit succeeds with a clean worktree after generated benchmark residue is removed.
