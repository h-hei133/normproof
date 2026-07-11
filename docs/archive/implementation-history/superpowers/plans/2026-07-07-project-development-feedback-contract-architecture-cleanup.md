# Project-development Feedback Contract Architecture Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete Stage 1 contract architecture cleanup for project-development feedback contracts while preserving behavior and public exports.

**Architecture:** Add a bounded project-development feedback contract module map, a domain barrel, and internal module splits for the three highest-pressure contract files. Keep old `index.ts` paths as compatibility barrels and keep `src/contracts/index.ts` as the public compatibility surface.

**Tech Stack:** TypeScript, Vitest, existing contract validators, existing `rtk` command wrapper.

---

### Task 1: Orientation And Export Inventory

**Files:**
- Read: `GOAL.md`
- Read: `src/contracts/index.ts`
- Read: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts`
- Read: `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts`
- Read: `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts`

- [ ] **Step 1: Inspect the goal and current worktree**

Run: `rtk git status --short --untracked-files=all`

Expected: only user-owned `GOAL.md` changes before implementation, or unrelated changes explicitly left untouched.

- [ ] **Step 2: Inspect target module symbols with Serena**

Use Serena `get_symbols_overview` on the three target contract modules.

Expected: each module exposes types, constants, validators, parsers, builders, and audits from one large `index.ts`.

### Task 2: Add Module Map

**Files:**
- Create: `docs/compatibility/project-development/project-development-feedback-module-map.md`

- [ ] **Step 1: Write bounded-area map**

Create a concise map with these areas: observation, evidence handoff, binding readiness, shadow binding, guarded entry, controlled scaffold, source alignment, harnesses, and shared metadata.

- [ ] **Step 2: Include required fields per area**

For each area include current files, current tests, public exports, cleanup risk, and later split direction.

### Task 3: Add Domain Barrel And Compatibility Test

**Files:**
- Create: `src/contracts/proof/project-development-feedback/index.ts`
- Create: `test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Add focused compatibility test**

Test old module paths, the new domain barrel, and `src/contracts/index.ts` for key exports from the three split modules.

- [ ] **Step 2: Add domain barrel**

Re-export existing project-development feedback contract surfaces from `src/contracts/proof/project-development-feedback/index.ts`.

- [ ] **Step 3: Keep central public exports**

Update `src/contracts/index.ts` to re-export the domain barrel without dropping any existing exports.

### Task 4: Split Three Target Modules

**Files:**
- Modify and create internal files under:
  - `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/`
  - `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/`

- [ ] **Step 1: Preserve old indexes**

Convert each old `index.ts` to a barrel that re-exports internal files.

- [ ] **Step 2: Split internals**

Use `types.ts`, `constants.ts`, `validators.ts`, `parsers.ts`, `builders.ts`, and `audits.ts` where practical. Keep helper code with the validator or builder that owns it.

- [ ] **Step 3: Preserve runtime behavior**

Do not change JSON shapes, validators, parsers, builders, audit behavior, proof truth, package scripts, or dependencies.

### Task 5: Documentation Updates

**Files:**
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify if needed: `docs/archive/implementation-history/project-architecture-cleanup-diagnosis.md`

- [ ] **Step 1: Document Stage 1 started**

Add minimal text stating that Stage 1 started contract architecture cleanup and preserved behavior.

- [ ] **Step 2: Preserve proof boundaries**

Keep `verdict.json` and `ledger.json` as proof truth surfaces. Keep feedback metadata, source alignment, scaffold metadata, and domain barrel exports outside proof evidence.

### Task 6: Verification, Review, And Commit

**Files:**
- Review all changed files.

- [ ] **Step 1: Run required checks**

Run:

```bash
rtk npm run typecheck
rtk npm test -- test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts
rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

- [ ] **Step 2: Review diff**

Confirm only contract architecture cleanup, docs, tests, and the user-provided `GOAL.md` change are present.

- [ ] **Step 3: Commit**

Commit after all checks pass.
