# v0.86 Minimal Active Host Feedback Loop Design

**Goal:** Add a bounded adapter-level project-development feedback loop that wires v0.83 inventory metadata, v0.84 selected-read metadata, and v0.85 candidate metadata into compact host-facing feedback.

**Scope:** This is an adapter-level feedback surface. It does not bind proof evidence, write proof artifacts, close obligations, execute commands, invoke Continuous Integration, validate diff content, or finalize completion.

## Current Inputs Reused

- v0.83 `observeReadOnlyWorkspaceInventory` observes requested path metadata.
- v0.84 `observeSelectedEvidenceReads` reads only explicitly selected, policy-allowed, inventory-backed files and returns byte/hash metadata.
- v0.85 `buildProofOwnedEvidenceBindingCandidateResult` and `auditProofOwnedEvidenceBindingCandidates` classify compact metadata into candidate states.

## New Adapter Surface

Source: `src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts`

The exported `runMinimalActiveHostFeedbackLoop` accepts:

- loop id, step id, step kind, timestamp, workspace base path
- requested paths and selected evidence requests
- inventory, selected-read, and candidate policies
- upstream handoff, diff, command, and Continuous Integration status metadata

The result includes:

- `continue_allowed`, `repair_required`, `blocked`, or `failed`
- `continue`, `repair`, or `stop`
- linked inventory, selected-read, and candidate result ids
- compact repair items
- false proof-surface flags for finalization, binding, ledger writing, obligation closure, and raw content

## Decision Rules

- All candidates ready for binding review: `continue_allowed`.
- Any waiting candidate during work or repair step: `repair_required`.
- Any blocked candidate: `blocked`.
- Any failed candidate or compact input validation failure: `failed`.
- Finalization attempt with any waiting, blocked, or failed candidate: `blocked`.

Repair items use the current v0.85 blocked reason as the source of truth and map it into compact host-facing reasons:

- missing selected evidence
- oversized selected evidence
- denied selected evidence
- source link mismatch
- target evidence mismatch
- authority not allowed
- hash mismatch
- unsafe metadata

## Safety

The adapter returns no raw file content and no snippets. It writes no `verdict.json`, `ledger.json`, or `context-bundle.json`. It only calls the existing v0.83-v0.85 metadata surfaces.

## Tests

Add adapter tests with real fixtures under `test/fixtures/project-development-feedback/minimal-active-host-feedback-loop/` covering repair, continue, blocked, failed, no raw content, no proof artifact writes, adapter reuse, docs alignment, stable benchmark totals, and blocked text guards.
