# v0.91 Sidecar Shadow Binding Artifact Output Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the v0.91 sidecar-visible shadow binding artifact output as deterministic metadata over v0.89 and v0.90 results.

**Architecture:** The contract owns artifact policy validation, pure artifact construction, deterministic JSON text support, summary consistency checks, and artifact-level audit logic. The adapter only delegates to the contract and returns validated artifact object, audit, and deterministic JSON text without filesystem writes or runtime side effects. Documentation marks v0.91 implemented while preserving proof truth boundaries and the next direction.

**Tech Stack:** TypeScript, Vitest, existing NormProof v0.89 and v0.90 project-development feedback contract validators.

---

### Task 1: Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`

- [ ] **Step 1: Add RED tests for exports, validators, parsers, builder, audit, and safety flags**

Cover central exports, policy/artifact/summary/audit validation, JSON parsers, fixed artifact name, embedded v0.89/v0.90 validation reuse, summary buckets, deterministic JSON text, boundary flag rejection, raw carrier rejection, and drift audit failure.

- [ ] **Step 2: Run focused contract test**

Run: `rtk npx vitest run test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`

Expected before implementation: module resolution failure or missing export failure.

### Task 2: Adapter Tests

**Files:**
- Create: `test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

- [ ] **Step 1: Add RED tests for adapter wiring and side-effect boundary**

Cover validated artifact object, audit, deterministic JSON text, fixed artifact name, invalid upstream metadata rejection, and source restriction scan excluding artifact writes, command execution, Continuous Integration invocation, real diff validation, public command registration, and package script changes.

- [ ] **Step 2: Run focused adapter test**

Run: `rtk npx vitest run test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

Expected before implementation: module resolution failure or missing export failure.

### Task 3: Contract Implementation

**Files:**
- Create: `src/contracts/proof/project-development-feedback/sidecar-shadow-binding-artifact-contracts/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] **Step 1: Implement types, constants, helpers, validators, and parsers**

Add the fixed artifact name, v0.91 contract constants, policy, summary, safety, artifact, and audit shapes. Reuse v0.89 and v0.90 validators for embedded result/audit inputs.

- [ ] **Step 2: Implement pure builder**

Build a validated artifact from policy and embedded upstream metadata, derive summary buckets from embedded results, set all artifact-only and proof boundary flags, and expose deterministic JSON text construction.

- [ ] **Step 3: Implement pure audit**

Audit fixed name, summary consistency, embedded result/audit consistency, duplicate or drifted buckets, raw carriers, unsafe proof flags, and proof-boundary flags without treating metadata as proof evidence.

- [ ] **Step 4: Export from central contract barrel**

Add the v0.91 public contract exports near the v0.89/v0.90 project-development feedback exports.

- [ ] **Step 5: Run focused contract test**

Run: `rtk npx vitest run test/contracts/project-development-feedback-sidecar-shadow-binding-artifact-contracts.test.ts`

Expected after implementation: pass.

### Task 4: Adapter Implementation

**Files:**
- Create: `src/adapters/project-development-feedback/sidecar-shadow-binding-artifact-output/index.ts`

- [ ] **Step 1: Implement adapter input and output types**

Input includes policy, shadow binding result/audit, and shadow ledger binding result/audit. Output includes artifact object, audit, artifact name, and deterministic JSON text.

- [ ] **Step 2: Implement adapter function**

Delegate to `buildSidecarShadowBindingArtifact` and `auditSidecarShadowBindingArtifact`, validate outputs, and return the object/text pair without writing files or running commands.

- [ ] **Step 3: Run focused adapter test**

Run: `rtk npx vitest run test/adapters/project-development-feedback-sidecar-shadow-binding-artifact-output.test.ts`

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

- [ ] **Step 1: Mark v0.91 artifact output implemented**

Describe sidecar shadow binding artifact output as sidecar-visible, deterministic JSON metadata over v0.89/v0.90 results.

- [ ] **Step 2: Keep not-implemented boundaries locked**

Preserve proof-owned evidence binding, ledger writing, obligation closure, production active runtime loop, public command entry, real command/file/diff/Continuous Integration adapters, and metadata-as-proof exclusions.

- [ ] **Step 3: Set next direction**

Change the next direction to guarded project-development loop entry.

- [ ] **Step 4: Run doc-lock tests**

Run: `rtk npx vitest run test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`

Expected after doc updates: pass.

### Task 6: Review, Full Verification, And Commit

**Files:**
- All modified v0.91 files except pre-existing `GOAL.md` and benchmark fixture residue.

- [ ] **Step 1: Review implementation against the spec**

Check artifact name, summary consistency, proof-boundary flags, lack of file writes, no public command, no package script changes, and no proof runtime behavior changes.

- [ ] **Step 2: Run required commands**

Run:

```bash
rtk npm run typecheck
rtk npm test
rtk npm run benchmark:run
rtk npm run benchmark:cross-domain
rtk git diff --check
rtk git diff --cached --check
```

- [ ] **Step 3: Review diff**

Inspect final diff for scope, deterministic JSON output, documentation boundary language, and accidental inclusion of pre-existing files.

- [ ] **Step 4: Commit v0.91 files only**

Stage the contract, adapter, tests, docs, spec, and plan files. Do not stage pre-existing `GOAL.md` or generated benchmark fixture residue.
