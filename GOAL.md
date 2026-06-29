# v0.31.3 Goal: Typed Trace Links and Compact Summary Safety

This is a narrow patch milestone on top of v0.31.2.

Purpose:

Finish the remaining trace link and compact summary safety gaps.

Core rule:

Trace events and NormReviewResult are audit artifacts only.
They are not proof sources.
They do not close obligations.
They do not decide terminal truth.

Required fixes:

1. Typed trace links must be real.

TraceEvent already has typed link fields.
Now every helper must populate the right typed field.

Rules:

- buildTaskIRBuiltEvent must set relatedTaskId
- buildArtifactRequirementCompiledEvent must set relatedTaskId and relatedArtifactId
- buildGateEvaluatedEvent must set relatedTaskId and relatedGateId
- buildProofSummaryAttachedEvent must set relatedTaskId
- buildReviewResultBuiltEvent must set relatedTaskId and relatedReviewId
- no relatedIds field may exist
- no helper may hide artifact ids or gate ids inside reason text as the only link
- multiple artifacts require multiple artifact events
- multiple gates require multiple gate events

2. Update artifact trace helper shape.

buildArtifactRequirementCompiledEvent must accept enough compact input to identify one primary artifact.

Allowed shapes:

- TaskIR plus ArtifactRequirement
- TaskIR plus artifact id
- compact input object containing task id and artifact id

The output must set:

- eventType artifact_requirement_compiled
- relatedTaskId
- relatedArtifactId
- status
- compact reason

3. Update gate trace helper shape.

buildGateEvaluatedEvent must accept enough compact input to identify one primary gate.

Allowed shapes:

- TaskIR plus GateResult
- TaskIR plus gate id and status metadata
- compact input object containing task id and gate id

The output must set:

- eventType gate_evaluated
- relatedTaskId
- relatedGateId
- status
- compact reason

4. Guard all trace link fields.

Apply compactText to all string link fields:

- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId

Rules:

- forbidden content becomes sanitized marker
- long content becomes truncated marker
- short controlled ids remain unchanged

5. Guard artifact summary ids.

NormReviewResult artifactRequirementSummary.artifactIds must be compact and guarded.

Rules:

- each artifact id must pass through compactText
- forbidden content becomes sanitized marker
- long content becomes truncated marker
- short controlled ids remain unchanged

6. Guard proof summary.

NormReviewResult proofSummary must be compact.

Rules:

- status remains the compact proof status enum
- verdictStatus must pass through compactText
- gapCount stays numeric
- proofSummary must not carry raw evidence body
- proofSummary must not carry command output
- proofSummary must not carry report body
- proofSummary must not carry context bundle body
- proofSummary must not carry host final answer body

7. Keep structured summaries complete.

TaskIrSummary must keep:

- taskId
- domain
- mode
- riskLevel
- mutationAllowed
- normProfileId

ArtifactRequirementSummary must keep:

- total
- present
- missing
- invalid
- artifactIds

GateSummary must keep:

- total
- pass
- fail
- warn
- notApplicable
- blockingFail

8. Preserve layer ownership.

No file under src/contracts may import from src/engine.

Contracts own shared types.
Engine owns builders and runtime construction behavior.

Do not move builder behavior into contracts.

9. Tests required.

Add or update focused tests proving:

- buildArtifactRequirementCompiledEvent sets relatedArtifactId
- buildGateEvaluatedEvent sets relatedGateId
- buildTaskIRBuiltEvent sets relatedTaskId
- buildProofSummaryAttachedEvent sets relatedTaskId
- buildReviewResultBuiltEvent sets relatedReviewId
- no TraceEvent contains relatedIds
- artifact helper builds one event for one primary artifact
- gate helper builds one event for one primary gate
- relatedTaskId is compact guarded
- relatedArtifactId is compact guarded
- relatedGateId is compact guarded
- relatedReviewId is compact guarded
- trace reason truncates long content
- artifactRequirementSummary.artifactIds sanitizes forbidden content
- artifactRequirementSummary.artifactIds truncates long content
- proofSummary.verdictStatus sanitizes forbidden content
- proofSummary.verdictStatus truncates long content
- NormReviewResult stores trace event ids only
- no contracts file imports from src/engine
- diagnostics never override proofSummary
- passed_diagnostics and failed_diagnostics behavior remains unchanged
- NormReviewResult does not contain raw evidence body
- NormReviewResult does not contain host final answer body
- NormReviewResult does not contain RunInputs fields
- TraceEvent and NormReviewResult do not close obligations
- TraceEvent and NormReviewResult do not decide terminal truth outside compact proof summary

10. Preserve boundaries.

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
- Artifact Requirement Compiler status semantics except trace helper input use
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark artifacts

11. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/trace-contracts.ts
- src/contracts/norm-review-result-contracts.ts
- src/contracts/artifact-requirement-contracts.ts
- src/contracts/index.ts only if exports need adjustment
- src/engine/norm-review-result.ts
- src/engine/index.ts only if exports need adjustment
- test/engine/norm-review-result.test.ts
- test/contracts only if boundary tests are useful
- .github/workflows/ci.yml only if verification command coverage needs a small fix

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter work.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or service work.
Do not add files or content containing the user-specified development-only wording.

12. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

If any command fails, the milestone is not complete.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.31.3 typed trace link safety.
