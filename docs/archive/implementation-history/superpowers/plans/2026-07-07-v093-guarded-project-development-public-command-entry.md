# v0.93 Guarded Project-development Public Command Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a narrow public command entry for the v0.92 guarded project-development loop entry while making the command path use one observed metadata flow.

**Architecture:** Add one pure command contract and one command adapter. Refactor the v0.86/v0.92 boundary so v0.92 observes inventory and selected evidence once, builds candidate metadata once, then derives feedback and shadow outputs from that same metadata set.

**Tech Stack:** TypeScript, existing NormProof validators/builders/adapters, Vitest, Node `tsx` script entry.

---

### Task 1: Single Observation Refactor

**Files:**
- Modify: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`
- Modify: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`
- Test: `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

- [ ] **Step 1: Add failing adapter assertion**

Add an assertion that the guarded loop source contains a single `observeReadOnlyWorkspaceInventory(` call and a single `observeSelectedEvidenceReads(` call, and that the feedback result ids match the guarded stage ids.

- [ ] **Step 2: Run focused v0.92 adapter test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

Expected: FAIL because v0.92 still calls the v0.86 loop and observes again.

- [ ] **Step 3: Add shared feedback helper**

Export `buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata` from `minimal-active-host-feedback-loop/index.ts`. It accepts the existing loop input plus already-built inventory result, selected-read result, candidate result, and candidate audit status, then returns the same feedback result shape.

- [ ] **Step 4: Refactor v0.92 to use one observation**

In `runGuardedProjectDevelopmentLoopEntry`, remove the initial `runMinimalActiveHostFeedbackLoop` call. Observe inventory and selected evidence once, build candidate and audit once, build feedback through the helper, then continue with dry run, approval, shadow binding, shadow ledger binding, and sidecar artifact output.

- [ ] **Step 5: Re-run focused v0.92 adapter test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

Expected: PASS.

### Task 2: Command Contract

**Files:**
- Create: `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.ts`
- Modify: `src/contracts/index.ts`
- Test: `test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts`

- [ ] **Step 1: Add failing contract tests**

Cover central exports, policy/input/output/summary/audit validators, parsers, passed and failed audit, packet rules for continue/repair/blocked/failed, deterministic output safety flags, and raw-content rejection.

- [ ] **Step 2: Run focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts`

Expected: FAIL because the command contract does not exist.

- [ ] **Step 3: Implement the contract**

Define `guardedCommandEntryPolicy`, `guardedCommandEntryInput`, `guardedCommandEntryOutput`, `guardedCommandEntryOutputSummary`, `guardedCommandEntryAudit`, validators, parsers, `buildGuardedCommandEntryOutput`, and `auditGuardedCommandEntryOutput`. Export the contract surface centrally.

- [ ] **Step 4: Re-run focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-guarded-project-development-command-entry-contracts.test.ts`

Expected: PASS.

### Task 3: Command Entry

**Files:**
- Create: `src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts`
- Modify: `package.json`
- Test: `test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts`

- [ ] **Step 1: Add failing command tests**

Cover deterministic JSON output for a safe fixture input, repair packet for missing selected evidence, blocked packet for finalization attempt, failed output for unsafe metadata, package script added exactly once, existing scripts preserved, no proof artifact writes, no shell command execution hooks, no Continuous Integration invocation, no real diff validation, no ledger writing, no obligation closure, and single-observation stage id consistency.

- [ ] **Step 2: Run focused command test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts`

Expected: FAIL because the command entry does not exist.

- [ ] **Step 3: Implement the command entry**

Add `runGuardedProjectDevelopmentCommandEntry`, `runGuardedProjectDevelopmentCommandEntryText`, and a tiny script main that reads a compact JSON input file argument, emits deterministic JSON to stdout, and does not write proof artifacts. Add one script: `project-development:guarded-loop`.

- [ ] **Step 4: Re-run focused command test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-command-entry.test.ts`

Expected: PASS.

### Task 4: Documentation and Doc Locks

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 1: Add failing doc-lock assertions**

Assert v0.93 public command entry is implemented, one script exists, proof-owned evidence binding/ledger writing/obligation closure/production active runtime loop remain not implemented, and next direction is guarded project-development runtime integration design.

- [ ] **Step 2: Update docs minimally**

Mark v0.93 as implemented and update the next direction. Keep proof evidence boundaries explicit.

- [ ] **Step 3: Run focused doc tests**

Run: `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected: PASS.

### Task 5: Full Verification and Commit

**Files:**
- All v0.93 files above

- [ ] **Step 1: Run full gates**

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

- [ ] **Step 2: Stage scoped files**

Stage only v0.93 implementation, tests, docs, spec, plan, and `GOAL.md`. Do not stage generated benchmark fixture residue.

- [ ] **Step 3: Commit**

Run: `rtk git commit -m "Add v0.93 guarded project-development command entry"`

Expected: commit succeeds with only v0.93 files included.
