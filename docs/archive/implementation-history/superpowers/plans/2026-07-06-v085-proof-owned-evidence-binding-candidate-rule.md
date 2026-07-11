# v0.85 Proof-Owned Evidence Binding Candidate Rule Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a compact project-development feedback contract that turns v0.79 handoff metadata, v0.80-v0.82 readiness metadata, v0.83 inventory metadata, and v0.84 selected-read metadata into non-binding proof-owned evidence binding candidates.

**Architecture:** Keep the new surface under `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts`. Reuse existing validators for upstream contract inputs, validate selected-read metadata by its current compact output shape without importing adapter code into contracts, and keep all proof-surface flags false.

**Tech Stack:** TypeScript, Vitest, existing contract validators, Node standard library only.

---

### Task 1: Contract Tests First

**Files:**
- Create: `test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts`

- [ ] **Step 1: Add tests for exports, validators, parsers, builder buckets, audit statuses, forbidden raw fields, safe flags, docs, and benchmark locks.**

Use fixtures built from existing contract types and a compact selected-read result shape matching v0.84.

- [ ] **Step 2: Run the focused test and confirm RED.**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts`

Expected: fail because the new contract module does not exist.

### Task 2: Contract Implementation

**Files:**
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Add policy, descriptor, result, audit types and validators.**

The public surface must include candidate policy, descriptor, result, audit, parsers, pure builder, and pure audit.

- [ ] **Step 2: Implement builder status rules.**

`ready_for_binding_review` requires A0/A1, accepted selected-read metadata, hash metadata, matching source links, matching target evidence id, no raw content, and safe boundary flags.

- [ ] **Step 3: Implement audit rules.**

Audit reports passed, partial, blocked, or failed from compact metadata only and never authorizes proof binding, ledger writes, obligation closure, raw content, or selected-read hash proof.

- [ ] **Step 4: Export from `src/contracts/index.ts`.**

Add value exports and type exports next to the existing v0.79-v0.82 project-development feedback surfaces.

### Task 3: Documentation Locks

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify if required: `README.md`
- Modify if required: `STRUCTURE.md`
- Modify doc tests as needed under `test/contracts/`

- [ ] **Step 1: Mark v0.85 candidate rule implemented.**

Keep proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop explicitly not implemented.

- [ ] **Step 2: Update next direction.**

The next direction becomes minimal active host feedback loop.

- [ ] **Step 3: Keep benchmark total expectations unchanged.**

Software stays `6/2/3/1`; cross-domain stays `23/4/18/1`.

### Task 4: Verification And Commit

**Files:**
- All changed files

- [ ] **Step 1: Run focused test green.**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-evidence-binding-candidate-contracts.test.ts`

- [ ] **Step 2: Run required gates.**

Run:

```bash
rtk npm run typecheck
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

- [ ] **Step 3: Commit only after all checks pass.**

Use a concise v0.85 commit message.
