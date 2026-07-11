# v1.0-internal Release Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the v1.0-internal release surface for single-maintainer internal self-development use without adding runtime, proof, command, script, or dependency behavior.

**Architecture:** Treat this as release documentation plus doc-lock and safety-test coverage. The only code-facing change is a symlink escape regression test for the existing local preview reader, which already resolves real paths before reading. Runtime, proof, command, package script, and contract surfaces stay unchanged.

**Tech Stack:** TypeScript, Vitest, Markdown docs, existing `project-development:self-dev` command examples.

---

### Task 1: Local Preview Symlink Safety Test

**Files:**
- Modify: `test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`

- [ ] Add `symlink` to the `node:fs/promises` import.
- [ ] Add a test named `rejects symlink escape paths without returning outside content` inside the existing adapter describe block.
- [ ] In the test, create `outside-secret.txt` outside the evidence base, create a symlink named `linked.txt` inside the base, allow `linked.txt`, read it through `createSelfDevelopmentLocalProofPreviewReader`, and assert `{ content: null }` with `error` equal to either `path_outside_base` or `file_unreadable`.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`.

### Task 2: Internal Release Docs

**Files:**
- Create: `docs/releases/v1-internal.md`
- Create: `docs/compatibility/project-development/internal-self-development-v1.md`
- Create: `docs/dogfood/runs/2026-07-08-v1-internal-first-run.md`

- [ ] Add the release marker with status, audience, public command, internal command surface, supported workflow, proof truth surfaces, metadata boundaries, first dogfood gate, and non-goals.
- [ ] Add the runbook with the recurring internal loop: run directory, task inputs, prepare output, external prompt handoff, structured result, post-work observation, intake, admission, local preview, and final sidecar proof review.
- [ ] Add the first-run record for a small documentation and doc-lock task. Include task, allowed paths, evidence returns, verification claims, prepare output location, prompt summary, result summary, observation summary, admission result, local proof preview result, final decision, and remaining manual checks.

### Task 3: Existing Public Docs

**Files:**
- Modify: `README.md`
- Modify: `docs/releases/v1.md`
- Modify: `docs/dogfood/v1-self-development-demo.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`

- [ ] Add a short internal self-development quickstart near the existing README v1 quickstart.
- [ ] Add v1.0-internal release-closure notes while preserving v1.0-rc2 behavior statements.
- [ ] Keep proof truth surfaces unchanged: `verdict.json` and `ledger.json` remain the proof truth surfaces, and command or preview output remains metadata.

### Task 4: Release Doc-Lock Test

**Files:**
- Create: `test/docs/v1-internal-release.test.ts`

- [ ] Verify the three new docs exist.
- [ ] Verify README includes the short internal quickstart.
- [ ] Verify the internal marker says v1.0 internal release, single-maintainer internal use, and not a general product release.
- [ ] Verify the runbook includes the complete loop from run directory through final sidecar proof review.
- [ ] Verify the first run record includes admission result and local proof preview result.
- [ ] Verify no extra project-development public script was added.
- [ ] Run `rtk npm test -- test/docs/v1-release-surface.test.ts test/docs/v1-internal-release.test.ts`.

### Task 5: Review, Verification, Commit

**Files:**
- No additional planned files.

- [ ] Review `git diff --stat` and check that `package.json`, runtime, proof, command, and contract behavior files are unchanged except for the requested safety test.
- [ ] Run the required commands from `GOAL.md`:
  - `rtk npm run typecheck`
  - `rtk npm test -- test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`
  - `rtk npm test -- test/docs/v1-release-surface.test.ts test/docs/v1-internal-release.test.ts`
  - `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`
  - `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`
  - `rtk npm test`
  - `rtk npm run benchmark:run`
  - `rtk npm run benchmark:cross-domain`
  - `rtk bash -lc 'npm run --silent project-development:self-dev -- examples/self-development-v1/06-reevaluate-proof-local-preview.input.json > /tmp/normproof-v1-preview.json'`
  - `rtk git diff --check`
  - `rtk git diff --cached --check`
- [ ] Restore only benchmark-generated fixture residue if benchmark commands dirty tracked fixture artifacts.
- [ ] Run a reserved-term scan over changed files.
- [ ] Commit all intended changes.
