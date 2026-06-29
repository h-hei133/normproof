# v0.32.4 Goal: Complete NormReviewResult Contract Pinning With No Remaining Gaps

Purpose:

Finish all remaining v0.32.x blockers. Do not stop while any listed item is incomplete.

Core rule:

norm-review-result.json is an audit artifact only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Blocking requirements:

1. Complete forbidden sentinel coverage.

validateNormReviewResult must reject every exact sentinel below:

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
- terminalVerdictStatus
- Host final answer body
- Host final answer body should not prove this review
- Changed src/fix.ts and ran npm test.
- All tests passed
- Changes not staged for commit
- dataset rows should never be copied

Do not remove existing sentinel coverage.
Keep compact size rejection.
Keep deep nested unknown-field rejection.
Keep non-negative integer validation.

2. Add exact sentinel rejection tests.

NormReviewResult validator tests must include one focused rejection test for each exact sentinel listed in requirement 1.

Do not merge them into one vague test.
Use a table-driven test if desired, but every exact sentinel must appear in the test data.

3. Keep integer validation pinned.

NormReviewResult validator tests must continue proving rejection of:

- negative artifactRequirementSummary count
- decimal artifactRequirementSummary count
- NaN artifactRequirementSummary count
- Infinity artifactRequirementSummary count
- negative gateSummary count
- decimal gateSummary count
- negative proofSummary gapCount
- decimal proofSummary gapCount

4. Strengthen benchmark no-inline assertions.

Cross-domain benchmark tests must prove for generated sidecar-result.json:

- artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- sidecar-result does not inline gateSummary
- sidecar-result does not inline proofSummary
- sidecar-result does not inline traceEventIds

Cross-domain benchmark tests must also prove for all 23 generated case artifact directories:

- norm-review-result.json exists
- norm-review-result.json parses
- parsed norm-review-result.json passes validateNormReviewResult
- norm-review-result.json is metadata-only

Benchmark verdict totals must remain unchanged:

- total cases 23
- proven 4
- not_proven 18
- failed 1

Do not add new benchmark metrics in this patch.

5. Add direct sidecar-result contract tests.

Add focused tests that call buildSidecarResultFile directly.

They must prove:

- buildSidecarResultFile exposes artifactPaths.normReviewResult as norm-review-result.json
- buildSidecarResultFile does not include taskIrSummary
- buildSidecarResultFile does not include artifactRequirementSummary
- buildSidecarResultFile does not include gateSummary
- buildSidecarResultFile does not include proofSummary
- buildSidecarResultFile does not include traceEventIds

6. Keep sidecar output contract tests pinned.

Sidecar contract tests must continue proving:

- SIDECAR_ARTIFACT_PATHS.normReviewResult equals norm-review-result.json
- validateSidecarCheckOutput requires artifactPaths.normReviewResult
- stale sidecar output without normReviewResult is rejected

7. Keep public sidecar CLI tests pinned.

Public sidecar CLI tests must continue proving:

- norm-review-result.json is a required artifact
- generated norm-review-result.json passes validateNormReviewResult
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- sidecar-result does not inline gateSummary
- sidecar-result does not inline proofSummary
- sidecar-result does not inline traceEventIds
- host claim is not proof
- terminal verdict is unchanged

8. Preserve emitted artifact validation.

runSidecarCheck must continue validating NormReviewResult before writing norm-review-result.json.

If validation fails, sidecar output generation must fail with a clear error.
Do not silently write invalid norm-review-result.json.

9. Preserve artifact requirement source fix.

artifactRequirementSummary must continue deriving required artifact ids from ledger obligation evidenceIds.

Rules:

- do not use Object.keys(input.evidences) as required artifact source
- use evidence pointers only for presence
- include missing required evidence even without pointer
- preserve obligation ids when available
- preserve requiredAuthority when available
- use A0 fallback only when no authority metadata exists

10. Preserve README behavior note.

README must keep a short current-behavior note saying:

- sidecar runs emit norm-review-result.json
- norm-review-result.json is an audit artifact
- norm-review-result.json is not proof evidence
- verdict.json and ledger.json remain the proof truth surface

Do not add broad architecture rewrites.

11. Preserve boundaries.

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

12. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md only if the current note needs a small correction
- src/contracts/norm-review-result-contracts.ts
- src/contracts/sidecar-result-contracts.ts only if direct tests expose an issue
- test/contracts
- test/runtime
- test/benchmark

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

13. Verification.

Run all checks below and do not continue to completion until every one passes:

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

If any local check fails, fix it and rerun the full local verification list.
If GitHub Actions fails, fix it, rerun the full local verification list, push, and rerun GitHub Actions.
If GitHub Actions cannot be confirmed passing, report the exact output and do not claim CI passed.
Commit only after every GOAL.md item is complete and all local checks pass.
Use a concise commit message for v0.32.4 complete NormReviewResult contract pinning.
