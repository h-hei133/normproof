# v0.95 Agent Work Packet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add v0.95 JSON-first Agent Work Packet plus deterministic prompt projection from v0.94 Runtime Admission Envelope metadata.

**Architecture:** Follow the existing project-development feedback contract pattern: constants, types, validators, parsers, builders, audits, and an adapter shell. The packet is the truth surface for agent work metadata; prompt text is a deterministic projection and remains outside proof evidence.

**Tech Stack:** TypeScript, Vitest, Node `crypto` SHA-256, existing NormProof contract validators and adapter boundaries.

---

### Task 1: v0.95 Contract Surface

**Files:**
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.ts`
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`
- Test: `test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts`

- [ ] **Step 1: Write failing contract tests**

Add tests that import v0.95 symbols from the module, domain barrel, and central contract barrel. Cover policy/input/packet/projection/audit validation, parser round trips, packet status mapping, preservation of required fields and v0.96 intake metadata, deterministic prompt projection, stable SHA-256 hash, proof boundary flags, unsafe audit failure, and absence of extra prompt task semantics.

- [ ] **Step 2: Run the focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts`
Expected: fail because the v0.95 contract module does not exist yet.

- [ ] **Step 3: Implement the contract module**

Add the v0.95 contract module using the existing v0.94 multi-file layout. Builders consume a validated `RuntimeAdmissionEnvelope`, derive packet status from admission status, keep the expected result contract metadata in the packet, construct prompt text only from packet fields, and hash prompt text with Node `crypto`.

- [ ] **Step 4: Export the public surface**

Export the module from `src/contracts/proof/project-development-feedback/index.ts` and explicitly re-export its public types, constants, validators, parsers, builders, and audit from `src/contracts/index.ts`.

- [ ] **Step 5: Run the focused contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts`
Expected: pass.

### Task 2: v0.94 Required Host Action Hardening

**Files:**
- Modify: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/validators.ts`
- Test: `test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`

- [ ] **Step 1: Add a failing negative test**

Add a test case that mutates a valid v0.94 envelope so `requiredHostActions` and `summary.requiredHostActions` do not match the envelope `admissionStatus`. It must fail validation.

- [ ] **Step 2: Run the v0.94 contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
Expected: fail until the validator checks the mapping.

- [ ] **Step 3: Harden validation only**

Validate the exact mapping: `continue` to `continue_allowed`, `repair` to `repair_required`, `blocked` to `stop_required`, and `failed` to `failure_review_required`. Keep output shape and builders unchanged.

- [ ] **Step 4: Run the v0.94 contract test**

Run: `rtk npm test -- test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
Expected: pass.

### Task 3: Adapter and Deterministic Chain Fixture

**Files:**
- Create: `src/adapters/project-development-feedback/agent-work-packet/index.ts`
- Create: `test/adapters/project-development-feedback-agent-work-packet.test.ts`
- Modify: `test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts`

- [ ] **Step 1: Write failing adapter tests**

Test `buildProjectDevelopmentAgentWorkPacket(input)` with v0.94 envelope input, policy, packet id, task summary, allowed mutation paths, required evidence return ids, required verification claims, and createdAt. Assert deterministic output, validated packet/projection/audit, and no imports of runtime, engine, policy, manifest, command execution APIs, file artifact writers, or CI APIs.

- [ ] **Step 2: Implement the adapter**

Validate the incoming v0.94 envelope with v0.94 validators, then call v0.95 policy validation, packet builder, prompt projection builder, and audit. Do not duplicate v0.94 admission validation logic.

- [ ] **Step 3: Add v0.93 to v0.95 deterministic fixture coverage**

Extend the contract tests to build v0.93 guarded command output, v0.94 runtime admission envelope, v0.95 agent work packet, and v0.95 prompt projection in one deterministic path without executing an agent.

- [ ] **Step 4: Run focused tests**

Run: `rtk npm test -- test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
Run: `rtk npm test -- test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts test/adapters/project-development-feedback-agent-work-packet.test.ts`
Expected: pass.

### Task 4: Documentation Locks

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`

- [ ] **Step 1: Add minimal v0.95 documentation**

Document that v0.95 consumes v0.94 metadata and emits JSON-first packet metadata plus deterministic prompt projection. State that prompt text, packet metadata, and agent output are not proof evidence, and that v0.95 does not execute an agent, write a ledger, or close obligations.

- [ ] **Step 2: Run doc-lock tests**

Run: `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`
Expected: pass, updating only doc-lock tests if required by current locking behavior.

### Task 5: Full Verification and Commit

**Files:**
- Commit all task-scoped changes except pre-existing unrelated state.

- [ ] **Step 1: Run required verification**

Run:
- `rtk npm run typecheck`
- `rtk npm test -- test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
- `rtk npm test -- test/contracts/project-development-feedback-agent-work-packet-contracts.test.ts test/adapters/project-development-feedback-agent-work-packet.test.ts`
- `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`
- `rtk npm test`
- `rtk npm run benchmark:run`
- `rtk npm run benchmark:cross-domain`
- `rtk git diff --check`
- `rtk git diff --cached --check`

- [ ] **Step 2: Request code review**

Use `superpowers:requesting-code-review` against the task diff. Fix Critical and Important findings before committing.

- [ ] **Step 3: Commit**

Stage only task-scoped files and commit with message `Add agent work packet projection`.
