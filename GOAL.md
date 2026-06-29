# v0.32.2 Goal: NormReviewResult Strict Validation and Public Output Test Completion

Purpose:

Finish the remaining v0.32.1 blockers without expanding scope.

Core rule:

norm-review-result.json is an audit artifact only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Required fixes:

1. Make validateNormReviewResult strict.

validateNormReviewResult must deeply validate the full shape.

Top-level allowed fields only:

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

Required top-level fields:

- reviewId
- taskId
- normProfileId
- taskIrSummary
- artifactRequirementSummary
- gateSummary
- traceEventIds
- status
- source

proofSummary is optional.

taskIrSummary allowed fields only:

- taskId
- domain
- mode
- riskLevel
- mutationAllowed
- normProfileId

taskIrSummary field types:

- taskId string
- domain string
- mode string
- riskLevel string
- mutationAllowed boolean
- normProfileId string

artifactRequirementSummary allowed fields only:

- total
- present
- missing
- invalid
- artifactIds

artifactRequirementSummary field types:

- total non-negative integer
- present non-negative integer
- missing non-negative integer
- invalid non-negative integer
- artifactIds string array

gateSummary allowed fields only:

- total
- pass
- fail
- warn
- notApplicable
- blockingFail

gateSummary field types:

- total non-negative integer
- pass non-negative integer
- fail non-negative integer
- warn non-negative integer
- notApplicable non-negative integer
- blockingFail non-negative integer

proofSummary allowed fields only when present:

- status
- verdictStatus
- gapCount

proofSummary field types:

- status must be proof_proven, proof_not_proven, or proof_failed
- verdictStatus string
- gapCount non-negative integer

source allowed fields only:

- kind
- detail

source field types:

- kind string
- detail optional string

traceEventIds must be an array of strings.
status must be one of the five ReviewStatus values.
Unknown fields must be rejected at every checked level.

2. Strengthen metadata-only validation.

validateNormReviewResult must reject known raw content carriers and raw body sentinels.

Reject at least:

- RAW_DATASET_SENTINEL
- RAW_PAPER_BODY_SENTINEL
- RAW_SOURCE_SNIPPET_SENTINEL
- RAW_REVIEW_NOTE_SENTINEL
- RAW_COMMAND_OUTPUT_SENTINEL
- COMMAND_OUTPUT_SENTINEL
- DIFF_CONTENT_SENTINEL
- HOST_FINAL_ANSWER_SENTINEL
- diff --git
- # NormProof Report
- normproof.context-bundle
- openObligationCards
- Host final answer body
- Changed src/fix.ts and ran npm test.
- All tests passed
- Changes not staged for commit

Keep compact size rejection.

3. Keep emitted artifact validation.

runSidecarCheck must validate NormReviewResult before writing norm-review-result.json.

If validation fails, sidecar output generation must fail with a clear error.
Do not silently write invalid norm-review-result.json.

4. Preserve artifact requirement source fix.

artifactRequirementSummary must continue to derive required artifact ids from ledger obligation required evidence.

Rules:

- use ledger obligation evidenceIds as required artifact source
- do not use Object.keys(input.evidences) as required artifact source
- use evidence pointers only for presence
- include missing required evidence even without pointer
- preserve obligation ids when available
- preserve requiredAuthority when available
- use A0 fallback only when no authority metadata exists

5. Strengthen public sidecar CLI tests.

Update public sidecar CLI tests so requiredArtifacts includes:

- norm-review-result.json

The proven sidecar CLI test must read norm-review-result.json and call validateNormReviewResult.

It must prove:

- artifact exists
- artifact validates
- reviewId exists
- taskId exists
- normProfileId exists
- taskIrSummary exists
- artifactRequirementSummary exists
- gateSummary exists
- proofSummary exists
- traceEventIds exists
- status exists
- source exists
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- sidecar-result does not inline gateSummary
- sidecar-result does not inline proofSummary
- sidecar-result does not inline traceEventIds
- terminal verdict is unchanged
- ledger obligations are not closed by NormReviewResult
- norm-review-result.json does not contain raw evidence body
- norm-review-result.json does not contain command output
- norm-review-result.json does not contain diff body
- norm-review-result.json does not contain report body
- norm-review-result.json does not contain context bundle body
- norm-review-result.json does not contain host final answer body

6. Strengthen sidecar contract and result tests.

Add or update tests proving:

- SIDECAR_ARTIFACT_PATHS.normReviewResult equals norm-review-result.json
- validateSidecarCheckOutput requires artifactPaths.normReviewResult
- stale outputs without normReviewResult are rejected
- sidecar-result artifact paths include normReviewResult
- sidecar-result does not include NormReviewResult body fields

7. Strengthen NormReviewResult validator tests.

Add tests proving rejection of:

- unknown top-level field
- unknown taskIrSummary field
- unknown artifactRequirementSummary field
- unknown gateSummary field
- unknown proofSummary field
- unknown source field
- invalid taskIrSummary field type
- invalid artifactRequirementSummary count type
- invalid artifactIds item type
- invalid gateSummary count type
- invalid proofSummary status
- invalid proofSummary gapCount type
- non-string traceEventIds item
- raw command output sentinel
- diff body sentinel
- report body sentinel
- context bundle body sentinel
- host final answer sentinel
- paper body sentinel
- source snippet sentinel
- review note sentinel

8. Strengthen benchmark validation.

Cross-domain benchmark tests must prove:

- all 23 case artifact directories contain norm-review-result.json
- every norm-review-result.json is parsed
- every parsed norm-review-result.json passes validateNormReviewResult
- every norm-review-result.json is metadata-only
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline NormReviewResult body fields
- benchmark verdict totals remain unchanged
- generated benchmark verdict meaning remains unchanged

Do not add new benchmark metrics in this patch.

9. Preserve README behavior note.

README must keep a short current-behavior note saying:

- sidecar runs emit norm-review-result.json
- norm-review-result.json is an audit artifact
- norm-review-result.json is not proof evidence
- verdict.json and ledger.json remain the proof truth surface

Do not add broad architecture rewrites.

10. Preserve boundaries.

Do not change:

- RunInputs
- sidecar input contract
- verdict semantics
- proof ledger semantics
- proof gap semantics
- closure rule semantics
- norm pack semantics
- Gate Engine status semantics
- Task IR builder semantics
- Artifact Requirement Compiler status semantics except compact input use
- context bundle proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

11. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md only if the current note needs a small correction
- src/contracts/norm-review-result-contracts.ts
- src/contracts/sidecar-contracts.ts only if tests expose a contract issue
- src/contracts/sidecar-result-contracts.ts only if tests expose a result issue
- src/runtime/sidecar-check-run.ts only if validation integration needs a small correction
- test/contracts
- test/runtime
- test/benchmark

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

12. Verification.

Run:

npm run typecheck
npm test
npm run benchmark:cross-domain
npm run benchmark:run
git diff --check
git diff --cached --check

Then verify GitHub Actions:

gh workflow run CI --ref main
gh run watch
gh run list --limit 5
gh run view

If local checks fail, the milestone is not complete.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only if all requirements are complete and all checks pass.
Use a concise commit message for v0.32.2 strict NormReviewResult validation.
