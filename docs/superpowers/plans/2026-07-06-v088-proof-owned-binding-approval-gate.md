# v0.88 Proof-Owned Binding Approval Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the v0.88 proof-owned binding approval gate as a non-binding contract-level planning surface.

**Architecture:** Add one focused contract module under `src/contracts/proof/project-development-feedback`. Reuse v0.87 dry-run validators and v0.85 candidate validators, keep a narrow local v0.86 feedback shape validator, export the surface centrally, and update architecture docs to mark v0.88 implemented while keeping proof binding, ledger writing, obligation closure, and production loop gaps absent.

**Tech Stack:** TypeScript, Vitest, existing contract validators, existing docs lock tests.

---

### Task 1: Contract Test

**Files:**
- Create: `test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts`

- [ ] **Step 1: Write the failing test**

Write a focused test file that imports the future v0.88 contract module and central contracts. Add fixture builders for valid v0.85 candidate result, v0.86 feedback result, v0.87 dry-run result, and v0.87 dry-run audit. Cover central exports, validators, parsers, `approved_for_shadow_binding`, `rejected_for_binding`, `requires_human_review`, `requires_stronger_evidence`, `approval_failed`, A0/A1 approval, A2/A3/A4 human review, failed dry-run audit, feedback repair, missing hash metadata, source or target link mismatch, raw content, unsafe boundary flags, duplicate ids, doc alignment, benchmark totals, and blocked wording.

- [ ] **Step 2: Verify the test fails for the missing module**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts`

Expected: FAIL because the v0.88 module does not exist yet.

### Task 2: Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Implement the v0.88 module**

Add exported constants, types, validators, parsers, `buildProofOwnedBindingApprovalGateResult`, and `auditProofOwnedBindingApprovalGate`. Reuse `validateProofOwnedBindingDryRunResult`, `validateProofOwnedBindingDryRunAuditResult`, and `validateProofOwnedEvidenceBindingCandidateResult`. Keep all proof boundary flags false and `approvalGateOnly` true.

- [ ] **Step 2: Export the module centrally**

Add a central export block in `src/contracts/index.ts` next to the v0.87 dry-run export block.

- [ ] **Step 3: Verify the focused contract test passes**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts`

Expected: PASS.

### Task 3: Architecture Docs

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify if needed: `README.md`
- Modify if needed: `STRUCTURE.md`
- Modify if needed: `test/contracts/current-implementation-system-map.test.ts`
- Modify if needed: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 1: Update system map**

Change the current chain from v0.77-v0.87 to v0.77-v0.88, add a row for `ProjectDevelopmentProofOwnedBindingApprovalGate`, describe it as the final non-binding gate before shadow binding work, and keep all non-proof metadata boundaries explicit.

- [ ] **Step 2: Update capability map**

Add the proof-owned binding approval gate as implemented. Change the next technical direction to shadow binding record and builder. Keep proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop not implemented.

- [ ] **Step 3: Update public summaries and doc locks**

Update README, STRUCTURE, and focused doc-lock tests only where their v0.87 or next-direction wording is now stale.

- [ ] **Step 4: Run focused docs and contract checks**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-binding-approval-gate-contracts.test.ts test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected: PASS.

### Task 4: Full Verification And Commit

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

Expected: only intended source, test, docs, and pre-existing goal files are changed. Restore unrelated generated benchmark residue if any appears.

- [ ] **Step 3: Commit**

After all checks pass, commit only the files in scope for v0.88. Leave pre-existing `GOAL.md` unstaged unless it is intentionally part of the user request.
