# v0.97 Proof-Owned Evidence Admission Set Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add v0.97 proof-owned evidence admission set metadata that consumes v0.96 reconciliation output and prepares admitted evidence pointer metadata for later controlled proof re-evaluation.

**Architecture:** Add a new project-development feedback contract module plus a narrow adapter wrapper. The contract owns validation, parsing, building, and auditing; the adapter only validates upstream v0.96/v0.84/v0.85/v0.88/v0.90 data and delegates to v0.97 builders.

**Tech Stack:** TypeScript, Vitest, existing contract validators, no new dependencies.

---

### Task 1: Add Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.ts`

- [ ] Define v0.97 constants, proof boundary flags, required object keys, and decision values.
- [ ] Define policy, input, admission set, admitted pointer, rejected item, and audit types.
- [ ] Implement validators that reject unknown keys, raw content carriers, unsafe proof boundary flags, invalid status buckets, and duplicate ids.
- [ ] Implement parsers as JSON parse plus validators.
- [ ] Implement builder using only validated v0.96/v0.84/v0.85/v0.88/v0.90 metadata.
- [ ] Implement audit with failure ids for unsafe proof boundary flags and bucket mismatch.

### Task 2: Add Adapter Wrapper

**Files:**
- Create: `src/adapters/project-development-feedback/proof-owned-evidence-admission-set/index.ts`
- Test: `test/adapters/project-development-feedback-proof-owned-evidence-admission-set.test.ts`

- [ ] Add `buildProjectDevelopmentProofOwnedEvidenceAdmissionSet(input)`.
- [ ] Validate upstream reconciliation, intake, selected-read metadata, candidate, approval gate, shadow ledger preview, and policy using existing validators.
- [ ] Return `{ admissionSet, audit }`.
- [ ] Keep imports limited to contract modules; do not import runtime, engine, policy, manifest, command execution, file writer, proof artifact writer, RunInputs mutation, or Continuous Integration APIs.

### Task 3: Add Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts`

- [ ] Build deterministic fixtures covering v0.93 through v0.97 metadata chain without executing agents, commands, proof artifact writes, or RunInputs mutation.
- [ ] Assert validators and parsers accept valid policy, input, pointer, rejected item, admission set, and audit.
- [ ] Assert builder admits only accepted selected-read items matched by v0.96 accepted evidence returns.
- [ ] Assert required rejection cases for readiness, observation status, item status, authority, hash metadata, target mismatch, candidate status, approval gate status, and shadow ledger preview status.
- [ ] Assert all proof boundary flags stay false and audit fails unsafe flags.
- [ ] Assert exports are available from both project-development feedback and central barrels.

### Task 4: Export and Document

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`
- Modify: `STRUCTURE.md`
- Modify: `README.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`

- [ ] Add v0.97 exports in the domain barrel and central contract barrel.
- [ ] Add minimal documentation describing v0.97 as proof-owned evidence admission metadata.
- [ ] State the unchanged boundaries: no proof binding, no RunInputs mutation, no ledger writing, no obligation closure, no proof re-evaluation.
- [ ] Keep verdict and ledger as proof truth surfaces.

### Task 5: Verify, Review, and Commit

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-agent-result-intake-contracts.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts test/adapters/project-development-feedback-proof-owned-evidence-admission-set.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Run `rtk git diff --check`.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Request review, fix valid findings, rerun affected verification.
- [ ] Commit after all required checks pass.
