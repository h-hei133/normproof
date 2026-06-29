# v0.31.2 Goal: Trace Contract and Review Result Structure Cleanup

This is a narrow patch milestone on top of v0.31.1.

Purpose:

Fix the remaining v0.31.1 structure problems while keeping the audit layer clean.

Core rule:

Trace events and NormReviewResult are audit artifacts only.
They are not proof sources.
They do not close obligations.
They do not decide terminal truth.

Required fixes:

1. Remove contracts to engine dependency.

Contracts must not import from engine.

Move artifact requirement shared types into contracts.

Required shape:

- src/contracts/artifact-requirement-contracts.ts owns ArtifactRequirement, ArtifactRequirementStatus, and compact artifact requirement input or metadata types
- src/engine/artifact-requirement-compiler.ts imports artifact requirement types from contracts
- src/contracts/norm-review-result-contracts.ts imports only from contracts
- no file under src/contracts may import from src/engine

Add tests or static checks proving contracts do not depend on engine.

2. Replace mixed related ids with typed trace links.

TraceEvent must not use a generic relatedIds bag.

TraceEvent must include typed fields:

- eventId
- eventType
- sequence
- source
- relatedTaskId
- relatedGateId when applicable
- relatedArtifactId when applicable
- relatedObligationId when applicable
- relatedReviewId when applicable
- status
- reason

Rules:

- task_ir_built must set relatedTaskId
- artifact_requirement_compiled must set relatedTaskId and relatedArtifactId
- gate_evaluated must set relatedTaskId and relatedGateId
- proof_summary_attached must set relatedTaskId
- review_result_built must set relatedTaskId and relatedReviewId
- no generic relatedIds field remains

If a helper needs to cover multiple artifacts or gates, create one trace event per primary artifact or gate for v0.31.2.

3. Use required helper names.

The engine layer must expose these helper names:

- buildTaskIRBuiltEvent
- buildArtifactRequirementCompiledEvent
- buildGateEvaluatedEvent
- buildProofSummaryAttachedEvent
- buildReviewResultBuiltEvent

Do not keep old helper names as the main public API.

Rules:

- helpers must be deterministic
- helpers must use sequence numbers
- helpers must not use Date for ordering
- helpers must apply compactText to reason and source detail
- helpers must keep trace events metadata-only

4. Complete Task IR summary.

NormReviewResult taskIrSummary must include compact values for:

- taskId
- domain
- mode
- riskLevel
- mutationAllowed
- normProfileId

The summary must be compact and guarded.

5. Complete artifact requirement summary.

NormReviewResult artifactRequirementSummary must include compact values for:

- total count
- present count
- missing count
- invalid count
- required artifact ids

The summary must be compact and guarded.

6. Complete gate summary.

NormReviewResult gateSummary must include compact values for:

- total count
- pass count
- fail count
- warn count
- not applicable count
- blocking fail count

The summary must be compact and guarded.

7. Preserve NormReviewResult rules.

NormReviewResult must continue to include:

- reviewId
- taskId
- normProfileId
- taskIrSummary
- artifactRequirementSummary
- gateSummary
- proofSummary
- traceEventIds
- status
- source

Status rules:

- proofSummary status proven maps to proof_proven
- proofSummary status not_proven maps to proof_not_proven
- proofSummary status failed maps to proof_failed
- diagnostics must not override proofSummary
- diagnostic pass without proofSummary maps to passed_diagnostics
- diagnostic warn or fail without proofSummary maps to failed_diagnostics
- no proofSummary and no diagnostics maps to proof_not_proven

TraceEventIds must contain ids only, not full trace event bodies.

8. Tests required.

Add or update focused tests proving:

- no contracts file imports from src/engine
- artifact requirement shared types are exported from contracts
- Artifact Requirement Compiler imports artifact requirement types from contracts
- TraceEvent has typed related fields
- TraceEvent has no relatedIds field
- task_ir_built event links relatedTaskId
- artifact_requirement_compiled event links relatedArtifactId
- gate_evaluated event links relatedGateId
- proof_summary_attached event links relatedTaskId and compact proof status
- review_result_built event links relatedReviewId
- required helper names are exported from engine
- trace helper sequence is deterministic
- trace reason sanitizes forbidden content
- trace reason truncates long content
- trace event remains metadata-only
- taskIrSummary includes taskId, domain, mode, riskLevel, mutationAllowed, normProfileId
- artifactRequirementSummary includes total, present, missing, invalid, required artifact ids
- gateSummary includes total, pass, fail, warn, not applicable, blocking fail
- NormReviewResult stores trace event ids only
- diagnostics never override proofSummary
- passed_diagnostics is produced when diagnostics pass and proofSummary is absent
- failed_diagnostics is produced when diagnostics warn or fail and proofSummary is absent
- NormReviewResult does not contain raw evidence body
- NormReviewResult does not contain host final answer body
- NormReviewResult does not contain RunInputs fields
- NormReviewResult does not close obligations
- NormReviewResult does not decide terminal truth outside compact proof summary

9. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- sidecar output contract
- verdict semantics
- proof ledger semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR builder semantics
- Artifact Requirement Compiler status semantics except moving shared types
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

10. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/artifact-requirement-contracts.ts
- src/contracts/trace-contracts.ts
- src/contracts/norm-review-result-contracts.ts
- src/contracts/index.ts
- src/engine/artifact-requirement-compiler.ts
- src/engine/norm-review-result.ts
- src/engine/index.ts
- test/engine/norm-review-result.test.ts
- test/engine/task-ir-and-artifacts.test.ts only if imports need updating
- test/contracts only if boundary tests are useful
- .github/workflows/ci.yml only if verification command coverage needs a small fix

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or service work.
Do not add files or content containing the user-specified development-only wording.

11. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.31.2 trace contract cleanup.
