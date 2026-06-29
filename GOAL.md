# v0.32.3 Goal: Finish NormReviewResult Strict Contract Pinning

Purpose:

Finish the remaining v0.32.2 blockers without expanding scope.

Core rule:

norm-review-result.json is an audit artifact only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Required fixes:

1. Enforce non-negative integers.

Update validateNormReviewResult so these fields must be non-negative integers:

- artifactRequirementSummary.total
- artifactRequirementSummary.present
- artifactRequirementSummary.missing
- artifactRequirementSummary.invalid
- gateSummary.total
- gateSummary.pass
- gateSummary.fail
- gateSummary.warn
- gateSummary.notApplicable
- gateSummary.blockingFail
- proofSummary.gapCount

Reject:

- negative numbers
- decimals
- NaN
- Infinity
- non-number values

2. Complete forbidden raw content sentinel coverage.

validateNormReviewResult must reject every listed sentinel:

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
- # NormProof Software Benchmark
- normproof.context-bundle
- openObligationCards
- Host final answer body
- Changed src/fix.ts and ran npm test.
- All tests passed
- Changes not staged for commit
- dataset rows should never be copied

Keep compact size rejection.

3. Strengthen validator tests.

Add focused tests proving validateNormReviewResult rejects:

- negative artifactRequirementSummary count
- decimal artifactRequirementSummary count
- NaN artifactRequirementSummary count
- Infinity artifactRequirementSummary count
- negative gateSummary count
- decimal gateSummary count
- negative proofSummary gapCount
- decimal proofSummary gapCount
- COMMAND_OUTPUT_SENTINEL
- DIFF_CONTENT_SENTINEL
- HOST_FINAL_ANSWER_SENTINEL
- normproof.context-bundle
- openObligationCards
- # NormProof Report
- Changed src/fix.ts and ran npm test.
- RAW_PAPER_BODY_SENTINEL
- RAW_SOURCE_SNIPPET_SENTINEL
- RAW_REVIEW_NOTE_SENTINEL

4. Strengthen public sidecar CLI tests.

The proven public sidecar CLI test must also assert sidecar-result does not inline:

- gateSummary
- proofSummary
- traceEventIds

It must keep existing assertions for:

- norm-review-result.json is a required artifact
- generated norm-review-result.json passes validateNormReviewResult
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- terminal verdict is unchanged
- host claim is not proof

5. Strengthen sidecar contract and result tests.

Add or update focused tests proving:

- SIDECAR_ARTIFACT_PATHS.normReviewResult equals norm-review-result.json
- validateSidecarCheckOutput requires artifactPaths.normReviewResult
- stale sidecar output without normReviewResult is rejected
- buildSidecarResultFile exposes artifactPaths.normReviewResult
- buildSidecarResultFile does not include NormReviewResult body fields
- buildSidecarResultFile does not include taskIrSummary
- buildSidecarResultFile does not include artifactRequirementSummary
- buildSidecarResultFile does not include gateSummary
- buildSidecarResultFile does not include proofSummary
- buildSidecarResultFile does not include traceEventIds

6. Strengthen benchmark validation.

Cross-domain benchmark tests must import validateNormReviewResult.

For all 23 generated case artifact directories, tests must prove:

- norm-review-result.json exists
- norm-review-result.json parses
- parsed norm-review-result.json passes validateNormReviewResult
- norm-review-result.json is metadata-only
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- sidecar-result does not inline gateSummary
- sidecar-result does not inline proofSummary
- sidecar-result does not inline traceEventIds

Benchmark verdict totals must remain unchanged:

- total cases 23
- proven 4
- not_proven 18
- failed 1

Do not add new benchmark metrics in this patch.

7. Preserve emitted artifact validation.

runSidecarCheck must continue to validate NormReviewResult before writing norm-review-result.json.

If validation fails, sidecar output generation must fail with a clear error.
Do not silently write invalid norm-review-result.json.

8. Preserve artifact requirement source fix.

artifactRequirementSummary must continue to derive required artifact ids from ledger obligation evidenceIds.

Rules:

- do not use Object.keys(input.evidences) as required artifact source
- use evidence pointers only for presence
- include missing required evidence even without pointer
- preserve obligation ids when available
- preserve requiredAuthority when available
- use A0 fallback only when no authority metadata exists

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
Use a concise commit message for v0.32.3 NormReviewResult contract pinning.
