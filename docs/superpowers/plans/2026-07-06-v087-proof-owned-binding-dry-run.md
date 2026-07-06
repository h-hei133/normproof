# v0.87 Proof-Owned Binding Dry Run Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a contract-level dry run that evaluates v0.85 binding candidates with v0.86 feedback metadata without creating proof bindings.

**Architecture:** Add a new contract module under `src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.ts`. Reuse the v0.85 candidate result validator, define a narrow local validator for the v0.86 feedback shape, and expose pure builder and audit functions through `src/contracts/index.ts`.

**Tech Stack:** TypeScript, Vitest, existing contract validator style, no new dependencies.

---

### Task 1: Red Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts`

- [ ] **Step 1: Add tests for the public contract surface**

Add imports for the new v0.87 policy, item, result, audit, validators, parsers, builder, audit, and central exports. Add fixture helpers for valid policy, candidate result, and feedback result metadata.

- [ ] **Step 2: Add behavior tests**

Cover accepted dry-run items, rejected waiting or blocked or failed candidates, rejected repair or blocked or failed feedback, rejected A2 through A4 authority, missing hash metadata, source or target link issues, unsafe flags, raw content carrier rejection, parser behavior, and documentation sync.

- [ ] **Step 3: Run focused test and confirm red**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts`

Expected: fail because the v0.87 module and exports do not exist yet.

### Task 2: Contract Implementation

**Files:**
- Create: `src/contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Add v0.87 contract types and constants**

Define the contract name, version, policy, item, result, audit, feedback shape, status enums, and reason enums with all proof-surface flags fixed to the requested false values.

- [ ] **Step 2: Add validators and parsers**

Implement compact shape validation, unknown-key rejection, duplicate-id checks, raw carrier rejection, policy checks, item checks, result bucket checks, audit checks, and JSON text parsers.

- [ ] **Step 3: Add pure builder and audit**

The builder validates inputs, creates one dry-run item per candidate, accepts only ready candidates with continue feedback, A0 or A1 authority, hash metadata, clean source and target metadata, and no raw content allowance. The audit detects bucket mismatches, invalid accepted items, invalid flags, raw content carriers, and unsafe metadata.

- [ ] **Step 4: Export through central contracts**

Add the v0.87 value and type exports to `src/contracts/index.ts`.

- [ ] **Step 5: Run focused test and confirm green**

Run: `rtk npm test -- test/contracts/project-development-feedback-proof-owned-binding-dry-run-contracts.test.ts`

Expected: pass.

### Task 3: Documentation Sync

**Files:**
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/normproof_direction_docs_v049/00_docs_index.md`
- Modify: focused doc-lock tests if needed

- [ ] **Step 1: Mark dry run implemented**

Update current maps to include `ProjectDevelopmentProofOwnedBindingDryRun` as contract-level implemented metadata.

- [ ] **Step 2: Preserve not-implemented boundaries**

Keep proof-owned evidence binding, ledger writing, obligation closure, production active runtime loop, command execution, file scanning, file reading, diff validation, Continuous Integration invocation, and metadata-as-proof areas marked not implemented.

- [ ] **Step 3: Update next direction**

Change the next direction to proof-owned binding approval gate and keep it non-binding until explicitly approved.

### Task 4: Verification, Review, Commit

**Files:**
- Review all modified files.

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

- [ ] **Step 2: Review diff**

Inspect `rtk git diff --stat`, focused source/test diff, and `rtk git status --short`.

- [ ] **Step 3: Commit**

Commit after all gates pass with message:

```bash
rtk git add <changed files>
rtk git commit -m "Add v0.87 proof-owned binding dry run"
```
