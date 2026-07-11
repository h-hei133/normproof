# v0.99 Narrow Public Self-development Workflow Command Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a narrow public project-development self-development workflow command with explicit step modes over the existing v0.94 through v0.98 surfaces.

**Architecture:** Add a v0.99 contract module for the public command envelope, result, and audit. Add one adapter command that reads compact JSON, dispatches exactly one explicit mode, calls existing v0.94-v0.98 functions, and writes deterministic JSON to stdout without proof artifact writes or runtime side effects.

**Tech Stack:** TypeScript, Vitest, existing project-development feedback contracts/adapters/runtime, existing `tsx` script runner, no new dependencies.

---

### Task 1: Add Contract Tests

**Files:**
- Create: `test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts`

- [ ] Write tests for v0.99 exports, valid policy/input/result/audit validation, parser round trips, unknown mode rejection, raw content rejection, and locked proof boundary flags.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts` and verify it fails because the contract module does not exist yet.

### Task 2: Add Command Adapter Tests

**Files:**
- Create: `test/adapters/project-development-feedback-self-development-workflow-command.test.ts`

- [ ] Write tests that prove `prepare_agent_work` calls existing v0.94 and v0.95 surfaces and returns runtime admission, work packet, prompt projection, and audits.
- [ ] Write tests that prove `intake_agent_result` calls existing v0.96 reconciliation.
- [ ] Write tests that prove `admit_evidence` calls existing v0.97 admission adapter.
- [ ] Write tests that prove `reevaluate_proof` returns blocked when proof runtime helpers are missing and calls v0.98 runtime preview when helpers are injected.
- [ ] Write tests for deterministic JSON text output, one package script, and no command execution, agent execution, proof artifact writing, ledger patching, obligation closure, real diff validation, or Continuous Integration invocation.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-command.test.ts` and verify it fails because the adapter does not exist yet.

### Task 3: Add Contract Module

**Files:**
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/self-development-workflow-command-contracts/index.ts`
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] Define v0.99 constants, mode values, result statuses, audit statuses, proof boundary flags, and key allowlists.
- [ ] Define policy, input, result, audit, and mode payload types.
- [ ] Implement strict validators with raw content carrier rejection and locked boundary flags.
- [ ] Implement JSON parsers.
- [ ] Implement result builder and audit builder.
- [ ] Export the module through the project-development and central contract barrels.
- [ ] Run the contract test and typecheck.

### Task 4: Add Public Command Adapter

**Files:**
- Create: `src/adapters/project-development-feedback/self-development-workflow-command/index.ts`
- Modify: `package.json`

- [ ] Implement `runProjectDevelopmentSelfDevelopmentWorkflowCommand(input, options)`.
- [ ] Implement mode dispatch with no implicit multi-step chaining.
- [ ] Implement `prepare_agent_work` by calling `buildProjectDevelopmentRuntimeAdmissionEnvelope` and `buildProjectDevelopmentAgentWorkPacket`.
- [ ] Implement `intake_agent_result` by calling `runProjectDevelopmentAgentResultReconciliation`.
- [ ] Implement `admit_evidence` by calling `buildProjectDevelopmentProofOwnedEvidenceAdmissionSet`.
- [ ] Implement `reevaluate_proof` by returning blocked without injected proof runtime helpers, or by calling `runProjectDevelopmentControlledProofReevaluation` when helpers are injected.
- [ ] Implement deterministic JSON text output and `main(args)` that reads one JSON file path and writes stdout only.
- [ ] Add exactly one package script: `project-development:self-dev`.
- [ ] Run adapter tests and typecheck.

### Task 5: Update Documentation Locks

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] Document v0.99 as a narrow public command with explicit step modes over v0.94-v0.98.
- [ ] State that v0.99 adds no proof logic and does not execute agents, execute commands, patch ledger, write proof artifacts, close obligations, mutate baseline RunInputs, validate command output, validate real diffs, or invoke Continuous Integration.
- [ ] Keep verdict.json and ledger.json as proof truth surfaces.
- [ ] Run doc-lock tests.

### Task 6: Verify, Review, and Commit

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-controlled-proof-reevaluation-contracts.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/project-development-feedback-self-development-workflow-command-contracts.test.ts test/adapters/project-development-feedback-self-development-workflow-command.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Run `rtk git diff --check`.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Review the full diff for scope, proof boundary, and package script constraints.
- [ ] Commit after all required checks pass.
