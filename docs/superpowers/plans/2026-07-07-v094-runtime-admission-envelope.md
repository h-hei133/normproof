# v0.94 Runtime Admission Envelope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a v0.94 project-development runtime admission envelope that converts v0.93 guarded command output into stable runtime-facing planning metadata.

**Architecture:** Add a focused contract module under `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/` with explicit types, constants, validators, parsers, builder, and audit. Add a thin adapter under `src/adapters/project-development-feedback/runtime-admission-envelope/` that validates v0.93 output and delegates to the v0.94 builder/audit without executing commands or changing v0.93 behavior.

**Tech Stack:** TypeScript ESM, Vitest, existing contract validators, existing adapter boundary tests, no new dependencies.

---

### Task 1: Contract Surface

**Files:**
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/types.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/constants.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/validators.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/parsers.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/builders.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/audits.ts`
- Create: `src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.ts`

- [ ] Add v0.94 constants, required object tokens, status unions, host action unions, and all required false proof-boundary flags.
- [ ] Implement validators that reject unknown keys, invalid status values, unsafe boundary flags, raw content carrier keys, and malformed ids/timestamps.
- [ ] Implement parsers for policy, input, envelope, summary, and audit JSON text.
- [ ] Implement builder mapping v0.93 guarded statuses to `continue`, `repair`, `blocked`, and `failed`, preserving next action, repair ids, blocked ids, stage ids, and shadow availability.
- [ ] Implement audit that returns failed metadata for unsafe boundary flags or invalid envelope shape without binding proof evidence.

### Task 2: Adapter And Exports

**Files:**
- Create: `src/adapters/project-development-feedback/runtime-admission-envelope/index.ts`
- Modify: `src/contracts/proof/project-development-feedback/index.ts`
- Modify: `src/contracts/index.ts`

- [ ] Add `buildProjectDevelopmentRuntimeAdmissionEnvelope(input)` that consumes v0.93 `GuardedCommandEntryOutput`, runtime admission policy, envelope id, and createdAt.
- [ ] Reuse `validateGuardedCommandEntryOutput`, `buildRuntimeAdmissionEnvelope`, and `auditRuntimeAdmissionEnvelope`.
- [ ] Export the v0.94 contract surface from the project-development-feedback domain barrel.
- [ ] Export the public v0.94 names from `src/contracts/index.ts`.

### Task 3: Focused Tests

**Files:**
- Create: `test/contracts/project-development-feedback-runtime-admission-envelope-contracts.test.ts`
- Create: `test/adapters/project-development-feedback-runtime-admission-envelope.test.ts`

- [ ] Cover validators for valid policy, input, envelope, summary, and audit.
- [ ] Cover parsers with deterministic JSON.
- [ ] Cover all four status mappings from v0.93 guarded output.
- [ ] Cover repair ids, blocked ids, stage ids, and shadow availability preservation.
- [ ] Cover all proof-boundary flags staying false and audit failing unsafe flags.
- [ ] Cover deterministic adapter output and source-level adapter boundary exclusions.
- [ ] Cover public exports from the domain barrel and `src/contracts/index.ts`.

### Task 4: Documentation And Verification

**Files:**
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`

- [ ] Update the technical-solution lock from v0.93 to v0.94 with the admission envelope boundary.
- [ ] Keep proof truth surfaces unchanged and state that admission envelope metadata is not proof evidence.
- [ ] Run `rtk npm run typecheck`.
- [ ] Run focused contract and adapter tests.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Run `rtk git diff --check` and `rtk git diff --cached --check`.
- [ ] Commit after all required checks pass.
