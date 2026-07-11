# v1.0-rc1 Product Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the v1.0-rc1 self-development workflow release surface with runnable documentation, compact examples, dogfood narrative, and focused doc tests.

**Architecture:** Keep runtime, proof, command, package script, and contract behavior unchanged. Add release docs, static examples, and doc-lock tests that explain the existing v0.99 command surface and v0.100 dogfood coverage as product-facing v1 release candidate material.

**Tech Stack:** Markdown, JSON fixtures, Vitest, Node file reads, existing npm scripts, no dependency additions.

---

### Task 1: Add Release Surface Test First

**Files:**
- Create: `test/docs/v1-release-surface.test.ts`

- [ ] Create `test/docs/v1-release-surface.test.ts` with file existence checks for `docs/releases/v1.md`, `examples/self-development-v1/README.md`, and `docs/dogfood/v1-self-development-demo.md`.
- [ ] Add JSON parse checks for the five required example input files.
- [ ] Add README checks for `project-development:self-dev`, all four modes, stdout recipe, release marker link, dogfood demo link, proof truth surfaces, admission boundary, and blocked command-line `reevaluate_proof`.
- [ ] Add release marker checks for `v1.0-rc1`, command output metadata, controlled preview metadata, admission boundary, and proof truth surfaces.
- [ ] Add examples README checks for the stdout recipes and the prior-step field notes.
- [ ] Add package script allowlist check for `project-development:guarded-loop` and `project-development:self-dev`.
- [ ] Run `rtk npm test -- test/docs/v1-release-surface.test.ts` and verify it fails because the new docs and examples do not exist yet.

### Task 2: Add Release Marker, Examples, and Dogfood Demo

**Files:**
- Create: `docs/releases/v1.md`
- Create: `examples/self-development-v1/README.md`
- Create: `examples/self-development-v1/01-prepare-agent-work.input.json`
- Create: `examples/self-development-v1/02-agent-result.example.json`
- Create: `examples/self-development-v1/03-intake-agent-result.input.json`
- Create: `examples/self-development-v1/04-admit-evidence.input.json`
- Create: `examples/self-development-v1/05-reevaluate-proof.input.json`
- Create: `docs/dogfood/v1-self-development-demo.md`

- [ ] Write `docs/releases/v1.md` as the v1.0-rc1 release marker for the existing self-development workflow.
- [ ] Write compact JSON examples aligned with the v0.100 dogfood fixture shape and keep all JSON valid.
- [ ] Write `examples/self-development-v1/README.md` with command recipes using stdout redirection for prepare, intake, admit, and reevaluate.
- [ ] Write `docs/dogfood/v1-self-development-demo.md` as a realistic documentation/test-only dogfood walkthrough.
- [ ] Run `rtk npm test -- test/docs/v1-release-surface.test.ts` and verify it passes.

### Task 3: Update README and Architecture Docs

**Files:**
- Modify: `README.md`
- Modify: `STRUCTURE.md`
- Modify: `docs/architecture/current-implementation-system-map.md`
- Modify: `docs/architecture/project-development-feedback-capability-map.md`
- Modify: `docs/compatibility/project-development/project-development-feedback-module-map.md`
- Modify: `test/contracts/current-implementation-system-map.test.ts`
- Modify: `test/contracts/project-development-feedback-capability-map.test.ts`

- [ ] Add a product-facing quickstart near the existing self-development workflow README section.
- [ ] Link the release marker, examples, and dogfood demo from README.
- [ ] State the admission boundary, command output metadata boundary, controlled preview metadata boundary, and proof truth surfaces.
- [ ] Mark v1.0-rc1 as product hardening in structure, system map, capability map, and module map.
- [ ] Update existing doc-lock tests only for the new release-surface strings.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.

### Task 4: Verify, Review, and Commit

- [ ] Run `rtk npm run typecheck`.
- [ ] Run `rtk npm test -- test/docs/v1-release-surface.test.ts`.
- [ ] Run `rtk npm test -- test/adapters/project-development-feedback-self-development-workflow-dogfood.test.ts`.
- [ ] Run `rtk npm test -- test/contracts/current-implementation-system-map.test.ts test/contracts/project-development-feedback-capability-map.test.ts`.
- [ ] Run `rtk npm test`.
- [ ] Run `rtk npm run benchmark:run`.
- [ ] Run `rtk npm run benchmark:cross-domain`.
- [ ] Restore only benchmark-generated tracked fixture residue if benchmark commands update it.
- [ ] Run the reserved-term scan across touched files.
- [ ] Run `rtk git diff --check`.
- [ ] Stage intended files.
- [ ] Run `rtk git diff --cached --check`.
- [ ] Review the staged diff for scope, runtime/proof/command/package-script boundaries, dependency changes, proof truth surface wording, and reserved terms.
- [ ] Commit after all checks pass.
