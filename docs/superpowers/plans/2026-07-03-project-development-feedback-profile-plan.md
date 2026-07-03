# Project Development Feedback Profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a metadata-only v0.45 project development feedback profile with contract validation and boundary tests.

**Architecture:** Keep the profile as a static norm-pack JSON artifact. Add a proof contract validator that validates metadata shape and linkage only. Tests prove the profile validates and does not enter existing proof surfaces.

**Tech Stack:** TypeScript, Vitest, JSON profile artifact, existing npm scripts.

---

### Task 1: Contract Tests First

**Files:**
- Create: `test/contracts/project-development-feedback-profile.test.ts`
- Modify: `test/contracts/norm-source-contracts.test.ts`

- [ ] **Step 1: Write failing profile validation tests**

Create tests that import `parseProjectDevelopmentFeedbackProfileText`, read `norm-packs/project-development-v0/feedback-profile.json`, and assert the required v0.45 fields, metadata-only flags, obligation linkage, evidence requirement flags, feedback template linkage, and sentinel rejection.

- [ ] **Step 2: Run focused tests to verify RED**

Run: `npm test -- test/contracts/project-development-feedback-profile.test.ts`

Expected: FAIL because the validator and profile artifact do not exist yet.

- [ ] **Step 3: Fix the norm source mock authority mismatch test fixture**

Change the mock source card in `test/contracts/norm-source-contracts.test.ts` so `sourceType: "formal_standard"` uses `sourceAuthorityLevel: "S0"`.

### Task 2: Profile Validator and Artifact

**Files:**
- Create: `src/contracts/proof/project-development-feedback-profile-contracts.ts`
- Modify: `src/contracts/index.ts`
- Create: `norm-packs/project-development-v0/feedback-profile.json`

- [ ] **Step 1: Implement the validator**

Add types and parsing helpers that reject unknown fields, duplicate ids, invalid severities, non-`none` enforcement, false metadata boundary flags, non-compact evidence requirements, raw-content allowance, invalid linkage, and raw content sentinel strings.

- [ ] **Step 2: Add the metadata-only profile artifact**

Create the profile JSON with required obligations, compact evidence requirements, feedback templates, and activation policy.

- [ ] **Step 3: Export the validator**

Export the profile contract types and parser from `src/contracts/index.ts`.

- [ ] **Step 4: Run focused tests to verify GREEN**

Run: `npm test -- test/contracts/project-development-feedback-profile.test.ts test/contracts/norm-source-contracts.test.ts`

Expected: PASS.

### Task 3: Proof Surface Boundary Tests

**Files:**
- Modify: `test/benchmark/assertions/software-sidecar-benchmark.test.ts`
- Modify: `test/benchmark/assertions/cross-domain-benchmark.test.ts`

- [ ] **Step 1: Add metadata boundary assertions**

Assert the project development feedback profile id and obligation ids do not appear in ledger evidence registries, ledger evidence bindings, context bundle evidence cards, or context bundle required evidence fields.

- [ ] **Step 2: Assert benchmark totals remain stable**

Keep the software benchmark totals at 6 total, 2 proven, 3 not proven, 1 failed. Keep cross-domain benchmark totals at 23 total, 4 proven, 18 not proven, 1 failed.

- [ ] **Step 3: Run benchmark assertion tests**

Run: `npm test -- test/benchmark/assertions/software-sidecar-benchmark.test.ts test/benchmark/assertions/cross-domain-benchmark.test.ts`

Expected: PASS.

### Task 4: Required Verification and Commit

**Files:**
- All changed files

- [ ] **Step 1: Run required checks**

Run:

```bash
npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check
```

Expected: all commands exit 0.

- [ ] **Step 2: Review the diff**

Inspect `git diff --stat` and relevant hunks for scope drift.

- [ ] **Step 3: Commit**

Run:

```bash
git add GOAL.md docs/superpowers/specs/2026-07-03-project-development-feedback-profile-design.md docs/superpowers/plans/2026-07-03-project-development-feedback-profile-plan.md src/contracts/proof/project-development-feedback-profile-contracts.ts src/contracts/index.ts norm-packs/project-development-v0/feedback-profile.json test/contracts/project-development-feedback-profile.test.ts test/contracts/norm-source-contracts.test.ts test/benchmark/assertions/software-sidecar-benchmark.test.ts test/benchmark/assertions/cross-domain-benchmark.test.ts
git commit -m "feat: seed v0.45 project development feedback profile"
```
