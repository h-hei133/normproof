# Current Technical Solution Documentation Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the current technical solution docs and doc-lock tests after v0.87 without changing product behavior.

**Architecture:** This is a documentation-lock change. Existing docs already describe the sidecar proof kernel, project-development feedback capability map, and v0.87 dry run; the plan tightens wording and test constants around required current-state boundaries.

**Tech Stack:** Markdown documentation, TypeScript Vitest doc-lock tests, existing npm scripts.

---

### Task 1: Refresh Current Technical Solution Docs

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/architecture/normproof_direction_docs_v049/00_docs_index.md`

- [ ] **Step 1: Tighten README snapshot**

Update the current technical solution snapshot so it explicitly names v0.77-v0.87, the v0.83-v0.87 limited real observed-state chain, all non-proof metadata categories, and approval-gate limits.

- [ ] **Step 2: Tighten STRUCTURE lock**

Update the documentation lock section so it names v0.77-v0.87, keeps the limited observed-state chain non-proof, and names command output, Continuous Integration log, and Continuous Integration output validation gaps.

- [ ] **Step 3: Tighten system map**

Update the status vocabulary, proof truth section, v0.72-v0.87 chain section, current progress, next direction, and not-implemented section. Keep the existing v0.72-v0.76 historical context while adding the v0.77-v0.87 current technical solution framing.

- [ ] **Step 4: Tighten capability map**

Update only wording needed to align not-implemented rows and next-safe-use notes with the current objective. Do not change implemented status rows except clarifying boundaries.

- [ ] **Step 5: Tighten legacy direction index**

Clarify that the old v0.49 index is a retained planning snapshot and current status lives in the system map and capability map.

### Task 2: Update Doc-lock Tests

**Files:**
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify as needed: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 1: Expand required level coverage**

Assert the system map includes `adapter` as a named layer distinct from `adapter-level`.

- [ ] **Step 2: Expand non-proof boundary coverage**

Assert selected-read, candidate, feedback, dry-run, and hash metadata remain outside proof evidence.

- [ ] **Step 3: Expand not-implemented coverage**

Assert command output validation, Continuous Integration log reading, Continuous Integration output validation, selected-read hash metadata as proof evidence, candidate metadata as proof evidence, and dry-run metadata as proof evidence remain not implemented.

- [ ] **Step 4: Expand adjacent-doc coverage**

Assert README, STRUCTURE, and the old index mention v0.77-v0.87, the limited observed-state chain, and approval-gate limits.

### Task 3: Verify

**Files:**
- No source edits.

- [ ] **Step 1: Run focused doc-lock tests**

Run: `npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 2: Self-review the diff**

Run: `git diff -- README.md STRUCTURE.md docs/architecture/current-implementation-system-map.md docs/architecture/project-development-feedback-capability-map.md docs/architecture/normproof_direction_docs_v049/00_docs_index.md test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts docs/archive/implementation-history/superpowers/specs/2026-07-06-current-technical-solution-doc-refresh-design.md docs/archive/implementation-history/superpowers/plans/2026-07-06-current-technical-solution-doc-refresh.md`

- [ ] **Step 3: Run full verification**

Run:

```bash
npm run typecheck
npm test
npm run benchmark:run
npm run benchmark:cross-domain
git diff --check
git diff --cached --check
```

- [ ] **Step 4: Commit**

After all checks pass, commit with a concise documentation refresh message.
