# v0.89 Shadow Binding Record And Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the v0.89 shadow-only binding record contract and adapter builder as compact non-proof planning metadata.

**Architecture:** Add one focused contract module under `src/contracts/proof/project-development-feedback` and one adapter-level builder under `src/adapters/project-development-feedback`. Reuse v0.88 approval, v0.87 dry-run, v0.86 feedback shape, and v0.85 candidate validators. Keep proof binding, ledger writing, obligation closure, runtime artifact writing, command execution, Continuous Integration invocation, and real diff validation outside this change.

**Tech Stack:** TypeScript, Vitest, existing contract validators, existing adapter patterns, existing docs lock tests.

---

### Task 1: Contract Test

**Files:**
- Create: `test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts`

- [ ] **Step 1: Write the failing test**

Write a focused contract test importing the future v0.89 module and central exports. Add fixture builders for v0.85 candidate result, v0.86 feedback result shape, v0.87 dry-run result and audit, and v0.88 approval gate result and audit. Cover exports, validators, parsers, all decision-to-record-status mappings, required source linkage fields, proof-boundary flags, raw-content rejection, unsafe metadata rejection, source mismatch audit failure, docs alignment, and benchmark totals.

- [ ] **Step 2: Verify the test fails for the missing module**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts`

Expected: FAIL because the v0.89 module does not exist yet.

### Task 2: Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Implement the v0.89 module**

Add exported constants, types, validators, parsers, `buildProofOwnedShadowBindingResult`, and `auditProofOwnedShadowBinding`. Reuse v0.88 approval gate validators, v0.87 dry-run validators, v0.85 candidate validators, and the v0.86 feedback shape validator. Keep all shadow-only and proof-boundary flags locked.

- [ ] **Step 2: Export the module centrally**

Add a central export block in `src/contracts/index.ts` next to the v0.88 approval gate export block.

- [ ] **Step 3: Verify the focused contract test passes**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts`

Expected: PASS.

### Task 3: Adapter Builder

**Files:**
- Create: `src/adapters/project-development-feedback/shadow-binding-builder/index.ts`
- Create: `test/adapters/project-development-feedback-shadow-binding-builder.test.ts`

- [ ] **Step 1: Write the failing adapter test**

Add an adapter test proving the builder accepts `approvalGateResult`, `approvalGateAudit`, `dryRunResult`, `candidateResult`, `feedbackLoopResult`, `policy`, and `createdAt`, then returns validated `shadowBindingResult` and `shadowBindingAudit` without artifact writes or runtime side effects.

- [ ] **Step 2: Implement the adapter builder**

Delegate result construction and audit to the contract module. Validate the returned result and audit before returning them.

- [ ] **Step 3: Verify adapter test passes**

Run: `rtk npm test -- test/adapters/project-development-feedback-shadow-binding-builder.test.ts`

Expected: PASS.

### Task 4: Architecture Docs

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify if needed: `README.md`
- Modify if needed: `STRUCTURE.md`
- Modify if needed: `test/contracts/current-implementation-system-map.test.ts`
- Modify if needed: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 1: Update system map**

Change the current chain from v0.77-v0.88 to v0.77-v0.89, add v0.89 shadow binding record and builder coverage, and keep non-proof metadata boundaries explicit.

- [ ] **Step 2: Update capability map**

Add the proof-owned shadow binding record contract and shadow binding builder as implemented. Change the next technical direction to shadow ledger binding integration. Keep proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop not implemented.

- [ ] **Step 3: Update public summaries and doc locks**

Update README, STRUCTURE, and focused doc-lock tests only where their v0.88 or next-direction wording is stale.

- [ ] **Step 4: Run focused docs and contract checks**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-shadow-binding-record-contracts.test.ts test/adapters/project-development-feedback-shadow-binding-builder.test.ts test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected: PASS.

### Task 5: Full Verification And Commit

**Files:**
- All changed files

- [ ] **Step 1: Run required verification**

Run:

```bash
rtk npm run typecheck
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

Expected: all commands exit 0.

- [ ] **Step 2: Inspect generated residue**

Run: `rtk git status --short`

Expected: only intended v0.89 source, test, docs, Superpowers artifacts, and pre-existing goal files are changed. Restore unrelated generated benchmark residue if any appears.

- [ ] **Step 3: Commit**

After all checks pass, commit only the files in scope for v0.89. Leave pre-existing `GOAL.md` staged state untouched unless it is intentionally part of this request.
