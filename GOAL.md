# v0.33.2 Goal: Complete Trace Store Runtime Proofing and Audit Replay Shape

Purpose:

Finish the remaining v0.33.1 blockers without expanding scope.

Core rule:

Trace Store is audit infrastructure only.
Audit Replay is diagnostic only.
Neither is proof evidence.
Neither closes obligations.
Neither decides terminal truth.
They must not change verdict, ledger, proof gaps, enforcement, context bundle proof-source behavior, NormReviewResult proof-source behavior, or RunInputs.

Blocking requirements:

1. Enforce Trace Store version literal.

validateTraceStoreRecord must require:

- version equals TRACE_STORE_VERSION
- timestamp is a non-empty string
- sequence is a non-negative integer
- reason is optional
- unknown fields are rejected
- raw content sentinels are rejected

Add tests proving:

- valid version passes
- wrong version is rejected
- missing version is rejected
- missing timestamp is rejected
- reason may be omitted
- sequence zero is accepted
- negative sequence is rejected
- decimal sequence is rejected
- NaN sequence is rejected
- Infinity sequence is rejected

2. Keep JSONL parser deterministic.

parseTraceStoreRecords must:

- parse every non-empty line
- validate every parsed record
- return records sorted by sequence ascending
- preserve input order for equal sequence values

Add tests for:

- invalid line fails
- out-of-order sequence is sorted
- equal sequence keeps input order

3. Fix review_result_built trace status.

During sidecar file execution, review_result_built must use the actual NormReviewResult status.

Rules:

- do not pass task domain, mode, or placeholder text as review status
- build compact runtime data first
- obtain actual NormReviewResult status in memory
- build review_result_built with actual NormReviewResult status
- build Trace Store records
- validate Trace Store records
- rebuild or finalize NormReviewResult with traceEventIds from Trace Store records
- validate NormReviewResult
- only then write norm-review-result.json and runTrace
- if Trace Store validation fails, do not write norm-review-result.json
- if NormReviewResult validation fails, do not write runTrace

NormReviewResult traceEventIds must equal Trace Store record event ids only.

4. Fix Audit Replay summary contract.

buildAuditReplaySummary must accept one input object containing:

- records
- terminalVerdictStatus
- proofStatus
- reviewId optional

Output fields only:

- replayVersion
- recordCount
- eventIds
- taskIds
- gateIds
- artifactIds
- obligationIds
- reviewIds
- statusCounts
- terminalVerdictStatus
- proofStatus
- consistencyWarnings

Rules:

- replayVersion is a stable literal
- recordCount equals records length
- eventIds are collected from record eventId
- taskIds are collected from relatedTaskId
- gateIds are collected from relatedGateId
- artifactIds are collected from relatedArtifactId
- obligationIds are collected from relatedObligationId
- reviewIds are collected from relatedReviewId and input reviewId when present
- all id arrays are deduplicated and deterministic
- statusCounts has ok, warn, error
- terminalVerdictStatus is copied from input
- proofStatus is copied from input
- consistencyWarnings are diagnostic only
- warnings do not override proofStatus
- summary does not include full Trace Store records
- summary does not include raw content
- summary does not decide terminal truth

5. Strengthen Trace Store query tests.

Query helper tests must include positive matches for:

- relatedTaskId
- relatedGateId
- relatedArtifactId
- relatedObligationId
- relatedReviewId

Do not count a zero-result test as coverage for a helper.

6. Strengthen public sidecar CLI tests.

Public sidecar CLI tests must read the generated runTrace artifact and prove:

- runTrace artifact is written
- runTrace parses with parseTraceStoreRecords
- every parsed Trace Store record validates
- every record has version equal TRACE_STORE_VERSION
- every record has timestamp
- NormReviewResult traceEventIds equals Trace Store event ids
- NormReviewResult traceEventIds contains strings only
- NormReviewResult does not inline Trace Store record bodies
- sidecar-result does not inline Trace Store record bodies
- review_result_built record exists
- review_result_built reason contains the actual NormReviewResult status
- terminal verdict is unchanged
- host claim is not proof

7. Strengthen benchmark tests.

Cross-domain benchmark tests must prove for generated cases:

- runTrace exists
- runTrace parses with parseTraceStoreRecords
- every parsed Trace Store record validates
- norm-review-result.json validates
- NormReviewResult traceEventIds equals Trace Store event ids
- sidecar-result does not inline Trace Store record bodies
- benchmark verdict totals remain unchanged
- generated benchmark verdict meaning remains unchanged

Do not add new benchmark metrics in this patch.

8. Preserve v0.32 guarantees.

Do not weaken:

- NormReviewResult validation
- NormReviewResult sentinel coverage
- NormReviewResult metadata-only behavior
- norm-review-result.json validation before write
- sidecar-result path-only behavior
- public sidecar artifact paths
- benchmark verdict totals
- benchmark generated verdict meaning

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
- Artifact Requirement Compiler semantics
- context bundle proof-source semantics
- NormReviewResult proof-source semantics
- benchmark verdict totals
- generated benchmark verdict meaning

10. Allowed files.

Keep changes focused in:

- GOAL.md
- README.md only for a short current-behavior note if still missing
- src/contracts
- src/runtime
- src/engine
- test/contracts
- test/runtime
- test/engine
- test/benchmark

Do not add a new domain.
Do not add a new norm pack.
Do not add host adapter expansion.
Do not add external verifier integrations.
Do not add database, daemon, UI, server, or remote service work.
Do not add files or content containing the user-specified development-only wording.

11. README note.

Keep or add a short current-behavior note only.

It must say:

- runTrace is a Trace Store JSONL audit artifact
- Trace Store and Audit Replay are not proof evidence
- verdict.json and ledger.json remain the proof truth surface
- norm-review-result.json may link to trace event ids only

Do not add broad architecture rewrites.

12. Verification.

Run all checks below and do not claim complete until every one passes:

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
Use a concise commit message for v0.33.2 Trace Store runtime and replay completion.
