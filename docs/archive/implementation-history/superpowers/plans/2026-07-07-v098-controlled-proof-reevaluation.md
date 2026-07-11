# v0.98 Controlled Proof Re-evaluation Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add v0.98 controlled proof re-evaluation preview integration for v0.97 admitted evidence pointers.

**Architecture:** Add a project-development feedback contract module and a narrow runtime preview entry. The runtime entry converts admitted pointer metadata into a frozen RunInputs augmentation preview, then calls the existing proof evaluator and ledger builder for baseline and integrated previews.

**Tech Stack:** TypeScript, Vitest, existing proof engine, existing ledger builder, no new dependencies.

---

### Task 1: Add Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/controlled-proof-reevaluation-contracts/index.ts`

- [ ] Define v0.98 constants, status values, projection statuses, proof boundary flags, and object key allowlists.
- [ ] Define policy, input, augmentation, projected evidence input, result, delta, and audit types.
- [ ] Implement validators that reject unknown keys, raw content carriers, unsafe proof boundary flags, invalid buckets, and duplicate ids.
- [ ] Implement parsers as JSON parse plus validators.
- [ ] Implement `buildControlledRunInputsAugmentation` from admitted pointer metadata only.
- [ ] Implement `buildControlledProofReevaluationDelta` from baseline and integrated proof results only.
- [ ] Implement `auditControlledProofReevaluation` with unsafe boundary and raw content checks.

### Task 2: Add Runtime Preview Entry

**Files:**
- Create: `src/runtime/project-development-feedback/controlled-proof-reevaluation/index.ts`
- Test: `test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts`

- [ ] Add `runProjectDevelopmentControlledProofReevaluation(input)`.
- [ ] Validate v0.97 admission set, policy, baseline RunInputs, compiled obligations input, and task input.
- [ ] Return blocked when the admission decision is not admitted.
- [ ] Build projected evidence inputs and integrated RunInputs without mutating baseline RunInputs.
- [ ] Call the supplied existing proof evaluation function for baseline and integrated RunInputs.
- [ ] Call the supplied existing ledger builder function for baseline and integrated previews.
- [ ] Return result plus audit without writing verdict, ledger, or proof artifacts.

### Task 3: Add Contract and Runtime Tests

**Files:**
- Create: `test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts`
- Create: `test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts`

- [ ] Assert validators and parsers accept valid policy, input, augmentation, result, delta, and audit.
- [ ] Assert augmentation projects admitted pointer metadata into controlled evidence input metadata.
- [ ] Assert unsafe admitted pointers are rejected, including no hash, unsafe authority, ledger write, obligation closure, RunInputs mutation, proof re-evaluation, and missing target metadata.
- [ ] Assert proof boundary flags stay false and audit fails unsafe flags.
- [ ] Assert runtime calls existing proof evaluation twice and existing ledger builder twice.
- [ ] Assert delta reports newly satisfied obligations only from baseline and integrated proof result comparison.
- [ ] Assert baseline RunInputs is unchanged and no proof artifacts are written.
- [ ] Assert runtime imports exclude command execution, file artifact writers, proof artifact writers, and Continuous Integration APIs.

### Task 4: Export and Document

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`
- Modify: `STRUCTURE.md`
- Modify: `README.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify: `GOAL.md`

- [ ] Add v0.98 exports in the project-development feedback barrel and central contract barrel.
- [ ] Document v0.98 as controlled proof re-evaluation preview integration.
- [ ] State that v0.98 consumes v0.97 admitted pointer metadata, creates RunInputs augmentation preview, and reuses proof evaluation plus ledger builder.
- [ ] State unchanged boundaries: no ledger patching, no verdict or ledger writes, no adapter obligation closure, no baseline RunInputs mutation, no command execution, no production active loop.
- [ ] Keep `GOAL.md` as clean v0.98 text.

### Task 5: Verify, Review, and Commit

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-proof-owned-evidence-admission-set-contracts.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts test/runtime/project-development-feedback-controlled-proof-reevaluation.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Run `rtk git diff --check`.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Request review, fix valid findings, rerun affected verification.
- [ ] Commit after all required checks pass.
