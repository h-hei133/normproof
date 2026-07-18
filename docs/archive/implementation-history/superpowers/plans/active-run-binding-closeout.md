# Active Run Binding Closeout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan with test-first steps and review checkpoints.

**Goal:** Bind every live Supervisor refresh to the immutable startup configuration and make profile resource resolution independent of the process working directory.

**Architecture:** Preflight resolves one canonical profile resource root, creates one frozen lifecycle binding from the validated `RunNormContext`, and passes both into restoration and session creation. The session retains these internal values, while the existing durable refresh forwards them to the single canonical projector. The canonical context helper validates stored context, stored task, profile source, manifest, and command identities against the lifecycle binding without adding fields to process projections or proof surfaces.

**Tech Stack:** TypeScript, Node.js filesystem and URL APIs, Vitest, existing NormProof lifecycle and durable projection modules.

---

### Lifecycle binding contract

**Files:**

- Create: `src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.ts`
- Modify: `src/adapters/cli-supervisor/session.ts`
- Test: `test/adapters/cli-supervisor/active-run-binding.test.ts`

- [x] Write tests that create a binding from one validated context, verify every scalar and command identity, verify nested arrays and the value are frozen, and verify the binding is absent from `SessionProcessProjection` and status rendering.
- [x] Run the focused test and confirm it fails because the lifecycle binding API is absent.
- [x] Implement `ActiveRunBinding` and `createActiveRunBinding` with exact run, manifest, context, profile source, allowed-command, and required-final-command fields.
- [x] Add the binding and canonical profile resource root only to the internal Supervisor session input and state; do not add either to durable projection keys.
- [x] Run the focused test and session tests until they pass.

### Canonical refresh validation

**Files:**

- Modify: `src/adapters/cli-supervisor/session-lifecycle/canonical-durable/context.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/durable-projection.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/durable-refresh.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/restore.ts`
- Modify: `src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.ts`
- Test: `test/adapters/cli-supervisor/durable-refresh.test.ts`
- Test: `test/adapters/cli-supervisor/durable-snapshot.test.ts`
- Test: `test/adapters/cli-supervisor/session-restore.test.ts`

- [x] Write deterministic tests that replace stored context and task with a self-consistent second configuration and observe status refresh failure.
- [x] Write deterministic tests for replacement before and after a mutation outcome, durable invalid state, later mutation blocking, unchanged state, restoration equivalence, and profile source changes.
- [x] Run the focused tests and confirm the active configuration replacement is currently accepted by live refresh.
- [x] Require every live refresh to obtain the binding and profile root from the session, then pass them to the single projector.
- [x] Validate stored context and task against all binding fields in the existing canonical context helper.
- [x] Make restoration accept the same binding and profile root, and keep finalization delegated through the same refresh function.
- [x] Preserve one context load, one repair-control restoration, one completion load, one final-observation load, and two bounded fingerprints; extend the existing counter test.
- [x] Run the focused lifecycle tests until they pass.

### Explicit profile resource root

**Files:**

- Create: `src/adapters/cli-supervisor/internal-attach/profile-resource-root.ts`
- Modify: `src/adapters/cli-supervisor/cli.ts`
- Modify: `src/adapters/cli-supervisor/internal-attach/session-start.ts`
- Modify: `src/adapters/cli-supervisor/internal-attach/task-input.ts`
- Modify: `src/manifest/norm-profile.ts`
- Modify: `src/runtime/run-norm-context/resolve.ts`
- Modify: `src/runtime/final-candidate-observation/observe.ts`
- Test: `test/adapters/cli-supervisor/internal-attach.test.ts`
- Test: `test/core/norm-profile.test.ts`
- Test: `test/runtime/final-candidate-observation/observe.test.ts`

- [x] Write tests that start and reattach from unrelated working directories and verify identical selector, source identity, and fingerprint.
- [x] Write tests that require explicit profile root transfer through context confirmation, restoration, refresh, and final observation, while keeping absolute roots out of stored and rendered data.
- [x] Run the focused tests and confirm the current working-directory dependency causes failure.
- [x] Implement one adapter-local resolver based on the internal entry module asset location and canonical filesystem identity.
- [x] Pass its result through preflight, initialization, restoration, session creation, refresh, and final observation.
- [x] Remove `process.cwd()` defaults from context resolution and source confirmation; retain compatible direct profile loading through a module-relative asset default.
- [x] Run focused profile and final-observation tests until they pass.

### Active documentation and guards

**Files:**

- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/normproof-v2-plan/01-product-definition.md`
- Modify: `docs/architecture/normproof-v2-plan/03-terminal-agent-supervisor.md`
- Modify: `docs/architecture/normproof-v2-plan/05-json-protocol-and-artifacts.md`
- Modify: `docs/architecture/normproof-v2-plan/06-development-plan.md`
- Modify: `docs/runbooks/internal-supervisor.md`
- Modify: `test/docs/current-supervisor-capability.test.ts`
- Modify: `test/engine/proof/guardrail.test.ts`

- [x] Add failing documentation guards for final checkpoint, fresh final verification, active `/np observe final`, implemented `FinalCandidateObservation`, and unimplemented admission, preview, publication, and proof artifacts.
- [x] Correct contradictory active text and describe the lifecycle binding as non-proof internal state.
- [x] Add guards proving the binding and absolute resource root do not enter public status, process projections, `RunInputs`, or proof outputs.
- [x] Run documentation and proof-boundary guards until they pass.

### Review, verification, and publication

- [x] Review the complete diff against every `GOAL.md` requirement, with findings ordered by severity, and fix all behavior-changing findings.
- [x] Run focused lifecycle, profile, restoration, durable projection, final observation, documentation, and boundary tests.
- [x] Run `npm run typecheck`, `npm test`, `npm run benchmark:run`, and `npm run benchmark:cross-domain` sequentially.
- [x] Run staged and unstaged diff checks plus scans for duplicate bindings, duplicate loaders, hidden file access, unbounded reads, proof writers, retry, polling, dependency violations, forbidden content, and public surface expansion.
- [x] Restore only generated benchmark residue, stage the intended goal and implementation files, commit once, and push `main`.
- [x] Inspect GitHub Actions for the exact pushed commit and report only after the workflow reaches a successful terminal state.
