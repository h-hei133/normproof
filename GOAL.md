# v0.32.5 Goal: Close Final NormReviewResult Sentinel Gaps

Purpose:

Finish the last remaining v0.32.4 blockers only.

Core rule:

norm-review-result.json is an audit artifact only.
It is not proof evidence.
It does not close obligations.
It does not decide terminal truth.
It must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, or RunInputs.

Blocking requirements:

1. Add the two missing exact forbidden sentinels.

validateNormReviewResult must reject these exact sentinel strings:

- openObligationCards
- Host final answer body

These must be added without removing any existing forbidden sentinel.

2. Add focused validator tests for the two exact sentinels.

NormReviewResult validator tests must include focused rejection coverage for:

- openObligationCards
- Host final answer body

Each exact sentinel must appear in test data.

3. Keep all existing sentinel coverage.

Do not remove or weaken rejection of:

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
- terminalVerdictStatus
- Host final answer body should not prove this review
- Changed src/fix.ts and ran npm test.
- All tests passed
- Changes not staged for commit
- dataset rows should never be copied

4. Keep all existing validation behavior.

Do not weaken:

- compact size rejection
- top-level unknown-field rejection
- nested unknown-field rejection
- taskIrSummary type validation
- artifactRequirementSummary type validation
- gateSummary type validation
- proofSummary type validation
- source type validation
- traceEventIds string-array validation
- non-negative integer validation

5. Keep existing public output tests pinned.

Do not weaken tests proving:

- norm-review-result.json is a required public sidecar artifact
- generated norm-review-result.json passes validateNormReviewResult
- sidecar-result artifactPaths.normReviewResult equals norm-review-result.json
- sidecar-result does not inline taskIrSummary
- sidecar-result does not inline artifactRequirementSummary
- sidecar-result does not inline gateSummary
- sidecar-result does not inline proofSummary
- sidecar-result does not inline traceEventIds
- buildSidecarResultFile exposes artifactPaths.normReviewResult
- buildSidecarResultFile does not inline NormReviewResult body fields
- cross-domain benchmark validates every generated norm-review-result.json
- cross-domain benchmark sidecar-result no-inline assertions cover all five body fields

6. Preserve emitted artifact validation.

runSidecarCheck must continue validating NormReviewResult before writing norm-review-result.json.

If validation fails, sidecar output generation must fail with a clear error.
Do not silently write invalid norm-review-result.json.

7. Preserve artifact requirement source fix.

artifactRequirementSummary must continue deriving required artifact ids from ledger obligation evidenceIds.

Rules:

- do not use Object.keys(input.evidences) as required artifact source
- use evidence pointers only for presence
- include missing required evidence even without pointer
- preserve obligation ids when available
- preserve requiredAuthority when available
- use A0 fallback only when no authority metadata exists

8. Preserve README behavior note.

README must keep a short current-behavior note saying:

- sidecar runs emit norm-review-result.json
- norm-review-result.json is an audit artifact
- norm-review-result.json is not proof evidence
- verdict.json and ledger.json remain the proof truth surface

Do not add broad architecture rewrites.

9. Preserve boundaries.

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

10. Allowed files.

Keep changes focused in:

- GOAL.md
- src/contracts/norm-review-result-contracts.ts
- test/contracts/norm-review-result-contracts.test.ts

Only touch other files if a failing check proves it is required.

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

11. Verification.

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
Use a concise commit message for v0.32.5 final NormReviewResult sentinel pinning.
