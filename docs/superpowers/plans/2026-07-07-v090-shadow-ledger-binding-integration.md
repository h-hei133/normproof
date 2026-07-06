# v0.90 Shadow Ledger Binding Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the v0.90 shadow ledger binding integration as compact preview metadata over v0.89 shadow binding records.

**Architecture:** The contract owns validation, pure projection building, and audit logic. The adapter only wires existing metadata inputs through the contract and returns validated result and audit outputs. Documentation and doc-lock tests describe v0.90 as implemented while preserving proof truth boundaries.

**Tech Stack:** TypeScript, Vitest, existing NormProof contract validators, existing project-development feedback metadata contracts.

---

### Task 1: Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-shadow-ledger-binding-integration-contracts.test.ts`

- [ ] **Step 1: Add RED tests for exports, validators, parsers, builder statuses, audit failures, and source restrictions**

Cover central exports, policy/projection/item/result/audit validation, JSON parsers, `would_satisfy`, `would_not_satisfy`, `blocked`, `rejected`, `failed`, duplicate item audit failure, mismatch audit fields, raw carrier rejection, and boundary flag rejection.

- [ ] **Step 2: Run focused contract test**

Run: `rtk npx vitest run test/contracts/project-development-feedback-shadow-ledger-binding-integration-contracts.test.ts`

Expected before implementation: module resolution failure or missing export failure.

### Task 2: Adapter Tests

**Files:**
- Create: `test/adapters/project-development-feedback-shadow-ledger-binding-integration.test.ts`

- [ ] **Step 1: Add RED tests for adapter wiring**

Cover validated result/audit output, source restriction scan for artifact writes and command execution hooks, and invalid upstream metadata rejection.

- [ ] **Step 2: Run focused adapter test**

Run: `rtk npx vitest run test/adapters/project-development-feedback-shadow-ledger-binding-integration.test.ts`

Expected before implementation: module resolution failure or missing export failure.

### Task 3: Contract Implementation

**Files:**
- Create: `src/contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Implement types, constants, compact helpers, validators, and parsers**

Reuse v0.85, v0.88, and v0.89 validators for upstream inputs. Keep all preview and proof boundary flags locked.

- [ ] **Step 2: Implement pure builder**

Build one item per shadow binding record, derive requested buckets, and keep result status deterministic.

- [ ] **Step 3: Implement pure audit**

Audit buckets, duplicate item ids, upstream source links, target/projection/obligation mismatches, unsafe flags, raw carriers, and boundary flags.

- [ ] **Step 4: Export from central contract barrel**

Add the v0.90 public contract exports near the v0.89 shadow binding exports.

- [ ] **Step 5: Run focused contract test**

Run: `rtk npx vitest run test/contracts/project-development-feedback-shadow-ledger-binding-integration-contracts.test.ts`

Expected after implementation: pass.

### Task 4: Adapter Implementation

**Files:**
- Create: `src/adapters/project-development-feedback/shadow-ledger-binding-integration/index.ts`

- [ ] **Step 1: Implement adapter input and output types**

Input includes policy, shadow binding result, shadow binding audit, approval gate result, candidate result, feedback loop result, obligation projections, and created timestamp.

- [ ] **Step 2: Implement adapter function**

Delegate to `buildShadowLedgerBindingResult` and `auditShadowLedgerBinding`, validate both outputs, and return them.

- [ ] **Step 3: Run focused adapter test**

Run: `rtk npx vitest run test/adapters/project-development-feedback-shadow-ledger-binding-integration.test.ts`

Expected after implementation: pass.

### Task 5: Documentation And Doc-lock Tests

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/normproof_direction_docs_v049/00_docs_index.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] **Step 1: Update v0.89 chain references to v0.90**

Describe v0.90 as implemented compact preview metadata that consumes v0.89 shadow binding records.

- [ ] **Step 2: Keep not-implemented boundaries locked**

Preserve proof-owned evidence binding, ledger writing, obligation closure, production active runtime loop, real command/file/diff/Continuous Integration adapters, and metadata-as-proof exclusions.

- [ ] **Step 3: Set next direction**

Change the next direction to sidecar shadow binding artifact output.

- [ ] **Step 4: Run doc-lock tests**

Run: `rtk npx vitest run test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected after doc updates: pass.

### Task 6: Full Verification And Commit

**Files:**
- All modified v0.90 files except pre-existing `GOAL.md`

- [ ] **Step 1: Run required commands**

Run:

```bash
rtk npm run typecheck
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

- [ ] **Step 2: Review diff**

Inspect the final diff for scope, boundary flags, artifact write exclusions, and accidental inclusion of pre-existing files.

- [ ] **Step 3: Commit v0.90 files only**

Stage the contract, adapter, tests, docs, spec, and plan files. Do not stage pre-existing `GOAL.md`.
