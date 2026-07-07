# v0.92 Guarded Project-development Loop Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a metadata-only guarded adapter entry over the existing project-development feedback chain and close the v0.91 sidecar artifact timestamp gap.

**Architecture:** Add one pure contract module for guarded loop result/audit validation and one adapter module that orchestrates existing v0.83-v0.91 adapters/builders. Keep all proof, ledger, obligation, runtime, command, diff, and Continuous Integration boundaries locked out.

**Tech Stack:** TypeScript, Node test runner, existing NormProof contract validators and adapter builders.

---

### Task 1: v0.91 Artifact Timestamp

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.ts`
- Modify: `src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.ts`
- Test: `test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`
- Test: `test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

- [ ] **Step 1: Add failing contract and adapter assertions**

Add assertions that a built artifact includes `artifactCreatedAt`, validates it as an ISO timestamp, and propagates it through adapter output.

- [ ] **Step 2: Run focused v0.91 tests**

Run: `rtk npm test -- test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

Expected: FAIL because `artifactCreatedAt` is not implemented.

- [ ] **Step 3: Add minimal timestamp support**

Add `artifactCreatedAt` to the artifact type, validation keys, builder input, output input, and output object. Keep the artifact name unchanged.

- [ ] **Step 4: Re-run focused v0.91 tests**

Run: `rtk npm test -- test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

Expected: PASS.

### Task 2: Guarded Loop Entry Contract

**Files:**
- Create: `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts`
- Modify: `src/contracts/index.ts`
- Test: `test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts`

- [ ] **Step 1: Add failing contract tests**

Cover valid continue output, repair, blocked, failed, parser behavior, boundary flags, unsafe metadata, raw content, proof binding claim, ledger writing claim, obligation closure claim, and artifact summary mismatch.

- [ ] **Step 2: Run focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement the contract**

Define policy, stage summary, repair item, blocked reason, result, audit, validators, parsers, pure audit, status derivation, and fixed boundary flags. Export the module from `src/contracts/index.ts`.

- [ ] **Step 4: Re-run focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts`

Expected: PASS.

### Task 3: Guarded Loop Entry Adapter

**Files:**
- Create: `src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts`
- Test: `test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

- [ ] **Step 1: Add failing adapter tests**

Cover guarded continue, guarded repair, guarded blocked, guarded failed, `artifactCreatedAt` propagation, and absence of forbidden runtime side effects.

- [ ] **Step 2: Run focused adapter test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

Expected: FAIL because the adapter module does not exist.

- [ ] **Step 3: Implement the adapter**

Wire existing v0.83 inventory, v0.84 selected reads, v0.85 candidate builder/audit, v0.86 feedback loop, v0.87 dry run, v0.88 approval gate, v0.89 shadow binding, v0.90 shadow ledger binding, and v0.91 sidecar artifact output. Do not write proof artifacts, execute commands, invoke Continuous Integration, validate real diffs, or add a public command.

- [ ] **Step 4: Re-run focused adapter test**

Run: `rtk npm test -- test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts`

Expected: PASS.

### Task 4: Documentation and Doc Locks

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: focused doc-lock tests if exact lists require updates

- [ ] **Step 1: Add or update doc-lock assertions**

Ensure guarded project-development loop entry is implemented while public command entry, proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop remain not implemented.

- [ ] **Step 2: Update docs minimally**

Mark v0.92 as implemented, keep all non-proof boundaries explicit, and change the next direction to guarded project-development public command entry.

- [ ] **Step 3: Run focused docs tests**

Run: `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected: PASS.

### Task 5: Full Verification and Commit

**Files:**
- All v0.92 files above

- [ ] **Step 1: Run required gates**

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

- [ ] **Step 2: Inspect status and stage scoped files**

Run: `rtk git status --short`

Stage only v0.92 implementation, tests, docs, spec, and plan files. Do not stage pre-existing `GOAL.md` or benchmark fixture residue unless the user explicitly asks.

- [ ] **Step 3: Commit**

Run: `rtk git commit -m "Add v0.92 guarded project-development loop entry"`

Expected: commit succeeds with only v0.92 files included.
