# v0.86 Goal: Minimal Active Host Feedback Loop

NormProof v0.86 should add a minimal active host feedback loop for project-development feedback.

This milestone connects the real observed-state chain from v0.83 through v0.85.

It does not bind proof evidence.

It does not write ledger.

It does not close obligations.

It does not finalize completion.

## Purpose

v0.83 observes requested workspace path metadata.

v0.84 reads selected evidence and returns compact byte and hash metadata.

v0.85 classifies selected-read metadata into proof-owned binding candidates.

v0.86 should turn those candidate results into host-facing loop decisions.

The loop should produce compact feedback that tells the host whether to repair, continue, or stop.

## Required Implementation

Add a focused adapter-level loop.

Suggested source path:

src/adapters/project-development-feedback/minimal-active-host-feedback-loop/index.ts

Suggested test path:

test/adapters/project-development-feedback-minimal-active-host-feedback-loop.test.ts

Suggested fixture path:

test/fixtures/project-development-feedback/minimal-active-host-feedback-loop/

Reuse existing v0.83, v0.84, and v0.85 functions.

Do not duplicate inventory reading, selected evidence reading, or candidate classification logic.

Expected loop input:

- loopRunId
- workspaceBasePath
- hostStepId
- hostStepKind
- requestedPaths
- selectedEvidenceRequests
- inventoryPolicy
- inventoryRequest
- selectedEvidencePolicy
- bindingCandidatePolicy
- upstreamMetadata
- createdAt

Allowed hostStepKind values:

- work_step
- repair_step
- finalization_attempt

Expected loop output:

- loopResultId
- loopRunId
- hostStepId
- status
- nextAction
- inventoryResultId
- selectedReadResultId
- candidateResultId
- repairItems
- continueAllowed
- finalizationAllowed false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- rawContentAllowed false

Allowed status values:

- continue_allowed
- repair_required
- blocked
- failed

Allowed nextAction values:

- continue
- repair
- stop

## Required Rules

Return continue_allowed when every candidate is ready_for_binding_review.

Return repair_required when any candidate is waiting_for_evidence.

Return blocked when any candidate is blocked_by_policy.

Return failed when any candidate is failed_metadata_check or any compact input validation fails.

Return blocked for finalization_attempt unless there are no waiting, blocked, or failed candidates.

Repair items should be compact and actionable:

- missing selected evidence
- oversized selected evidence
- denied selected evidence
- source link mismatch
- target evidence mismatch
- authority not allowed
- hash mismatch
- unsafe metadata

The loop must not return raw file content.

The loop must not return snippets.

The loop must not execute commands.

The loop must not invoke Continuous Integration.

The loop must not validate real diff content.

## Tests

Add focused tests for:

- real fixture work_step returns repair_required when selected evidence is missing
- real fixture repair_step returns continue_allowed after selected evidence is available
- finalization_attempt is blocked while any blocker remains
- hash mismatch returns failed
- denied selected evidence returns blocked
- A2, A3, A4 authority returns blocked
- raw content is never returned
- verdict.json, ledger.json, and context-bundle.json are not written
- v0.83 inventory adapter is actually used
- v0.84 selected evidence reader is actually used
- v0.85 candidate builder and audit are actually used
- capability map and system map are aligned
- benchmark totals remain stable
- new files and content avoid user specified reserved terms

## Documentation Updates

Update current implementation system map.

Add v0.86 to the project-development chain.

Update capability map.

Mark minimal active host feedback loop implemented.

Keep production active runtime loop not implemented.

Keep proof-owned evidence binding not implemented.

Keep ledger writing not implemented.

Keep obligation closure not implemented.

Update the next direction to proof-owned binding dry run.

Update README.md and STRUCTURE.md only if needed.

## Boundaries

Do not add a production active runtime loop.

Do not add command execution.

Do not add Continuous Integration invocation.

Do not add real diff validation.

Do not add proof-owned evidence binding.

Do not write proof artifacts.

Do not change v0.83, v0.84, or v0.85 semantics.

Do not add large dependency.

## Verification

Run:

- npm run typecheck
- npm test
- npm run benchmark:run
- npm run benchmark:cross-domain
- git diff --check
- git diff --cached --check

Commit only after all checks pass.
