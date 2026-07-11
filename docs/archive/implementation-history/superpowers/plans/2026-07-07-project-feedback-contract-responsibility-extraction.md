# Project Feedback Contract Responsibility Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Stage 2 responsibility into the split project feedback contract files while preserving public exports and runtime behavior.

**Architecture:** Keep the three existing contract module directories and old barrels. Extract types, constants, parsers, builders, and audits from validator-heavy files into sibling files, with validators owning validation and shared field helpers only.

**Tech Stack:** TypeScript, Vitest, existing contract barrels.

---

### Task 1: Inspect Current Export And Dependency Shape

**Files:**
- Inspect: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/*`
- Inspect: `src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/*`
- Inspect: `src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/*`
- Inspect: `test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts`

- [ ] **Step 1: Use Serena symbol overview for each target validators file**

Run: Serena `get_symbols_overview` on each target `validators.ts`.
Expected: Identify exported types, constants, parser functions, builder functions, audit functions, and validation helpers.

- [ ] **Step 2: Locate import/export callers**

Run: `rtk rg -n "ProofOwnedEvidenceBindingCandidate|GuardedLoopEntry|GuardedCommandEntry" src test`
Expected: Confirm old barrels, domain barrel, and central barrel remain the public import surfaces.

### Task 2: Extract Internal Responsibility

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/types.ts`
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/constants.ts`
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/parsers.ts`
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/builders.ts`
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/audits.ts`
- Modify: `src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/validators.ts`
- Repeat the same file roles for the guarded loop entry and guarded command entry modules.

- [ ] **Step 1: Move exported type declarations into `types.ts`**

Expected: `types.ts` owns exported public type declarations and imports only required constants or external types.

- [ ] **Step 2: Move stable constants into `constants.ts`**

Expected: Versions, contract names, key sets, enum sets, regexes, and stable value sets live in `constants.ts`.

- [ ] **Step 3: Move parse functions into `parsers.ts`**

Expected: Parser functions parse JSON and call validators without changing error behavior.

- [ ] **Step 4: Move builder functions into `builders.ts`**

Expected: Builder functions keep representative output exactly stable and call validators as before.

- [ ] **Step 5: Move audit functions into `audits.ts`**

Expected: Audit functions keep audit status and notes behavior exactly stable.

- [ ] **Step 6: Keep `validators.ts` focused**

Expected: `validators.ts` owns validators and shared field helpers required by the sibling files.

### Task 3: Update Compatibility Proof Tests And Minimal Docs

**Files:**
- Modify: `test/contracts/project-development-feedback-contract-architecture-cleanup.test.ts`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify as needed: `docs/architecture/current-implementation-system-map.md`
- Modify as needed: `docs/architecture/project-development-feedback-capability-map.md`
- Modify as needed: `docs/archive/implementation-history/project-architecture-cleanup-diagnosis.md`
- Modify as needed: `STRUCTURE.md`

- [ ] **Step 1: Extend focused contract architecture test**

Expected: Tests prove key exports through old module paths, domain barrel, and central barrel; parser, validator, builder, and audit behavior; target modules avoid imports from forbidden layers; split files no longer re-export implementation from validators.

- [ ] **Step 2: Update docs minimally**

Expected: Architecture docs state Stage 2 extracted internal contract responsibilities while preserving public behavior and proof truth boundaries.

### Task 4: Verify And Commit

**Files:**
- Verify: full worktree

- [ ] **Step 1: Run focused and full verification**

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

Expected: All commands pass.

- [ ] **Step 2: Commit verified changes**

Run: `rtk git commit -m "Extract project feedback contract responsibilities"`
Expected: Commit succeeds after all checks pass.
