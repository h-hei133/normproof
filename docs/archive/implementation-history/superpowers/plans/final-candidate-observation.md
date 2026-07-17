# Final Candidate Observation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Freeze one immutable run norm context and add the typed final non-proof observation operation.

**Architecture:** Add focused runtime modules for the norm context and final observation. Reuse the current manifest, compiler, task, checkpoint, verification, Gate, CompletionClaim, durable snapshot, ownership, and finalizer capabilities through narrow adapter delegation.

**Tech Stack:** TypeScript, Node.js filesystem and crypto APIs, Vitest, existing NormProof contracts and runtime stores.

---

No intermediate commit is permitted. Commit `GOAL.md`, docs, tests, and implementation together only after every required check passes.

### Task 1: Immutable norm context contract and identity

**Files:**
- Create: `src/runtime/run-norm-context/model.ts`
- Create: `src/runtime/run-norm-context/resolve.ts`
- Create: `src/runtime/run-norm-context/store.ts`
- Create: `src/runtime/run-norm-context/index.ts`
- Test: `test/runtime/run-norm-context/model.test.ts`
- Test: `test/runtime/run-norm-context/store.test.ts`

- [ ] Write a failing identity test that resolves the same manifest with two enforcement policies and expects the same context identity, then changes profile bytes and expects a different source fingerprint.
- [ ] Run `rtk npm test -- test/runtime/run-norm-context/model.test.ts` and confirm failure because the module is absent.
- [ ] Define `RunNormContext` with run id, manifest hash, profile identity, profile source fingerprint, compiled obligations and fingerprint, sorted required evidence ids and fingerprint, ordered verification command mappings and plan fingerprint, context identity, and fixed non-proof flags.
- [ ] Implement `resolveRunNormContext` with `loadNormProfile`, `compileNormProfile`, and `deriveVerificationCommandMappings`; hash exact profile bytes and canonical arrays. Do not accept enforcement policy as identity input.
- [ ] Run the model test and confirm it passes.
- [ ] Write failing store tests for atomic creation, exact reuse, conflicting content, missing content, invalid fields, tampering, unexpected files, and cross-run loading.
- [ ] Run `rtk npm test -- test/runtime/run-norm-context/store.test.ts` and confirm expected failures.
- [ ] Implement contained `run-norm-context/context.json` storage with existing atomic JSON helpers, strict validation, post-write confirmation, bounded discovery, and exact canonical reuse.
- [ ] Run both norm context tests and confirm they pass.

### Task 2: Preflight, task initialization, and reattach binding

**Files:**
- Modify: `src/adapters/cli-supervisor/internal-attach/task-input.ts`
- Modify: `src/adapters/cli-supervisor/internal-attach/session-start.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/restore.ts`
- Modify: `src/adapters/cli-supervisor/supervisor.ts`
- Modify: `src/adapters/cli-supervisor/session.ts`
- Test: `test/adapters/cli-supervisor/internal-attach.test.ts`
- Test: `test/adapters/cli-supervisor/session-restore.test.ts`

- [ ] Add failing tests proving context resolution occurs before lease acquisition, task initialization stores or reuses the context, profile or manifest changes fail before child spawn, and enforcement changes do not alter context identity.
- [ ] Run the two focused adapter test files and confirm the new assertions fail for missing context behavior.
- [ ] Extend preflight output with the resolved frozen context, store it after lease acquisition beside task initialization, and pass the loaded context through immutable Supervisor options.
- [ ] Confirm current manifest bytes and profile source bytes against the stored context before child spawn and during reattach.
- [ ] Run the focused adapter tests and confirm they pass without changing existing messages.

### Task 3: Final observation contract and store

**Files:**
- Create: `src/runtime/final-candidate-observation/model.ts`
- Create: `src/runtime/final-candidate-observation/store.ts`
- Create: `src/runtime/final-candidate-observation/index.ts`
- Test: `test/runtime/final-candidate-observation/store.test.ts`

- [ ] Write failing tests for deterministic identity, strict validation, exact reuse, conflicting content, partial content, tampering, ambiguity, contained paths, unexpected files, and cross-run rejection.
- [ ] Run `rtk npm test -- test/runtime/final-candidate-observation/store.test.ts` and confirm failure because the module is absent.
- [ ] Define the record with every binding in `GOAL.md`, `eligible` or `ineligible`, an observation fingerprint, and all four fixed false authority flags.
- [ ] Implement a candidate-bound single-record store with atomic complete writes, post-write confirmation, strict loading, and exact canonical reuse.
- [ ] Run the store test and confirm it passes.

### Task 4: Final checkpoint, verification, and Gate orchestration

**Files:**
- Create: `src/runtime/final-candidate-observation/observe.ts`
- Test: `test/runtime/final-candidate-observation/observe.test.ts`

- [ ] Write failing success tests that create a valid completion candidate and CompletionClaim, execute `/bin`-independent Node commands, and expect a `final` checkpoint, one fresh record per required command, a Gate bound to only that checkpoint, and one observation.
- [ ] Run the focused test and confirm failure because `observeFinalCandidate` is absent.
- [ ] Implement `observeFinalCandidate` by composing `loadCurrentCompletionClaim`, stored context confirmation, `createStoredCheckpoint`, `runAndStoreVerification`, and `buildAndStoreGateResult` in the required order.
- [ ] Use deterministic verification record ids derived from the final checkpoint and command id. Execute every planned command; treat nonzero exit as a captured result and infrastructure failure as operation failure.
- [ ] Reconfirm workspace revision, task binding, norm context, completion candidate, and claim before storing the observation.
- [ ] Run the success tests and confirm they pass.
- [ ] Add failing tests for absent or changed candidacy, earlier checkpoint records, manifest and context mismatch, command execution failure, damaged verification records, stale workspace, unreliable Gate loading, and conflicting existing observation.
- [ ] Run the test and confirm each new case fails for the expected missing guard.
- [ ] Add the minimal fail-closed guards and ensure no repair-control transition or CompletionClaim write occurs.
- [ ] Run the focused test and confirm all cases pass.

### Task 5: Durable snapshot, projection, and restoration

**Files:**
- Modify: `src/runtime/repair-control/readiness/durable-snapshot.ts`
- Create: `src/adapters/cli-supervisor/session-lifecycle/final-observation-projection.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/durable-projection.ts`
- Modify: `src/adapters/cli-supervisor/session.ts`
- Test: `test/adapters/cli-supervisor/durable-snapshot.test.ts`
- Test: `test/adapters/cli-supervisor/durable-finalizer.test.ts`
- Test: `test/adapters/cli-supervisor/session-restore.test.ts`

- [ ] Add failing tests for bounded observation-store fingerprinting, ABA content changes, restoration validation, one store load per projection, and identical live and reattach fields.
- [ ] Run the three focused adapter test files and confirm the new assertions fail.
- [ ] Extend the canonical snapshot with validated observation records and content hashes, then confirm the same bounded fingerprint after all loaders complete.
- [ ] Project safe final observation fields through the small projection helper; keep the central durable projection limited to composition.
- [ ] Run the focused adapter tests and confirm they pass.

### Task 6: Typed Supervisor operation

**Files:**
- Create: `src/adapters/cli-supervisor/final-candidate-observation/execution.ts`
- Modify: `src/adapters/cli-supervisor/command/command-model.ts`
- Modify: `src/adapters/cli-supervisor/control-actions.ts`
- Modify: `src/adapters/cli-supervisor/control-output.ts`
- Modify: `src/adapters/cli-supervisor/command-handler.ts`
- Test: `test/adapters/cli-supervisor/command-model.test.ts`
- Create: `test/adapters/cli-supervisor/supervisor-final-observation.test.ts`
- Modify: `test/adapters/cli-supervisor/durable-finalizer.test.ts`

- [ ] Add failing parser tests for exact `/np observe final` acceptance and malformed command rejection.
- [ ] Add failing integration tests for live ownership, serialized mutation, matching discriminated result consumption, safe output, one durable refresh, quarantine on durable failure, and no child forwarding.
- [ ] Run the focused command and Supervisor tests and confirm the new assertions fail.
- [ ] Add one `observe_final` operation to the command model, delegate through the dedicated execution module, and render compact non-proof output.
- [ ] Finalize the mutation through `finalizeRunMutation` exactly once and preserve existing ownership and invalid-durable-state behavior.
- [ ] Run the focused command and Supervisor tests and confirm they pass.

### Task 7: Boundary guards and active documentation

**Files:**
- Modify: `test/guard/repository-boundaries.test.ts`
- Modify: `README.md` only if current command documentation lists every Supervisor command
- Test: `test/guard/repository-boundaries.test.ts`

- [ ] Add failing guard assertions that the new modules do not import evidence admission, proof evaluation, verdict, ledger, publication, stable public entries, or adapter internals outside the dedicated execution boundary.
- [ ] Add scans proving there is no duplicate manifest parser, norm loader, compiler, checkpoint creator, verifier, Gate builder, durable snapshot, hidden filesystem access, proof writer, retry loop, polling loop, or forbidden content in changed files.
- [ ] Run `rtk npm test -- test/guard/repository-boundaries.test.ts` and confirm the new guard assertions fail before production boundaries are complete.
- [ ] Tighten imports and file ownership until the guard test passes without weakening any prior assertion.

### Task 8: Full verification and publication

**Files:**
- Include: `GOAL.md`
- Include: all implementation, test, and active documentation changes above

- [ ] Run all focused contract, context, checkpoint, verification, Gate, completion, observation, projection, command, restoration, and guard tests.
- [ ] Run `rtk npm run typecheck` and require exit code 0.
- [ ] Run `rtk npm test` and require every test to pass.
- [ ] Run `rtk npm run benchmark:run` and require the expected software totals.
- [ ] Run `rtk npm run benchmark:cross-domain` and require the expected cross-domain totals.
- [ ] Restore only benchmark-generated fixture residue, if any, then run `rtk git diff --check`.
- [ ] Run dependency, proof-authority, duplicate-capability, hidden I/O, proof-writer, retry, polling, and forbidden-content scans against the complete diff.
- [ ] Review the complete diff against every `GOAL.md` requirement and correct any gap through a new failing test first.
- [ ] Stage the exact intended files, including `GOAL.md`, and create one commit.
- [ ] Push `main`, inspect GitHub Actions, and require the pushed commit checks to pass before reporting Done.
