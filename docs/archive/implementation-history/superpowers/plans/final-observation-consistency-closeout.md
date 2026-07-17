# Final Observation Consistency Closeout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Close the shared profile-file boundary, canonical context snapshot, final verification semantics, inactive enforcement input, runtime facade, and current documentation gaps without adding proof authority.

**Architecture:** Keep profile source access in `src/manifest/norm-profile.ts`, immutable context logic in `src/runtime/run-norm-context/`, canonical durable loading in the existing snapshot and projector, and final command execution in the existing observation capability. Existing parser, compiler, record stores, fingerprints, projection, verification, Gate validation, ownership, and mutation finalization remain the only foundations.

**Tech Stack:** TypeScript, Node.js filesystem APIs, Vitest, existing NormProof runtime contracts.

---

### Task 1: Harden the shared profile source operation

**Files:**
- Modify: `src/manifest/norm-profile.ts`
- Test: `test/core/norm-profile.test.ts`

- [x] Add failing tests that reject traversal, symlink escape, non-ordinary files, and oversized source bytes while accepting one contained ordinary source.
- [x] Run `rtk npm test -- test/core/norm-profile.test.ts` and confirm the new cases fail for the missing boundary checks.
- [x] Add one bounded shared source operation that validates a safe selector, canonical root and source identity, physical containment, file kind, stable bounded bytes, parsed profile identity, and exact source fingerprint.
- [x] Make profile loading and source confirmation consume that operation without direct profile reads elsewhere.
- [x] Run `rtk npm test -- test/core/norm-profile.test.ts` and confirm all cases pass.

### Task 2: Make final command requirements explicit

**Files:**
- Modify: `src/runtime/run-norm-context/model.ts`
- Modify: `src/runtime/run-norm-context/resolve.ts`
- Modify: `src/adapters/cli-supervisor/internal-attach/task-input.ts`
- Test: `test/runtime/run-norm-context/model.test.ts`
- Test: `test/adapters/cli-supervisor/internal-attach.test.ts`

- [x] Add failing tests for required verification with no commands, optional allowlisted commands remaining optional, exact required command identity, and source confirmation through the shared loader.
- [x] Run the two focused tests and confirm the new assertions fail for the current mixed command semantics.
- [x] Store a canonical required-final command list separately from the complete allowlist and derive its fingerprint as part of immutable context identity.
- [x] Reject an empty required-final command list and explicitly supplied enforcement mode during preflight before ownership or child spawn.
- [x] Run the two focused tests and confirm all cases pass.

### Task 3: Include context content in the canonical durable snapshot

**Files:**
- Modify: `src/runtime/repair-control/readiness/durable-snapshot.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/durable-projection.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/restore.ts`
- Test: `test/adapters/cli-supervisor/durable-snapshot.test.ts`
- Test: `test/adapters/cli-supervisor/session-restore.test.ts`

- [x] Add failing tests for context replacement before the canonical boundary, context replacement during projection, expected-context mismatch, and one context load per projection.
- [x] Run the focused snapshot and restoration tests and confirm the new race and count assertions fail.
- [x] Load and validate context only after the initial bounded fingerprint, include it in the canonical snapshot, compare the active expectation there, and pass it into pure projection binding checks.
- [x] Remove early restoration context reads and preserve one repair-control restoration, one completion load, one final-observation load, and one context load per projection.
- [x] Run the focused tests and confirm all cases pass.

### Task 4: Tighten final observation and Gate bindings

**Files:**
- Modify: `src/runtime/final-candidate-observation/observe.ts`
- Modify: `src/adapters/cli-supervisor/final-candidate-observation/projection.ts`
- Test: `test/runtime/final-candidate-observation/observe.test.ts`
- Test: `test/adapters/cli-supervisor/final-observation-projection.test.ts`

- [x] Add failing tests proving optional commands are not run, each required command runs once, failed or workspace-mutating verification is ineligible or closed, prior records are excluded, and manifest/context/claim bindings are mandatory in projection.
- [x] Run the focused tests and confirm the new assertions fail for the current all-command loop and incomplete projection input.
- [x] Execute only the immutable required-final command list, require exact fresh record selection, and pass canonical manifest/context/claim values into the pure final projection.
- [x] Keep the Gate and observation non-proof and name output as final verification eligibility rather than later admission eligibility.
- [x] Run the focused tests and confirm all cases pass.

### Task 5: Narrow the runtime facade and lock boundaries

**Files:**
- Modify: `src/runtime/run-norm-context/index.ts`
- Modify direct internal imports as needed
- Test: `test/guard/final-candidate-observation-boundaries.test.ts`

- [x] Add a failing guard that rejects low-level context storage exports and forbidden proof writers or file access.
- [x] Run the guard and confirm it fails against the current facade.
- [x] Keep only high-level context capabilities and types on the runtime entry; import private storage only from its internal module.
- [x] Run the guard and confirm it passes.

### Task 6: Synchronize current documentation

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify current files under `docs/architecture/normproof-v2-plan/`
- Modify: `docs/runbooks/internal-supervisor.md`
- Test: current documentation contract tests

- [x] Add failing documentation assertions for the command list, process-record layout, safe profile selectors, manifest rejection, canonical context snapshot, required-final command behavior, final observation meaning, and proof boundary.
- [x] Run the focused documentation tests and confirm the current text drifts.
- [x] Update current documentation to match the implemented behavior while leaving archived records historical.
- [x] Run the documentation tests and confirm they pass.

### Task 7: Review, verify, publish, and inspect CI

**Files:**
- Modify only files required by findings from the review and verification gates.

- [x] Review the complete diff against every `GOAL.md` requirement and repair any concrete defect with a failing test first.
- [x] Run focused profile, context, observation, snapshot, restoration, command, documentation, and guard tests.
- [x] Run `rtk npm run typecheck`, `rtk npm test`, both benchmark commands, and `rtk git diff --check`.
- [x] Run duplicate-loader, duplicate-snapshot, hidden-I/O, unbounded-read, proof-writer, retry, polling, dependency, and forbidden-content scans.
- [ ] Commit `GOAL.md` and the complete implementation in one coherent commit, push it, and inspect GitHub Actions for that exact commit.
