# v0.92 Goal: Guarded Project-development Loop Entry

NormProof v0.92 should add a guarded project-development loop entry.

This milestone consumes the current v0.83 through v0.91 project-development chain and returns one guarded host-facing loop result.

It should also address the v0.91 artifact timestamp gap by adding artifactCreatedAt to the sidecar shadow binding artifact surface.

It does not bind proof evidence.

It does not write ledger.

It does not close obligations.

It does not finalize completion.

It does not add a public command.

## Purpose

v0.83 observes requested workspace path metadata.

v0.84 reads selected evidence metadata and hash metadata.

v0.85 builds proof-owned evidence binding candidates.

v0.86 returns host-facing feedback.

v0.87 runs proof-owned binding dry-run metadata.

v0.88 makes shadow binding approval decisions.

v0.89 builds shadow binding records.

v0.90 builds shadow ledger binding preview metadata.

v0.91 packages shadow binding metadata into a sidecar-visible artifact object and deterministic JSON text.

v0.92 should provide one guarded adapter-level entry that orchestrates this chain and returns:

- continue, repair, blocked, or failed host-facing status
- repair or blocked packet when needed
- shadow binding artifact output when the chain is safe enough
- finalization blocked when proof binding is not available

## Required Implementation

Add one contract surface and one adapter-level loop entry.

Suggested contract path:

src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.ts

Suggested adapter path:

src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.ts

Suggested contract test path:

test/contracts/project-development-feedback-guarded-project-development-loop-entry-contracts.test.ts

Suggested adapter test path:

test/adapters/project-development-feedback-guarded-project-development-loop-entry.test.ts

Export the contract public surface from src/contracts/index.ts.

Reuse existing v0.83 through v0.91 adapters, builders, validators, and audits.

Do not duplicate shadow binding, shadow ledger, or sidecar artifact logic.

## v0.91 Cleanup

Add artifactCreatedAt to the sidecar shadow binding artifact contract and adapter output.

Keep the artifact name stable:

project-development-binding-shadow.json

Update v0.91 tests only as needed.

Do not change the artifact safety boundary.

## Expected Contract Surface

Implement:

- guardedLoopEntryPolicy
- guardedLoopEntryStageSummary
- guardedLoopEntryRepairItem
- guardedLoopEntryBlockedReason
- guardedLoopEntryResult
- guardedLoopEntryAudit
- validators
- parsers
- pure audit

Allowed result status values:

- guarded_continue
- guarded_repair
- guarded_blocked
- guarded_failed

Allowed next action values:

- continue
- repair
- stop

Required flags:

- guardedEntryOnly true
- adapterLevelOnly true
- publicCommandEntry false
- canBindToProof false
- canWriteLedger false
- canCloseObligations false
- finalProofBinding false
- finalizationAllowed false
- rawContentIncluded false
- rawContentAllowed false
- selectedReadHashIsProof false
- shadowBindingIsProofEvidence false

## Expected Adapter Surface

Implement an adapter-level function that consumes one input object and returns a validated output object.

Required input:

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
- dryRunPolicy
- approvalGatePolicy
- shadowBindingPolicy
- shadowLedgerPolicy
- sidecarArtifactPolicy
- obligationProjections
- upstreamMetadata
- artifactCreatedAt
- loopCreatedAt

Allowed host step kind values:

- work_step
- repair_step
- finalization_attempt

Required output:

- guardedLoopEntryResult
- guardedLoopEntryAudit
- feedbackResult
- shadowArtifactOutput when available

The output should include compact stage ids and statuses for:

- inventory
- selected evidence read
- binding candidate
- feedback
- dry run
- approval gate
- shadow binding
- shadow ledger binding
- sidecar shadow artifact

## Required Rules

Return guarded_continue when:

- host step is work_step or repair_step
- feedback status is continue_allowed
- candidate result is ready
- dry run is accepted
- approval allows shadow binding
- shadow binding result is ready
- shadow ledger binding result is ready or partial
- sidecar shadow artifact validates
- no unsafe metadata is present

Return guarded_repair when:

- selected evidence is missing
- selected evidence is oversized
- selected-read hash metadata is missing
- feedback status is repair_required
- approval requires human review
- approval requires stronger evidence

Return guarded_blocked when:

- host step is finalization_attempt
- candidate is blocked
- dry run is rejected
- approval is rejected
- shadow binding is blocked
- shadow ledger binding is blocked
- proof binding is not available
- ledger writing is not available

Return guarded_failed when:

- any upstream validator fails
- any audit fails due to unsafe metadata
- raw content appears
- proof binding claim appears
- ledger writing claim appears
- obligation closure claim appears
- artifact summary does not match embedded results

## Tests

Add focused tests for:

- central exports
- validators and parsers
- audit passed and failed
- v0.91 artifactCreatedAt cleanup
- adapter returns guarded_continue with sidecar shadow artifact output on safe repair_step input
- adapter returns guarded_repair for missing selected evidence
- adapter returns guarded_blocked for finalization_attempt
- adapter returns guarded_blocked for rejected approval
- adapter returns guarded_failed for unsafe metadata
- repair packet includes compact reason ids
- blocked packet includes compact reason ids
- sidecar shadow artifact text is deterministic
- no proof artifact writes
- no command execution hooks
- no public command is added
- package scripts remain unchanged
- selected-read hash is never proof evidence
- shadow binding metadata is never proof evidence
- capability map and system map are aligned
- next direction is guarded project-development public command entry
- benchmark totals remain stable
- new files and content avoid user specified reserved terms

## Documentation Updates

Update current implementation system map.

Add v0.92 to the project-development chain.

Update capability map.

Mark guarded project-development loop entry implemented.

State clearly that v0.92 provides an adapter-level guarded entry.

Keep public command entry not implemented.

Keep proof-owned evidence binding not implemented.

Keep ledger writing not implemented.

Keep obligation closure not implemented.

Keep production active runtime loop not implemented.

Update the next direction to guarded project-development public command entry.

Update README.md and STRUCTURE.md only if needed.

## Boundaries

Do not add real proof binding.

Do not write verdict.json.

Do not write ledger.json.

Do not write context-bundle.json.

Do not execute commands.

Do not invoke Continuous Integration.

Do not validate real diff content.

Do not read extra files beyond existing selected evidence reader behavior.

Do not add a public command.

Do not change package scripts.

Do not change v0.83 through v0.91 semantics except the artifactCreatedAt cleanup.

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
