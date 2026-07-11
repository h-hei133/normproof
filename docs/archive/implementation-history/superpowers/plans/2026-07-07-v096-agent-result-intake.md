# v0.96 Agent Result Intake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add v0.96 agent result intake and post-work observation reconciliation metadata without admitting evidence or changing proof runtime behavior.

**Architecture:** Follow the v0.95 contract split: constants, types, validators, parsers, builders, audits, and an adapter wrapper. The adapter validates v0.95 packet/projection and v0.83/v0.84 observed metadata, then delegates v0.96 construction and audit to the new contract module.

**Tech Stack:** TypeScript, Node built-ins only, existing Vitest test suite, existing project-development feedback contracts.

---

### Task 1: Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-agent-result-intake-contracts.test.ts`

- [ ] **Step 1: Write tests for valid intake and reconciliation**

Cover structured result validation, intake construction, prompt hash matching, accepted metadata status, and proof boundary flags staying false.

- [ ] **Step 2: Write negative tests**

Cover prompt hash mismatch, missing post-work observation, missing evidence return ids, missing verification claims, and changed paths outside allowed mutation paths.

- [ ] **Step 3: Run focused contract tests**

Run: `rtk npm test -- test/contracts/project-development-feedback-agent-result-intake-contracts.test.ts`

Expected: fail before implementation, pass after implementation.

### Task 2: Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-result-intake-contracts/index.ts`

- [ ] **Step 1: Define constants and types**

Add the required v0.96 contract name, version, status sets, required fields, reconciliation fields, and proof boundary keys.

- [ ] **Step 2: Implement validators**

Validate compact ids, ISO timestamps, exact contract/version, structured result shape, intake shape, reconciliation shape, audit shape, exact false proof boundary flags, and exact true runtime boundary flags.

- [ ] **Step 3: Implement builders**

Build intake from validated packet, prompt projection, structured result, post-work inventory metadata, and post-work selected read metadata. Build reconciliation metadata from intake and policy without admitting evidence.

- [ ] **Step 4: Implement audit and parsers**

Parse JSON text through validators. Audit reconciliation for boundary violations and reconciliation failures.

### Task 3: Adapter

**Files:**
- Create: `src/adapters/project-development-feedback/agent-result-reconciliation/index.ts`
- Create: `test/adapters/project-development-feedback-agent-result-reconciliation.test.ts`

- [ ] **Step 1: Write adapter tests**

Cover successful reconciliation, prompt mismatch rejection, missing observation status, and blocked status for out-of-scope changed paths.

- [ ] **Step 2: Implement adapter**

Validate v0.95 packet/projection with existing validators, validate v0.83 and v0.84 metadata with existing validators, validate policy with v0.96, then return intake, reconciliation result, and audit.

### Task 4: Exports And Verification

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`
- Modify docs only if the current module maps require v0.96 public surface registration.

- [ ] **Step 1: Export v0.96 contract**

Add barrel exports for the new contract path.

- [ ] **Step 2: Run verification**

Run:

```bash
rtk npm run typecheck
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

- [ ] **Step 3: Review and commit**

Review the diff for proof-boundary changes, generated residue, and accidental package changes. Commit only requested v0.96 files.
