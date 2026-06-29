# v0.31.1 Goal: Trace and Norm Review Result Completion Patch

This is a narrow patch milestone on top of v0.31.

Purpose:

Complete the v0.31 audit layer without changing proof-kernel behavior.

Core rule:

Trace events and NormReviewResult are audit artifacts.
They are not proof sources.
They do not close obligations.
They do not decide terminal truth.

Required fixes:

1. Make trace contracts complete.

src/contracts/trace-contracts.ts must own types only.

TraceEvent must include:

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

Supported event types remain only:

- task_ir_built
- artifact_requirement_compiled
- gate_evaluated
- proof_summary_attached
- review_result_built

Contracts layer must not export trace builder behavior.

2. Move trace builders to engine.

Create or update an engine module for deterministic trace builders.

Required helpers:

- buildTaskIRBuiltEvent
- buildArtifactRequirementCompiledEvent
- buildGateEvaluatedEvent
- buildProofSummaryAttachedEvent
- buildReviewResultBuiltEvent

Rules:

- use deterministic sequence numbers
- do not use Date as the test ordering mechanism
- apply compactText to reason and source detail
- keep every event metadata-only
- do not copy raw task body
- do not copy raw evidence body
- do not copy command output
- do not copy diff body
- do not copy report body
- do not copy context bundle body
- do not copy host final answer body

3. Add NormReviewResult contract.

Create a focused contract module for NormReviewResult.

NormReviewResult must include:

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

Supported statuses:

- passed_diagnostics
- failed_diagnostics
- proof_not_proven
- proof_failed
- proof_proven

Rules:

- proofSummary status proven maps to proof_proven
- proofSummary status not_proven maps to proof_not_proven
- proofSummary status failed maps to proof_failed
- diagnostics must not override proofSummary
- diagnostic pass without proofSummary maps to passed_diagnostics
- diagnostic warn or fail without proofSummary maps to failed_diagnostics
- no proofSummary and no diagnostics maps to proof_not_proven

4. Update NormReviewResult builder.

The engine builder must build NormReviewResult from compact inputs.

Inputs must support:

- TaskIR
- ArtifactRequirement array
- GateResult array or GateRunSummary
- compact proof summary
- TraceEvent array

The builder must derive compact summaries only.

Task IR summary must include:

- taskId
- domain
- mode
- riskLevel
- mutationAllowed
- normProfileId

Artifact requirement summary must include:

- total count
- present count
- missing count
- invalid count
- required artifact ids

Gate summary must include:

- total count
- pass count
- fail count
- warn count
- not applicable count
- blocking fail count

Proof summary must stay compact.

TraceEventIds must contain ids only, not full event bodies.

5. Preserve boundaries.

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
- Artifact Requirement Compiler status semantics
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

6. Tests required.

Add or update focused tests proving:

- contracts layer exports trace and review result types only
- trace builders are imported from engine
- trace event includes eventId and deterministic sequence
- task_ir_built event links task id
- artifact_requirement_compiled event links artifact id
- gate_evaluated event links gate id
- proof_summary_attached event carries only compact proof status
- review_result_built event links review id
- trace reason sanitizes forbidden content
- trace reason truncates long content
- trace event remains metadata-only
- NormReviewResult includes norm profile id
- NormReviewResult includes task ir summary
- NormReviewResult includes artifact requirement summary
- NormReviewResult includes gate summary
- NormReviewResult includes proof summary
- NormReviewResult includes trace event ids only
- proof_proven requires proof summary status proven
- proof_not_proven requires proof summary status not_proven
- proof_failed requires proof summary status failed
- diagnostics never override proof summary
- passed_diagnostics is produced when diagnostics pass and proof summary is absent
- failed_diagnostics is produced when diagnostics warn or fail and proof summary is absent
- NormReviewResult does not contain raw evidence body
- NormReviewResult does not contain host final answer body
- NormReviewResult does not contain RunInputs fields
- NormReviewResult does not close obligations
- NormReviewResult does not decide terminal truth outside compact proof summary

7. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/trace-contracts.ts
- src/contracts/norm-review-result-contracts.ts
- src/contracts/index.ts
- src/engine/trace-builder.ts
- src/engine/norm-review-result.ts
- src/engine/index.ts
- test/engine/norm-review-result.test.ts
- test/contracts only if type boundary tests are useful
- .github/workflows/ci.yml only if verification command coverage needs a small fix

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or service work.
Do not add files or content containing the user-specified development-only wording.

8. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.31.1 trace and review result completion.
